import type { TaskStylesConfig, TimerStylesConfig } from "./config-types";

type Swatches = readonly [base: string, card: string, light: string, accent: string, text: string];
export const taskPalettes = [
  ["Graphite & Lavender", ["#262430", "#3a344a", "#d9b8ff", "#97ebda", "#f8f4ff"]],
  ["Deep Sea", ["#10202e", "#20394a", "#a6e5ff", "#78e1ed", "#e9f8ff"]],
  ["Sage", ["#182520", "#273e35", "#bde7ca", "#efd998", "#eefbf1"]],
  ["Amber", ["#2a1c17", "#4b342b", "#f7d8ac", "#ffb5a4", "#fff4e8"]],
  ["Midnight", ["#181a31", "#302e58", "#c1c9ff", "#e1aaff", "#f5f4ff"]],
  ["Cherry Blossom", ["#291928", "#462936", "#ffc4dd", "#ffd1a0", "#fff2f7"]],
  ["Northern Lights", ["#0c232a", "#183944", "#97f3d9", "#c8bbff", "#edfffb"]],
  ["Cobalt", ["#101b38", "#203461", "#a4cbff", "#ffdb87", "#f1f7ff"]],
] as const satisfies readonly (readonly [string, Swatches])[];

// Rotate the seed in HSL. A dark base, lifted card and pale accents keep the
// text legible even when the starting color itself is dark or saturated.
export function generatePalette(hex: string, offset: number): Swatches {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const high = Math.max(r, g, b),
    delta = high - Math.min(r, g, b);
  const hue = !delta
    ? 0
    : 60 * (high === r ? (g - b) / delta : high === g ? 2 + (b - r) / delta : 4 + (r - g) / delta);
  const shade = (angle: number, sat: number, light: number) => {
    const a = Math.min(light, 1 - light) * sat * Math.min(1, delta * 2 + 0.32);
    return (
      "#" +
      [0, 8, 4]
        .map((n) => {
          const k = (n + (angle + 360) / 30) % 12;
          return Math.round(255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
            .toString(16)
            .padStart(2, "0");
        })
        .join("")
    );
  };
  return [
    shade(hue, 0.55, 0.105),
    shade(hue, 0.44, 0.168),
    shade(hue, 0.96, 0.83),
    shade(hue + offset, 0.93, 0.845),
    shade(hue, 0.91, 0.975),
  ];
}

export function paintTasks(styles: TaskStylesConfig, [base, card, light, accent, text]: Swatches) {
  const next = structuredClone(styles);
  next.design.glass.lightColor = light;
  next.design.checkin.accent = light;
  next.design.checkin.secondary = accent;
  for (const pane of [next.header, next.body, next.task, next.checkbox]) {
    pane.background.color = base;
    pane.border.color = light;
  }
  next.header.fontColor = text;
  next.task.background.color = card;
  next.task.fontColor = text;
  next.task.usernameColor = light;
  next.taskDone.fontColor = light;
  next.taskDone.background.color = base;
  next.checkbox.tickColor = accent;
  next.bullet.color = accent;
  return next;
}

export function paintTimer(styles: TimerStylesConfig, [base, , light, accent, text]: Swatches) {
  const next = structuredClone(styles);
  next.background.color = base;
  next.ring.trackColor = light;
  next.ring.fillColor = accent;
  next.text.color = text;
  next.text.outlineColor = base;
  return next;
}
