import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { ChromeSwitch } from "@/components/ChromeSwitch";
import { I18nProvider } from "@/components/I18nProvider";
import { getT, htmlLang } from "@/lib/i18n";
import "./globals.css";
import "./theme-pastel.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#060811",
};

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: {
      default: "MIR4 Ranking Ops",
      template: "%s — MIR4 Ranking Ops",
    },
    description: t("app.description"),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  const { locale } = await getT();

  const panel = user ? <Shell user={user}>{children}</Shell> : children;

  return (
    <html lang={htmlLang(locale)} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{if(localStorage.getItem('mir4-theme')==='pastel')document.documentElement.dataset.theme='pastel';}catch(e){}})();",
          }}
        />
      </head>
      <body className={user ? undefined : "auth-body"}>
        <I18nProvider locale={locale}>
          <ChromeSwitch panel={panel}>{children}</ChromeSwitch>
        </I18nProvider>
      </body>
    </html>
  );
}
