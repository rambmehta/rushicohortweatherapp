import { RateLimiter } from "./rateLimiter";
import { WeatherServiceError, type WeatherServiceErrorCode } from "./weather/types";

const MAX_BODY_BYTES = 2048;
const NO_STORE = { "Cache-Control": "no-store" };

const SERVICE_ERRORS: Record<WeatherServiceErrorCode, { status: number; message: string }> = {
  timeout: { status: 504, message: "The weather service took too long to answer. Please try again." },
  rate_limited: { status: 503, message: "The weather service is busy right now. Please try again in a few minutes." },
  unavailable: { status: 502, message: "The weather service isn't available right now. Please try again." },
};

function errorResponse(status: number, message: string, headers: HeadersInit = {}): Response {
  return Response.json({ error: message }, { status, headers: { ...NO_STORE, ...headers } });
}

export class InvalidInputError extends Error {}

/** Reads a small JSON object, and stops reading once the body is too large. */
async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const invalid = new InvalidInputError("That request wasn't valid.");
  if (!request.body) throw invalid;

  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) throw invalid;
    chunks.push(chunk);
  }

  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fall through: the body is not JSON.
  }
  throw invalid;
}

/**
 * Vercel replaces x-forwarded-for with the real client address, so it can't be faked there.
 * On another host, check that its proxy does the same.
 */
function clientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/**
 * Builds a POST endpoint with rate limits and safe errors. The endpoints use POST so that searched
 * locations stay out of URLs, and so out of access logs that also record the visitor's address.
 */
export function createPostHandler(handle: (body: Record<string, unknown>) => Promise<unknown>) {
  const limiters = [new RateLimiter(30, 60_000), new RateLimiter(500, 24 * 60 * 60_000)];

  return async function POST(request: Request): Promise<Response> {
    const client = clientAddress(request);
    for (const limiter of limiters) {
      const waitSeconds = limiter.hit(client);
      if (waitSeconds > 0) {
        const message = "You've made a lot of searches. Please wait a while and try again.";
        return errorResponse(429, message, { "Retry-After": String(waitSeconds) });
      }
    }

    try {
      return Response.json(await handle(await readJsonObject(request)), { headers: NO_STORE });
    } catch (error) {
      if (error instanceof InvalidInputError) {
        return errorResponse(400, error.message);
      }
      if (error instanceof WeatherServiceError) {
        // The message holds no location, so it is safe to log.
        console.error(`Weather service error: ${error.message}`);
        const { status, message } = SERVICE_ERRORS[error.code];
        return errorResponse(status, message);
      }
      console.error("Unexpected error", error instanceof Error ? error.name : typeof error);
      return errorResponse(500, "Something went wrong on our side. Please try again.");
    }
  };
}
