import type { DbClient } from "@dirework/db";
import {
  viewerCheckin as profile,
  viewerTaskDay as daily,
  checkinSlot as slot,
  viewerSession as session,
  task,
} from "@dirework/db/schema";
import { and, asc, eq, gt, gte, lt, lte, sql } from "drizzle-orm";
import { z } from "zod";

import type { CheckinCard, DEFAULT_CHECKIN } from "../task-design";
import { addDays, localDay, weekStart } from "../stats-days";
import { MAX_OPEN_TASKS } from "../config-defaults";
import { getViewerOpenTasks } from "./task-service";

type Options = typeof DEFAULT_CHECKIN;
type Badges = CheckinCard["badges"];
// Ensure the shared board is visible for at least one five-second OBS poll.
const GAP = 6000;
const badgeList = z
  .array(
    z.object({
      label: z.string().max(48),
      image: z
        .string()
        .regex(/^https:\/\/static-cdn\.jtvnw\.net\/badges\/v1\/[a-zA-Z0-9-]+\/[124]$/)
        .optional(),
    }),
  )
  .max(6);

type Kind = NonNullable<CheckinCard["kind"]>;
export async function sessionFor(db: DbClient, twitchId: string) {
  return db.query.viewerSession.findFirst({ where: eq(session.twitchId, twitchId) });
}
export function readBadges(json: string | undefined): Badges {
  try {
    return badgeList.safeParse(JSON.parse(json ?? "[]")).data ?? [];
  } catch {
    return [];
  }
}
export async function saveBadges(db: DbClient, twitchId: string, icons: Badges) {
  const badges = JSON.stringify(icons);
  await db
    .insert(session)
    .values({ twitchId, badges })
    .onConflictDoUpdate({ target: session.twitchId, set: { badges } });
}

// Saved rows retain their IDs, order and moderation ownership. They consume no
// active-list slots. Restore all or none under the same global cap as !task.
export async function restorePlan(db: DbClient, twitchId: string, incoming: number, cap: number) {
  const saved = and(eq(task.authorTwitchId, twitchId), eq(task.status, "saved"));
  if (!(await db.query.task.findFirst({ columns: { id: true }, where: saved }))) return true;
  const rows = await db
    .update(task)
    .set({ status: "pending" })
    .where(
      and(
        saved,
        sql`
    (select count(*) from task where status in ('pending','active','started')) +
    (select count(*) from task where author_twitch_id=${twitchId} and status='saved') + ${incoming} <= ${MAX_OPEN_TASKS}
    and (${incoming}=0 or (select count(*) from task where author_twitch_id=${twitchId}
      and status in ('pending','active','started','saved')) + ${incoming} <= ${cap})
  `,
      ),
    )
    .returning({ id: task.id });
  return rows.length > 0;
}

export async function checkout(db: DbClient, twitchId: string) {
  const [saved] = await db.batch([
    db
      .update(task)
      .set({ status: "saved" })
      .where(and(eq(task.authorTwitchId, twitchId), sql`status in ('pending','started','active')`))
      .returning({ id: task.id }),
    db.delete(session).where(eq(session.twitchId, twitchId)),
    ...releaseSlot(db, twitchId, Date.now()),
  ]);
  return saved.length;
}

// Expiry is lazy, driven by OBS, dashboard reads or the next chat command.
// Resolve only still-pending choices in the same transaction as their removal.
// A racing !focus wins whether it ran before or after this batch.
export function finishChoices(db: DbClient, now: number) {
  return db
    .update(task)
    .set({ status: "active" })
    .where(sql`id in (
    select (select t.id from task t where t.author_twitch_id=s.twitch_id
      and t.status in ('pending','started') order by t."order",t.id limit 1)
    from checkin_slot s where s.ends <= ${now} and s.kind='choose'
    and not exists(select 1 from task a where a.author_twitch_id=s.twitch_id and a.status='active')
  )`);
}
export async function settlePages(db: DbClient, now = Date.now()) {
  const expired = lte(slot.ends, now);
  if (await db.query.checkinSlot.findFirst({ columns: { ends: true }, where: expired })) {
    await db.batch([finishChoices(db, now), db.delete(slot).where(expired)]);
  }
}

