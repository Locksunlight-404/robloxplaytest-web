import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Inter, Rubik } from "next/font/google";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["latin"],
  display: "swap",
});

const ogImage = {
  url: "/media/og-home.png",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME}: for TikTok streamers and Roblox creators`,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME}: for TikTok streamers and Roblox creators`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "Roblox",
    "TikTok LIVE",
    "playtest",
    "Roblox playtester",
    "stream overlay",
    "OBS",
    "game queue",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME}: for TikTok streamers and Roblox creators`,
    description: SITE_DESCRIPTION,
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME}: for TikTok streamers and Roblox creators`,
    description: SITE_DESCRIPTION,
    images: [ogImage.url],
  },
};

export const viewport: Viewport = {
  themeColor: "#17134a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${rubik.variable}`}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
