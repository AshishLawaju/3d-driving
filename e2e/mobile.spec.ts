import type { Page } from "@playwright/test";
import {
  diffRatio,
  dragTouch,
  expect,
  holdTouch,
  hudBoxes,
  settledBox,
  isTouchProject,
  jumpViaMenu,
  overlaps,
  panel,
  shot,
  startGame,
  stopMenu,
  stopsButton,
  test,
  waitForStill,
} from "./helpers";

const TOUCH_LABELS = ["Get out", "Drive joystick", "Brake", "Reset car"];
// On foot, Brake becomes Jump and a Shoot button appears.
const FOOT_LABELS = ["Get in", "Walk joystick", "Jump", "Shoot", "Reset car"];

/** A touch control by its label: the joystick is not a button. */
const control = (page: Page, label: string) =>
  page.getByRole(label.endsWith("joystick") ? "img" : "button", { name: label, exact: true });

type View = { yaw: number; pitch: number; person?: number[] };
const view = (page: Page) => page.evaluate(() => (window as unknown as { __view: View }).__view);
const carSpeed = (page: Page) => page.evaluate(() => (window as unknown as { __car: { speed: number } }).__car.speed);

/** Start with telemetry on, and wait until the scene is really producing frames. */
async function startWithTelemetry(page: Page) {
  await startGame(page, "/?perf");
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        // 15 quick frames in a row: shaders are compiled and the loop is steady.
        let streak = 0;
        let last = performance.now();
        const tick = (now: number) => {
          streak = now - last < 300 ? streak + 1 : 0;
          last = now;
          if (streak >= 15) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.waitForTimeout(3000);
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    offenders: [...document.querySelectorAll("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`),
  }));
}

