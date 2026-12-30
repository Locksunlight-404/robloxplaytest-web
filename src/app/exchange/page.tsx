import type { Metadata } from "next";
import { ExchangeApp } from "@/components/exchange/ExchangeApp";

export const metadata: Metadata = {
  title: "Peer QA Playtest Exchange · RobloxPlaytest",
  description:
    "Playtest fellow indie Roblox games for 8+ minutes with real bug and UX feedback, and earn verified testers for your own game.",
};

export default function ExchangePage() {
  return <ExchangeApp />;
}
