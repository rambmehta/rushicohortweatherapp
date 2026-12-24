export const springfields = {
  results: [
    { id: 1, name: "Springfield", latitude: 39.8, longitude: -89.64, admin1: "Illinois", country: "United States" },
    { id: 2, name: "Springfield", latitude: 37.21, longitude: -93.29, admin1: "Missouri", country: "United States" },
  ],
};

export const pune = {
  results: [{ id: 3, name: "Pune", latitude: 18.51957, longitude: 73.85535, admin1: "Maharashtra", country: "India" }],
};

export const forecast = {
  timezone_abbreviation: "GMT+5:30",
  current: {
    time: "2026-12-24T11:45",
    interval: 900,
    temperature_2m: 27.6,
    apparent_temperature: 28.1,
    relative_humidity_2m: 41,
    precipitation: 0,
    weather_code: 2,
    wind_speed_10m: 9.4,
    is_day: 1,
  },
  daily: {
    time: ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"],
    weather_code: [2, 0, 3, 61, 82],
    temperature_2m_max: [29.4, 30.1, 28.8, 25.2, 24.9],
    temperature_2m_min: [13.2, 12.8, 15.1, 17.3, 16.6],
    precipitation_probability_max: [0, 0, 10, 65, 90],
    sunrise: ["2026-12-24T07:03", "2026-12-25T07:03", "2026-12-26T07:04", "2026-12-27T07:04", "2026-12-28T07:05"],
    sunset: ["2026-12-24T18:04", "2026-12-25T18:05", "2026-12-26T18:05", "2026-12-27T18:06", "2026-12-28T18:06"],
  },
};
