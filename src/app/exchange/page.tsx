import type { Metadata } from "next";
import { ExchangeApp } from "@/components/exchange/ExchangeApp";

export const metadata: Metadata = {
  title: "Playtest Exchange",
  description:
    "Get your Roblox game tested by other devs. Test one game for 8 minutes, get one test back. Free.",
};

export default function ExchangePage() {
  return <ExchangeApp />;
}
