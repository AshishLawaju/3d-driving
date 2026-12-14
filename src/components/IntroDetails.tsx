import { site } from "@/content/site";
import { introSummary } from "@/content/seo";

/**
 * Plain text shown on the intro card under the Start button. Server-rendered,
 * so the home page's first HTML says who Ashish is, what he does and where,
 * before the 3D scene loads.
 */
export default function IntroDetails() {
  const paper = site.research[0];
  return (
    <div className="mt-6 space-y-4 border-t border-ink/10 pt-5 text-sm text-ink/80 short:mt-3 short:pt-3">
      <p>{introSummary}</p>
      <section aria-labelledby="intro-skills">
        <h2 id="intro-skills" className="font-semibold tracking-[0.15em] text-terracotta-dark uppercase">
          What I do
        </h2>
        <ul className="mt-1.5 flex flex-wrap justify-center gap-1.5">
          {site.skills.map((g) => (
            <li key={g.group} className="rounded-full bg-cream/90 px-3 py-1 font-medium text-ink ring-1 ring-ink/10">
              {g.group === "Marketing" ? g.items.join(", ") : `${g.group}: ${g.items.join(", ")}`}
            </li>
          ))}
        </ul>
      </section>
      {paper && (
        <section aria-labelledby="intro-research">
          <h2 id="intro-research" className="font-semibold tracking-[0.15em] text-terracotta-dark uppercase">
            Research
          </h2>
          <p className="mt-1.5">
            <a
              href={paper.doi ? `https://doi.org/${paper.doi}` : paper.links[0]?.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-teal underline underline-offset-4 hover:text-terracotta-dark"
            >
              {paper.shortTitle}
            </a>
            {" "}({paper.year}). {paper.summary}
          </p>
        </section>
      )}
    </div>
  );
}
