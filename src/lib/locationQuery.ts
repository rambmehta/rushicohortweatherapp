export const MAX_QUERY_LENGTH = 100;
// The geocoder returns nothing for a single character.
const MIN_QUERY_LENGTH = 2;

export type QueryResult = { ok: true; query: string } | { ok: false; message: string };

/** Cleans and checks what the user typed. Used in the browser for speed and on the server for safety. */
export function parseLocationQuery(input: unknown): QueryResult {
  const query = typeof input === "string" ? input.normalize("NFC").trim().replace(/\s+/g, " ") : "";
  if (query === "") {
    return { ok: false, message: "Enter a city or postal code." };
  }
  if (query.length < MIN_QUERY_LENGTH) {
    return { ok: false, message: `Enter at least ${MIN_QUERY_LENGTH} characters.` };
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return { ok: false, message: `Use ${MAX_QUERY_LENGTH} characters or fewer.` };
  }
  return { ok: true, query };
}
