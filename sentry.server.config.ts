import * as Sentry from "@sentry/nextjs";
import { SENTRY_BASE_OPTIONS } from "@/lib/sentryScrub";

// Server (Node) errors. Stays off until SENTRY_DSN or NEXT_PUBLIC_SENTRY_DSN is set.
const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
  ...SENTRY_BASE_OPTIONS,
});
