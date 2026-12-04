"use client";

import { Analytics } from "@vercel/analytics/next";

// Session ids in URLs are replaced so page views group by page type, not by person
const ID_PATHS = /^(\/(?:interview|report|s))\/[^/?#]+/;

export default function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = new URL(event.url);
        url.pathname = url.pathname.replace(ID_PATHS, "$1/[id]");
        url.search = "";
        return { ...event, url: url.toString() };
      }}
    />
  );
}