export async function registerCheckin(
  db: DbClient,
  viewer: { twitchId: string; displayName: string },
  zone: string | null | undefined,
  page?: {
    seconds: number;
    badges: Badges;
    avatar?: string | null;
    kind?: Kind;
    waitForChoice?: boolean;
    reviewing?: boolean;
  },
  now = Date.now(),
) {
  const { twitchId, displayName } = viewer;
  const day = localDay(now, zone);
  const record = db
    .insert(profile)
    .values({ twitchId, day, visits: 1, streak: 1 })
    .onConflictDoUpdate({
      target: profile.twitchId,
      set: {
        previous: profile.day,
        day,
        visits: sql`${profile.visits} + 1`,
        streak: sql`case when ${profile.day} = ${addDays(day, -1)} then ${profile.streak} + 1 else 1 end`,
      },
      setWhere: lt(profile.day, day),
    });
  const image =
    page?.avatar === undefined
      ? {}
      : { avatar: page.avatar, avatarUntil: now + (page.avatar ? 6 * 3600000 : 5 * 60000) };
  const join = db
    .insert(session)
    .values({ twitchId, joined: true, ...image, badges: JSON.stringify(page?.badges ?? []) })
    .onConflictDoUpdate({
      target: session.twitchId,
      set: { joined: true, ...image, ...(page && { badges: JSON.stringify(page.badges) }) },
    });
  if (!page) {
    await db.batch([record, join]);
    return;
  }
  const kind = page.kind ?? "view";
  await settlePages(db, now);
  // Serialize scheduling in the INSERT itself. A repeat updates the badges but
  // never moves the viewer forward. Grant the full choice window when the first plan arrives.
  const next = sql`max(${now}, coalesce((select max(ends) from checkin_slot) + ${GAP}, ${now}))`;
  const badges = JSON.stringify(badgeList.safeParse(page.badges).data ?? []);
  const duration = page.seconds * 1000;
  await db.batch([
    record,
    join,
    ...(page.waitForChoice
      ? [
          db
            .update(task)
            .set({ status: "pending" })
            .where(and(eq(task.authorTwitchId, twitchId), eq(task.status, "active"))),
        ]
      : []),
    ...(kind === "choose" || page.waitForChoice
      ? [
          db
            .update(slot)
            .set({
              starts: sql`starts + (select max(0,${now} - starts) from checkin_slot where twitch_id=${twitchId})`,
              ends: sql`ends + (select max(0,${now} - starts) from checkin_slot where twitch_id=${twitchId})`,
            })
            .where(
              sql`ends >= (select ends from checkin_slot where twitch_id=${twitchId} and kind in ('welcome','single'))`,
            ),
        ]
      : []),
    db
      .insert(slot)
      .values({
        twitchId,
        displayName,
        badges,
        kind,
        starts: next,
        ends: sql`${next} + ${duration}`,
      })
      .onConflictDoUpdate({
        target: slot.twitchId,
        set: {
          displayName,
          badges,
          kind: page.reviewing
            ? sql`case when kind='choose' then kind else excluded.kind end`
            : kind,
        },
      }),
  ]);
}

// If a viewer chooses early, close their page and bring later slots forward.
// The scalar subquery reads the unchanged target row throughout the UPDATE.
export async function leaveCheckin(db: DbClient, twitchId: string, now = Date.now()) {
  const [shift, remove] = releaseSlot(db, twitchId, now);
  await db.batch([shift, remove]);
}
function releaseSlot(db: DbClient, twitchId: string, now: number) {
  const end = sql`(select ends from checkin_slot where twitch_id = ${twitchId} and ends > ${now})`;
  const advance = sql`(select ends - max(starts - ${GAP}, ${now}) from checkin_slot where twitch_id = ${twitchId})`;
  return [
    db
      .update(slot)
      .set({ starts: sql`starts - ${advance}`, ends: sql`ends - ${advance}` })
      .where(gt(slot.ends, end)),
    db.delete(slot).where(eq(slot.twitchId, twitchId)),
  ] as const;
}

export async function currentCheckin(
  db: DbClient,
  options: Options,
  now = Date.now(),
): Promise<CheckinCard | null> {
  const [entry] = await db
    .select({ page: slot, viewer: profile, avatar: session.avatar })
    .from(slot)
    .innerJoin(profile, eq(profile.twitchId, slot.twitchId))
    .leftJoin(session, eq(session.twitchId, slot.twitchId))
    .where(and(gt(slot.ends, now), lte(slot.starts, now)))
    .orderBy(asc(slot.ends))
    .limit(1);
  if (!entry) return null;
  const { page, viewer } = entry;
  const tasks = await getViewerOpenTasks(db, viewer.twitchId);
  // A ban, clear or final completion also clears the on-screen identity.
  const kind = page.kind as Kind;
  if (!tasks.length && kind !== "welcome" && kind !== "complete") return null;
  if (tasks.length && kind === "complete") return null;
  const monday = weekStart(viewer.day);
  const [sum] = options.lastWeek
    ? await db
        .select({ n: sql<number>`coalesce(sum(${daily.done}),0)` })
        .from(daily)
        .where(
          and(
            eq(daily.twitchId, viewer.twitchId),
            gte(daily.day, addDays(monday, -7)),
            lt(daily.day, monday),
          ),
        )
    : [];
  return {
    kind,
    key: page.starts + "-" + kind + "-" + page.displayName,
    name: page.displayName,
    ...(options.layout !== "compact" && entry.avatar && { avatar: entry.avatar }),
    badges: options.badges ? readBadges(page.badges) : [],
    ...(options.lastWeek && { lastWeek: Number(sum?.n ?? 0) }),
    ...(options.previous && { previous: viewer.previous }),
    ...(options.streak && { streak: viewer.streak }),
    ...(options.visits && { visits: viewer.visits }),
    tasks: tasks.map(({ id, text, status }) => ({ id, text, status })),
    duration: page.ends - page.starts,
    remaining: page.ends - now,
  };
}
