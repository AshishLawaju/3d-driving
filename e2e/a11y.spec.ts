import type { Page } from "@playwright/test";
import { expect, jumpViaMenu, startGame, stopsButton, test } from "./helpers";

/**
 * Lightweight accessibility sanity checks (no axe dependency):
 * every visible interactive element has an accessible name, images have alt,
 * ids are unique, and the document has a lang + exactly one h1.
 */
async function audit(page: Page) {
  return page.evaluate(() => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
    };
    const textOf = (el: Element): string => {
      let out = "";
      el.childNodes.forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) out += n.textContent;
        else if (n instanceof Element && getComputedStyle(n).display !== "none" && n.getAttribute("aria-hidden") !== "true")
          out += n.getAttribute("aria-label") ?? (n instanceof HTMLImageElement ? n.alt : textOf(n));
      });
      return out;
    };
    const nameOf = (el: Element) => {
      const lb = el.getAttribute("aria-labelledby");
      if (lb)
        return lb
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
          .trim();
      return (el.getAttribute("aria-label") ?? textOf(el) ?? el.getAttribute("title") ?? "").trim();
    };
    const describe = (el: Element) => el.outerHTML.slice(0, 120);

    const unnamed = [...document.querySelectorAll('button, a[href], [role="button"], [role="dialog"], input, select, textarea')]
      .filter(visible)
      .filter((el) => !nameOf(el))
      .map(describe);
    const imgsNoAlt = [...document.querySelectorAll("img:not([alt])")].map(describe);
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    const dupIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    return {
      unnamed,
      imgsNoAlt,
      dupIds,
      lang: document.documentElement.lang,
      h1: document.querySelectorAll("h1").length,
    };
  });
}

test.describe("a11y sanity", () => {
  test("intro", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Start driving" })).toBeVisible();
    const a = await audit(page);
    expect(a.unnamed).toEqual([]);
    expect(a.imgsNoAlt).toEqual([]);
    expect(a.dupIds).toEqual([]);
    expect(a.lang).not.toBe("");
    expect(a.h1).toBe(1);
  });

  test("game HUD, menu and panel", async ({ page }) => {
    await startGame(page);
    expect((await audit(page)).unnamed).toEqual([]);
    await stopsButton(page).click();
    expect((await audit(page)).unnamed).toEqual([]);
    await page.keyboard.press("Escape");
    await jumpViaMenu(page, "Skills");
    const a = await audit(page);
    expect(a.unnamed).toEqual([]);
    expect(a.dupIds).toEqual([]);
  });

  // Simple reading page is parked until the next stage (src/app/_simple).
  test.skip("/simple", async ({ page }) => {
    await page.goto("/simple");
    const a = await audit(page);
    expect(a.unnamed).toEqual([]);
    expect(a.imgsNoAlt).toEqual([]);
    expect(a.dupIds).toEqual([]);
    expect(a.lang).not.toBe("");
    expect(a.h1).toBe(1);
  });

  test("menu focuses the first stop and Enter activates it", async ({ page }, testInfo) => {
    test.skip(!!testInfo.project.use.hasTouch, "keyboard");
    await startGame(page);
    await stopsButton(page).click();
    // First stop gets focus when the menu opens.
    await expect(page.getByRole("dialog", { name: /Jump to a stop/ }).getByRole("button", { name: /^About/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#panel-title")).toHaveText("About");
  });
});
