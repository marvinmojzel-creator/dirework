import type { TaskStylesConfig } from "./config-types";

type Options = TaskStylesConfig["design"]["checkin"];

export const TASKS_SOURCE = { width: 700, height: 800 };
const PAD = 16;
const EXTRA = 700;
const base = TASKS_SOURCE.width - PAD * 2;
const tall = TASKS_SOURCE.height - PAD * 2;

function dimensions(c: Options) {
  const horizontal = c.position === "left" || c.position === "right";
  const docked = c.enabled && c.position !== "replace";
  const span = Math.round((base * c.panelSize) / 100);
  const height = Math.round((tall * c.panelSize) / 100);
  const extra = docked ? Math.max(EXTRA, span + c.panelGap) : 0;
  // Keep the original source for smaller designs. Grow it only when more room is needed.
  const w = Math.max(base, c.boardWidth);
  const h = Math.max(tall, c.boardHeight);
  const frame = {
    width: horizontal && docked ? w + extra : Math.max(w, c.enabled ? span : 0),
    height: !horizontal && docked ? h + extra : Math.max(h, c.enabled ? height : 0),
  };
  return { frame, span, extra, horizontal };
}

export function taskSourceSize(c?: Options) {
  if (!c) return TASKS_SOURCE;
  const { frame } = dimensions(c);
  if (frame.width === base && frame.height === tall) return TASKS_SOURCE;
  return { width: frame.width + PAD * 2, height: frame.height + PAD * 2 };
}

export function checkinPlacement(c: Options) {
  if (!c.enabled || c.position === "replace") return null;
  const { frame, span, extra, horizontal } = dimensions(c);
  const left = c.position === "left",
    above = c.position === "above";
  const board = {
    width: c.boardWidth,
    height: c.boardHeight,
    left: left ? extra : 0,
    top: above ? extra : 0,
  };
  const gap = c.panelGap;
  return {
    frame,
    board,
    panel: horizontal
      ? {
          width: span,
          height: frame.height,
          left: left ? extra - gap - span : board.width + gap,
          top: 0,
        }
      : {
          width: frame.width,
          height: span,
          top: above ? extra - gap - span : board.height + gap,
          left: 0,
        },
    anchor: horizontal
      ? { x: left ? 100 : 0, y: c.panelAlign }
      : { x: c.panelAlign, y: above ? 100 : 0 },
  };
}

// A single panel keeps its existing responsive behavior until its size is customized.
export function singlePanel(c: Options, personal: boolean) {
  if (
    !personal &&
    c.boardWidth === base &&
    c.boardHeight === tall &&
    (!c.enabled || c.panelSize <= 100)
  )
    return null;
  const { frame, span } = dimensions(c);
  return {
    frame,
    box: personal
      ? { width: span, height: frame.height }
      : { width: c.boardWidth, height: c.boardHeight },
  };
}
