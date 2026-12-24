import { createPostHandler, InvalidInputError } from "@/lib/api";
import { parseLocationQuery } from "@/lib/locationQuery";
import { findPlaces } from "@/lib/weather";

export const POST = createPostHandler(async (body) => {
  const parsed = parseLocationQuery(body.query);
  if (!parsed.ok) throw new InvalidInputError(parsed.message);
  return { places: await findPlaces(parsed.query) };
});
