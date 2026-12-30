import type { Metadata } from "next";
import { ExchangeApp } from "@/components/exchange/ExchangeApp";

export const metadata: Metadata = {
  title: "Creator Community",
  description: "Get your Roblox game tested by other creators. Test one game for 8 minutes, get one test back. Free.",
  openGraph: {
    title: "Creator Community: test one game, get one test back",
    images: [{ url: "/media/og-community.png", width: 1200, height: 630 }],
  },
  twitter: { images: ["/media/og-community.png"] },
};

export default function ExchangePage() {
  return <ExchangeApp />;
}
