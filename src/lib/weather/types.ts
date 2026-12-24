export interface Place {
  id: number;
  /** Full name, such as "Springfield, Illinois, United States". */
  label: string;
  latitude: number;
  longitude: number;
}

export type WeatherIconName = "clear" | "partly-cloudy" | "cloudy" | "fog" | "rain" | "snow" | "thunder";

export interface Condition {
  label: string;
  icon: WeatherIconName;
}

export interface DayForecast {
  /** Calendar date at the place, as YYYY-MM-DD. */
  date: string;
  maxC: number | null;
  minC: number | null;
  rainChancePercent: number | null;
  condition: Condition | null;
}

/** Today's sun at the place. Near the poles it can stay up, or down, all day. */
export type Sun =
  | { kind: "rises-and-sets"; sunrise: string; sunset: string }
  | { kind: "up-all-day" }
  | { kind: "down-all-day" };

export interface Weather {
  /** Clock time at the place, as YYYY-MM-DDTHH:MM. */
  observedAt: string;
  /** Such as "GMT+5:30", or empty if unknown. */
  timeZone: string;
  isDay: boolean;
  temperatureC: number | null;
  feelsLikeC: number | null;
  humidityPercent: number | null;
  windKmh: number | null;
  precipitationMm: number | null;
  condition: Condition | null;
  daily: DayForecast[];
  sun: Sun | null;
}

export type WeatherServiceErrorCode = "timeout" | "rate_limited" | "unavailable";

export class WeatherServiceError extends Error {
  constructor(
    readonly code: WeatherServiceErrorCode,
    message: string,
  ) {
    super(message);
  }
}
