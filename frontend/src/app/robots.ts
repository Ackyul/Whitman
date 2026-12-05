import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = 'https://willmanacademiaycolegios.vercel.app';

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/login'],
        disallow: [
          '/api/',
          '/dashboard',
          '/asistencia',
          '/notas',
          '/gestion',
          '/garita',
          '/usuarios',
          '/registro',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
