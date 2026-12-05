import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AnatoGrok · Simulacro EC4 Anatomía General",
  description:
    "Plataforma interactiva de simulacro de EC4 de Anatomía General: modo examen con cronómetro, modo práctica con validación inteligente y zona de estudio con solucionario y teoría. Banco de preguntas sincronizado desde Google Drive.",
  keywords: [
    "Anatomía",
    "EC4",
    "simulacro",
    "AnatoGrok",
    "músculos faciales",
    "regiones profundas de la cara",
    "cavidad oral",
  ],
  applicationName: "AnatoGrok",
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${jetbrains.variable} antialiased bg-background text-foreground min-h-dvh`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
