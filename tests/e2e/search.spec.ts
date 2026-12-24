import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }, testInfo) => {
  // Each test acts as its own visitor, so the tests don't share one rate limit.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": testInfo.testId });
  await page.goto("/");
});

async function search(page: Page, text: string) {
  await page.getByLabel("City or postal code").fill(text);
  await page.getByRole("button", { name: "Search" }).click();
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations).toEqual([]);
}

test("shows the weather for a single match, using only our own server", async ({ page, baseURL }) => {
  const otherOrigins: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(baseURL!)) otherOrigins.push(request.url());
  });
  await search(page, "Pune");
  await expect(page.getByRole("heading", { name: "Pune, Maharashtra, India" })).toBeVisible();
  await expect(page.getByText("28°C", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Reading from Thursday.*24 December.*11:45, local time \(GMT\+5:30\)/)).toBeVisible();
  await expect(page.getByRole("row", { name: /Today Partly cloudy 0% 13°C 29°C/ })).toBeVisible();
  const sun = page.getByRole("region", { name: "Sunrise and sunset today" });
  await expect(sun).toContainText("Sunrise07:03");
  await expect(sun).toContainText("Sunset18:04");
  expect(otherOrigins).toEqual([]);
});

test("lets the user pick between several matches with only the keyboard", async ({ page }) => {
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("City or postal code")).toBeFocused();
  await page.keyboard.type("Springfield");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Which place do you mean?" })).toBeVisible();
  const missouri = page.getByRole("button", { name: "Springfield, Missouri, United States" });
  for (let i = 0; i < 5 && !(await missouri.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(missouri).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Springfield, Missouri, United States" })).toBeVisible();
});

test("explains empty input and searches with no match", async ({ page }) => {
  await search(page, "   ");
  await expect(page.getByText("Enter a city or postal code.")).toBeVisible();
  await expect(page.getByLabel("City or postal code")).toBeFocused();
  await search(page, "Nowhereville");
  await expect(page.getByText(/No place matches “Nowhereville”/)).toBeVisible();
  await expect(page.getByText("Enter a city or postal code.")).toBeHidden();
});

test("shows typed HTML as plain text", async ({ page }) => {
  const html = "<img src=x onerror=alert(1)>";
  await search(page, html);
  await expect(page.getByText(`No place matches “${html}”`)).toBeVisible();
  await expect(page.locator("img")).toHaveCount(0);
});

test("shows a friendly error and can retry", async ({ page }) => {
  await search(page, "Flaky");
  await expect(page.getByText("The weather service isn't available right now.")).toBeVisible();
  await expect(page.getByText("raw provider detail")).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Pune, Maharashtra, India" })).toBeVisible();
});

test("shows loading, and a slow earlier search never replaces a newer one", async ({ page }) => {
  await search(page, "Slowtown");
  await expect(page.getByText("Looking up Slowtown…")).toBeVisible();
  await search(page, "Pune");
  const pune = page.getByRole("heading", { name: "Pune, Maharashtra, India" });
  await expect(pune).toBeVisible();
  await expect(page.getByText(/Looking up/)).toBeHidden();
  // Outlast the slow answer, which the mock sends after 1.5 seconds.
  await page.waitForTimeout(2000);
  await expect(pune).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`has no detectable accessibility problems in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await search(page, " ");
    await expectAccessible(page);
    await search(page, "Springfield");
    await page.getByRole("button", { name: /Missouri/ }).waitFor();
    await expectAccessible(page);
    await search(page, "Pune");
    await page.getByRole("heading", { name: /Pune/ }).waitFor();
    await expectAccessible(page);
  });
}

test("sends security headers and a strict content security policy", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  const response = await page.reload({ waitUntil: "networkidle" });
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(headers["content-security-policy"]).not.toContain("unsafe");
  expect(headers["strict-transport-security"]).toBeTruthy();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
  expect(problems).toEqual([]);
});
