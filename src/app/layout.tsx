import type { Metadata, Viewport } from "next";
import { DM_Mono, Instrument_Serif, Newsreader } from "next/font/google";
import { RegistrarServiceWorker } from "@/components/pwa/RegistrarServiceWorker";
import "./globals.css";

/* Três fontes finais (docs/ACERVO.md, seção 1.3). */
const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument-serif",
});

const newsreader = Newsreader({
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-newsreader",
});

const dmMono = DM_Mono({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dm-mono",
});

export const metadata: Metadata = {
  title: "Acervo",
  description: "Uma coleção de duas: memórias catalogadas, escritos e futuras aquisições.",
  applicationName: "Acervo",
  // App privado: fora dos buscadores (o robots.txt também bloqueia tudo).
  robots: { index: false, follow: false },
  // Instalado na tela inicial do iPhone/iPad: abre sem a barra do navegador, barra de status clara.
  appleWebApp: { capable: true, title: "Acervo", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ECEEF1",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${instrumentSerif.variable} ${newsreader.variable} ${dmMono.variable}`}>
      <body>
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
