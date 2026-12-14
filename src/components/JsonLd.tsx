import { site } from "@/content/site";
import { areaServed, realProfileLinks, seoDescription, siteUrl } from "@/content/seo";

/** Structured data for the home page (Person, WebSite, ScholarlyArticle). Server-rendered. */
export default function JsonLd() {
  const personId = `${siteUrl}/#person`;
  const websiteId = `${siteUrl}/#website`;
  const sameAs = realProfileLinks();

  const person = {
    "@type": "Person",
    "@id": personId,
    name: site.name,
    honorificPrefix: site.honorific,
    givenName: "Ashish",
    familyName: "Lawaju",
    url: siteUrl,
    jobTitle: site.role,
    description: seoDescription,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Bhaktapur",
      addressRegion: "Bagmati",
      addressCountry: "NP",
    },
    // The three valley cities for local searches, plus remote work anywhere.
    areaServed: [...areaServed.map((name) => ({ "@type": "City", name })), "Worldwide"],
    knowsAbout: [
      "Software engineering",
      "Web development",
      "Frontend development",
      "Backend development",
      "Mobile app development",
      "React",
      "Next.js",
      "Node.js",
      "Django REST Framework",
      "Flutter",
      "Digital marketing",
      "Natural language processing",
    ],
    ...(sameAs.length ? { sameAs } : {}),
  };

  const website = {
    "@type": "WebSite",
    "@id": websiteId,
    url: siteUrl,
    name: site.displayName,
    description: seoDescription,
    inLanguage: "en",
    author: { "@id": personId },
    publisher: { "@id": personId },
  };

  const articles = site.research.map((paper) => {
    const doiUrl = paper.doi ? `https://doi.org/${paper.doi}` : undefined;
    return {
      "@type": "ScholarlyArticle",
      headline: paper.shortTitle,
      name: paper.title,
      abstract: paper.summary,
      datePublished: String(paper.year),
      inLanguage: "en",
      author: paper.authors.map((name) =>
        name === site.name ? { "@id": personId } : { "@type": "Person", name },
      ),
      publisher: { "@type": "Organization", name: "IEEE" },
      isPartOf: { "@type": "CreativeWork", name: `Proceedings of the ${paper.venue}` },
      ...(doiUrl
        ? {
            url: doiUrl,
            identifier: { "@type": "PropertyValue", propertyID: "DOI", value: paper.doi },
          }
        : {}),
      sameAs: paper.links.map((l) => l.url),
    };
  });

  const graph = {
    "@context": "https://schema.org",
    "@graph": [person, website, ...articles],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }}
    />
  );
}
