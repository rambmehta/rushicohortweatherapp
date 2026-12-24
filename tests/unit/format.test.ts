import { expect, it } from "vitest";
import { formatDay, formatObservedAt, formatValue } from "@/lib/format";

it.each([
  [27.6, "28°C"],
  [0, "0°C"],
  [-0.4, "0°C"],
  [-12.5, "-12°C"],
  [null, "Not available"],
])("formats %j as %s", (value, expected) => {
  expect(formatValue(value, "°C")).toBe(expected);
});

it("keeps the asked number of decimals", () => {
  expect(formatValue(1.26, " mm", 1)).toBe("1.3 mm");
});

it("shows the clock time at the place, whatever time zone the viewer is in", () => {
  expect(formatObservedAt("2026-12-24T23:45")).toMatch(/Thursday.*24 December.*23:45/);
});

it("names today and other days", () => {
  expect(formatDay("2026-12-24", "2026-12-24")).toBe("Today");
  expect(formatDay("2026-12-25", "2026-12-24")).toMatch(/Fri.*25|25.*Fri/);
});
