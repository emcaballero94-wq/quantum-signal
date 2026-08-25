import type { Metadata } from "next";
import "./globals.css";

// Las fuentes (Sora, Manrope, IBM Plex Mono) se cargan como CSS
// autohospedado vía @fontsource, importado desde globals.css — no se usa
// next/font/google para evitar una dependencia de red externa en build
// time. Ver globals.css para el mapeo de --font-sora/--font-manrope/
// --font-plex-mono a font-sans/font-heading/font-mono.

export const metadata: Metadata = {
  title: "Quantum Signals",
  description:
    "Señales de trading en tiempo real desde estrategias algorítmicas verificadas en MetaTrader 5.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
