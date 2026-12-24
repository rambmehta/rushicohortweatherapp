import { defineConfig, devices } from "@playwright/test";

const APP_PORT = 3100;
const MOCK_PORT = 3101;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${APP_PORT}`, trace: "on-first-retry" },
  projects: [{ name: "phone", use: { ...devices["Pixel 7"] } }],
  webServer: [
    { command: `node tests/e2e/mock-open-meteo.ts ${MOCK_PORT}`, port: MOCK_PORT },
    {
      command: `npm run build && npm run start -- --port ${APP_PORT}`,
      port: APP_PORT,
      timeout: 180_000,
      env: {
        OPEN_METEO_GEOCODING_URL: `http://localhost:${MOCK_PORT}/search`,
        OPEN_METEO_FORECAST_URL: `http://localhost:${MOCK_PORT}/forecast`,
      },
    },
  ],
});
