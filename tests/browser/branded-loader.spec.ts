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

test("stalled nonessential resource cannot block navigation", async ({ page }) => {
  let stalledRequest = false;
  // Hold a nonessential image request indefinitely.
  await page.route("**/__loader_stall__.png", () => {
    stalledRequest = true;
    // Intentionally neither fulfill, continue, nor abort:
    // the request stays pending until the page closes.
  });
  // Start the image request before the document load event.
  await page.addInitScript(() => {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        const image = document.createElement("img");
        image.src = "/__loader_stall__.png";
        image.alt = "";
        image.style.display = "none";
        document.body.appendChild(image);
      },
      { once: true }
    );
  });

  // Waiting for "load" would hang because the image never finishes.
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect.poll(() => stalledRequest).toBe(true);

  // Confirm the document has not reached the normal load boundary.
  expect(await page.evaluate(() => document.readyState)).not.toBe(
    "complete"
  );

  // The fallback should dismiss the overlay despite the stalled image.
  await expect(page.getByTestId("branded-loader")).toHaveCount(0, {
    timeout: 8000,
  });

  // The actual page must be interactive, not merely visible.
  await page
    .getByRole("main")
    .getByRole("link", { name: "8-minute mock" })
    .click();
  await expect(page).toHaveURL(/\/mock$/);
});
