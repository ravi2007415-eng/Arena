import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/arena/AppShell";
import { LocaleSync } from "@/components/arena/LocaleSync";
import { isValidLocale } from "@/lib/i18n";

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "ta" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale === "ta") {
    return {
      title: "Arena — தமிழ்நாடு விளையாட்டு மையம்",
      description:
        "தமிழ்நாடு முழுவதும் உள்ள விளையாட்டு போட்டி அட்டவணைகள், நேரலை மதிப்பெண்கள், அணிகள் மற்றும் மைதானங்களைக் கண்டறியுங்கள்.",
      alternates: {
        languages: {
          en: "/en",
          ta: "/ta",
        },
      },
    };
  }
  return {
    title: "Arena — Tamil Nadu Sports Fixtures & Live Scores",
    description:
      "Discover upcoming sports fixtures, follow teams, find nearby matches, view live scores, and manage tournaments across Tamil Nadu.",
    alternates: {
      languages: {
        en: "/en",
        ta: "/ta",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  return (
    <>
      <LocaleSync locale={locale} />
      <AppShell>{children}</AppShell>
    </>
  );
}
