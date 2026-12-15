// The Theme Center's editor layout: every timer and task style key belongs to exactly one
// section and carries the field that edits it.
// The editors render from these lists, "Reset section" resets by them, and a test holds
// both maps to the full set of style keys, so a new style key can't go missing from the
// editor or from a reset. Every length and slider takes its range from
// @dirework/api/style-limits, the same bound the save schema applies.

import {
  type LengthLimit,
  TASK_LENGTH_LIMITS,
  TASK_NUMBER_LIMITS,
  TIMER_LENGTH_LIMITS,
  TIMER_NUMBER_LIMITS,
} from "@dirework/api/style-limits";
import {
  CHECKIN_LIMITS,
  GLASS_RANGES,
  TASK_DESIGN_RANGES,
  TASK_TITLE_MAX_LENGTH,
  TEXTURED_GLASS_FINISHES,
} from "@dirework/api/task-design";

import type { TaskStylesConfig, TimerStylesConfig } from "@/lib/config-types";
import { taskSourceSize } from "./checkin-layout";

export type StyleSection =
  | "checkin"
  | "colors"
  | "typography"
  | "layout"
  | "opacity"
  | "glass-panel"
  | "glass-header"
  | "glass-cards";

/** Section order on the page; Colors opens first. */
export const STYLE_SECTIONS: readonly { id: StyleSection; title: string; noun: string }[] = [
  { id: "checkin", title: "Check-in & focus", noun: "check-in" },
  { id: "colors", title: "Colors", noun: "color" },
  { id: "typography", title: "Typography", noun: "font and text size" },
  { id: "layout", title: "Layout", noun: "size, spacing and display setting" },
  { id: "opacity", title: "Opacity", noun: "opacity" },
  { id: "glass-panel", title: "Widget glass", noun: "widget glass setting" },
  { id: "glass-header", title: "Header glass", noun: "header glass setting" },
  { id: "glass-cards", title: "Card glass", noun: "card glass setting" },
];

/** Dot paths to every leaf of a style object (`ring.fillColor`, `body.padding.vertical`). */
export type LeafPath<T> = {
  [K in keyof T & string]: T[K] extends object ? `${K}.${LeafPath<T[K]>}` : K;
}[keyof T & string];

type FieldKind =
  | { kind: "color" }
  | { kind: "opacity" }
  | {
      kind: "length";
      unit?: "px";
      placeholder?: string;
      /** Filled in from TIMER_/TASK_LENGTH_LIMITS by path (`withLengthLimits`). */
      limit?: LengthLimit;
    }
  | { kind: "icon" }
  | { kind: "slider"; min: number; max: number; unit?: "px" | "%" | "°" | "s" | "ms" }
  | { kind: "select"; options: Readonly<Record<string, string>> }
  | { kind: "text"; maxLength: number }
  | { kind: "switch" }
  | { kind: "font" };

/** One editor row: the key it edits, the part of the overlay it belongs to, and its control. */
export type StyleField<T> = FieldKind & {
  path: LeafPath<T>;
  /** The overlay part the row sits under inside its section ("Progress ring", "Header"). */
  group: string;
  label: string;
  section: StyleSection;
  /**
   * One short line under the label saying what the field changes on the overlay. Only
   * where the label alone can't say it (a multi-value padding, a fallback color). A
   * function makes it depend on the current styles; null hides it.
   */
  hint?: string | ((styles: T) => string | null);
  /** Not rendered while this returns true (bullet rows while checkboxes are on). */
  hidden?: (styles: T) => boolean;
  /** Rendered but inactive while this returns true (scroll speed while scroll is off). */
  disabled?: (styles: T) => boolean;
};

type TimerField = StyleField<TimerStylesConfig>;
type TaskField = StyleField<TaskStylesConfig>;

type GlassPart = keyof Pick<TaskStylesConfig["design"]["glass"], "panel" | "header" | "cards">;

