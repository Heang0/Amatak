import { storePath } from '../storePath';
import { useState, useEffect } from 'react';

export function useBaseDomain() {
  const [baseDomain, setBaseDomain] = useState('.amatak-kh.site'); // Default fallback for SSR

  useEffect(() => {
    const host = window.location.host;
    
    if (host.includes('localhost')) {
      // Local development
      const port = host.split(':')[1] || '3000';
      setBaseDomain(`.localhost:${port}`);
    } else if (host.includes('vercel.app')) {
      // Vercel deployment (use the full project host)
      setBaseDomain(`.${host}`);
    } else {
      // Production custom domain
      const parts = host.split('.');
      if (parts.length > 2) {
        // e.g., app.amatak-kh.site -> .amatak-kh.site
        setBaseDomain(`.${parts.slice(-2).join('.')}`);
      } else {
        // e.g., amatak-kh.site -> .amatak-kh.site
        setBaseDomain(`.${host}`);
      }
    }
  }, []);

  return baseDomain;
}

export function storeUrl(baseDomain: string, slug: string) {
  const host = baseDomain.slice(1);
  if (host.startsWith('localhost:')) return 'http://' + host + storePath(slug);
  if (host === 'amatak-kh.site' || host.endsWith('.vercel.app')) {
    return 'https://' + host + storePath(slug);
  }
  return 'https://' + slug + baseDomain;
}
