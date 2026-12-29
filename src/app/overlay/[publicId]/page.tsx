import type { Metadata } from "next";
import { Suspense } from "react";
import { OnlineOverlay } from "@/components/online/OnlineOverlay";

export const metadata: Metadata = {
  title: "RobloxPlaytest Live Overlay",
  robots: { index: false, follow: false },
};

async function OverlayContent({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ bg?: string }>;
}) {
  const { publicId } = await params;
  const { bg } = await searchParams;
  return <OnlineOverlay publicId={publicId} initialTransparent={bg === "transparent"} />;
}

export default function OverlayPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ bg?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <OverlayContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
