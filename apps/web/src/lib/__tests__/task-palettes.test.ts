import { describe, it, expect } from "vitest";
import { taskStylesInputSchema, timerStylesInputSchema } from "@dirework/api/config-shared";
import { defaultTaskStyles, defaultTimerStyles } from "../theme-presets";
import { generatePalette, paintTasks, paintTimer, taskPalettes } from "../task-palettes";
import { contrastRatio, parseHex } from "./helpers/wcag";

describe("task palettes", () => {
  it("preserves behavior, glass and spacing while recoloring both overlays", () => {
    const source = structuredClone(defaultTaskStyles);
    source.design.checkin.enabled = true;
    source.design.glass.cards.finish = "ribbed";
    source.design.layout.rowGap = 18;
    for (const [, colors] of taskPalettes) {
      const tasks = paintTasks(source, colors);
      expect(tasks.design.glass.cards).toEqual(source.design.glass.cards);
      expect(tasks.design.checkin.enabled).toBe(true);
      expect(tasks.design.layout).toEqual(source.design.layout);
      expect(tasks.body.background.opacity).toBe(source.body.background.opacity);
      expect(taskStylesInputSchema.parse(tasks)).toEqual(tasks);
      const timer = paintTimer(defaultTimerStyles, colors);
      expect(timerStylesInputSchema.parse(timer)).toEqual(timer);
      expect(timer.ring.fillColor).toBe(tasks.design.checkin.secondary);
    }
    expect(source.design.glass.lightColor).toEqual(defaultTaskStyles.design.glass.lightColor);
  });
  it("keeps all generated text and accents readable on the card base", () => {
    for (const seed of [
      "#000000",
      "#ffffff",
      "#7e4bab",
      "#0000ff",
      "#00ff00",
      "#ff0000",
      "#ff0080",
      "#fffa12",
    ]) {
      for (const offset of [34, 120, 180]) {
        const colors = generatePalette(seed, offset);
        for (const color of colors) expect(color).toMatch(/^#[a-f0-9]{6}$/);
        for (const color of colors.slice(2))
          expect(contrastRatio(parseHex(colors[1]), parseHex(color))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
