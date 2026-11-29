import type { MetadataRoute } from 'next';
import { LEGALES } from '@/lib/legales';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://myluz.com.ar').replace(/\/$/, '');
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    ...Object.keys(LEGALES).map((s) => ({ url: `${base}/legales/${s}`, changeFrequency: 'yearly' as const, priority: 0.2 })),
  ];
}
