// Public base URL for metadata, OG images, robots and sitemap.
// Set NEXT_PUBLIC_SITE_URL when a custom domain is added; no trailing slash.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://parrot2.vercel.app").replace(/\/+$/, "");

export const SITE_NAME = "Parrot";

export const SITE_DESCRIPTION =
  "Practice job interviews and IELTS Speaking out loud with Tota, an AI examiner. Get feedback on structure, fluency, vocabulary and delivery in minutes.";

// Shown on the privacy page; set NEXT_PUBLIC_CONTACT_EMAIL in Vercel to publish a support address.
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
