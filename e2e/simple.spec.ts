import { site } from "../src/content/site";
import { expect, test } from "./helpers";

test.describe.skip("/simple", () => {
  test("renders every section with content from site.ts", async ({ page }) => {
    await page.goto("/simple");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(site.name);
    for (const [id, title] of [
      ["about", "About"],
      ["experience", "Experience"],
      ["projects", "Projects"],
      ["skills", "Skills"],
      ["research", "Research"],
      ["contact", "Contact"],
    ] as const) {
      const section = page.locator(`section#${id}`);
      await expect(section).toHaveCount(1);
      await expect(section.getByRole("heading", { level: 2 })).toHaveText(title);
    }
    await expect(page.locator("#about")).toContainText(site.about.heading);
    for (const job of site.experience) await expect(page.locator("#experience")).toContainText(job.company);
    for (const p of site.projects) await expect(page.locator("#projects")).toContainText(p.name);
    for (const g of site.skills)
      for (const item of g.items) await expect(page.locator("#skills")).toContainText(item);
    for (const paper of site.research) await expect(page.locator("#research")).toContainText(paper.title);
    await expect(page.locator("#contact")).toContainText(site.contact.heading);
    await expect(page.locator(`#contact a[href="mailto:${site.email}"]`).first()).toBeVisible();
  });

  test("section nav anchors jump to the section", async ({ page }) => {
    await page.goto("/simple");
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveURL(/#contact$/);
    await expect(page.locator("section#contact h2")).toBeInViewport();
  });

  test("links back to the 3D version", async ({ page }) => {
    await page.goto("/simple");
    await page.getByRole("link", { name: /Explore the 3D version/ }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("button", { name: "Start driving" })).toBeVisible();
  });

  test("HUD 'Simple page' link navigates to /simple", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Start driving" }).click();
    await page.getByRole("link", { name: /^Simple page/ }).click();
    await expect(page).toHaveURL(/\/simple$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(site.name);
  });
});
