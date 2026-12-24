import { beforeEach, describe, expect, it, vi } from "vitest";
import { forecast, pune, springfields } from "../fixtures";

type Handler = (request: Request) => Promise<Response>;
let locations: Handler;
let weather: Handler;

beforeEach(async () => {
  // Fresh modules give each test empty caches and rate limits.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => {});
  ({ POST: locations } = await import("@/app/api/locations/route"));
  ({ POST: weather } = await import("@/app/api/weather/route"));
});

function mockFetch(body: unknown, status = 200) {
  const mock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
}

function send(handler: Handler, body: unknown, client = "192.0.2.1") {
  return handler(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { "x-forwarded-for": client },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/locations", () => {
  it("returns matching places", async () => {
    mockFetch(springfields);
    const response = await send(locations, { query: " Springfield " });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await response.json()).places).toHaveLength(2);
  });

  it("returns an empty list when nothing matches", async () => {
    mockFetch({});
    expect(await (await send(locations, { query: "Nowhere" })).json()).toEqual({ places: [] });
  });

  it.each([[{ query: "  " }], [{ query: "a".repeat(101) }], [{}], ["not json"], ["[]"], [{ query: "Pune", junk: "x".repeat(3000) }]])(
    "rejects invalid input without calling the provider (case %#)",
    async (body) => {
      const mock = mockFetch(pune);
      const response = await send(locations, body);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toEqual(expect.any(String));
      expect(mock).not.toHaveBeenCalled();
    },
  );

  it("caches repeat searches, whatever their letter case", async () => {
    const mock = mockFetch(pune);
    await send(locations, { query: "Pune" });
    await send(locations, { query: "pune " });
    expect(mock).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/weather", () => {
  const place = { latitude: 18.51957, longitude: 73.85535 };

  it("returns the weather, and caches it", async () => {
    const mock = mockFetch(forecast);
    const response = await send(weather, place);
    expect(response.status).toBe(200);
    expect((await response.json()).weather.temperatureC).toBe(27.6);
    await send(weather, place);
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it.each([[{}], [{ latitude: 91, longitude: 0 }], [{ latitude: 0, longitude: -181 }], [{ latitude: "1", longitude: 2 }]])(
    "rejects the coordinates %j",
    async (body) => {
      expect((await send(weather, body)).status).toBe(400);
    },
  );

  it.each([
    [429, 503],
    [500, 502],
  ])("turns provider status %i into %i without leaking details, and does not cache it", async (status, expected) => {
    mockFetch({ error: true, reason: "secret detail" }, status);
    const response = await send(weather, place);
    expect(response.status).toBe(expected);
    const body = await response.json();
    expect(Object.keys(body)).toEqual(["error"]);
    expect(body.error).not.toContain("secret");

    mockFetch(forecast);
    expect((await send(weather, place)).status).toBe(200);
  });

  it("answers 504 when the provider times out", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new DOMException("Timed out", "TimeoutError")));
    expect((await send(weather, place)).status).toBe(504);
  });

  it("rejects a client over the rate limit, and only that client", async () => {
    mockFetch(forecast);
    for (let i = 0; i < 30; i++) expect((await send(weather, place)).status).toBe(200);
    const blocked = await send(weather, place);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await send(weather, place, "192.0.2.2")).status).toBe(200);
  });
});
