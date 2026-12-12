import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site";

/** /robots.txt: everything public can be indexed; sign-in, account and answer forms can't. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/sign-in", "/account", "/places/*/report", "/api/"] },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
