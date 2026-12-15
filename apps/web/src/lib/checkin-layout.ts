import type { TaskStylesConfig } from "./config-types";

type Options = TaskStylesConfig["design"]["checkin"];

export const TASKS_SOURCE = { width: 700, height: 800 };
const PAD = 16;
const EXTRA = 700;
const width = TASKS_SOURCE.width - 2 * PAD;
const height = TASKS_SOURCE.height - 2 * PAD;

// The source size never changes on arrival or expiry. The unused part stays transparent.
export function taskSourceSize(c?: Pick<Options, "enabled" | "position">) {
  if (!c?.enabled || c.position === "replace") return TASKS_SOURCE;
  return c.position === "above" || c.position === "below"
    ? { width: TASKS_SOURCE.width, height: TASKS_SOURCE.height + EXTRA }
    : { width: TASKS_SOURCE.width + EXTRA, height: TASKS_SOURCE.height };
}

export function checkinPlacement(c: Options) {
  if (!c.enabled || c.position === "replace") return null;
  const source = taskSourceSize(c);
  const left = c.position === "left";
  const above = c.position === "above";
  const horizontal = left || c.position === "right";
  const gap = c.panelGap;
  const span = Math.min(EXTRA - gap, Math.round((width * c.panelSize) / 100));
  return {
    frame: { width: source.width - PAD * 2, height: source.height - PAD * 2 },
    board: { left: left ? EXTRA : 0, top: above ? EXTRA : 0, width, height },
    panel: horizontal
      ? { width: span, height, left: left ? EXTRA - gap - span : width + gap, top: 0 }
      : { width, height: span, top: above ? EXTRA - gap - span : height + gap, left: 0 },
    // Anchor the scaled content to the edge facing the list, even for long plans.
    anchor: horizontal
      ? { x: left ? 100 : 0, y: c.panelAlign }
      : { x: c.panelAlign, y: above ? 100 : 0 },
  };
}
