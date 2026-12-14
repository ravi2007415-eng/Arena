import type { Metadata, Viewport } from "next";
import { Noto_Sans_Tamil } from "next/font/google";
import { AppProviders } from "@/components/AppProviders";
import { BottomNav } from "@/components/BottomNav";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { TopBar } from "@/components/TopBar";
import "./globals.css";

const notoSansTamil = Noto_Sans_Tamil({
  variable: "--font-tamil",
  subsets: ["tamil"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "Arena — Tamil Nadu Tournaments",
  description: "Upcoming local sports tournaments across Tamil Nadu.",
  manifest: "/manifest.webmanifest",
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
  themeColor: "#17191B",
};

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
      className={`${notoSansTamil.variable} dark h-full overflow-x-clip antialiased`}
    >
      <body className="min-h-full overflow-x-clip bg-[var(--background)] text-[var(--foreground)]">
        <AppProviders>
          <PwaRegistrar />
          <div className="flex min-h-screen flex-col overflow-x-clip">
            <TopBar />
            <main className="mx-auto w-full max-w-lg flex-1 pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
              {children}
            </main>
            <BottomNav />
          </div>
        </AppProviders>
      </body>
    </html>
  );
}
