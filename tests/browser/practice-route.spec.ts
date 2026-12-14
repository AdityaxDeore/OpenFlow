import { expect, test, type Page } from "@playwright/test";
import aptitude from "../../generated/aptitude.json";
import cs from "../../generated/cs.json";
import dsa from "../../generated/dsa.json";

// Derived from the content banks on purpose: these checks describe the routing
// contract, so they must keep working when exercises are added or reordered.
const catalog = [
  ...dsa.map(({ id, track, title }) => ({ id, track, title })),
  ...aptitude.map(({ id, track, title }) => ({ id, track, title })),
  ...cs.map(({ id, track, title }) => ({ id, track, title })),
];

const nextInTrack = (id: string) => {
  const question = catalog.find((item) => item.id === id);
  if (!question) return undefined;
  const sameTrack = catalog.filter((item) => item.track === question.track);
  return sameTrack[sameTrack.indexOf(question) + 1]?.id;
};

const nextLink = (page: Page) => page.getByRole("link", { name: /^Next exercise/ });
const libraryLink = (page: Page) => page.getByRole("link", { name: /^Back to practice library/ });

test("resolves a known exercise ID and links to the next exercise in the same track", async ({ page }) => {
  const first = catalog.find((item) => item.track === "DSA")!;
  await page.goto(`/practice/${first.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(first.title);
  await expect(nextLink(page)).toHaveAttribute("href", `/practice/${nextInTrack(first.id)}`);
});

test("resolves the first and last entries of the catalog", async ({ page }) => {
  const [first] = catalog;
  const last = catalog[catalog.length - 1];

  await page.goto(`/practice/${first.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(first.title);
  await expect(nextLink(page)).toHaveAttribute("href", `/practice/${nextInTrack(first.id)}`);

  await page.goto(`/practice/${last.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(last.title);
  await expect(nextLink(page)).toHaveCount(0);
  await expect(libraryLink(page)).toBeVisible();
});

test("stops at a track boundary and starts again at each track's own first exercise", async ({ page }) => {
  const lastDsa = [...catalog].reverse().find((item) => item.track === "DSA")!;
  const firstAptitude = catalog.find((item) => item.track === "Aptitude")!;
  const lastCs = [...catalog].reverse().find((item) => item.track === "CS fundamentals")!;

  // The end of a track ends the chain: the next entry in the catalog belongs to
  // another track, so there is no next exercise at all.
  expect(nextInTrack(lastDsa.id)).toBeUndefined();
  await page.goto(`/practice/${lastDsa.id}`);
  await expect(nextLink(page)).toHaveCount(0);
  await expect(libraryLink(page)).toBeVisible();

  // The first quiz-style exercise of the next track starts its own chain.
  await page.goto(`/practice/${firstAptitude.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(firstAptitude.title);
  await expect(nextLink(page)).toHaveAttribute("href", `/practice/${nextInTrack(firstAptitude.id)}`);

  // The final catalog entry ends the last track, so there is no next exercise.
  await page.goto(`/practice/${lastCs.id}`);
  await expect(nextLink(page)).toHaveCount(0);
  await expect(libraryLink(page)).toBeVisible();
});

test("keeps the 404 response for an unknown exercise ID", async ({ page }) => {
  const response = await page.goto("/practice/not-a-real-exercise");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await expect(nextLink(page)).toHaveCount(0);
});
