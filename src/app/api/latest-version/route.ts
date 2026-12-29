import { NextResponse } from "next/server";
import { APP_VERSION, GITHUB_URL } from "@/lib/site";

const LATEST_RELEASE_URL = `${GITHUB_URL}/releases/latest`;
const RELEASE_TAG_RE = /\/releases\/tag\/([^/?#]+)/i;
const CACHE_CONTROL_HEADER = "public, s-maxage=300, stale-while-revalidate=3600";

function parseTagFromLocation(location: string | null): string | null {
  if (!location) return null;
  const match = location.match(RELEASE_TAG_RE);
  if (!match?.[1]) return null;
  try {
    const tag = decodeURIComponent(match[1]).trim();
    return tag.length > 0 ? tag : null;
  } catch {
    const tag = match[1].trim();
    return tag.length > 0 ? tag : null;
  }
}

async function fetchLatestTag(): Promise<string> {
  const methods: Array<"HEAD" | "GET"> = ["HEAD", "GET"];

  for (const method of methods) {
    try {
      const response = await fetch(LATEST_RELEASE_URL, {
        method,
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });

      const tag = parseTagFromLocation(response.headers.get("location"));
      if (tag) {
        return tag;
      }
    } catch {
      // Try next method or fall back to APP_VERSION below.
    }
  }

  return APP_VERSION;
}

export async function GET() {
  const version = await fetchLatestTag();
  return NextResponse.json(
    { version },
    {
      headers: {
        "Cache-Control": CACHE_CONTROL_HEADER,
      },
    },
  );
}
