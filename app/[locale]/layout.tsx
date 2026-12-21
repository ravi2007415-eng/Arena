import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/arena/AppShell";
import { LocaleSync } from "@/components/arena/LocaleSync";
import { isValidLocale } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Arena Sports Match Notices",
  description: "Find and share sports match notices across Tamil Nadu.",
  alternates: { languages: { en: "/en", ta: "/ta" } },
};

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "ta" }];
}

export const instant = false;

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();

  return (
    <>
      <LocaleSync locale={locale} />
      <AppShell>{children}</AppShell>
    </>
  );
}
