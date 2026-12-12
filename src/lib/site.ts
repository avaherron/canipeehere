/**
 * The site's public address, for links that must be absolute (sitemap, robots).
 * On Vercel production it's the project's production domain; elsewhere the
 * canipeehere.com default.
 */
export const SITE_ORIGIN = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "https://canipeehere.com";
