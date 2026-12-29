import type { Metadata } from "next";
import { AdminDashboard } from "@/components/online/AdminDashboard";

export const metadata: Metadata = {
  title: "RobloxPlaytest Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
