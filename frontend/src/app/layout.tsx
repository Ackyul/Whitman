import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import { ClientLayout } from '../components/ClientLayout';

export const metadata: Metadata = {
  metadataBase: new URL('https://willmanacademiaycolegios.vercel.app'),
  title: {
    default: 'WILLMAN | Academia y Colegio — Aula Virtual',
    template: '%s | WILLMAN Academia y Colegio',
  },
  description:
    'Aula Virtual oficial de WILLMAN Academia y Colegio. Consulta tus cursos, notas, exámenes ranking y control de asistencia en tiempo real.',
  keywords: [
    'WILLMAN',
    'Willman Academia y Colegio',
    'Academia Willman',
    'Colegio Willman',
    'Aula Virtual Willman',
    'Academia Preuniversitaria Willman',
  ],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'es_PE',
    url: 'https://willmanacademiaycolegios.vercel.app',
    siteName: 'WILLMAN Academia y Colegio',
    title: 'WILLMAN | Academia y Colegio — Aula Virtual',
    description:
      'Plataforma oficial de WILLMAN Academia y Colegio: cursos, calificaciones y control de asistencia.',
  },
  twitter: {
    card: 'summary',
    title: 'WILLMAN | Academia y Colegio',
    description: 'Aula Virtual oficial de WILLMAN Academia y Colegio.',
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <head>
        <Script src="https://accounts.google.com/gsi/client" strategy="beforeInteractive" />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased selection:bg-[#082d99] selection:text-white">
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
