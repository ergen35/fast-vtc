import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Fast — Mobilité urbaine Zem & Taxi en Afrique de l'Ouest",
  description:
    "Commandez votre Zem ou votre Taxi en quelques secondes, connaissez le tarif fixe en FCFA avant de monter et payez par Mobile Money sans négociation.",
  openGraph: {
    title: "Fast — Mobilité urbaine Zem & Taxi en Afrique de l'Ouest",
    description:
      "Mobilité urbaine sûre, transparente et digitalisée en Afrique de l'Ouest. Zem & Taxi à la demande.",
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "Fast — Mobilité urbaine Zem & Taxi en Afrique de l'Ouest",
    description:
      "Mobilité urbaine sûre, transparente et digitalisée en Afrique de l'Ouest. Zem & Taxi à la demande.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={plusJakarta.variable}>
      <body
        suppressHydrationWarning
        className="bg-light-surface text-light-on-surface font-sans antialiased selection:bg-primary-container selection:text-on-primary-container"
      >
        {children}
      </body>
    </html>
  );
}
