import { storePath } from "./lib/storePath";
import createMiddleware from "next-intl/middleware";
import { locales } from "./i18n/request";
import { NextRequest, NextResponse } from "next/server";

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale: "km",
  localePrefix: "as-needed",
  localeDetection: false,
});

export default async function proxy(req: NextRequest) {
  // 1. Run next-intl middleware
  const response = intlMiddleware(req);

  // 2. Check if we are on a subdomain or a custom domain
  const hostname = req.nextUrl.hostname.toLowerCase().replace(/\.$/, "");
  const isLocalhost =
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1";
  const platformHost = ["amatak-kh.site", "amatak.com"].some(
    (root) => hostname === root || hostname.endsWith("." + root),
  );
  const testTunnelHost = process.env.AMATAK_TEST_TUNNEL_HOST === hostname;

  const isMainDomain =
    platformHost ||
    hostname.endsWith(".vercel.app") ||
    isLocalhost ||
    testTunnelHost;
  const hostParts = hostname.replace(/:\d+$/, "").split(".");

  let subdomain = null;
  let customDomainSlug = null;
  const isIpAddress = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(
    hostname.replace(/:\d+$/, ""),
  );

  if (isLocalhost && hostParts.length > 1) {
    subdomain = hostParts[0];
  } else if (
    !isLocalhost &&
    !isIpAddress &&
    hostParts.length === 3 &&
    platformHost
  ) {
    subdomain = hostParts[0];
  }

  // Check for custom domains (only outside platform domains)
  if (!isMainDomain && !isIpAddress) {
    try {
      const cleanHostname = hostname.replace(/:\d+$/, "");
      const backendUrl =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const domainRes = await fetch(
        `${backendUrl}/api/stores/domain/${cleanHostname}`,
        { next: { revalidate: 60 } },
      );
      if (domainRes.ok) {
        const data = await domainRes.json();
        customDomainSlug = data.slug;
      }
    } catch (err) {
      console.error("Failed to resolve custom domain:", err);
    }
  }

  // Resolve short store URLs only on the platform, never on merchant domains.
  if (
    isMainDomain &&
    (!subdomain ||
      ["www", "app", "admin", "api", "amatak"].includes(subdomain)) &&
    response.status === 200
  ) {
    const rewrite = response.headers.get("x-middleware-rewrite");
    const url = new URL(rewrite || req.url);
    if (locales.some((locale) => url.pathname.startsWith("/" + locale + "/"))) {
      const [, locale, first, ...rest] = url.pathname.split("/");
      if (
        first === "store" &&
        rest[0] &&
        storePath(rest[0]) === "/" + rest[0]
      ) {
        const target = req.nextUrl.clone();
        target.pathname =
          (locale === "km" ? "" : "/" + locale) + "/" + rest.join("/");
        return NextResponse.redirect(target, 308);
      }
      if (first && storePath(first) === "/" + first) {
        url.pathname = "/" + locale + "/store/" + [first, ...rest].join("/");
        response.headers.delete("x-middleware-next");
        response.headers.set("x-middleware-rewrite", url.toString());
      }
    }
  }

  // 3. Rewrite requests for subdomains or custom domains to the /store/[slug] route
  if (
    (subdomain &&
      subdomain !== "api" &&
      subdomain !== "www" &&
      subdomain !== "app" &&
      subdomain !== "admin" &&
      subdomain !== "amatak") ||
    customDomainSlug
  ) {
    // Only rewrite if it's not a redirect from next-intl (status 307/308)
    if (response.status === 200) {
      // next-intl might have rewritten the request internally, check x-middleware-rewrite
      const rewriteUrlStr = response.headers.get("x-middleware-rewrite");
      const url = rewriteUrlStr ? new URL(rewriteUrlStr) : req.nextUrl.clone();

      const pathParts = url.pathname.split("/"); // e.g. ['', 'en'] or ['', 'en', 'about']
      const locale = pathParts[1];

      if (locales.includes(locale as any)) {
        // Prevent infinite rewriting if it's already rewritten
        if (pathParts[2] !== "store") {
          const targetSlug = customDomainSlug || subdomain;
          // Build new path: /en/store/steavnews/about
          const remainingPath = pathParts.slice(2).join("/");
          url.pathname = `/${locale}/store/${targetSlug}${remainingPath ? `/${remainingPath}` : ""}`;

          const rewriteResponse = NextResponse.rewrite(url);
          // Preserve headers from next-intl (like x-next-intl-locale)
          response.headers.forEach((value, key) => {
            if (key !== "x-middleware-rewrite") {
              rewriteResponse.headers.set(key, value);
            }
          });
          return rewriteResponse;
        }
      }
    }
  }

  return response;
}

export const config = {
  matcher: ["/(en|km)/:path*", "/((?!api|_next|_vercel|.*\\..*).*)"],
};
