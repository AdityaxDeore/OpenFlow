import { expect, test } from "@playwright/test";

test("initial loader dismisses and homepage navigation remains available", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("branded-loader")).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: "8-minute mock" }).click();
  await expect(page).toHaveURL(/\/mock$/);
});

test("initial loader dismisses with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("branded-loader")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Get ready for placements." })).toBeVisible();
});

test("loading screen does not introduce a competing status announcement", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("branded-loader").and(page.getByRole("status"))).toHaveCount(0);
  await expect(page.getByTestId("branded-loader")).toHaveCount(0);
});
