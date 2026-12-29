import type { Metadata } from "next";
import { OnlineMobile } from "@/components/online/OnlineMobile";

export const metadata: Metadata = {
  title: "RobloxPlaytest Mobile Remote",
  robots: { index: false, follow: false },
};

export default function MobileRemotePage() {
  return <OnlineMobile />;
}
