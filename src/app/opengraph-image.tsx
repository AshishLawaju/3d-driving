import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/content/site";

export const alt = `${site.displayName}, software engineer and web developer in Bhaktapur, Nepal`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  // Same Bricolage Grotesque file the 3D signs use (satori reads WOFF, not WOFF2).
  const display = await readFile(join(process.cwd(), "public/fonts/display-700.woff"));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f4ebdd",
          padding: "72px 80px",
          fontFamily: "Bricolage",
          color: "#1e2422",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 20, height: 20, borderRadius: 10, background: "#d2693c" }} />
          <div style={{ fontSize: 30, letterSpacing: 6, color: "#a94e2a", textTransform: "uppercase" }}>
            {site.location}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 120, lineHeight: 1, letterSpacing: -2 }}>{site.displayName}</div>
          <div style={{ fontSize: 48, marginTop: 24, color: "#1f5e5b" }}>Software Engineer &amp; Web Developer</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 30, color: "#1e2422" }}>Bhaktapur, Nepal · Working worldwide</div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: "#fbf6ee",
              background: "#d2693c",
              borderRadius: 999,
              padding: "12px 28px",
            }}
          >
            ashishlawaju.com.np
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Bricolage", data: display, style: "normal", weight: 700 }],
    },
  );
}
