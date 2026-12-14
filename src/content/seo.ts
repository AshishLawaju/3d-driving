import { site } from "./site";

/**
 * Search-engine facing copy and helpers. Wording lives here so the page
 * text, meta tags and structured data stay in step.
 */

export const siteUrl = "https://ashishlawaju.com.np";

/** Default <title>. Kept near 60 characters so Google shows it whole. */
export const seoTitle = `${site.displayName} | Software Engineer & Web Developer, Bhaktapur`;

export const seoDescription =
  `${site.displayName}: software engineer & web developer in Bhaktapur, Nepal. ` +
  "Web, backend and mobile apps for clients in Kathmandu, Lalitpur and worldwide.";

/** One visible sentence for the intro card. */
export const introSummary =
  "Software engineer and web developer based in Bhaktapur, Nepal. I build websites, web apps and mobile apps " +
  "for clients here in Nepal and for teams around the world.";

export const areaServed = ["Bhaktapur", "Kathmandu", "Lalitpur"];

/** Profile links that are filled in (template placeholders are skipped). */
export function realProfileLinks(): string[] {
  return Object.values(site.links).filter(
    (url) => url && !url.includes("your-username") && !url.includes("example.com"),
  );
}
