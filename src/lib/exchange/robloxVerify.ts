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
