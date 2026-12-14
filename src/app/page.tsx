import type { Metadata } from "next";
import Portfolio from "@/components/Portfolio";
import IntroDetails from "@/components/IntroDetails";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  // Set here, not in the layout, so other routes never inherit "/" as their canonical.
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <JsonLd />
      {/* The intro card fades in with JS. Without JS, show it straight away. */}
      <noscript>
        <style>{"[data-intro-card]{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <Portfolio intro={<IntroDetails />} />
    </>
  );
}
