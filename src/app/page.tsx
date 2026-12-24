import { WeatherSearch } from "@/components/WeatherSearch";

export default function HomePage() {
  return (
    <div className="page">
      <main>
        <h1>Weather by location</h1>
        <WeatherSearch />
      </main>
      <footer>
        Weather data by <a href="https://open-meteo.com/">Open-Meteo.com</a> (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Place names from{" "}
        <a href="https://www.geonames.org/">GeoNames</a>.
      </footer>
    </div>
  );
}
