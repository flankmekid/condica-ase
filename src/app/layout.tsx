import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans, Poppins } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageProvider";
import { MotionProvider } from "@/components/MotionProvider";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  display: "swap"
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-mono",
  display: "swap"
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-display",
  display: "swap"
});

const themeInit = `try{var saved=localStorage.getItem("condica-theme");if(saved==="light"||saved==="dark"){document.documentElement.dataset.theme=saved}var lang=localStorage.getItem("apocrypha-lang");if(lang==="ro"){document.documentElement.lang="ro"}else if(lang==="en"||lang==="hybrid"){document.documentElement.lang="en"}var motion=localStorage.getItem("condica-motion");var sysReduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(motion==="reduced"||(motion!=="full"&&sysReduced)){document.documentElement.dataset.motion="reduced"}else{document.documentElement.dataset.motion="full"}}catch(error){}`;

export const metadata: Metadata = {
  metadataBase: new URL("https://ase.apocrypha.ro"),
  title: {
    default: "apocrypha / ase",
    template: "%s · apocrypha / ase"
  },
  description: "Shared timetable, attendance tracking, and exam calendar for ASE Bucharest student groups.",
  applicationName: "apocrypha / ase",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }
    ],
    apple: [{ url: "/icons/icon-180.png", sizes: "180x180", type: "image/png" }]
  },
  appleWebApp: {
    capable: true,
    title: "apocrypha",
    statusBarStyle: "black-translucent"
  },
  formatDetection: {
    telephone: false
  }
};

export const viewport: Viewport = {
  themeColor: "#050507",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ro"
      data-theme="dark"
      suppressHydrationWarning
      className={`${jakarta.variable} ${jetbrains.variable} ${poppins.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <MotionProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </MotionProvider>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
