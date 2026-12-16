import type { Metadata } from "next";
import localFont from "next/font/local";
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
import "./styles/campus.css";
import "./styles/discovery.css";
import "./styles/bookmarks.css";
import "./styles/assistant.css";
import "./styles/occupancy.css";

// Medeo Sans (SIL OFL 1.1, app/fonts/medeo/OFL.txt): один вариативный файл на
// весь сайт. Оси: толщина 100–900 и оптический размер 14–32.
const medeo = localFont({
  src: "./fonts/medeo/MedeoSansVariable.woff2",
  variable: "--font-medeo",
  weight: "100 900",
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
      className={medeo.variable}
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
