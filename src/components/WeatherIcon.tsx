import type { ReactNode } from "react";
import type { WeatherIconName } from "@/lib/weather/types";

const CLOUD = <path className="icon-cloud" d="M14 34a8 8 0 0 1 1-16 11 11 0 0 1 21 3 6.6 6.6 0 0 1-1 13z" />;
const SUN = (
  <>
    <circle className="icon-sun" cx="24" cy="24" r="9" />
    <path
      className="icon-rays"
      d="M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M10.6 37.4l3.5-3.5M33.9 14.1l3.5-3.5"
    />
  </>
);
const MOON = <path className="icon-sun" d="M30 8a17 17 0 1 0 10 25A15 15 0 0 1 30 8z" />;

const SHAPES: Record<Exclude<WeatherIconName, "clear">, ReactNode> = {
  "partly-cloudy": (
    <>
      <circle className="icon-sun" cx="32" cy="15" r="8" />
      {CLOUD}
    </>
  ),
  cloudy: CLOUD,
  fog: (
    <>
      {CLOUD}
      <path className="icon-rays icon-mist" d="M10 39h28M15 44h18" />
    </>
  ),
  rain: (
    <>
      {CLOUD}
      <path className="icon-rays icon-rain" d="M17 38l-2 6M25 38l-2 6M33 38l-2 6" />
    </>
  ),
  snow: (
    <>
      {CLOUD}
      <path className="icon-rays icon-rain" d="M16 41h.01M24 39h.01M32 41h.01M20 45h.01M28 45h.01" />
    </>
  ),
  thunder: (
    <>
      {CLOUD}
      <path className="icon-sun" d="M25 30l-7 9h5l-2 7 8-10h-5l3-6z" />
    </>
  ),
};

/** Decorative only. The condition is always written out next to it. */
export function WeatherIcon({ name, isDay = true }: { name: WeatherIconName; isDay?: boolean }) {
  return (
    <svg className="icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {name === "clear" ? (isDay ? SUN : MOON) : SHAPES[name]}
    </svg>
  );
}
