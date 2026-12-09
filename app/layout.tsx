import type { Metadata } from "next";
import {
  Golos_Text,
  Sofia_Sans_Condensed,
  Sofia_Sans_Extra_Condensed,
} from "next/font/google";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { themeScript } from "@/components/theme-toggle";
import { UserStateProvider } from "@/components/user-state-provider";
import { getSessionUser } from "@/lib/auth/session";
import { getSiteBaseUrl } from "@/lib/site-url";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";
import "./styles/pages.css";

const golos = Golos_Text({
  variable: "--font-golos",
  subsets: ["cyrillic", "latin"],
  display: "swap",
});

const displayFace = Sofia_Sans_Extra_Condensed({
  variable: "--font-display-face",
  subsets: ["cyrillic", "latin"],
  weight: ["700", "800", "900"],
  display: "swap",
});

const dataFace = Sofia_Sans_Condensed({
  variable: "--font-data-face",
  subsets: ["cyrillic", "latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const metadataBase = await getSiteBaseUrl();
  const title = "Поступай — вузы, колледжи и программы России";
  const description =
    "Каталог вузов, колледжей и программ России: направления, проходные баллы, места и цены. У каждой цифры указаны год и источник.";
  const image = new URL("og.png", metadataBase).toString();
  return {
    metadataBase,
    title: { default: title, template: "%s · Поступай" },
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "ru_RU",
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: "Поступай — вузы, колледжи и программы России",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getSessionUser();
  return (
    <html
      lang="ru"
      data-scroll-behavior="smooth"
      className={`${golos.variable} ${displayFace.variable} ${dataFace.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <UserStateProvider
          key={user?.id ?? "guest"}
          signedIn={Boolean(user)}
          accountId={user?.id}
        >
          <a className="skip" href="#main-content">
            Перейти к содержимому
          </a>
          <Header
            signedIn={Boolean(user)}
            displayName={user?.name ?? user?.email}
          />
          <main id="main-content" tabIndex={-1}>
            {children}
          </main>
          <Footer />
        </UserStateProvider>
      </body>
    </html>
  );
}