/** Reuse the same controls and bounds for each independently painted pane. */
function glassFields(part: GlassPart, section: StyleSection, group: string): TaskField[] {
  const isOff = (styles: TaskStylesConfig) => !styles.design.glass[part].enabled;
  const textureUnavailable = (styles: TaskStylesConfig) =>
    isOff(styles) ||
    !TEXTURED_GLASS_FINISHES.some((finish) => finish === styles.design.glass[part].finish);
  const sliders = [
    { key: "angle", label: "Reflection angle", unit: "°" },
    { key: "reflectionStrength", label: "Reflection strength", unit: "%" },
    { key: "edgeStrength", label: "Edge glow", unit: "%" },
    { key: "thickness", label: "Rim depth", unit: "px" },
    { key: "blur", label: "Backdrop blur", unit: "px" },
    { key: "milkiness", label: "Milkiness", unit: "%" },
    { key: "textureStrength", label: "Texture strength", unit: "%", hidden: textureUnavailable },
    { key: "textureScale", label: "Texture scale", unit: "px", hidden: textureUnavailable },
    { key: "shadowDepth", label: "Shadow depth", unit: "px" },
  ] as const;
  return [
    {
      path: `design.glass.${part}.enabled`,
      group,
      section,
      label: "Glass surface",
      kind: "switch",
    },
    {
      path: `design.glass.${part}.finish`,
      group,
      section,
      label: "Material",
      kind: "select",
      hidden: isOff,
      options: {
        glossy: "Glossy",
        satin: "Satin",
        frosted: "Frosted",
        smoked: "Smoked",
        brushed: "Brushed",
        ribbed: "Ribbed",
        hammered: "Hammered",
        sandblasted: "Sandblasted",
        metallic: "Metallic",
      },
    },
    {
      path: `design.glass.${part}.reflection`,
      group,
      section,
      label: "Reflection profile",
      kind: "select",
      hidden: isOff,
      options: { ribbon: "Light ribbon", broad: "Broad", soft: "Soft", none: "Off" },
    },
    ...sliders.map((slider): TaskField => {
      const { key, label, unit } = slider;
      const [min, max] = GLASS_RANGES[key];
      return {
        path: `design.glass.${part}.${key}`,
        group,
        section,
        label,
        unit,
        min,
        max,
        kind: "slider",
        hidden: "hidden" in slider ? slider.hidden : isOff,
        disabled:
          key === "angle" || key === "reflectionStrength"
            ? (styles) => styles.design.glass[part].reflection === "none"
            : undefined,
      };
    }),
  ];
}

/** Each length field with the limit its path has in `limits`. */
function withLengthLimits<T>(
  fields: readonly StyleField<T>[],
  limits: Readonly<Record<string, LengthLimit>>,
): readonly StyleField<T>[] {
  return fields.map((field) =>
    field.kind === "length" ? { ...field, limit: limits[field.path] } : field,
  );
}

export const TIMER_STYLE_FIELDS: readonly TimerField[] = withLengthLimits<TimerStylesConfig>(
  [
    // Colors
    {
      path: "background.color",
      group: "Panel",
      label: "Background",
      section: "colors",
      kind: "color",
    },
    {
      path: "ring.fillColor",
      group: "Progress ring",
      label: "Fill",
      section: "colors",
      kind: "color",
    },
    {
      path: "ring.trackColor",
      group: "Progress ring",
      label: "Track",
      section: "colors",
      kind: "color",
    },
    { path: "text.color", group: "Text", label: "Color", section: "colors", kind: "color" },
    {
      path: "text.outlineColor",
      group: "Text",
      label: "Outline",
      section: "colors",
      kind: "color",
    },
    // Typography
    {
      path: "text.fontFamily",
      group: "Text",
      label: "Font family",
      section: "typography",
      kind: "font",
    },
    {
      path: "text.outlineSize",
      hint: "0px turns the outline off.",
      group: "Text",
      label: "Outline size",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "2px",
    },
    {
      path: "fontSizes.label",
      group: "Font sizes",
      label: "Phase label",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "16px",
    },
    {
      path: "fontSizes.time",
      group: "Font sizes",
      label: "Time",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "48px",
    },
    {
      path: "fontSizes.cycle",
      hint: "The 2/4 line under the time.",
      group: "Font sizes",
      label: "Pomo counter",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "14px",
    },
    // Layout — the overlay draws at this fixed size and AutoScale fits it to the OBS source.
    // The progress ring needs absolute lengths: with %/vw/vh TimerDisplay skips it.
    {
      path: "dimensions.width",
      hint: "The overlay scales to fit its OBS source.",
      group: "Size",
      label: "Width",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "280px",
    },
    {
      path: "dimensions.height",
      group: "Size",
      label: "Height",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "280px",
    },
    {
      path: "background.borderRadius",
      group: "Panel",
      label: "Corner radius",
      section: "layout",
      kind: "length",
      placeholder: "50%",
    },
    {
      path: "ring.enabled",
      group: "Progress ring",
      label: "Show ring",
      section: "layout",
      kind: "switch",
    },
    {
      path: "ring.width",
      group: "Progress ring",
      label: "Ring width",
      section: "layout",
      kind: "slider",
      min: TIMER_NUMBER_LIMITS["ring.width"][0],
      max: TIMER_NUMBER_LIMITS["ring.width"][1],
      unit: "px",
    },
    {
      path: "ring.gap",
      hint: "Space between the ring and the panel edge.",
      group: "Progress ring",
      label: "Ring gap",
      section: "layout",
      kind: "slider",
      min: TIMER_NUMBER_LIMITS["ring.gap"][0],
      max: TIMER_NUMBER_LIMITS["ring.gap"][1],
      unit: "px",
    },
    // Opacity
    {
      path: "background.opacity",
      group: "Panel",
      label: "Background",
      section: "opacity",
      kind: "opacity",
    },
    {
      path: "background.glass",
      group: "Panel",
      label: "Schedule Planner glass effect",
      section: "opacity",
      kind: "switch",
    },
    {
      path: "ring.fillOpacity",
      group: "Progress ring",
      label: "Fill",
      section: "opacity",
      kind: "opacity",
    },
    {
      path: "ring.trackOpacity",
      group: "Progress ring",
      label: "Track",
      section: "opacity",
      kind: "opacity",
    },
  ],
  TIMER_LENGTH_LIMITS,
);

