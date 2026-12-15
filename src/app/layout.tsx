'use client'; // Adicionado para permitir o uso de hooks e providers no cliente

import type { Metadata } from 'next';
import { Inter, Poppins, Dancing_Script } from 'next/font/google';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import GoogleAnalytics from '@/components/google-analytics';
import { ThemeProvider } from '@/components/theme-provider';
import { FirebaseClientProvider } from '@/firebase';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-poppins',
});

const dancingScript = Dancing_Script({
  subsets: ['latin'],
  variable: '--font-dancing-script',
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable} ${dancingScript.variable}`} suppressHydrationWarning>
      <head>
        <title>Gestão de Alunos</title>
        <meta name="description" content="Upload e visualização de arquivos para gestão de alunos" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#1e88e5" />
        {process.env.NODE_ENV === "production" && (
          <GoogleAnalytics ga_id="GA_MEASUREMENT_ID" />
        )}
      </head>
      <body className="font-body antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <FirebaseClientProvider>
            {children}
          </FirebaseClientProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
