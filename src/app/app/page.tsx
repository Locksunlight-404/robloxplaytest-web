import type { Metadata } from "next";
import { OnlineDashboard } from "@/components/online/OnlineDashboard";

export const metadata: Metadata = {
  title: "TikTok Stream Queue",
  description: "Run your TikTok LIVE Roblox playtest queue right in your browser with OBS overlay and mobile remote.",
};

export default function OnlineAppPage() {
  return <OnlineDashboard />;
}