const bulletsHidden = (s: TaskStylesConfig) => s.display.useCheckboxes;
const scrollOff = (s: TaskStylesConfig) => !s.scroll.enabled;

const checkinFields: TaskField[] = [
  {
    path: "design.checkin.enabled",
    section: "checkin",
    group: "Viewer mode",
    kind: "switch",
    label: "Check-in mode",
    hint: "Show one active task per person. Try !task Read; Write, then !focus #2. !mypage reopens the page.",
  },
  ...(["boardWidth", "boardHeight"] as const).map(
    (key): TaskField => ({
      path: `design.checkin.${key}`,
      section: "checkin",
      group: "List sizes",
      kind: "slider",
      label: key === "boardWidth" ? "Task list width" : "Task list height",
      unit: "px",
      min: CHECKIN_LIMITS[key][0],
      max: CHECKIN_LIMITS[key][1],
      hint:
        key === "boardHeight"
          ? (s) => {
              const size = taskSourceSize(s.design.checkin);
              return `Recommended OBS source · ${size.width} × ${size.height} px`;
            }
          : undefined,
    }),
  ),
  {
    path: "design.checkin.panelSize",
    section: "checkin",
    group: "List sizes",
    kind: "slider",
    label: "Check-in size",
    unit: "%",
    min: CHECKIN_LIMITS.panelSize[0],
    max: CHECKIN_LIMITS.panelSize[1],
    hint: "100% is 668 px wide. The text scale is independent.",
  },
  {
    path: "design.checkin.position",
    section: "checkin",
    group: "Panel placement",
    kind: "select",
    label: "Open check-in",
    options: {
      right: "Right of list",
      left: "Left of list",
      above: "Above list",
      below: "Below list",
      replace: "Replace list",
    },
    hint: (s) => {
      const mode = s.design.checkin;
      const size = taskSourceSize(mode);
      return mode.enabled
        ? `OBS source size · ${size.width} × ${size.height} px. ${mode.position === "replace" ? "The check-in temporarily replaces the list." : "The list stays in place. Select Check-in in Preview to see both."}`
        : "Enable check-in mode to preview placement.";
    },
  },
  ...(["panelGap", "panelAlign"] as const).map(
    (key): TaskField => ({
      path: `design.checkin.${key}`,
      section: "checkin",
      group: "Panel placement",
      kind: "slider",
      label: {
        panelGap: "Gap from list",
        panelAlign: "Position along edge",
      }[key],
      unit: key === "panelGap" ? "px" : "%",
      min: CHECKIN_LIMITS[key][0],
      max: CHECKIN_LIMITS[key][1],
      hidden: (s) => s.design.checkin.position === "replace",
      hint:
        key === "panelAlign"
          ? (s) =>
              ["right", "left"].includes(s.design.checkin.position)
                ? "0% top · 50% center · 100% bottom"
                : "0% left · 50% center · 100% right"
          : undefined,
    }),
  ),
  {
    path: "design.checkin.autoCheckin",
    section: "checkin",
    group: "Session rules",
    kind: "switch",
    label: "Auto check-in with !task",
    hint: "Open a personal page on the first task. Turn off to require !checkin.",
  },
  {
    path: "design.checkin.autoSingle",
    section: "checkin",
    group: "Session rules",
    kind: "switch",
    label: "Focus a single task automatically",
    hint: "Applies to new tasks and restored plans.",
  },
  {
    path: "design.checkin.timeoutFirst",
    section: "checkin",
    group: "Session rules",
    kind: "switch",
    label: "Focus #1 when time runs out",
    hint: "If off, the viewer can still choose with !focus after the page closes.",
  },
  {
    path: "design.checkin.chooseAfterDone",
    section: "checkin",
    group: "Session rules",
    kind: "switch",
    label: "Ask for a new focus after !done",
    hint: "Turn off to start the next task automatically.",
  },
  {
    path: "design.checkin.celebrate",
    section: "checkin",
    group: "Session rules",
    kind: "switch",
    label: "Celebrate a finished list",
    hint: "Show an eight-second success animation after the final !done.",
  },
  {
    path: "design.checkin.allowCheckout",
    section: "checkin",
    group: "Session rules",
    kind: "switch",
    label: "Allow !checkout",
    hint: "Save open tasks until the viewer returns.",
  },
  {
    path: "design.checkin.autoShow",
    section: "checkin",
    group: "Viewer mode",
    kind: "switch",
    label: "Open on multiple tasks",
    hint: "Also open for !task when a viewer has at least two open tasks.",
  },
  {
    path: "design.checkin.seconds",
    section: "checkin",
    group: "Viewer mode",
    kind: "slider",
    label: "Focus countdown",
    min: CHECKIN_LIMITS.seconds[0],
    max: CHECKIN_LIMITS.seconds[1],
    unit: "s",
    hint: "A focus choice returns to the board early. Other viewers wait their turn.",
  },
  {
    path: "design.checkin.showHelp",
    section: "checkin",
    group: "Help bar",
    kind: "switch",
    label: "Show help bar",
    hint: "Available in both modes.",
  },
  {
    path: "design.checkin.help",
    section: "checkin",
    group: "Help bar",
    kind: "text",
    label: "Command hints",
    maxLength: 140,
    hint: "Separate tips with ·. Turn off automatic commands to use only your own text.",
    hidden: (s) => !s.design.checkin.showHelp,
  },
  {
    path: "design.checkin.helpAuto",
    section: "checkin",
    group: "Help bar",
    kind: "switch",
    label: "Include automatic commands",
    hint: "Adds check-in, page, focus and checkout commands when available.",
    hidden: (s) => !s.design.checkin.showHelp,
  },
  {
    path: "design.checkin.helpStyle",
    section: "checkin",
    group: "Help bar",
    kind: "select",
    label: "Help style",
    options: { plain: "Plain text", chips: "Command chips" },
    hidden: (s) => !s.design.checkin.showHelp,
  },
  {
    path: "design.checkin.helpPosition",
    section: "checkin",
    group: "Help bar",
    kind: "select",
    label: "Help position",
    options: { top: "Above tasks", bottom: "Below tasks" },
    hidden: (s) => !s.design.checkin.showHelp,
  },
  {
    path: "design.checkin.helpAlign",
    section: "checkin",
    group: "Help bar",
    kind: "select",
    label: "Help alignment",
    options: { start: "Left", center: "Center", end: "Right" },
    hidden: (s) => !s.design.checkin.showHelp,
  },
  ...(["helpSize", "helpPadding", "helpOpacity"] as const).map(
    (key): TaskField => ({
      path: `design.checkin.${key}`,
      section: "checkin",
      group: "Help bar",
      kind: "slider",
      label: {
        helpSize: "Help text size",
        helpPadding: "Vertical padding",
        helpOpacity: "Background opacity",
      }[key],
      unit: key === "helpPadding" ? "px" : "%",
      min: CHECKIN_LIMITS[key][0],
      max: CHECKIN_LIMITS[key][1],
      hidden: (s) =>
        !s.design.checkin.showHelp || (key === "helpOpacity" && !s.design.checkin.helpTint),
    }),
  ),
  {
    path: "design.checkin.helpTint",
    section: "checkin",
    group: "Help bar",
    kind: "switch",
    label: "Custom help colors",
    hint: "Set the text, command and background colors in Colors → Help bar.",
    hidden: (s) => !s.design.checkin.showHelp,
  },
  ...(["helpColor", "helpCommand", "helpBackground"] as const).map(
    (key): TaskField => ({
      path: `design.checkin.${key}`,
      section: "colors",
      group: "Help bar",
      kind: "color",
      label: {
        helpColor: "Help text",
        helpCommand: "Command color",
        helpBackground: "Bar background",
      }[key],
      hidden: (s) => !s.design.checkin.showHelp || !s.design.checkin.helpTint,
    }),
  ),
  {
    path: "design.checkin.welcome",
    section: "checkin",
    group: "Personal page",
    kind: "text",
    label: "Welcome line",
    maxLength: 48,
  },
  {
    path: "design.checkin.prompt",
    section: "checkin",
    group: "Personal page",
    kind: "text",
    label: "Focus prompt",
    maxLength: 80,
  },
  {
    path: "design.checkin.layout",
    section: "checkin",
    group: "Personal page",
    kind: "select",
    label: "Profile layout",
    options: { banner: "Classic", center: "Centered", compact: "Compact" },
  },
  ...(
    [
      ["badges", "Twitch badges on both views"],
      ["lastWeek", "Completed last week"],
      ["previous", "Previous check-in day"],
      ["streak", "Consecutive days"],
      ["visits", "Total check-in days"],
      ["open", "Open tasks"],
      ["countdown", "Countdown and time bar"],
    ] as const
  ).map(
    ([key, label]): TaskField => ({
      path: `design.checkin.${key}`,
      section: "checkin",
      group: "Visible details",
      kind: "switch",
      label,
    }),
  ),
  {
    path: "design.checkin.effect",
    section: "checkin",
    group: "Page transitions",
    kind: "select",
    label: "Animation",
    hint: (s) =>
      s.design.checkin.position === "replace"
        ? "The first option floats the full page up."
        : "The first option unfolds the panel from the list edge.",
    options: { rise: "Unfold / float up", slide: "Slide", dissolve: "Fade", none: "Off" },
  },
  ...(
    [
      ["motion", "Transition duration", "ms"],
      ["pageSize", "Tasks per page", undefined],
      ["radius", "Corner radius", "px"],
      ["glow", "Ambient light", "%"],
      ["scale", "Text scale", "%"],
    ] as const
  ).map(
    ([key, label, unit]): TaskField => ({
      path: `design.checkin.${key}`,
      section: "checkin",
      group: key === "motion" ? "Page transitions" : "Personal page",
      kind: "slider",
      label,
      unit,
      min: CHECKIN_LIMITS[key][0],
      max: CHECKIN_LIMITS[key][1],
    }),
  ),
  {
    path: "design.checkin.accent",
    section: "colors",
    group: "Check-in",
    kind: "color",
    label: "Profile accent",
  },
  {
    path: "design.checkin.secondary",
    section: "colors",
    group: "Check-in",
    kind: "color",
    label: "Focus accent",
  },
];

