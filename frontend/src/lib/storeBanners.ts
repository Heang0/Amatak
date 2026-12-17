export function getStoreBannerUrls(branding?: {
  bannerUrls?: unknown;
  bannerUrl?: unknown;
} | null): string[] {
  if (Array.isArray(branding?.bannerUrls)) {
    const bannerUrls = branding.bannerUrls
      .filter((url): url is string => typeof url === 'string' && url.length > 0)
      .slice(0, 3);
    if (bannerUrls.length > 0) return bannerUrls;
  }

  return typeof branding?.bannerUrl === 'string' && branding.bannerUrl
    ? [branding.bannerUrl]
    : [];
}
