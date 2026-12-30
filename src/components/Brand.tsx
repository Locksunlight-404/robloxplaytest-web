import Image from "next/image";
import { SITE_NAME } from "@/lib/site";

const ICONS = {
  site: "/site-icon.svg",
  stream: "/brand-icon.svg",
  community: "/community-icon.svg",
} as const;

export function Brand({ icon, name = SITE_NAME }: { icon: keyof typeof ICONS; name?: string }) {
  return (
    <span className="brand">
      <Image src={ICONS[icon]} alt="" width={38} height={38} className="brand-icon-img" priority />
      <span className="brand-text">
        <strong>{name}</strong>
      </span>
    </span>
  );
}