export const TASK_STYLE_FIELDS: readonly TaskField[] = withLengthLimits<TaskStylesConfig>(
  [
    ...checkinFields,
    {
      path: "body.background.glass",
      section: "glass-panel",
      group: "All glass surfaces",
      label: "Enable glass effects",
      kind: "switch",
      hint: "Applies to the widget, header, and author cards.",
    },
    {
      path: "design.glass.lightColor",
      section: "glass-panel",
      group: "All glass surfaces",
      label: "Light color",
      kind: "color",
    },
    ...glassFields("panel", "glass-panel", "Main surface"),
    ...glassFields("header", "glass-header", "Header surface"),
    ...glassFields("cards", "glass-cards", "Author cards"),
    {
      path: "design.typography.relief",
      section: "typography",
      group: "Text relief",
      label: "Treatment",
      kind: "select",
      options: { flat: "Flat", engraved: "Engraved", raised: "Raised" },
    },
    {
      path: "design.typography.depth",
      section: "typography",
      group: "Text relief",
      label: "Depth",
      kind: "slider",
      unit: "px",
      min: TASK_DESIGN_RANGES.textDepth[0],
      max: TASK_DESIGN_RANGES.textDepth[1],
      disabled: (styles) => styles.design.typography.relief === "flat",
    },
    {
      path: "design.layout.showHeader",
      section: "layout",
      group: "Widget header",
      label: "Show header",
      kind: "switch",
    },
    {
      path: "design.layout.title",
      section: "layout",
      group: "Widget header",
      label: "Title",
      kind: "text",
      maxLength: TASK_TITLE_MAX_LENGTH,
      hidden: (styles) => !styles.design.layout.showHeader,
    },
    {
      path: "design.layout.titleAlignment",
      section: "layout",
      group: "Widget header",
      label: "Title alignment",
      kind: "select",
      options: { start: "Start", center: "Center", end: "End" },
      hidden: (styles) => !styles.design.layout.showHeader,
    },
    {
      path: "design.layout.headerGap",
      section: "layout",
      group: "Widget header",
      label: "Space below header",
      kind: "slider",
      unit: "px",
      min: TASK_DESIGN_RANGES.headerGap[0],
      max: TASK_DESIGN_RANGES.headerGap[1],
      hidden: (styles) => !styles.design.layout.showHeader,
    },
    {
      path: "design.layout.showAuthorNames",
      section: "layout",
      group: "Author cards",
      label: "Show author names",
      kind: "switch",
    },
    {
      path: "design.layout.showAuthorProgress",
      section: "layout",
      group: "Author cards",
      label: "Show author progress",
      kind: "switch",
    },
    {
      path: "design.layout.useTwitchColors",
      section: "layout",
      group: "Author cards",
      label: "Use Twitch chat colors",
      kind: "switch",
    },
    {
      path: "design.layout.authorTint",
      section: "layout",
      group: "Author cards",
      label: "Author heading tint",
      kind: "slider",
      unit: "%",
      min: TASK_DESIGN_RANGES.authorTint[0],
      max: TASK_DESIGN_RANGES.authorTint[1],
    },
    {
      path: "design.layout.showStatusLabels",
      section: "layout",
      group: "Task rows",
      label: "Show Active / Started labels",
      kind: "switch",
    },
    {
      path: "design.layout.activeTint",
      section: "layout",
      group: "Task rows",
      label: "Active task tint",
      kind: "slider",
      unit: "%",
      min: TASK_DESIGN_RANGES.activeTint[0],
      max: TASK_DESIGN_RANGES.activeTint[1],
    },
    {
      path: "design.layout.rowGap",
      section: "layout",
      group: "Task rows",
      label: "Row spacing",
      kind: "slider",
      unit: "px",
      min: TASK_DESIGN_RANGES.rowGap[0],
      max: TASK_DESIGN_RANGES.rowGap[1],
    },
    // Colors
    {
      path: "header.background.color",
      group: "Header",
      label: "Background",
      section: "colors",
      kind: "color",
    },
    { path: "header.fontColor", group: "Header", label: "Text", section: "colors", kind: "color" },
    {
      path: "header.border.color",
      group: "Header",
      label: "Border",
      section: "colors",
      kind: "color",
    },
    {
      path: "body.background.color",
      group: "Body",
      label: "Background",
      section: "colors",
      kind: "color",
    },
    { path: "body.border.color", group: "Body", label: "Border", section: "colors", kind: "color" },
    {
      path: "task.background.color",
      group: "Task rows",
      label: "Background",
      section: "colors",
      kind: "color",
    },
    { path: "task.fontColor", group: "Task rows", label: "Text", section: "colors", kind: "color" },
    {
      path: "task.usernameColor",
      group: "Task rows",
      label: "Fallback username",
      section: "colors",
      kind: "color",
      hint: "Used when a viewer has no Twitch chat color.",
    },
    {
      path: "task.border.color",
      group: "Task rows",
      label: "Border",
      section: "colors",
      kind: "color",
    },
    {
      path: "taskDone.background.color",
      group: "Done tasks",
      label: "Background",
      section: "colors",
      kind: "color",
    },
    {
      path: "taskDone.fontColor",
      group: "Done tasks",
      label: "Text",
      section: "colors",
      kind: "color",
    },
    {
      path: "checkbox.background.color",
      group: "Checkbox",
      label: "Background",
      section: "colors",
      kind: "color",
    },
    {
      path: "checkbox.border.color",
      group: "Checkbox",
      label: "Border",
      section: "colors",
      kind: "color",
    },
    {
      path: "checkbox.tickColor",
      group: "Checkbox",
      label: "Tick",
      section: "colors",
      kind: "color",
    },
    {
      path: "bullet.color",
      group: "Bullet",
      label: "Bullet",
      section: "colors",
      kind: "color",
      hidden: bulletsHidden,
    },
    // Typography
    {
      path: "fonts.header",
      group: "Fonts",
      label: "Header font",
      section: "typography",
      kind: "font",
    },
    { path: "fonts.body", group: "Fonts", label: "Body font", section: "typography", kind: "font" },
    {
      path: "header.fontSize",
      group: "Header",
      label: "Font size",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "24px",
    },
    {
      path: "task.fontSize",
      group: "Task rows",
      label: "Font size",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "16px",
    },
    {
      path: "checkbox.tickIcon",
      group: "Checkbox",
      label: "Tick icon",
      section: "typography",
      kind: "icon",
    },
    {
      path: "checkbox.tickSize",
      group: "Checkbox",
      label: "Tick size",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "14px",
    },
    {
      path: "bullet.icon",
      group: "Bullet",
      label: "Icon",
      section: "typography",
      kind: "icon",
      hidden: bulletsHidden,
    },
    {
      path: "bullet.size",
      group: "Bullet",
      label: "Size",
      section: "typography",
      kind: "length",
      unit: "px",
      placeholder: "16px",
      hidden: bulletsHidden,
    },
    // Layout
    {
      path: "display.showDone",
      group: "Display",
      label: "Show done tasks",
      hidden: (styles) => styles.design.checkin.enabled,
      section: "layout",
      kind: "switch",
    },
    {
      path: "display.showCount",
      group: "Display",
      label: "Show task count",
      section: "layout",
      kind: "switch",
    },
    {
      path: "display.useCheckboxes",
      group: "Display",
      label: "Checkboxes",
      section: "layout",
      kind: "switch",
      hint: (s) =>
        s.display.useCheckboxes ? "Bullet options appear when checkboxes are off." : null,
    },
    {
      path: "display.crossOnDone",
      group: "Display",
      label: "Cross out done tasks",
      section: "layout",
      kind: "switch",
    },
    {
      path: "display.numberOfLines",
      group: "Display",
      label: "Lines per task",
      section: "layout",
      kind: "slider",
      min: TASK_NUMBER_LIMITS["display.numberOfLines"][0],
      max: TASK_NUMBER_LIMITS["display.numberOfLines"][1],
    },
    {
      path: "scroll.enabled",
      group: "Scroll",
      label: "Scroll long lists",
      section: "layout",
      kind: "switch",
    },
    {
      path: "scroll.pixelsPerSecond",
      group: "Scroll",
      label: "Speed (px/s)",
      section: "layout",
      kind: "slider",
      min: TASK_NUMBER_LIMITS["scroll.pixelsPerSecond"][0],
      max: TASK_NUMBER_LIMITS["scroll.pixelsPerSecond"][1],
      disabled: scrollOff,
    },
    {
      path: "scroll.gapBetweenLoops",
      group: "Scroll",
      label: "Loop gap",
      section: "layout",
      kind: "slider",
      min: TASK_NUMBER_LIMITS["scroll.gapBetweenLoops"][0],
      max: TASK_NUMBER_LIMITS["scroll.gapBetweenLoops"][1],
      unit: "px",
      disabled: scrollOff,
    },
    {
      path: "header.height",
      group: "Header",
      label: "Height",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "60px",
    },
    {
      path: "header.padding",
      hint: "One to four values, like 8px 12px.",
      group: "Header",
      label: "Padding",
      section: "layout",
      kind: "length",
      placeholder: "10px",
    },
    {
      path: "header.border.width",
      group: "Header",
      label: "Border width",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "2px",
    },
    {
      path: "header.border.radius",
      group: "Header",
      label: "Corner radius",
      section: "layout",
      kind: "length",
      placeholder: "8px",
    },
    {
      path: "body.padding.vertical",
      group: "Body",
      label: "Vertical padding",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "10px",
    },
    {
      path: "body.padding.horizontal",
      group: "Body",
      label: "Horizontal padding",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "10px",
    },
    {
      path: "body.border.width",
      group: "Body",
      label: "Border width",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "2px",
    },
    {
      path: "body.border.radius",
      group: "Body",
      label: "Corner radius",
      section: "layout",
      kind: "length",
      placeholder: "8px",
    },
    {
      path: "task.padding",
      hint: "One to four values, like 8px 12px.",
      group: "Task rows",
      label: "Padding",
      section: "layout",
      kind: "length",
      placeholder: "8px",
    },
    {
      path: "task.marginBottom",
      group: "Task rows",
      label: "Margin bottom",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "8px",
    },
    {
      path: "task.maxWidth",
      group: "Task rows",
      label: "Max width",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "300px",
    },
    {
      path: "task.border.width",
      group: "Task rows",
      label: "Border width",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "2px",
    },
    {
      path: "task.border.radius",
      group: "Task rows",
      label: "Corner radius",
      section: "layout",
      kind: "length",
      placeholder: "8px",
    },
    {
      path: "checkbox.size",
      group: "Checkbox",
      label: "Size",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "20px",
    },
    {
      path: "checkbox.border.width",
      group: "Checkbox",
      label: "Border width",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "2px",
    },
    {
      path: "checkbox.border.radius",
      group: "Checkbox",
      label: "Corner radius",
      section: "layout",
      kind: "length",
      placeholder: "4px",
    },
    {
      path: "checkbox.margin.top",
      group: "Checkbox",
      label: "Margin top",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "2px",
    },
    {
      path: "checkbox.margin.left",
      group: "Checkbox",
      label: "Margin left",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "0px",
    },
    {
      path: "checkbox.margin.right",
      group: "Checkbox",
      label: "Margin right",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "8px",
    },
    {
      path: "bullet.margin.top",
      group: "Bullet",
      label: "Margin top",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "2px",
      hidden: bulletsHidden,
    },
    {
      path: "bullet.margin.left",
      group: "Bullet",
      label: "Margin left",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "0px",
      hidden: bulletsHidden,
    },
    {
      path: "bullet.margin.right",
      group: "Bullet",
      label: "Margin right",
      section: "layout",
      kind: "length",
      unit: "px",
      placeholder: "8px",
      hidden: bulletsHidden,
    },
    // Opacity
    {
      path: "header.background.opacity",
      group: "Header",
      label: "Background",
      section: "opacity",
      kind: "opacity",
    },
    {
      path: "body.background.opacity",
      group: "Body",
      label: "Background",
      section: "opacity",
      kind: "opacity",
    },
    {
      path: "task.background.opacity",
      group: "Task rows",
      label: "Background",
      section: "opacity",
      kind: "opacity",
    },
    {
      path: "taskDone.background.opacity",
      group: "Done tasks",
      label: "Background",
      section: "opacity",
      kind: "opacity",
    },
    {
      path: "checkbox.background.opacity",
      group: "Checkbox",
      label: "Background",
      section: "opacity",
      kind: "opacity",
    },
  ],
  TASK_LENGTH_LIMITS,
);

