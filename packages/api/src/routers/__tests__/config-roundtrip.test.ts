import { describe, expect, it } from "vitest";

import {
  buildTimerStylesConfig,
  buildTaskStylesConfig,
  DEFAULT_TASK_STYLES,
  flattenTimerStyles,
  flattenTaskStyles,
  taskStylesInputSchema,
} from "../../config-shared";

describe("timer styles round-trip", () => {
  it("flatten → add id → build → should match original nested input", () => {
    const nested = {
      dimensions: { width: "280px", height: "280px" },
      background: { color: "#1a1a1a", opacity: 0.95, borderRadius: "22%" },
      ring: {
        enabled: true,
        trackColor: "#333333",
        trackOpacity: 0.6,
        fillColor: "#ffffff",
        fillOpacity: 1.0,
        width: 6,
        gap: 8,
      },
      text: {
        color: "#ffffff",
        outlineColor: "#000000",
        outlineSize: "0px",
        fontFamily: "Montserrat",
      },
      fontSizes: { label: "14px", time: "48px", cycle: "12px" },
    };

    const flat = flattenTimerStyles(nested);
    const dbRow = { id: "singleton", ...flat };
    const rebuilt = buildTimerStylesConfig(dbRow as never);

    expect(rebuilt).toEqual(nested);
  });
});

describe("task styles round-trip", () => {
  it("flatten → add id → build → should match original nested input", () => {
    const design = structuredClone(DEFAULT_TASK_STYLES.design);
    design.layout.title = "Fokusliste";
    design.glass.header.enabled = false;
    design.glass.panel.finish = "ribbed";
    design.glass.cards.blur = 7;
    const nested = {
      design,
      display: {
        showDone: true,
        showCount: true,
        useCheckboxes: true,
        crossOnDone: true,
        numberOfLines: 3,
      },
      fonts: { header: "Montserrat", body: "Roboto" },
      scroll: { enabled: true, pixelsPerSecond: 70, gapBetweenLoops: 100 },
      header: {
        height: "45px",
        background: { color: "#1a1a1a", opacity: 0.95 },
        border: { color: "#333", width: "1px", radius: "10px 10px 0 0" },
        fontSize: "18px",
        fontColor: "#ffffff",
        padding: "0 14px",
      },
      body: {
        background: { color: "#1a1a1a", opacity: 0.9 },
        border: { color: "#333", width: "1px", radius: "0 0 10px 10px" },
        padding: { vertical: "8px", horizontal: "8px" },
      },
      task: {
        background: { color: "#2a2a2a", opacity: 0.8 },
        border: { color: "#444", width: "1px", radius: "8px" },
        fontSize: "16px",
        fontColor: "#e0e0e0",
        usernameColor: "#ffffff",
        padding: "8px 10px",
        marginBottom: "4px",
        maxWidth: "100%",
      },
      taskDone: {
        background: { color: "#1a1a1a", opacity: 0.6 },
        fontColor: "#888888",
      },
      checkbox: {
        size: "18px",
        background: { color: "transparent", opacity: 0 },
        border: { color: "#666", width: "2px", radius: "4px" },
        margin: { top: "1px", left: "0px", right: "8px" },
        tickIcon: "check" as const,
        tickSize: "12px",
        tickColor: "#4ade80",
      },
      bullet: {
        icon: "dot" as const,
        size: "16px",
        color: "#888",
        margin: { top: "0px", left: "2px", right: "8px" },
      },
    };

    const flat = flattenTaskStyles(taskStylesInputSchema.parse(nested));
    const dbRow = { id: "singleton", ...flat };
    const rebuilt = buildTaskStylesConfig(dbRow as never);

    expect(rebuilt).toEqual(nested);
  });

  it("uses the current design defaults for rows saved before the controls existed", () => {
    const row = { ...flattenTaskStyles(DEFAULT_TASK_STYLES), designJson: "{}" };
    expect(buildTaskStylesConfig(row as never).design).toEqual(DEFAULT_TASK_STYLES.design);
  });

  it("rejects malformed or out-of-range glass values and keeps old clients' updates optional", () => {
    const design = structuredClone(DEFAULT_TASK_STYLES.design);
    design.glass.cards.blur = 33;
    expect(taskStylesInputSchema.safeParse({ design }).success).toBe(false);
    design.glass.cards.blur = 12;
    design.glass.lightColor = "red; opacity: 0";
    expect(taskStylesInputSchema.safeParse({ design }).success).toBe(false);
    expect(
      flattenTaskStyles(taskStylesInputSchema.parse({ scroll: { enabled: false } })),
    ).not.toHaveProperty("designJson");
  });
});

it("preserves 0027 glass settings and validates check-in page limits", () => {
  const { checkin, ...legacy } = structuredClone(DEFAULT_TASK_STYLES.design);
  legacy.glass.header.finish = "metallic";
  const built = buildTaskStylesConfig({
    ...flattenTaskStyles(DEFAULT_TASK_STYLES),
    designJson: JSON.stringify(legacy),
  } as never);
  expect(built.design.glass.header.finish).toBe("metallic");
  expect(built.design.checkin.enabled).toBe(false);
  for (const patch of [
    { accent: "url(x)" },
    { seconds: 0 },
    { pageSize: 0 },
    { effect: "invalid" },
    { position: "outside" },
    { panelGap: -1 },
    { panelSize: 151 },
    { boardWidth: 359 },
    { boardHeight: 1301 },
    { helpPosition: "middle" },
    { helpOpacity: -1 },
    { helpAlign: "other" },
    { helpCommand: "red; display:none" },
    { helpSize: 150 },
    { panelAlign: 110 },
    { prompt: "x".repeat(81) },
  ]) {
    expect(
      taskStylesInputSchema.safeParse({ design: { ...legacy, checkin: { ...checkin, ...patch } } })
        .success,
    ).toBe(false);
  }
});

it("updates the former focus defaults and preserves custom colors and copy", () => {
  const load = (accent: string, prompt: string) => {
    const styles = structuredClone(DEFAULT_TASK_STYLES);
    Object.assign(styles.design.checkin, { accent, secondary: "#88e9dc", prompt, enabled: true });
    return buildTaskStylesConfig(flattenTaskStyles(styles) as never).design.checkin;
  };
  expect(load("#d9b8ff", "What will you focus on?")).toMatchObject({
    layout: "banner",
    enabled: true,
    prompt: "Choose your focus",
    secondary: "#efd4ff",
  });
  expect(load("#abbbee", "Pick one")).toMatchObject({
    accent: "#abbbee",
    secondary: "#88e9dc",
    prompt: "Pick one",
  });
});

it("loads older check-in designs beside the board and round-trips placement", () => {
  const styles = structuredClone(DEFAULT_TASK_STYLES);
  const c = styles.design.checkin;
  const { position, panelGap, panelSize, panelAlign, ...old } = c;
  const load = (checkin: Partial<typeof c>) =>
    buildTaskStylesConfig({
      ...flattenTaskStyles(styles),
      designJson: JSON.stringify({ ...styles.design, checkin }),
    } as never).design.checkin;
  expect(load({ ...old, enabled: true, seconds: 48 })).toMatchObject({
    enabled: true,
    seconds: 48,
    position,
    panelGap,
    panelSize,
    panelAlign,
  });
  const next = { ...c, position: "below" as const, panelGap: 72, panelSize: 65, panelAlign: 89 };
  expect(load(next)).toEqual(next);
});
