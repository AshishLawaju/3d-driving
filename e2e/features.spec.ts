import { site } from "../src/content/site";
import type { Page } from "@playwright/test";
import { expect, isTouchProject, jumpViaMenu, panel, startGame, test } from "./helpers";

test.describe("call centre panel", () => {
  test("opens with a WhatsApp link and no phone number in the text", async ({ page }) => {
    await startGame(page);
    await jumpViaMenu(page, "Call centre");
    const p = panel(page);
    await expect(p.locator("#panel-title")).toHaveText("Call centre");
    const link = p.getByRole("link", { name: /Chat on WhatsApp/ });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    await expect(link).toHaveAttribute("href", new RegExp(site.whatsapp.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    await expect(link).toHaveAttribute("target", "_blank");
    expect(await p.innerText()).not.toContain("974");
  });
});

test.describe("sound toggle", () => {
  /**
   * Trigger the toggle until aria-pressed reaches `want`. Retried because the audio engine
   * (which owns the N key listener and re-reads the saved choice on mount) mounts a moment
   * after the canvas first paints, so the very first input can be ignored.
   */
  async function toggleTo(page: Page, want: "true" | "false", trigger: () => Promise<void>) {
    const sound = page.getByRole("button", { name: "Sound", exact: true });
    await expect(async () => {
      if ((await sound.getAttribute("aria-pressed")) !== want) await trigger();
      await expect(sound).toHaveAttribute("aria-pressed", want, { timeout: 1500 });
    }).toPass({ timeout: 20_000 });
  }

  test("button toggles aria-pressed (on by default)", async ({ page }) => {
    await startGame(page);
    const sound = page.getByRole("button", { name: "Sound", exact: true });
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await toggleTo(page, "false", () => sound.click());
    await toggleTo(page, "true", () => sound.click());
  });

  test("N key toggles sound", async ({ page }, testInfo) => {
    test.skip(isTouchProject(testInfo), "keyboard shortcut");
    await startGame(page);
    const sound = page.getByRole("button", { name: "Sound", exact: true });
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await toggleTo(page, "false", () => page.keyboard.press("KeyN"));
    await toggleTo(page, "true", () => page.keyboard.press("KeyN"));
  });
});

test.describe("mini-games", () => {
  test.beforeEach(({}, testInfo) => {
    test.setTimeout(testInfo.timeout * 2);
  });

  // Assertions stay loose: the race rules are still changing (laps, route, checkpoints).
  test("race: panel opens and Start race shows the Lap/Place/Time HUD", async ({ page }) => {
    await startGame(page);
    await jumpViaMenu(page, "Race track");
    const p = panel(page);
    await expect(p.locator("#panel-title")).toHaveText("Race track");
    await p.getByRole("button", { name: "Start race" }).click();
    await expect(p).toBeHidden();
    for (const label of ["Lap", "Place", "Time"]) {
      await expect(page.getByText(label, { exact: true }), label).toBeVisible({ timeout: 30_000 });
    }
  });

  test("gallery: panel opens and Start round shows the Score/Combo/Time HUD", async ({ page }) => {
    await startGame(page);
    await jumpViaMenu(page, "Shooting gallery");
    const p = panel(page);
    await expect(p.locator("#panel-title")).toHaveText("Shooting gallery");
    await p.getByRole("button", { name: "Start round" }).click();
    await expect(p).toBeHidden();
    for (const label of ["Score", "Combo", "Time"]) {
      await expect(page.getByText(label, { exact: true }), label).toBeVisible({ timeout: 30_000 });
    }
  });
});

test.describe("privacy", () => {
  test("the phone number is not in the visible page text", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Start driving" })).toBeVisible();
    expect(await page.locator("body").innerText()).not.toContain("974");
    await startGame(page);
    for (const label of ["Contact", "Call centre"]) {
      await jumpViaMenu(page, label);
      expect(await page.locator("body").innerText(), label).not.toContain("974");
      await page.keyboard.press("Escape");
      await expect(panel(page)).toBeHidden();
    }
  });
});
