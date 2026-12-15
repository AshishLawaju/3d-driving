import { inflateSync } from "node:zlib";
import { expect, test as base, type Locator, type Page, type TestInfo } from "@playwright/test";

/**
 * Console noise that comes from running WebGL on SwiftShader (software GPU)
 * rather than from the app. Anything matching is recorded as "filtered" in the
 * test attachments instead of failing the test.
 */
export const BENIGN_CONSOLE = [
  /GPU stall due to ReadPixels/i,
  /\[\.WebGL-[^\]]*\]/i, // generic Chromium WebGL driver chatter
  /Automatic fallback to software WebGL has been deprecated/i,
  /swiftshader/i,
  /WebGL: too many errors/i,
];

type Collected = { errors: string[]; filtered: string[] };

export const test = base.extend<{ consoleGuard: Collected }>({
  consoleGuard: [
    async ({ page }, use, testInfo: TestInfo) => {
      const c: Collected = { errors: [], filtered: [] };
      page.on("console", (msg) => {
        const type = msg.type();
        if (type !== "error" && type !== "warning") return;
        const text = `[${type}] ${msg.text()}`;
        if (BENIGN_CONSOLE.some((re) => re.test(text))) c.filtered.push(text);
        else if (type === "error") c.errors.push(text);
        else c.filtered.push(text); // warnings are reported, not failed
      });
      page.on("pageerror", (err) => c.errors.push(`[pageerror] ${err.message}`));
      await use(c);
      if (c.filtered.length) {
        await testInfo.attach("filtered-console.txt", { body: c.filtered.join("\n") });
      }
      expect(c.errors, "console errors / uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const isTouchProject = (testInfo: TestInfo) => !!testInfo.project.use.hasTouch;

/** Load `/`, wait for the intro, and press Start. Resolves when the HUD is up. */
export async function startGame(page: Page, url = "/") {
  await page.goto(url);
  const start = page.getByRole("button", { name: "Start driving" });
  await expect(start).toBeVisible();
  await start.click();
  await expect(start).toBeHidden();
  await expect(stopsButton(page)).toBeVisible();
  await waitForScene(page);
}

export const stopsButton = (page: Page) => page.getByRole("button", { name: /^Stops/ });
export const stopMenu = (page: Page) => page.getByRole("dialog", { name: /Jump to a stop/i });
export const panel = (page: Page) => page.locator('[role="dialog"][aria-labelledby="panel-title"]');

/** Wait until the WebGL canvas exists and has drawn something non-uniform. */
export async function waitForScene(page: Page) {
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(async () => (await imageStats(page, await shot(canvas))).distinctColours, {
      timeout: 30_000,
      intervals: [500, 1000],
    })
    .toBeGreaterThan(20);
}

export const shot = (l: Locator) => l.screenshot({ scale: "css", animations: "allow" });

type Img = { width: number; height: number; data: Uint8Array };

/** Minimal PNG decoder (8-bit RGB/RGBA, non-interlaced: what Chromium screenshots produce). */
export function decodePng(buf: Buffer): Img {
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const chunk = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      if (chunk[8] !== 8 || chunk[12] !== 0) throw new Error("decodePng: unsupported PNG");
      colorType = chunk[9];
    } else if (type === "IDAT") idat.push(chunk);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!bpp) throw new Error(`decodePng: colour type ${colorType} unsupported`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      out[o] = cur[x * bpp];
      out[o + 1] = cur[x * bpp + 1];
      out[o + 2] = cur[x * bpp + 2];
      out[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    prev = cur;
  }
  return { width, height, data: out };
}

/** A few colour statistics of a PNG screenshot. */
export async function imageStats(_page: Page, png: Buffer) {
  const { width, height, data } = decodePng(png);
  const seen = new Set<number>();
  for (let i = 0; i < data.length; i += 4 * 7) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
  return { width, height, distinctColours: seen.size };
}

/** Fraction (0..1) of pixels whose RGB differs by more than `tol` between two PNGs. */
export async function diffRatio(_page: Page, a: Buffer, b: Buffer, tol = 12) {
  const A = decodePng(a);
  const B = decodePng(b);
  if (A.width !== B.width || A.height !== B.height) return 1;
  let diff = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d =
      Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
    if (d > tol) diff++;
  }
  return diff / (A.width * A.height);
}

/** Bounding boxes of the visible HUD pieces (the header itself is a full-width, click-through strip). */
export async function hudBoxes(page: Page) {
  const kids = page.locator("header").first().locator(":scope > *");
  const n = await kids.count();
  const boxes = [];
  for (let i = 0; i < n; i++) {
    const b = await kids.nth(i).boundingBox();
    if (b) boxes.push(b);
  }
  return boxes;
}

/** Wait for an element's box to stop moving (enter animations). */
export async function settledBox(target: Locator) {
  let prev = JSON.stringify(await target.boundingBox());
  for (let i = 0; i < 30; i++) {
    await target.page().waitForTimeout(150);
    const cur = JSON.stringify(await target.boundingBox());
    if (cur === prev) break;
    prev = cur;
  }
  return (await target.boundingBox())!;
}

/**
 * Let the scene settle (car drops onto the ground, camera lerps, shadows refresh)
 * until three consecutive frames ~600ms apart match. A single match is not enough:
 * under software rendering a stalled frame loop can look "still" for a moment, and
 * the scene's adaptive-DPR PerformanceMonitor re-renders the whole frame at a new
 * resolution several times during the first ~10s.
 */
export async function waitForStill(page: Page, target: Locator, maxMs = 40_000) {
  const end = Date.now() + maxMs;
  let prev = await shot(target);
  let stable = 0;
  while (Date.now() < end) {
    await page.waitForTimeout(600);
    const cur = await shot(target);
    stable = (await diffRatio(page, prev, cur)) < 0.002 ? stable + 1 : 0;
    prev = cur;
    if (stable >= 3) break;
  }
  return prev;
}

/** Open the stops menu, pick a stop by label, and wait for its panel. */
export async function jumpViaMenu(page: Page, label: string) {
  await stopsButton(page).click();
  const menu = stopMenu(page);
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: new RegExp(`^${escapeRe(label)}`) }).click();
  await expect(menu).toBeHidden();
  await expect(panel(page)).toBeVisible();
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Box = { x: number; y: number; width: number; height: number };
export const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * Real touch (CDP touch events): press the middle of an element, slide by
 * (dx, dy) if given, and keep holding for `ms`.
 */
export async function holdTouch(page: Page, target: Locator, ms: number, dx = 0, dy = 0) {
  const box = await target.boundingBox();
  if (!box) throw new Error("holdTouch: element has no bounding box");
  await dragTouch(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, dx, dy, ms);
}

/** Real touch drag from a point by (dx, dy), then hold for `ms` before lifting. */
export async function dragTouch(page: Page, from: { x: number; y: number }, dx: number, dy: number, ms = 0) {
  const cdp = await page.context().newCDPSession(page);
  const at = (k: number) => [{ x: from.x + dx * k, y: from.y + dy * k, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  if (dx || dy)
    for (let i = 1; i <= 5; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i / 5) });
  await page.waitForTimeout(ms);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}
