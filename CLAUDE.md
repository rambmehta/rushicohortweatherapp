# Weather app

A public web app. The user enters a location, and the app shows the current weather for it.

## Status

The first version is built: location search, current weather, a five-day forecast, and sunrise and sunset. It is not deployed yet.

| Task | Command |
|---|---|
| Install | `npm install` |
| Run locally | `npm run dev`, then open http://localhost:3000 |
| Unit and integration tests | `npm test` |
| Browser tests | `npm run test:e2e` (builds the app; the first time, run `npx playwright install chromium`) |
| Lint and type check | `npm run lint` and `npm run typecheck` |

No environment variables are needed. `.env.example` lists the optional ones.

Good to know:
- `src/lib/weather/openMeteo.ts` is the only file that knows about the provider.
- Open-Meteo doesn't know every postal code. Indian PIN codes and full UK postcodes find nothing.
- The browser calls our API with POST, so that searched locations stay out of URLs and access logs.
- The cache and the rate limits are in memory, so each server instance has its own. On Vercel, add a firewall rate limit rule for a firm limit.
- Inline `style` attributes are blocked by the Content Security Policy. Use `globals.css`.

## Stack

| Part | Choice |
|---|---|
| Framework | Next.js, for both the pages and the server code |
| Language | TypeScript |
| Weather and geocoding provider | Open-Meteo, free plan without a key. Non-commercial use only: no ads or subscriptions |
| Hosting | Vercel |
| Test tools | Vitest for unit and integration tests, Playwright with axe for browser tests |

Ask before changing a choice, then update this table.

## Core flow

1. The user types a location, such as a city or postal code.
2. The app turns the text into coordinates (geocoding). If several places match, such as Springfield, let the user pick one.
3. The app fetches the weather for those coordinates and shows it with the full place name, the units and the time of the reading.

Every search must handle these states: loading, no matching location, weather service down or rate limited, and success.

## Best practices

**Security**
- Never commit API keys or put them in browser code. This repository is public. Keep keys in server-side environment variables, and commit only a `.env.example` with blank values.
- If the provider needs a key, call it from our own backend, not from the browser.
- Validate location input on the server, limit its length, and URL-encode it before passing it on. Escape everything shown on the page.
- Serve over HTTPS only, and set security headers, including a Content Security Policy.
- Rate limit our API endpoints so that a stranger can't use up the weather quota.

**Reliability**
- Set a timeout on every external call, and show a clear, friendly error when one fails. Never show raw errors or stack traces.
- Cache weather results for a few minutes per location, within the provider's terms.

**Privacy**
- Ask for browser geolocation only after the user clicks something that needs it. Typing a location must always work.
- Don't log or store searched locations with anything that identifies the user.

**Accessibility and performance**
- Meet WCAG 2.2 AA: a labelled search box, full keyboard use, good contrast, and no meaning carried by color or icon alone.
- Design for phones first.
- Meet the "good" Core Web Vitals: LCP within 2.5 s, INP within 200 ms, CLS within 0.1.

**Code quality**
- Keep weather provider code in one module, so the provider can be swapped.
- Keep dependencies few and updated, and commit the lockfile.
- Make small changes through pull requests, and run tests and lint before each one.

## Tests

Every functionality ships with automated tests in the same pull request. A bug fix starts with a test that fails without the fix. Mock the geocoding and weather APIs, because tests must never call the live services.

Use unit tests for logic, integration tests for our API endpoints, and a few end-to-end browser tests for the main user journeys.

| Functionality | Cases to cover |
|---|---|
| Location input | Valid city and postal code; empty or spaces only; too long; accents and non-Latin letters; HTML or script text is shown as plain text |
| Geocoding | One match; several matches let the user pick; no match shows a helpful message |
| Weather fetch | Success; timeout; provider error; rate limited; malformed or incomplete response |
| Weather display | Full place name, units and reading time are shown; zero and negative temperatures; missing values |
| Daily forecast | Up to five days with condition, rain chance, low and high; missing values; a bad forecast never hides the current weather |
| Sunrise and sunset | Today's times at the place; sun up all day; sun down all day; missing values |
| Loading and errors | Loading state appears and clears; errors are friendly and the user can retry; a slow earlier search never replaces a newer one |
| Caching | A repeat search uses the cache; an expired entry is fetched again; errors are not cached |
| API protection | Requests over the rate limit are rejected; keys never appear in responses or browser code |
| Browser geolocation, if added | Asked for only after a click; allowed; denied, with typing still working |
| Accessibility | Automated accessibility check on each page; full search using only the keyboard |

When you add a functionality, add its row here.
