import { site } from "@/content/site";
import type { Checkpoint } from "./layout";

/** What the HUD shows when the player passes a checkpoint: a title and one line of real content. */
export function checkpointCard(c: Checkpoint): { title: string; line: string } {
  const i = c.index ?? 0;
  switch (c.section) {
    case "about":
      return { title: "About", line: `${site.displayName}, ${site.role} in ${site.location}` };
    case "skills":
      return { title: "Skills", line: site.skills.map((g) => `${g.group}: ${g.items.join(", ")}`).join("  ·  ") };
    case "experience": {
      const job = site.experience[i];
      return { title: `Experience: ${job.company}`, line: `${job.role}  ·  ${job.period}` };
    }
    case "projects": {
      const p = site.projects[i];
      return { title: `Project: ${p.name}`, line: p.blurb };
    }
    case "research": {
      const r = site.research[0];
      return { title: "Research", line: `${r.shortTitle} (${r.year}), ${r.venue.split(",")[0]}` };
    }
    case "contact":
      return { title: "Contact", line: `${site.contact.heading}: ${site.email}` };
    case "call":
      return { title: "Call centre", line: "Chat with me on WhatsApp" };
    default:
      return { title: c.label, line: "" };
  }
}
