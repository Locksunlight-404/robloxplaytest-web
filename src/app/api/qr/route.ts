import { NextResponse } from "next/server";
import QRCode from "qrcode";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const target = (url.searchParams.get("url") ?? "").trim();

  if (!target || target.length > 400) {
    return NextResponse.json({ error: "Invalid URL." }, { status: 400 });
  }

  try {
    const parsed = new URL(target);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return NextResponse.json({ error: "Unsupported protocol." }, { status: 400 });
    }
    const qrDataUrl = await QRCode.toDataURL(parsed.href, {
      width: 240,
      margin: 2,
      color: { dark: "#0b0e14", light: "#ffffff" },
    });
    return NextResponse.json({ qrDataUrl }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return NextResponse.json({ error: "Could not generate QR code." }, { status: 400 });
  }
}
