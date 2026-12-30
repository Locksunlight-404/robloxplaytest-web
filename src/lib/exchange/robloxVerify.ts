const FETCH_TIMEOUT_MS = 8000;

export interface RobloxPublicUser {
  id: number;
  name: string;
  displayName: string;
  description: string;
  created: string;
  isBanned: boolean;
  avatarUrl: string | null;
}

export interface RobloxPublicGame {
  id: number;
  name: string;
  description: string;
  rootPlaceId: number | null;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchRobloxAvatar(robloxUserId: number): Promise<string | null> {
  const data = await fetchJson<{
    data?: Array<{ targetId?: number; state?: string; imageUrl?: string }>;
  }>(
    `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${robloxUserId}&size=150x150&format=Png&isCircular=true`,
  );
  const entry = data?.data?.[0];
  if (entry?.imageUrl && (!entry.state || entry.state === "Completed")) {
    return entry.imageUrl;
  }
  return null;
}

export async function fetchRobloxUserById(robloxUserId: number): Promise<RobloxPublicUser | null> {
  const [user, avatarUrl] = await Promise.all([
    fetchJson<{
      id?: number;
      name?: string;
      displayName?: string;
      description?: string;
      created?: string;
      isBanned?: boolean;
    }>(`https://users.roblox.com/v1/users/${robloxUserId}`),
    fetchRobloxAvatar(robloxUserId),
  ]);

  if (!user?.id || !user.name || !user.created) return null;
  return {
    id: Number(user.id),
    name: user.name,
    displayName: user.displayName || user.name,
    description: typeof user.description === "string" ? user.description : "",
    created: user.created,
    isBanned: Boolean(user.isBanned),
    avatarUrl,
  };
}

export async function fetchRobloxUserPublicGames(
  robloxUserId: number,
): Promise<RobloxPublicGame[]> {
  const res = await fetchJson<{
    data?: Array<{
      id?: number;
      name?: string;
      description?: string | null;
      rootPlace?: { id?: number } | null;
    }>;
  }>(`https://games.roblox.com/v2/users/${robloxUserId}/games?accessFilter=Public&limit=50`);

  const games: RobloxPublicGame[] = [];
  for (const item of res?.data ?? []) {
    if (!item?.id || !item.name) continue;
    games.push({
      id: Number(item.id),
      name: item.name,
      description: typeof item.description === "string" ? item.description : "",
      rootPlaceId: item.rootPlace?.id ? Number(item.rootPlace.id) : null,
    });
  }
  return games;
}

export interface RobloxUniverse {
  id: number;
  rootPlaceId: number;
  name: string;
  creator: { id: number; type: string; name: string };
}

export async function fetchRobloxUniverse(universeId: number): Promise<RobloxUniverse | null> {
  const res = await fetchJson<{
    data?: Array<{
      id?: number;
      rootPlaceId?: number;
      name?: string;
      creator?: { id?: number; type?: string; name?: string };
    }>;
  }>(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
  const game = res?.data?.[0];
  if (!game?.id || !game.rootPlaceId || !game.name) return null;
  if (!game.creator?.id || !game.creator.type) return null;
  return {
    id: Number(game.id),
    rootPlaceId: Number(game.rootPlaceId),
    name: game.name,
    creator: {
      id: Number(game.creator.id),
      type: game.creator.type,
      name: game.creator.name ?? "",
    },
  };
}

export async function checkExperienceDescriptionContainsCode(
  universeId: number,
  placeId: number,
  code: string,
): Promise<boolean> {
  const needle = code.trim().toUpperCase();
  if (!needle) return false;

  const api = await fetchJson<{
    data?: Array<{ description?: string | null; sourceDescription?: string | null }>;
  }>(`https://games.roblox.com/v1/games?universeIds=${universeId}`, {
    headers: { "Cache-Control": "no-cache" },
  });
  const entry = api?.data?.[0];
  const texts = [entry?.description, entry?.sourceDescription].filter(
    (t): t is string => typeof t === "string",
  );
  if (texts.some((t) => t.toUpperCase().includes(needle))) return true;

  if (placeId > 0) {
    try {
      const res = await fetch(`https://www.roblox.com/games/${placeId}`, {
        headers: { Accept: "text/html", "Cache-Control": "no-cache" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        cache: "no-store",
      });
      if (res.ok) {
        const html = await res.text();
        // Only the page's own description counts, not anything else on the page.
        const metas = html.match(/<meta (?:name|property)="(?:og:)?description"[^>]*>/gi) ?? [];
        if (metas.some((m) => m.toUpperCase().includes(needle))) return true;
      }
    } catch {
      // ignore fallback failures
    }
  }
  return false;
}

export async function lookupRobloxUserByUsername(rawUsername: string): Promise<RobloxPublicUser | null> {
  const cleaned = rawUsername.trim().replace(/^@+/, "");
  if (!cleaned || !/^[a-zA-Z0-9_]{3,20}$/.test(cleaned)) {
    return null;
  }

  const res = await fetchJson<{
    data?: Array<{ id?: number; name?: string; displayName?: string }>;
  }>("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [cleaned], excludeBannedUsers: true }),
  });

  const match = res?.data?.[0];
  if (!match?.id) return null;
  return fetchRobloxUserById(Number(match.id));
}
