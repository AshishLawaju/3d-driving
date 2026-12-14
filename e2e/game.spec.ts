import { site } from "../src/content/site";
import { sectionTitles, stops } from "../src/game/layout";
import {
  diffRatio,
  expect,
  imageStats,
  isTouchProject,
  jumpViaMenu,
  panel,
  shot,
  startGame,
  stopMenu,
  stopsButton,
  test,
  waitForStill,
} from "./helpers";

test.describe("intro", () => {
  test("renders name, start button ", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/^Er\. Ashish Lawaju \| Software Engineer & Web Developer, Bhaktapur/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(site.displayName);
    await expect(page.getByRole("button", { name: "Start driving" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start driving" })).toBeFocused();
    // Simple-page link is parked until the next stage (src/app/_simple).
    // const link = page.getByRole("link", { name: /Prefer reading\? Open the simple page/ });
    // await expect(link).toBeVisible();
    // await expect(link).toHaveAttribute("href", "/simple");
    // HUD is not shown until the game starts
    await expect(stopsButton(page)).toHaveCount(0);
  });

  test("Start hides the intro and shows the HUD + a non-blank canvas", async ({ page }) => {
    await startGame(page);
    // HUD: Stops (with M keycap on desktop), Contact and a Sound toggle.
    await expect(stopsButton(page)).toContainText("Stops");
    await expect(page.getByRole("button", { name: "Contact", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sound", exact: true })).toBeVisible();
    const canvas = page.locator("canvas").first();
    const stats = await imageStats(page, await shot(canvas));
    expect(stats.width).toBeGreaterThan(100);
    expect(stats.distinctColours, "canvas should not be a single flat colour").toBeGreaterThan(20);
    // The no-WebGL fallback must not be showing.
    await expect(page.getByText(/can.t show the 3D scene/)).toHaveCount(0);
  });
});

test.describe("stops menu", () => {
  test("lists every stop from site.ts grouped by section", async ({ page }) => {
    await startGame(page);
    await stopsButton(page).click();
    const menu = stopMenu(page);
    await expect(menu).toBeVisible();
    await expect(stopsButton(page)).toHaveAttribute("aria-expanded", "true");

    // Sections with several stops (jobs, projects) get a titled group; single-stop sections share
    // untitled groups.
    for (const section of ["experience", "projects"] as const) {
      await expect(menu.getByRole("heading", { level: 3, name: new RegExp(`^${sectionTitles[section]}`) })).toBeVisible();
    }
    await expect(menu.getByRole("heading", { level: 3, name: /^About/ })).toHaveCount(0);
    // Every stop defined in layout.ts (derived from site.ts) is listed, in order.
    const buttons = menu.locator("li > button");
    await expect(buttons).toHaveCount(stops.length);
    for (const [i, stop] of stops.entries()) {
      await expect(buttons.nth(i), stop.id).toContainText(stop.label);
    }
    // Spot-check the content mapping against site.ts.
    for (const job of site.experience) await expect(menu).toContainText(job.company);
    for (const p of site.projects) await expect(menu).toContainText(p.name);
    // Research sits between Skills and Contact; the mini-games and call centre come after Contact.
    const order = stops.map((s) => s.id);
    expect(order.indexOf("research")).toBe(order.indexOf("skills") + 1);
    expect(order.indexOf("contact")).toBe(order.indexOf("research") + 1);
    for (const id of ["call", "race", "gallery"]) expect(order.indexOf(id), id).toBeGreaterThan(order.indexOf("contact"));
    for (const label of ["Call centre", "Race track", "Shooting gallery"]) await expect(menu).toContainText(label);

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("M toggles the menu", async ({ page }, testInfo) => {
    test.skip(isTouchProject(testInfo), "keyboard shortcut");
    await startGame(page);
    await page.keyboard.press("KeyM");
    await expect(stopMenu(page)).toBeVisible();
    await page.keyboard.press("KeyM");
    await expect(stopMenu(page)).toBeHidden();
  });

  for (const stop of stops) {
    test(`jump to "${stop.label}" opens the ${sectionTitles[stop.section]} panel; Escape closes it`, async ({
      page,
    }) => {
      await startGame(page);
      await jumpViaMenu(page, stop.label);
      const p = panel(page);
      await expect(p.locator("#panel-title")).toHaveText(sectionTitles[stop.section]);
      await expect(p.getByRole("button", { name: /^Close/ })).toBeVisible();
      // Mini-game panels focus their Start button instead of Close.
      if (!["race", "gallery"].includes(stop.section)) {
        await expect(p.getByRole("button", { name: /^Close/ })).toBeFocused();
      }
      if (stop.index !== undefined) {
        // The matching entry is highlighted and scrolled into view.
        await expect(p.locator(`#${stop.id}`)).toBeInViewport();
      }
      await page.keyboard.press("Escape");
      await expect(p).toBeHidden();
    });
  }

  test("Close button closes the panel and the car prompt appears", async ({ page }, testInfo) => {
    await startGame(page);
    await jumpViaMenu(page, "Contact");
    await panel(page).getByRole("button", { name: /^Close/ }).click();
    await expect(panel(page)).toBeHidden();
    // (The HUD also has a plain "Contact" button, so match the prompt's wording.)
    const prompt = page.getByRole("button", { name: /Contact[\s\S]*(Press E|Tap) to open/ });
    await expect(prompt).toBeVisible();
    await expect(prompt).toContainText(isTouchProject(testInfo) ? "Tap to open" : "Press E to open");
  });
});

test.describe("keyboard", () => {
  // Reduced motion freezes the floating stop markers, so an idle frame is truly still
  // and any change between screenshots comes from the car/camera moving.
  test.use({ reducedMotion: "reduce" });
  test.beforeEach(({}, testInfo) => {
    test.skip(isTouchProject(testInfo), "desktop keyboard tests");
    test.setTimeout(120_000);
  });

  test("holding W moves the scene; idle scene is still", async ({ page }) => {
    await startGame(page);
    const canvas = page.locator("canvas").first();
    const before = await waitForStill(page, canvas);
    // Control: without input the frame barely changes.
    await page.waitForTimeout(500);
    const idleDiff = await diffRatio(page, before, await shot(canvas));
    expect(idleDiff, "idle frames should match").toBeLessThan(0.01);

    await page.keyboard.down("KeyW");
    await page.waitForTimeout(2500);
    await page.keyboard.up("KeyW");
    const after = await shot(canvas);
    expect(await diffRatio(page, before, after), "driving should change the view").toBeGreaterThan(
      Math.max(0.02, idleDiff * 5),
    );
  });

  test("R resets the car back to the start view", async ({ page }) => {
    test.setTimeout(180_000);
    await startGame(page);
    const canvas = page.locator("canvas").first();
    const start = await waitForStill(page, canvas);
    await page.keyboard.down("KeyW");
    await page.keyboard.down("KeyA");
    await page.waitForTimeout(1200);
    await page.keyboard.up("KeyA");
    await page.keyboard.up("KeyW");
    const moved = await shot(canvas);
    const movedDiff = await diffRatio(page, start, moved);
    expect(movedDiff).toBeGreaterThan(0.05);
    await page.keyboard.press("KeyR");
    const reset = await waitForStill(page, canvas);
    expect(await diffRatio(page, start, reset)).toBeLessThan(Math.max(0.08, movedDiff * 0.5));
  });

  test("F gets out of the car, Get in appears, F gets back in", async ({ page }) => {
    test.setTimeout(240_000);
    await startGame(page);
    const canvas = page.locator("canvas").first();
    const inCar = await waitForStill(page, canvas);
    const getIn = page.getByRole("button", { name: /Get in the car/ });
    await expect(getIn).toHaveCount(0);

    await page.keyboard.press("KeyF");
    await expect(getIn).toBeVisible();
    await expect(getIn).toContainText("F");
    const onFoot = await waitForStill(page, canvas);
    expect(await diffRatio(page, inCar, onFoot), "on-foot camera differs from car camera").toBeGreaterThan(0.05);

    // Walk away: Get in disappears once out of range (~3.2 units).
    await page.keyboard.down("KeyW");
    await expect(getIn).toBeHidden({ timeout: 10_000 });
    await page.keyboard.up("KeyW");
    // F while far from the car does nothing.
    await page.keyboard.press("KeyF");
    await page.waitForTimeout(500);
    await expect(getIn).toBeHidden();
    // Walk back (S) into range and get in.
    // (Software rendering runs the sim slower than real time, hence the long timeout.)
    await page.keyboard.down("KeyS");
    await expect(getIn).toBeVisible({ timeout: 45_000 });
    await page.keyboard.up("KeyS");
    await page.keyboard.press("KeyF");
    await expect(getIn).toBeHidden();
    const back = await waitForStill(page, canvas);
    const footDiff = await diffRatio(page, inCar, onFoot);
    expect(await diffRatio(page, inCar, back), "back in the car view").toBeLessThan(Math.max(0.05, footDiff * 0.5));
  });

  test("clicking Get in the car gets back in", async ({ page }) => {
    await startGame(page);
    await page.keyboard.press("KeyF");
    const getIn = page.getByRole("button", { name: /Get in the car/ });
    await expect(getIn).toBeVisible();
    await getIn.click();
    await expect(getIn).toBeHidden();
    // Back in the car: F gets out again.
    await page.keyboard.press("KeyF");
    await expect(getIn).toBeVisible();
  });

  test("menu jump while on foot returns to the car and opens the panel", async ({ page }) => {
    await startGame(page);
    await page.keyboard.press("KeyF");
    const getIn = page.getByRole("button", { name: /Get in the car/ });
    await expect(getIn).toBeVisible();
    await jumpViaMenu(page, "Research");
    await expect(panel(page).locator("#panel-title")).toHaveText("Research");
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    // In the car again: no Get in prompt; stop prompt for Research is shown and F gets out.
    await expect(getIn).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Research[\s\S]*Press E to open/ })).toBeVisible();
    await page.keyboard.press("KeyF");
    await expect(getIn).toBeVisible();
  });

  test("R while on foot puts you back in the car", async ({ page }) => {
    await startGame(page);
    const canvas = page.locator("canvas").first();
    const start = await waitForStill(page, canvas);
    await page.keyboard.press("KeyF");
    const getIn = page.getByRole("button", { name: /Get in the car/ });
    await expect(getIn).toBeVisible();
    await page.keyboard.press("KeyR");
    await expect(getIn).toHaveCount(0);
    const reset = await waitForStill(page, canvas);
    expect(await diffRatio(page, start, reset)).toBeLessThan(0.05);
  });

  test("stop prompt and E work on foot", async ({ page }) => {
    await startGame(page);
    await jumpViaMenu(page, "Contact");
    await page.keyboard.press("Escape");
    await page.keyboard.press("KeyF");
    await expect(page.getByRole("button", { name: /Get in the car/ })).toBeVisible();
    const prompt = page.getByRole("button", { name: /Contact[\s\S]*Press E to open/ });
    await expect(prompt).toBeVisible();
    await page.keyboard.press("KeyE");
    await expect(panel(page).locator("#panel-title")).toHaveText("Contact");
  });

  test("E opens the panel when parked at a stop and closes it again", async ({ page }) => {
    await startGame(page);
    await jumpViaMenu(page, "About");
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(page.getByRole("button", { name: /About[\s\S]*Press E to open/ })).toBeVisible();

    await page.keyboard.press("KeyE");
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator("#panel-title")).toHaveText("About");
    await expect(panel(page)).toContainText(site.about.heading);
    await page.keyboard.press("KeyE");
    await expect(panel(page)).toBeHidden();
  });

  test("E does nothing when not at a stop", async ({ page }) => {
    await startGame(page);
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(400);
    await expect(panel(page)).toHaveCount(0);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("start, menu jump, panel and close all still work", async ({ page }) => {
    await startGame(page);
    await jumpViaMenu(page, site.projects[0].name);
    await expect(panel(page).locator("#panel-title")).toHaveText("Projects");
    await panel(page).getByRole("button", { name: /^Close/ }).click();
    await expect(panel(page)).toBeHidden();
  });
});
