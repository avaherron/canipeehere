import type { NextConfig } from "next";

/**
 * Basic security headers for every page:
 * 1. No other site may show this one inside a frame (stops click-tricks on buttons
 *    like "Delete my account").
 * 2. Browsers must trust the file types we send.
 * 3. Other sites learn at most which site a visitor came from, never the page.
 * 4. The site asks for no camera, microphone or payment access. (Location stays
 *    allowed for this site only, for a possible "near me" later.)
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
