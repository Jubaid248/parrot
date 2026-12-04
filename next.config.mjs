import { withSentryConfig } from "@sentry/nextjs/config";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next.js 14 only runs instrumentation.ts (Sentry's server setup) with this flag
  experimental: { instrumentationHook: true },
};

export default withSentryConfig(nextConfig, {
  // Source maps upload only when these are set in Vercel; otherwise the build skips it
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  silent: !process.env.CI,
  telemetry: false,
});
