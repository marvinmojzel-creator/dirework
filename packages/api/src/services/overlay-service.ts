import { sql } from "drizzle-orm";
import { viewerSession } from "@dirework/db/schema";
import type { DbClient } from "@dirework/db";

import { buildTaskStylesConfig, buildTimerConfig, buildTimerStylesConfig } from "../config-shared";
import { currentCheckin, settlePages, readBadges } from "./checkin-service";
import { listOverlayTasks } from "./task-service";
import { maybeAdvanceOverdueTimer } from "./timer-service";

// Overlay payload assembly (L7) — one implementation per overlay type,
// shared by the public overlay query procedures.

export async function loadTimerOverlayPayload(db: DbClient) {
  const [timerState, timerConfigRow, timerStyleRow] = await Promise.all([
    // Overlay polls drive phase transitions — no always-on server on Workers.
    maybeAdvanceOverdueTimer(db),
    db.query.timerConfig.findFirst(),
    db.query.timerStyle.findFirst(),
  ]);

  return {
    timerState: timerState ?? null,
    timerConfig: timerConfigRow ? buildTimerConfig(timerConfigRow) : null,
    timerStyles: timerStyleRow ? buildTimerStylesConfig(timerStyleRow) : null,
  };
}

async function withBadges<T extends { authorTwitchId: string }>(
  db: DbClient,
  tasks: T[],
  enabled: boolean,
) {
  if (!enabled || !tasks.length) return tasks;
  const ids = JSON.stringify([...new Set(tasks.map((t) => t.authorTwitchId))]);
  const sessions = await db
    .select({ id: viewerSession.twitchId, badges: viewerSession.badges })
    .from(viewerSession)
    .where(sql`${viewerSession.twitchId} in (select value from json_each(${ids}))`);
  const badges = new Map(sessions.map((s) => [s.id, readBadges(s.badges)]));
  return tasks.map((t) => ({
    ...t,
    ...(badges.has(t.authorTwitchId) ? { badges: badges.get(t.authorTwitchId) } : {}),
  }));
}

export async function loadTaskOverlayPayload(db: DbClient) {
  // Style first: when the overlay hides done tasks, their rows are never read
  // (only counted), which keeps every 5s poll to the open tasks.
  const taskStyleRow = await db.query.taskStyle.findFirst();
  const taskStyles = taskStyleRow ? buildTaskStylesConfig(taskStyleRow) : null;
  const options = taskStyles?.design.checkin;
  if (options?.enabled) {
    await settlePages(db);
    const [page, list] = await Promise.all([
      currentCheckin(db, options),
      listOverlayTasks(db, { doneLimit: 0, activeOnly: true }),
    ]);
    return {
      ...list,
      tasks: await withBadges(db, list.tasks, options.badges),
      taskStyles,
      checkin: page,
    };
  }
  const showDone = taskStyles?.display.showDone ?? true;
  const { tasks, counts } = await listOverlayTasks(db, showDone ? undefined : { doneLimit: 0 });

  return { tasks: await withBadges(db, tasks, options?.badges ?? true), counts, taskStyles };
}
