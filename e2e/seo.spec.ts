import { expect, test } from "@playwright/test";

// Request-level checks: no browser rendering needed, so these are fast.
test.describe("seo", () => {
  test("home page has JSON-LD, canonical, og tags and an H1", async ({ request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    const html = await res.text();

    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(blocks.length).toBeGreaterThan(0);
    const types = blocks.flatMap((b) => b["@graph"] ?? [b]).map((n: { "@type": string }) => n["@type"]);
    for (const t of ["Person", "WebSite", "ScholarlyArticle"]) expect(types).toContain(t);

    expect(html).toMatch(/<link rel="canonical" href="https:\/\/[^"]+"/);
    expect(html).toMatch(/<meta property="og:title" content="Er\. Ashish Lawaju \|/);
    expect(html).toMatch(/<meta property="og:description"/);
    expect(html).toMatch(/<h1[^>]*>[^<]*Er\. Ashish Lawaju/);
    expect(html).toMatch(/<title>Er\. Ashish Lawaju \| Software Engineer &amp; Web Developer, Bhaktapur/);
  });

  test("robots.txt allows crawling and points at the sitemap", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toMatch(/User-Agent: \*/i);
    expect(text).toMatch(/Allow: \//i);
    expect(text).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/i);
  });

  test("sitemap.xml lists the home page", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain("<urlset");
    expect(text).toMatch(/<loc>https?:\/\/[^<]+<\/loc>/);
  });

  for (const [path, type] of [
    ["/favicon.ico", /icon/],
    ["/icon.svg", /svg/],
    ["/apple-icon.png", /png/],
  ] as const) {
    test(`${path} returns 200`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toMatch(type);
    });
  }
});
