import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ThemeProvider, { themeInitScript } from "@/components/ThemeProvider";
import ToastProvider from "@/components/Toast";
import AuthProvider from "@/components/AuthProvider";
import CookieBanner from "@/components/CookieBanner";
import MobileBottomNav from "@/components/MobileBottomNav";
import { siteConfig } from "@/lib/config";

export const metadata: Metadata = {
  title: `${siteConfig.name} — Buy & Sell YouTube Channels`,
  description: siteConfig.tagline,
  icons: { icon: siteConfig.icon },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <StoreProvider>
            <ToastProvider>
              <AuthProvider>
                <Header />
                <main className="min-h-[70vh]">{children}</main>
                <Footer />
                {/* Spacer so page content/footer clear the mobile bottom nav */}
                <div aria-hidden className="h-[72px] md:hidden" />
                <MobileBottomNav />
                <CookieBanner />
              </AuthProvider>
            </ToastProvider>
          </StoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
