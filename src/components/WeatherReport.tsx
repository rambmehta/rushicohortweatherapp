import { formatDay, formatObservedAt, formatValue } from "@/lib/format";
import type { Place, Sun, Weather } from "@/lib/weather/types";
import { WeatherIcon } from "./WeatherIcon";

export function WeatherReport({ place, weather }: { place: Place; weather: Weather }) {
  const today = weather.observedAt.slice(0, 10);
  const details = [
    ["Feels like", formatValue(weather.feelsLikeC, "°C")],
    ["Humidity", formatValue(weather.humidityPercent, "%")],
    ["Wind", formatValue(weather.windKmh, " km/h")],
    ["Precipitation", formatValue(weather.precipitationMm, " mm", 1)],
  ];

  return (
    <article>
      <h2>{place.label}</h2>
      <p className="observed">
        Reading from <time dateTime={weather.observedAt}>{formatObservedAt(weather.observedAt)}</time>, local
        time{weather.timeZone && ` (${weather.timeZone})`}
      </p>

      <div className="now">
        {weather.condition && <WeatherIcon name={weather.condition.icon} isDay={weather.isDay} />}
        <p>
          <span className={weather.temperatureC === null ? "temperature-missing" : "temperature"}>
            {weather.temperatureC === null ? "Temperature not available" : formatValue(weather.temperatureC, "°C")}
          </span>
          <span className="condition">{weather.condition?.label ?? "Conditions not available"}</span>
        </p>
      </div>

      <dl className="details">
        {details.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {weather.daily.length > 0 && (
        <>
          <h3>{weather.daily.length}-day forecast</h3>
          <table className="forecast">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Conditions</th>
                <th scope="col">Rain</th>
                <th scope="col">Low</th>
                <th scope="col">High</th>
              </tr>
            </thead>
            <tbody>
              {weather.daily.map((day) => (
                <tr key={day.date}>
                  <th scope="row">{formatDay(day.date, today)}</th>
                  <td>{day.condition?.label ?? "Not available"}</td>
                  <td>{formatValue(day.rainChancePercent, "%")}</td>
                  <td>{formatValue(day.minC, "°C")}</td>
                  <td>{formatValue(day.maxC, "°C")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <SunTimes sun={weather.sun} />
    </article>
  );
}

function SunTimes({ sun }: { sun: Sun | null }) {
  return (
    <section aria-labelledby="sun-heading">
      <h3 id="sun-heading">Sunrise and sunset today</h3>
      {sun?.kind === "up-all-day" && <p>The sun stays up all day here today.</p>}
      {sun?.kind === "down-all-day" && <p>The sun doesn’t rise here today.</p>}
      {(sun === null || sun.kind === "rises-and-sets") && (
        <dl className="details sun">
          <div>
            <dt>Sunrise</dt>
            <dd>{sun?.sunrise ?? "Not available"}</dd>
          </div>
          <div>
            <dt>Sunset</dt>
            <dd>{sun?.sunset ?? "Not available"}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
