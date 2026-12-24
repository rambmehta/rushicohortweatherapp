import { describe, expect, it, vi } from "vitest";
import { fetchWeather, searchPlaces } from "@/lib/weather/openMeteo";
import { forecast, pune, springfields } from "../fixtures";

function mockFetch(body: unknown, status = 200) {
  const mock = vi.fn(async (url: URL) => {
    void url;
    return Response.json(body, { status });
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("searchPlaces", () => {
  it("returns full place names", async () => {
    mockFetch(pune);
    expect(await searchPlaces("Pune")).toEqual([
      { id: 3, label: "Pune, Maharashtra, India", latitude: 18.51957, longitude: 73.85535 },
    ]);
    mockFetch(springfields);
    expect((await searchPlaces("Springfield")).map((place) => place.label)).toEqual([
      "Springfield, Illinois, United States",
      "Springfield, Missouri, United States",
    ]);
  });

  it("adds the county when two names would look the same", async () => {
    const shared = { name: "Salem", latitude: 1, longitude: 1, admin1: "Ohio", country: "United States" };
    mockFetch({ results: [{ ...shared, id: 1, admin2: "Meigs" }, { ...shared, id: 2, admin2: "Warren" }] });
    expect((await searchPlaces("Salem")).map((place) => place.label)).toEqual([
      "Salem, Meigs, Ohio, United States",
      "Salem, Warren, Ohio, United States",
    ]);
  });

  it("URL-encodes the search text", async () => {
    const mock = mockFetch({});
    await searchPlaces("São & count=99");
    const url = mock.mock.calls[0]![0];
    expect(url.searchParams.get("name")).toBe("São & count=99");
    expect(url.searchParams.getAll("count")).toEqual(["8"]);
  });

  // Open-Meteo matches a non-Latin name only when asked in a language that uses that script.
  it.each([
    ["São Paulo", ["en"]],
    ["Москва", ["ru", "uk"]],
    ["पुणे", ["hi", "mr"]],
    ["北京", ["zh", "ja"]],
    ["さいたま市", ["ja"]],
  ])("asks for %s in the languages %j until one matches", async (query, languages) => {
    const mock = mockFetch({});
    await searchPlaces(query);
    expect(mock.mock.calls.map(([url]) => url.searchParams.get("language"))).toEqual(languages);
  });

  it("stops at the first language that matches", async () => {
    const mock = mockFetch(pune);
    expect(await searchPlaces("北京")).toHaveLength(1);
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("returns an empty list when nothing matches", async () => {
    mockFetch({ generationtime_ms: 0.5 });
    expect(await searchPlaces("Nowhere")).toEqual([]);
  });

  it.each([[[]], [{ results: "no" }], [{ results: [{ name: "No coordinates" }] }]])(
    "rejects the malformed response %j",
    async (body) => {
      mockFetch(body);
      await expect(searchPlaces("Pune")).rejects.toMatchObject({ code: "unavailable" });
    },
  );
});

describe("fetchWeather", () => {
  it("maps the response", async () => {
    mockFetch(forecast);
    const weather = await fetchWeather(18.52, 73.86);
    expect(weather).toMatchObject({
      observedAt: "2026-12-24T11:45",
      timeZone: "GMT+5:30",
      temperatureC: 27.6,
      condition: { label: "Partly cloudy" },
    });
    expect(weather.daily).toHaveLength(5);
    expect(weather.daily[3]).toEqual({
      date: "2026-12-27",
      maxC: 25.2,
      minC: 17.3,
      rainChancePercent: 65,
      condition: { label: "Light rain", icon: "rain" },
    });
  });

  // The polar values are what Open-Meteo sends for Longyearbyen and McMurdo in December.
  it.each([
    ["2026-12-24T07:03", "2026-12-24T18:04", { kind: "rises-and-sets", sunrise: "07:03", sunset: "18:04" }],
    ["2026-12-24T00:00", "2026-12-24T00:00", { kind: "down-all-day" }],
    ["2026-12-24T00:00", "2026-12-25T00:00", { kind: "up-all-day" }],
    [null, "2026-12-24T18:04", null],
    ["soon", "later", null],
  ])("reads sunrise %j and sunset %j", async (sunrise, sunset, sun) => {
    mockFetch({ ...forecast, daily: { time: ["2026-12-24"], sunrise: [sunrise], sunset: [sunset] } });
    expect((await fetchWeather(0, 0)).sun).toEqual(sun);
  });

  it("uses today's sun, not the first day listed", async () => {
    const current = { ...forecast.current, time: "2026-12-26T09:00" };
    mockFetch({ ...forecast, current });
    expect((await fetchWeather(0, 0)).sun).toMatchObject({ sunrise: "07:04", sunset: "18:05" });
  });

  it("marks missing values and unknown codes as missing", async () => {
    mockFetch({ current: { time: "2026-12-24T11:45", temperature_2m: null, weather_code: 1234 } });
    expect(await fetchWeather(0, 0)).toMatchObject({
      temperatureC: null,
      humidityPercent: null,
      condition: null,
      timeZone: "",
      daily: [],
      sun: null,
    });
  });

  it.each([[null], [{}], [{ current: {} }], [{ current: { time: "soon" } }]])(
    "rejects the malformed response %j",
    async (body) => {
      mockFetch(body);
      await expect(fetchWeather(0, 0)).rejects.toMatchObject({ code: "unavailable" });
    },
  );

  it.each([
    [429, "rate_limited"],
    [400, "unavailable"],
    [500, "unavailable"],
  ])("turns status %i into %s", async (status, code) => {
    mockFetch({ error: true, reason: "internal detail" }, status);
    await expect(fetchWeather(0, 0)).rejects.toMatchObject({ code });
  });

  it("handles invalid JSON, network failure and timeout", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>"));
    await expect(fetchWeather(0, 0)).rejects.toMatchObject({ code: "unavailable" });
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    await expect(fetchWeather(0, 0)).rejects.toMatchObject({ code: "unavailable" });
    // Waits for the real abort signal, which proves that a timeout is set on the call.
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() =>
      AbortSignal.abort(new DOMException("Timed out", "TimeoutError")),
    );
    vi.stubGlobal("fetch", async (_url: URL, init: RequestInit) => init.signal!.throwIfAborted());
    await expect(fetchWeather(0, 0)).rejects.toMatchObject({ code: "timeout" });
  });
});
