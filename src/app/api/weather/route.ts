import { createPostHandler, InvalidInputError } from "@/lib/api";
import { getWeather } from "@/lib/weather";

function isCoordinate(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= max;
}

export const POST = createPostHandler(async ({ latitude, longitude }) => {
  if (!isCoordinate(latitude, 90) || !isCoordinate(longitude, 180)) {
    throw new InvalidInputError("That place isn't valid.");
  }
  return { weather: await getWeather(latitude, longitude) };
});
