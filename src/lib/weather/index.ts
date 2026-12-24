import { TtlCache } from "../ttlCache";
import * as provider from "./openMeteo";
import type { Place, Weather } from "./types";

const PLACES_TTL_MS = 60 * 60_000;
const WEATHER_TTL_MS = 10 * 60_000;

const placesCache = new TtlCache<Place[]>(PLACES_TTL_MS);
const weatherCache = new TtlCache<Weather>(WEATHER_TTL_MS);

export function findPlaces(query: string): Promise<Place[]> {
  return placesCache.getOrLoad(query.toLowerCase(), () => provider.searchPlaces(query));
}

export function getWeather(latitude: number, longitude: number): Promise<Weather> {
  // Two decimals is about 1 km, finer than the forecast grid, so nearby points can share an entry.
  const lat = Number(latitude.toFixed(2));
  const lon = Number(longitude.toFixed(2));
  return weatherCache.getOrLoad(`${lat},${lon}`, () => provider.fetchWeather(lat, lon));
}
