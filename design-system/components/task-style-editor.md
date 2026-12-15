---
source: apps/web/src/components/theme-center/task-style-editor.tsx
tokens: [color.scheme, radius, tracking]
---

# Task Style Editor

## Purpose

Theme Center editor for the task-list overlay's styles: the Tasks tab of `/dashboard/styles` (`styles-page.tsx`). A controlled form over `TaskStylesConfig`; every edit emits a full new styles object that the page holds as unsaved working state (driving `StylePreviewPanel`) until Save.

## Anatomy

Stacked `SectionGroup`s built from the task field list and `FieldRow` controls.

| Section | Default | Fields |
|---|---|---|
| Color palettes & generator | collapsed | Eight palettes and three generated harmonies, optionally applied to the timer |
| Check-in & focus | collapsed | Board mode, automatic check-in, focus selection, countdown, completion, checkout, help, profile, statistics and motion |
| Colors | open | Backgrounds, text, borders, username, checkbox, and bullet colors |
| Typography | collapsed | Fonts, text sizes and relief, tick and bullet icons |
| Layout | collapsed | Header title and alignment, author and status visibility, tints, row spacing, shape, padding and scroll |
| Opacity | collapsed | Background opacity for each part |
| Widget glass | collapsed | Master switch, light color, main surface material and lighting |
| Header glass | collapsed | Independent material and lighting for the title bar |
| Card glass | collapsed | Independent material and lighting for the cards grouped by author |

## Props and variants

| Prop | Type | Notes |
|---|---|---|
| `styles` | `TaskStylesConfig` | Controlled |
| `onTimerChange` | Optional timer setter | Enables timer palette sync |
| `onChange` | `Dispatch<SetStateAction<TaskStylesConfig>>` | The page's state setter; every edit is an updater on the current draft, and nested objects (e.g. `body.padding`) are copied by the editor |

## States

- Checkboxes on: a note says bullet options appear when they are off.
- Inline validation per row against the field's range (`lengthFieldError` in `lib/style-fields.ts`: the `cssLengthSchema` allowlist, then `TASK_LENGTH_LIMITS` from `@dirework/api/style-limits`, the bound the save schema applies); the error names the range, and Save is blocked while one is out of range.

## Accessibility

- Every control has a unique `task-style-*` id bound to its label; sliders use `aria-labelledby`.
- Collapsed sections are `SectionGroup` disclosures (keyboard-operable buttons).

## Do / Don't

- **Do** use the shared glass controls and bounds for each surface.
- **Do** keep the edit-then-Save model; the page's Save bar persists, and e2e expects "Styles saved".
- **Don't** add a field the server's task style schema doesn't accept.
- **Don't** open every section by default; rarely-tuned groups start collapsed.
