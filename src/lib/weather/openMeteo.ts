import { conditionFromCode } from "./conditions";
import { WeatherServiceError, type DayForecast, type Place, type Sun, type Weather } from "./types";

// The only module that knows about Open-Meteo. To change provider, replace this file.
// API docs: https://open-meteo.com/en/docs and https://open-meteo.com/en/docs/geocoding-api

const TIMEOUT_MS = 5000;
const MAX_PLACES = 8;
const FORECAST_DAYS = 5;

/**
 * Open-Meteo matches a non-Latin name only when asked in a language that uses that script,
 * so these are tried in order. Everything else is searched in English.
 */
const SCRIPT_LANGUAGES: [RegExp, string[]][] = [
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, ["ja"]],
  [/\p{Script=Han}/u, ["zh", "ja"]],
  [/\p{Script=Hangul}/u, ["ko"]],
  [/\p{Script=Cyrillic}/u, ["ru", "uk"]],
  [/\p{Script=Arabic}/u, ["ar", "fa", "ur"]],
  [/\p{Script=Devanagari}/u, ["hi", "mr"]],
  [/\p{Script=Bengali}/u, ["bn"]],
  [/\p{Script=Gujarati}/u, ["gu"]],
  [/\p{Script=Tamil}/u, ["ta"]],
  [/\p{Script=Telugu}/u, ["te"]],
  [/\p{Script=Kannada}/u, ["kn"]],
  [/\p{Script=Greek}/u, ["el"]],
  [/\p{Script=Hebrew}/u, ["he"]],
  [/\p{Script=Thai}/u, ["th"]],
  [/\p{Script=Georgian}/u, ["ka"]],
  [/\p{Script=Armenian}/u, ["hy"]],
];

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function itemAt(list: unknown, index: number): unknown {
  return Array.isArray(list) ? list[index] : undefined;
}

function malformed(what: string): WeatherServiceError {
  return new WeatherServiceError("unavailable", `malformed ${what} response`);
}

async function getJson(url: URL, what: string): Promise<Json> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    // The timeout also covers reading the body.
    body = response.ok ? await response.json() : null;
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new WeatherServiceError("timeout", `${what} request timed out`);
    }
    throw new WeatherServiceError("unavailable", `${what} request failed`);
  }
  if (response.status === 429) {
    throw new WeatherServiceError("rate_limited", `${what} request was rate limited`);
  }
  if (!response.ok) {
    throw new WeatherServiceError("unavailable", `${what} request returned ${response.status}`);
  }
  if (!isObject(body)) throw malformed(what);
  return body;
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const languages = SCRIPT_LANGUAGES.find(([script]) => script.test(query))?.[1] ?? ["en"];
  for (const language of languages) {
    const places = await searchInLanguage(query, language);
    if (places.length > 0) return places;
  }
  return [];
}

async function searchInLanguage(query: string, language: string): Promise<Place[]> {
  const url = new URL(
    process.env.OPEN_METEO_GEOCODING_URL || "https://geocoding-api.open-meteo.com/v1/search",
  );
  url.search = new URLSearchParams({
    name: query,
    count: String(MAX_PLACES),
    language,
    format: "json",
  }).toString();

  const body = await getJson(url, "geocoding");
  // Open-Meteo leaves "results" out when nothing matches.
  if (body.results === undefined) return [];
  if (!Array.isArray(body.results)) throw malformed("geocoding");

  const found = body.results.filter(isObject).flatMap((result) => {
    const id = numberOrNull(result.id);
    const latitude = numberOrNull(result.latitude);
    const longitude = numberOrNull(result.longitude);
    const name = text(result.name);
    if (id === null || latitude === null || longitude === null || name === "") return [];
    const region = text(result.admin1);
    const country = text(result.country);
    return [
      {
        id,
        latitude,
        longitude,
        label: joinNames([name, region, country]),
        detailedLabel: joinNames([name, text(result.admin2), region, country]),
      },
    ];
  });
  if (found.length === 0 && body.results.length > 0) throw malformed("geocoding");

  // Two places can share a name and region, so add the county to tell them apart.
  return found.map(({ detailedLabel, ...place }) => {
    const isShared = found.filter((other) => other.label === place.label).length > 1;
    return isShared ? { ...place, label: detailedLabel } : place;
  });
}

function joinNames(names: string[]): string {
  return names.filter((name, index) => name !== "" && names.indexOf(name) === index).join(", ");
}

export async function fetchWeather(latitude: number, longitude: number): Promise<Weather> {
  const url = new URL(process.env.OPEN_METEO_FORECAST_URL || "https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    precipitation_unit: "mm",
    timezone: "auto",
    forecast_days: String(FORECAST_DAYS),
  }).toString();

  const body = await getJson(url, "forecast");
  const current = body.current;
  if (!isObject(current)) throw malformed("forecast");
  const observedAt = text(current.time);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(observedAt)) throw malformed("forecast");

  return {
    observedAt,
    timeZone: text(body.timezone_abbreviation),
    isDay: current.is_day !== 0,
    temperatureC: numberOrNull(current.temperature_2m),
    feelsLikeC: numberOrNull(current.apparent_temperature),
    humidityPercent: numberOrNull(current.relative_humidity_2m),
    windKmh: numberOrNull(current.wind_speed_10m),
    precipitationMm: numberOrNull(current.precipitation),
    condition: conditionFromCode(numberOrNull(current.weather_code)),
    daily: parseDaily(body.daily),
    sun: parseSun(body.daily, observedAt.slice(0, 10)),
  };
}

/** The forecast is an extra, so a bad one is left out instead of failing the whole search. */
function parseDaily(daily: unknown): DayForecast[] {
  if (!isObject(daily) || !Array.isArray(daily.time)) return [];
  return daily.time.flatMap((time: unknown, index) => {
    const date = text(time);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    return [
      {
        date,
        maxC: numberOrNull(itemAt(daily.temperature_2m_max, index)),
        minC: numberOrNull(itemAt(daily.temperature_2m_min, index)),
        rainChancePercent: numberOrNull(itemAt(daily.precipitation_probability_max, index)),
        condition: conditionFromCode(numberOrNull(itemAt(daily.weather_code, index))),
      },
    ];
  });
}

/** Times are clock times at the place, such as "2026-12-24T07:03". */
function parseSun(daily: unknown, today: string): Sun | null {
  if (!isObject(daily) || !Array.isArray(daily.time)) return null;
  const index = daily.time.indexOf(today);
  const sunrise = text(itemAt(daily.sunrise, index));
  const sunset = text(itemAt(daily.sunset, index));
  const format = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
  if (!format.test(sunrise) || !format.test(sunset)) return null;

  // Open-Meteo has no "never rises" value. It sends midnight for both when the sun stays down,
  // and midnight to the next midnight when it stays up.
  const hoursOfLight = (Date.parse(`${sunset}Z`) - Date.parse(`${sunrise}Z`)) / 3_600_000;
  if (hoursOfLight <= 0) return { kind: "down-all-day" };
  if (hoursOfLight >= 24) return { kind: "up-all-day" };
  return { kind: "rises-and-sets", sunrise: sunrise.slice(11), sunset: sunset.slice(11) };
}
