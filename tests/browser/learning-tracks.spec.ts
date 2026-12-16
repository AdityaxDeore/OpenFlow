import { test, expect } from "@playwright/test";
import { learningTracks, getTrackTopics } from "../../lib/learning-tracks";

test("homepage exposes three real learning tracks and preserves practice navigation", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "Choose your learning track" });
  await expect(section.getByRole("link")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Practice", exact: true })).toHaveAttribute("href", "/dashboard");
  for (const track of learningTracks) {
    await page.goto("/");
    const currentSection = page.getByRole("region", { name: "Choose your learning track" });
const card = page.locator(`a.track-${track.slug}`);
    const topics = getTrackTopics(track);
    const exercises = topics.flatMap(topic => topic.questions);
    await expect(card).toContainText(`${topics.length} topics · ${exercises.length} exercises`);
    await card.scrollIntoViewIfNeeded();
await card.focus();
    await expect(card).toBeFocused();
    await card.click();
    await expect(page).toHaveURL(new RegExp("/tracks/" + track.slug + "$"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(track.title);
    const topicSection = page.getByRole("region", { name: "Explore topics" });
    await expect(topicSection.getByRole("article")).toHaveCount(topics.length);
    await expect(topicSection.getByRole("link")).toHaveCount(exercises.length);
    for (const exercise of exercises) {
      await expect(topicSection.locator(`a[href="/practice/${exercise.id}"]`)).toHaveCount(1);
    }
    const firstExerciseLink = topicSection.locator(`a[href="/practice/${exercises[0].id}"]`);
await firstExerciseLink.scrollIntoViewIfNeeded();
await firstExerciseLink.click();
    await expect(page).toHaveURL(new RegExp("/practice/" + exercises[0].id + "$"));
  }
});

test("learning routes work on a narrow viewport and unknown tracks return 404", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/tracks");
  await expect(page.getByRole("region", { name: "Choose your learning track" }).getByRole("link")).toHaveCount(3);
  for (const track of learningTracks) {
    await page.goto("/tracks/" + track.slug);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(track.title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  const response = await page.goto("/tracks/not-a-track");
  expect(response?.status()).toBe(404);
});
