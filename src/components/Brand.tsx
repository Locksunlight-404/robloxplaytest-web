import Image from "next/image";
import { SITE_NAME } from "@/lib/site";

export function Brand({ subtitle }: { subtitle: string }) {
  return (
    <span className="brand">
      <Image
        src="/brand-icon.svg"
        alt=""
        width={38}
        height={38}
        className="brand-icon-img"
        priority
      />
      <span className="brand-text">
        <strong>{SITE_NAME}</strong>
        <span>{subtitle}</span>
      </span>
    </span>
  );
}
