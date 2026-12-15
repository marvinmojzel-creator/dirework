"use client";

// Theme Center editor for the task-list overlay's styles (the "Task style" tab of
// /dashboard/styles).

import { useState, type Dispatch, type SetStateAction } from "react";

import { Button } from "@/components/ui/button";
import { SectionGroup } from "@/components/section-group";
import { ColorInput } from "./color-input";
import { SwitchRow } from "./field-row";
import { generatePalette, paintTasks, paintTimer, taskPalettes } from "@/lib/task-palettes";
import type { TaskStylesConfig, TimerStylesConfig } from "@/lib/config-types";
import { TASK_STYLE_FIELDS } from "@/lib/style-sections";
import { defaultTaskStyles } from "@/lib/theme-presets";
import { StyleSectionsEditor } from "./style-sections-editor";

/**
 * Controlled form over `TaskStylesConfig`, which the Styles page holds as unsaved working
 * state (driving the live preview) until the owner saves. `onChange` is that state's
 * setter: every edit is an updater on the current draft. Rows come from `TASK_STYLE_FIELDS`.
 */
export function TaskStyleEditor({
  styles,
  onChange,
  onTimerChange,
}: {
  styles: TaskStylesConfig;
  onTimerChange?: Dispatch<SetStateAction<TimerStylesConfig>>;
  onChange: Dispatch<SetStateAction<TaskStylesConfig>>;
}) {
  const [seed, setSeed] = useState("#9476ea");
  const [sync, setSync] = useState(false);
  const apply = (colors: ReturnType<typeof generatePalette>) => {
    onChange((prev) => paintTasks(prev, colors));
    if (sync) onTimerChange?.((prev) => paintTimer(prev, colors));
  };
  const button = (label: string, colors: ReturnType<typeof generatePalette>) => (
    <Button
      key={label}
      type="button"
      variant="outline"
      aria-pressed={
        styles.body.background.color === colors[0] &&
        styles.design.checkin.secondary === colors[3] &&
        styles.design.checkin.accent === colors[2]
      }
      className="h-auto min-w-0 flex-col items-stretch gap-2 p-2 text-xs aria-pressed:border-primary"
      onClick={() => apply(colors)}
    >
      <span className="flex h-6 overflow-hidden rounded-md border border-border" aria-hidden>
        {colors.map((color, i) => (
          <span
            key={["base", "card", "light", "accent", "text"][i]}
            style={{ backgroundColor: color }}
            className="flex-1"
          />
        ))}
      </span>
      {label}
    </Button>
  );
  return (
    <div className="space-y-3">
      <SectionGroup title="Color palettes & generator" defaultOpen={false}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Select a palette to recolor the board, glass and personal page. Your layout, opacity and
            materials stay as set.
          </p>
          {onTimerChange && (
            <SwitchRow
              label="Also recolor the timer"
              id="task-sync-palette"
              checked={sync}
              onChange={setSync}
            />
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-4">
            {taskPalettes.map(([label, colors]) => button(label, colors))}
          </div>
          <div className="border-t border-border pt-3">
            <ColorInput
              label="Generate from a color"
              value={seed}
              onChange={setSeed}
              id="palette-seed"
            />
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {button("Analogous", generatePalette(seed, 34))}
              {button("Triadic", generatePalette(seed, 120))}
              {button("Complementary", generatePalette(seed, 180))}
            </div>
          </div>
        </div>
      </SectionGroup>
      <StyleSectionsEditor
        styles={styles}
        onChange={onChange}
        fields={TASK_STYLE_FIELDS}
        defaults={defaultTaskStyles}
        idPrefix="task-style"
        overlayName="task list"
      />
    </div>
  );
}
