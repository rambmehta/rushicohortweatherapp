const NOT_AVAILABLE = "Not available";

export function formatValue(value: number | null, unit: string, decimals = 0): string {
  if (value === null) return NOT_AVAILABLE;
  const factor = 10 ** decimals;
  // String() turns negative zero into "0", so -0.4 never shows as "-0".
  return `${String(Math.round(value * factor) / factor)}${unit}`;
}

// The provider sends clock times at the place. Reading and formatting them as UTC keeps them unchanged.
export function formatObservedAt(observedAt: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(`${observedAt}:00Z`));
}

export function formatDay(date: string, today: string): string {
  if (date === today) return "Today";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