test.describe("mobile / touch", () => {
  // Freeze the bobbing stop markers so screenshot diffs only reflect car/camera motion.
  test.use({ reducedMotion: "reduce" });
  test.beforeEach(({}, testInfo) => {
    test.skip(!isTouchProject(testInfo), "touch-only checks");
    test.setTimeout(120_000);
  });

  test("coarse pointer is detected", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await expect(page.getByText("Drive with the joystick, drag the world to look around, and tap a stop to open it.")).toBeVisible();
  });

  test("touch controls are visible and at least 44x44", async ({ page }) => {
    await startGame(page);
    for (const label of TOUCH_LABELS) {
      const btn = control(page, label);
      await expect(btn, label).toBeVisible();
      await expect(btn, label).toBeInViewport({ ratio: 1 });
      const box = (await btn.boundingBox())!;
      expect.soft(box.width, `${label} width`).toBeGreaterThanOrEqual(44);
      expect.soft(box.height, `${label} height`).toBeGreaterThanOrEqual(44);
    }
    // No two touch controls overlap each other.
    const boxes = await Promise.all(
      TOUCH_LABELS.map(async (l) => (await control(page, l).boundingBox())!),
    );
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++)
        expect.soft(overlaps(boxes[i], boxes[j]), `${TOUCH_LABELS[i]} vs ${TOUCH_LABELS[j]}`).toBe(false);
  });

  test("touch controls do not overlap the HUD", async ({ page }) => {
    await startGame(page);
    const hud = await hudBoxes(page);
    expect(hud.length).toBeGreaterThan(0);
    for (const label of TOUCH_LABELS) {
      const b = (await control(page, label).boundingBox())!;
      for (const h of hud) expect.soft(overlaps(h, b), `${label} vs HUD`).toBe(false);
    }
  });

  test("no horizontal overflow on / (intro and game)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Start driving" })).toBeVisible();
    let o = await horizontalOverflow(page);
    expect(o.scrollWidth, JSON.stringify(o.offenders)).toBeLessThanOrEqual(o.clientWidth);
    await page.getByRole("button", { name: "Start driving" }).click();
    await expect(stopsButton(page)).toBeVisible();
    o = await horizontalOverflow(page);
    expect(o.scrollWidth, JSON.stringify(o.offenders)).toBeLessThanOrEqual(o.clientWidth);
  });

  // Simple reading page is parked until the next stage (src/app/_simple).
  test.skip("no horizontal overflow on /simple", async ({ page }) => {
    await page.goto("/simple");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const o = await horizontalOverflow(page);
    expect(o.scrollWidth, JSON.stringify(o.offenders)).toBeLessThanOrEqual(o.clientWidth);
  });

  test("intro fits the viewport (Start button reachable without scrolling)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Start driving" })).toBeInViewport({ ratio: 1 });
    // Simple-page link parked until the next stage.
    // await expect(page.getByRole("link", { name: /Open the simple page/ })).toBeInViewport({ ratio: 1 });
  });

  test("stops menu fits the viewport and scrolls to the last stop", async ({ page }) => {
    await startGame(page);
    await stopsButton(page).click();
    const menu = stopMenu(page);
    await expect(menu).toBeVisible();
    const vp = page.viewportSize()!;
    // Poll: the sheet slides up from y+40, which can take a while on software rendering.
    await expect
      .poll(async () => {
        const b = (await menu.boundingBox())!;
        return b.y + b.height <= vp.height + 1 && b.y >= 0;
      }, { timeout: 10_000 })
      .toBe(true);
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    const last = menu.getByRole("button", { name: /^Shooting gallery/ });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await last.tap();
    await expect(panel(page).locator("#panel-title")).toHaveText("Shooting gallery");
  });

  test("panel fits the viewport and Close is reachable", async ({ page }) => {
    await startGame(page);
    await jumpViaMenu(page, "About");
    const p = panel(page);
    // Full-width sheet on phones, 440px side sheet from the sm breakpoint (landscape).
    const vp = page.viewportSize()!;
    // Poll: the sheet slides in from x=100%.
    await expect
      .poll(async () => {
        const b = (await p.boundingBox())!;
        return b.x + b.width <= vp.width + 1;
      }, { timeout: 10_000 })
      .toBe(true);
    const box = (await p.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeGreaterThanOrEqual(vp.width - 1); // anchored right, fully on screen
    expect(box.width).toBeGreaterThanOrEqual(Math.min(vp.width, 320));
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
    expect(box.height).toBeLessThanOrEqual(vp.height + 1);
    const close = p.getByRole("button", { name: /^Close/ });
    await expect(close).toBeInViewport({ ratio: 1 });
    const cb = (await close.boundingBox())!;
    expect(cb.height).toBeGreaterThanOrEqual(44);
    // Touch controls are hidden while a panel is open.
    await expect(control(page, "Drive joystick")).toHaveCount(0);
    await close.tap();
    await expect(p).toBeHidden();
  });

  test("stop prompt does not overlap touch controls or the HUD", async ({ page }) => {
    await startGame(page);
    for (const label of ["About", "Contact", "Skills"]) {
      await jumpViaMenu(page, label);
      await panel(page).getByRole("button", { name: /^Close/ }).tap();
      await expect(panel(page)).toBeHidden();
      const prompt = page.getByRole("button", { name: new RegExp(`${label}[\\s\\S]*Tap to open`) });
      await expect(prompt).toBeVisible();
      await expect(prompt).toContainText("Tap to open");
      const pb = await settledBox(prompt);
      for (const l of TOUCH_LABELS) {
        const b = (await control(page, l).boundingBox())!;
        expect.soft(overlaps(pb, b), `prompt (${label}) vs ${l}`).toBe(false);
      }
      for (const h of await hudBoxes(page)) expect.soft(overlaps(pb, h), `prompt (${label}) vs HUD`).toBe(false);
      await expect(prompt).toBeInViewport({ ratio: 1 });
    }
    // Tapping the prompt opens the panel.
    await page.getByRole("button", { name: /Tap to open/ }).tap();
    await expect(panel(page).locator("#panel-title")).toHaveText("Skills");
  });

  test("Get out / Get in switches to on-foot controls and back", async ({ page }) => {
    await startGame(page);
    const getOut = page.getByRole("button", { name: "Get out", exact: true });
    await expect(getOut).toBeVisible();
    expect((await getOut.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await getOut.tap();

    for (const label of FOOT_LABELS) {
      const btn = control(page, label);
      await expect(btn, label).toBeVisible();
      await expect(btn, label).toBeInViewport({ ratio: 1 });
      const box = (await btn.boundingBox())!;
      expect.soft(box.width, `${label} width`).toBeGreaterThanOrEqual(44);
      expect.soft(box.height, `${label} height`).toBeGreaterThanOrEqual(44);
    }
    await expect(control(page, "Drive joystick")).toHaveCount(0);
    const prompt = page.getByRole("button", { name: /Tap to get in the car/ });
    await expect(prompt).toBeVisible();
    // The floating "get in" prompt must not cover any control.
    const pb = await settledBox(prompt);
    for (const l of FOOT_LABELS) {
      const b = (await control(page, l).boundingBox())!;
      expect.soft(overlaps(pb, b), `get-in prompt vs ${l}`).toBe(false);
    }

    await page.getByRole("button", { name: "Get in", exact: true }).tap();
    await expect(control(page, "Drive joystick")).toBeVisible();
    await expect(prompt).toBeHidden();
  });

  test("walking away hides Get in; Reset car returns to the car", async ({ page }) => {
    test.setTimeout(120_000);
    await startGame(page);
    await page.getByRole("button", { name: "Get out", exact: true }).tap();
    const getIn = page.getByRole("button", { name: "Get in", exact: true });
    await expect(getIn).toBeVisible();
    await holdTouch(page, control(page, "Walk joystick"), 2500, 0, -60);
    await expect(getIn).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Tap to get in the car/ })).toBeHidden();
    await page.getByRole("button", { name: "Reset car" }).tap();
    await expect(control(page, "Drive joystick")).toBeVisible();
    await expect(page.getByRole("button", { name: "Get out", exact: true })).toBeVisible();
  });

  test("pushing the joystick up (real touch) moves the car", async ({ page }) => {
    await startGame(page);
    const canvas = page.locator("canvas").first();
    const before = await waitForStill(page, canvas);
    await page.waitForTimeout(500);
    const idleDiff = await diffRatio(page, before, await shot(canvas));
    expect(idleDiff, "idle frames should match").toBeLessThan(0.01);
    await holdTouch(page, control(page, "Drive joystick"), 1500, 0, -60);
    const after = await shot(canvas);
    expect(await diffRatio(page, before, after)).toBeGreaterThan(Math.max(0.02, idleDiff * 5));
    // The car must stop accelerating after the finger lifts (no stuck input):
    // once it coasts to a halt the view stops changing.
    const settled = await waitForStill(page, canvas, 12_000);
    await page.waitForTimeout(600);
    expect(await diffRatio(page, settled, await shot(canvas))).toBeLessThan(0.01);
  });

  test("Reset car button returns to the start view", async ({ page }) => {
    test.setTimeout(180_000);
    await startGame(page);
    const canvas = page.locator("canvas").first();
    const start = await waitForStill(page, canvas);
    await holdTouch(page, control(page, "Drive joystick"), 1500, 0, -60);
    const moved = await shot(canvas);
    const movedDiff = await diffRatio(page, start, moved);
    expect(movedDiff).toBeGreaterThan(0.02);
    await page.getByRole("button", { name: "Reset car" }).tap();
    const reset = await waitForStill(page, canvas);
    // Relative check: an adaptive-DPR step can shift a few % of pixels on its own.
    expect(await diffRatio(page, start, reset)).toBeLessThan(Math.max(0.08, movedDiff * 0.5));
  });

  test("joystick: up drives, down reverses, sideways steers, release stops", async ({ page }) => {
    await startWithTelemetry(page);
    const joy = control(page, "Drive joystick");
    const during = async (dx: number, dy: number) => {
      const hold = holdTouch(page, joy, 2500, dx, dy);
      await page.waitForTimeout(2000);
      const speed = await carSpeed(page);
      await hold;
      return speed;
    };
    expect(await during(0, -60)).toBeGreaterThan(0.5);
    await expect.poll(() => carSpeed(page), { timeout: 20_000 }).toBe(0);
    expect(await during(0, 60)).toBeLessThan(-0.3);
    await expect.poll(() => carSpeed(page), { timeout: 20_000 }).toBe(0);
    // Sideways still drives, and the camera follows the car round to the right.
    const before = (await view(page)).yaw;
    expect(await during(60, 0)).toBeGreaterThan(0.5);
    await page.waitForTimeout(1500);
    expect((await view(page)).yaw).toBeLessThan(before - 0.05);
  });

  test("dragging the world turns the view, driving and on foot", async ({ page }) => {
    await startWithTelemetry(page);
    const vp = page.viewportSize()!;
    const mid = { x: vp.width / 2, y: vp.height * 0.5 };
    const a = await view(page);
    // Held still at the end of the drag: the view must not swing back.
    const drag = dragTouch(page, mid, 100, -60, 2500);
    await page.waitForTimeout(2200);
    const b = await view(page);
    expect(b.yaw).toBeCloseTo(a.yaw - 0.55, 1);
    expect(b.pitch).toBeCloseTo(a.pitch - 0.33, 1);
    await drag;
    // Let go: it eases back behind the car.
    await expect.poll(async () => Math.abs((await view(page)).yaw - a.yaw), { timeout: 20_000 }).toBeLessThan(0.1);

    await control(page, "Get out").tap();
    await expect(control(page, "Walk joystick")).toBeVisible();
    await page.waitForTimeout(1500);
    const c = await view(page);
    await dragTouch(page, mid, -100, 0);
    const d = await view(page);
    expect(d.yaw).toBeCloseTo(c.yaw + 0.55, 1);
    // Walking goes where the view points.
    await page.waitForTimeout(1500);
    const from = (await view(page)).person!;
    await holdTouch(page, control(page, "Walk joystick"), 2500, 0, -60);
    const to = (await view(page)).person!;
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
    const len = Math.hypot(dx, dz);
    expect(len).toBeGreaterThan(0.5);
    expect((dx * -Math.sin(d.yaw) + dz * -Math.cos(d.yaw)) / len).toBeGreaterThan(0.95);
  });

  test("two thumbs: look while driving, and lifting one leaves the other", async ({ page }) => {
    await startWithTelemetry(page);
    const box = (await control(page, "Drive joystick").boundingBox())!;
    const j = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    const vp = page.viewportSize()!;
    const l = { x: vp.width * 0.6, y: vp.height * 0.45, id: 2 };
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: { x: number; y: number; id: number }[]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const up = { ...j, y: j.y - 60 };
    await page.evaluate(() => {
      const w = window as unknown as { __lifted: number };
      w.__lifted = 0;
      window.addEventListener("pointerup", () => w.__lifted++, true);
    });
    const lifted = () => page.evaluate(() => (window as unknown as { __lifted: number }).__lifted);
    // The knob is only displaced while the stick is held.
    const stickPushed = () =>
      control(page, "Drive joystick").locator("span").evaluate((el) => (el as HTMLElement).style.transform !== "");
    await send("touchStart", [j]);
    await send("touchMove", [up]);
    await send("touchStart", [up, l]);
    const before = await view(page);
    await send("touchMove", [up, { ...l, x: l.x + 80 }]);
    await page.waitForTimeout(1500);
    expect((await view(page)).yaw).toBeLessThan(before.yaw - 0.3);
    expect(await carSpeed(page)).toBeGreaterThan(0.5);
    // Chromium lifts just the fingers listed here: the look one first.
    await send("touchEnd", [{ ...l, x: l.x + 80 }]);
    await page.waitForTimeout(400);
    expect(await lifted()).toBe(1);
    expect(await stickPushed()).toBe(true);
    await send("touchEnd", []);
    expect(await stickPushed()).toBe(false);
    await expect.poll(() => carSpeed(page), { timeout: 20_000 }).toBe(0);
  });
});
