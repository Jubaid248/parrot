import type { MetadataRoute } from "next";
import { IELTS_TEST_LIST } from "@/lib/config/ieltsTestList";
import { SITE_URL } from "@/lib/site";

// Only pages a signed-out visitor can actually read.
const PUBLIC_PATHS = ["/", "/mock-interview", "/ielts", "/try", "/pricing", "/creators", "/privacy", "/terms", ...IELTS_TEST_LIST.map((t) => `/ielts/${t.number}`)];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PUBLIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.5,
  }));
}
