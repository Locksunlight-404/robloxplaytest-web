import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RobloxPlaytest Active Ping",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AppPingPage() {
  return (
    <main style={{ padding: "24px", fontFamily: "system-ui, sans-serif", color: "#94a3b8" }}>
      RobloxPlaytest anonymous active ping endpoint.
    </main>
  );
}
