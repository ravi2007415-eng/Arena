import type { Metadata, Viewport } from "next";
import { DM_Sans, Noto_Sans_Tamil, Space_Grotesk } from "next/font/google";
import { ArenaProvider } from "@/components/ArenaProvider";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-heading",
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "700"],
});

const dmSans = DM_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const notoSansTamil = Noto_Sans_Tamil({
  variable: "--font-tamil",
  subsets: ["tamil"],
  display: "swap",
  weight: ["400", "600", "700"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Arena — Tamil Nadu Sports Hub",
    template: "%s",
  },
  description:
    "Discover upcoming sports tournaments, live scores, teams, and nearby venues across all 38 districts of Tamil Nadu.",
  manifest: "/manifest.webmanifest",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: "Arena",
    title: "Arena — Tamil Nadu Sports Hub",
    description:
      "Discover upcoming sports tournaments, live scores, and local sports updates across Tamil Nadu.",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Arena — Tamil Nadu Sports Hub",
    description:
      "Discover upcoming sports tournaments, live scores, and local sports updates across Tamil Nadu.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Arena",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F1EA" },
    { media: "(prefers-color-scheme: dark)", color: "#17191B" },
  ],
};

const PRE_PAINT_SCRIPT = `
(function() {
  try {
    var path = window.location.pathname || "";
    var isTa = path === "/ta" || path.indexOf("/ta/") === 0;
    if (isTa) {
      document.documentElement.lang = "ta";
    } else {
      var m = document.cookie.match(/(?:^|;\\s*)arena_locale=(ta|en)/);
      if (m && m[1]) document.documentElement.lang = m[1];
    }
    var stored = localStorage.getItem("arena_theme_v1") || localStorage.getItem("theme");
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    var dark = stored ? stored === "dark" : prefersDark;
    document.documentElement.classList.toggle("dark", dark);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#17191B" : "#F4F1EA");
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${dmSans.variable} ${notoSansTamil.variable} h-full overflow-x-clip antialiased`}
    >
      <head>
        <meta name="theme-color" content="#17191B" />
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }} />
      </head>
      <body className="min-h-full overflow-x-clip bg-[var(--background)] text-[var(--foreground)]">
        <ArenaProvider>
          <PwaRegistrar />
          {children}
        </ArenaProvider>
      </body>
    </html>
  );
}
