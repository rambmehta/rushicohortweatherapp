"use client";

import { useRef, useState, type FormEvent } from "react";
import { parseLocationQuery } from "@/lib/locationQuery";
import type { Place, Weather } from "@/lib/weather/types";
import { WeatherReport } from "./WeatherReport";

type State =
  | { step: "idle" }
  | { step: "loading"; message: string }
  | { step: "no-match"; query: string }
  | { step: "choose"; places: Place[] }
  | { step: "weather"; place: Place; weather: Weather }
  | { step: "error"; message: string; retry: () => void };

const CONNECTION_ERROR = "We couldn't reach the server. Check your connection and try again.";
const REQUEST_TIMEOUT_MS = 15_000;

class FriendlyError extends Error {}

async function post<T>(path: string, body: object, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
  });
  const data = await response.json();
  if (!response.ok) throw new FriendlyError(data.error);
  return data as T;
}

export function WeatherSearch() {
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [state, setState] = useState<State>({ step: "idle" });
  const latestRequest = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  /** Runs one lookup. Starting another cancels it, so an old answer never replaces a newer one. */
  async function run(message: string, lookUp: (signal: AbortSignal) => Promise<State>, retry: () => void) {
    latestRequest.current?.abort();
    const request = new AbortController();
    latestRequest.current = request;
    setState({ step: "loading", message });

    let next: State;
    try {
      next = await lookUp(request.signal);
    } catch (error) {
      next = {
        step: "error",
        message: error instanceof FriendlyError ? error.message : CONNECTION_ERROR,
        retry,
      };
    }
    if (!request.signal.aborted) setState(next);
  }

  async function loadWeather(place: Place, signal: AbortSignal): Promise<State> {
    const { latitude, longitude } = place;
    const { weather } = await post<{ weather: Weather }>("/api/weather", { latitude, longitude }, signal);
    return { step: "weather", place, weather };
  }

  function search(query: string) {
    void run(
      `Looking up ${query}…`,
      async (signal) => {
        const { places } = await post<{ places: Place[] }>("/api/locations", { query }, signal);
        const [first] = places;
        if (!first) return { step: "no-match", query };
        return places.length === 1 ? loadWeather(first, signal) : { step: "choose", places };
      },
      () => search(query),
    );
  }

  function choose(place: Place) {
    void run(
      `Getting the weather for ${place.label}…`,
      (signal) => loadWeather(place, signal),
      () => choose(place),
    );
    // The pressed button is about to disappear, so keep keyboard focus nearby.
    resultRef.current?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseLocationQuery(input);
    setInputError(parsed.ok ? "" : parsed.message);
    if (parsed.ok) {
      search(parsed.query);
    } else {
      inputRef.current?.focus();
    }
  }

  return (
    <>
      <form role="search" onSubmit={onSubmit} noValidate>
        <label htmlFor="location">City or postal code</label>
        <div className="search-row">
          <input
            ref={inputRef}
            id="location"
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            aria-invalid={inputError !== ""}
            aria-describedby={inputError ? "location-hint location-error" : "location-hint"}
          />
          <button type="submit">Search</button>
        </div>
        <p id="location-hint" className="hint">
          For example Pune, 10001, or Paris, France
        </p>
        {inputError && (
          <p id="location-error" className="input-error" role="alert">
            {inputError}
          </p>
        )}
      </form>

      <div ref={resultRef} tabIndex={-1} className="result" aria-live="polite" aria-busy={state.step === "loading"}>
        {state.step === "loading" && <p className="loading">{state.message}</p>}

        {state.step === "no-match" && (
          <p>
            No place matches “{state.query}”. Check the spelling. Some postal codes aren’t covered, so try the
            city name instead, in English if you can.
          </p>
        )}

        {state.step === "choose" && (
          <>
            <h2>Which place do you mean?</h2>
            <ul className="places">
              {state.places.map((place) => (
                <li key={place.id}>
                  <button type="button" onClick={() => choose(place)}>
                    {place.label}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {state.step === "error" && (
          <>
            <p>{state.message}</p>
            <button
              type="button"
              onClick={() => {
                state.retry();
                resultRef.current?.focus();
              }}
            >
              Try again
            </button>
          </>
        )}

        {state.step === "weather" && <WeatherReport place={state.place} weather={state.weather} />}
      </div>
    </>
  );
}