/** Every leaf path of a plain style object, in key order. */
export function leafPaths(value: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child !== null && typeof child === "object" && !Array.isArray(child)
      ? leafPaths(child as Record<string, unknown>, path)
      : [path];
  });
}

/** The value at a dot path. */
export function getAtPath(value: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], value);
}

/** A copy of `value` with the leaf at `path` replaced; every object on the way is copied. */
export function setAtPath<T>(value: T, path: string, next: unknown): T {
  const [key, ...rest] = path.split(".");
  if (key === undefined) return value;
  const node = value as Record<string, unknown>;
  return {
    ...node,
    [key]: rest.length === 0 ? next : setAtPath(node[key], rest.join("."), next),
  } as T;
}

/** `styles` with every key of `section` set back to its value in `defaults`. */
export function resetSection<T>(
  styles: T,
  defaults: T,
  fields: readonly StyleField<T>[],
  section: StyleSection,
): T {
  return fields
    .filter((field) => field.section === section)
    .reduce((next, field) => setAtPath(next, field.path, getAtPath(defaults, field.path)), styles);
}

/** Whether any key of `section` differs from `defaults` (the reset would change something). */
export function sectionDiffers<T>(
  styles: T,
  defaults: T,
  fields: readonly StyleField<T>[],
  section: StyleSection,
): boolean {
  return fields.some(
    (field) =>
      field.section === section &&
      getAtPath(styles, field.path) !== getAtPath(defaults, field.path),
  );
}
