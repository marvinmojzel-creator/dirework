// Helix lookups made with the BOT account's token: whether a viewer follows the channel
// (the "Followers" task access level). ONE Twitch call, time-boxed, and made only when the
// caller has nothing cached.
// Env-free like twitch-auth.ts: callers pass the app credentials.

import { z } from "zod";

import { eq } from "drizzle-orm";
import { badgeCatalog } from "@dirework/db/schema";
import type { DbClient } from "@dirework/db";

import { FOLLOWER_CHECK_SCOPE } from "../bot-permissions";
import { refreshBotToken, TWITCH_FETCH_TIMEOUT_MS, type TwitchCredentials } from "./twitch-auth";

/** Refresh first when the stored token expires within this margin (as getFreshChatToken). */
const HELIX_REFRESH_MARGIN_MS = 60 * 1000;

const twitchIdSchema = z.string().regex(/^\d{1,32}$/);

const followersResponseSchema = z.object({
  data: z.array(z.object({ user_id: twitchIdSchema })).max(100),
});

/** `unavailable`: Twitch couldn't answer (missing scope, not a mod, 429/5xx, timeout). */
export type FollowLookup = "following" | "not-following" | "unavailable";

interface HelixAccess {
  accessToken: string;
  twitchId: string;
  scopes: readonly string[];
}

/**
 * The bot account's token (refreshed when about to expire), id and granted scopes, or
 * "unusable" when `usable` rejects the stored account: decided BEFORE any refresh, so an
 * account that can't make the call never spends a Twitch request. Null: no account, or the
 * refresh failed.
 */
async function botHelixAccess(
  db: DbClient,
  creds: TwitchCredentials,
  usable: (account: Omit<HelixAccess, "accessToken">) => boolean,
): Promise<HelixAccess | "unusable" | null> {
  const row = await db.query.botAccount.findFirst({
    columns: { accessToken: true, expiresAt: true, twitchId: true, scopes: true },
  });
  if (!row) return null;
  const account = {
    accessToken: row.accessToken,
    twitchId: row.twitchId,
    scopes: Array.isArray(row.scopes) ? row.scopes : [],
  };
  if (!usable(account)) return "unusable";
  if (row.expiresAt.getTime() - Date.now() > HELIX_REFRESH_MARGIN_MS) return account;
  try {
    const refreshed = await refreshBotToken(db, creds);
    if (!refreshed) return null;
    return {
      accessToken: refreshed.accessToken,
      twitchId: refreshed.twitchId,
      scopes: Array.isArray(refreshed.scopes) ? refreshed.scopes : [],
    };
  } catch {
    return null;
  }
}

/** GET a Helix URL as the bot; the parsed body, or null on any failure. */
async function helixGet<T>(
  url: string,
  access: HelixAccess,
  clientId: string,
  schema: z.ZodType<T>,
  timeout = TWITCH_FETCH_TIMEOUT_MS,
): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${access.accessToken}`, "Client-Id": clientId },
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) return null;
    const parsed = schema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Does `userId` follow `broadcasterId`? Helix Get Channel Followers with `user_id`, which
 * needs FOLLOWER_CHECK_SCOPE and a bot that is the broadcaster or one of its mods. A bot
 * without the scope never calls Twitch. Fails closed: anything but a clean answer is
 * `unavailable`, and the caller refuses the task without caching.
 */
export async function lookupFollow(
  db: DbClient,
  creds: TwitchCredentials,
  ids: { broadcasterId: string; userId: string },
): Promise<FollowLookup> {
  const access = await botHelixAccess(db, creds, (account) =>
    account.scopes.includes(FOLLOWER_CHECK_SCOPE),
  );
  if (!access || access === "unusable") return "unavailable";
  const params = new URLSearchParams({ broadcaster_id: ids.broadcasterId, user_id: ids.userId });
  const body = await helixGet(
    `https://api.twitch.tv/helix/channels/followers?${params}`,
    access,
    creds.clientId,
    followersResponseSchema,
  );
  if (!body) return "unavailable";
  return body.data.some((row) => row.user_id === ids.userId) ? "following" : "not-following";
}

// Store only public image identifiers. A missing catalog is cosmetic and
// must never prevent a task command or grant any chat privileges.
const badgeResponse = z.object({
  data: z.array(
    z.object({
      set_id: z.string(),
      versions: z.array(
        z.object({
          id: z.string(),
          image_url_2x: z.string(),
        }),
      ),
    }),
  ),
});

export async function lookupBadges(
  db: DbClient,
  creds: TwitchCredentials,
  channel: string,
  tags: string[],
) {
  if (!tags.length) return [];
  const now = Date.now();
  const cached = await db.query.badgeCatalog.findFirst({
    where: eq(badgeCatalog.channel, channel),
  });
  const images = new Map<string, string>(cached ? JSON.parse(cached.images) : []);
  if (!cached || cached.refreshed < now - 6 * 3600000) {
    const access = await botHelixAccess(db, creds, () => true);
    if (access && access !== "unusable") {
      const base = "https://api.twitch.tv/helix/chat/badges";
      const catalogs = await Promise.all([
        helixGet(base + "/global", access, creds.clientId, badgeResponse),
        helixGet(
          base + "?broadcaster_id=" + encodeURIComponent(channel),
          access,
          creds.clientId,
          badgeResponse,
        ),
      ]);
      if (catalogs.every(Boolean)) images.clear();
      for (const catalog of catalogs) {
        for (const set of catalog?.data ?? []) {
          for (const version of set.versions) {
            const id = /^https:\/\/static-cdn\.jtvnw\.net\/badges\/v1\/([a-zA-Z0-9-]+)\/2$/.exec(
              version.image_url_2x,
            )?.[1];
            if (id) images.set(set.set_id + "/" + version.id, id);
          }
        }
      }
      const data = {
        images: JSON.stringify([...images]),
        refreshed: catalogs.every(Boolean) ? now : now - 6 * 3600000 + 60000,
      };
      await db
        .insert(badgeCatalog)
        .values({ channel, ...data })
        .onConflictDoUpdate({ target: badgeCatalog.channel, set: data });
    }
  }
  return tags.map((tag) => {
    const id = images.get(tag);
    return {
      label: tag.split("/")[0]!.slice(0, 48),
      ...(id && { image: "https://static-cdn.jtvnw.net/badges/v1/" + id + "/2" }),
    };
  });
}

// A public profile image is optional. Only accept Twitch-hosted user pictures,
// never a default user logo, a redirect URL, or another user's response.
const usersResponse = z.object({
  data: z.array(z.object({ id: twitchIdSchema, profile_image_url: z.string().max(512) })).max(1),
});
export async function lookupAvatar(
  db: DbClient,
  creds: TwitchCredentials,
  userId: string,
): Promise<string | null> {
  if (!twitchIdSchema.safeParse(userId).success) return null;
  const access = await botHelixAccess(db, creds, () => true);
  if (!access || access === "unusable") return null;
  const response = await helixGet(
    `https://api.twitch.tv/helix/users?id=${userId}`,
    access,
    creds.clientId,
    usersResponse,
    1500,
  );
  const user = response?.data[0];
  if (user?.id !== userId) return null;
  const url = user.profile_image_url;
  return /^https:\/\/static-cdn\.jtvnw\.net\/jtv_user_pictures\/[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp|gif)$/.test(
    url,
  ) && !/default[_-]?(?:user|profile)|user[_-]?defaults/i.test(url)
    ? url
    : null;
}
