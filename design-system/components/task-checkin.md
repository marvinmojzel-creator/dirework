---
source: apps/web/src/components/task-checkin.tsx
tokens: [overlay]
---

# Viewer check-in

## Purpose

Give one participant a short turn on the task overlay to choose a focus.

## Anatomy

The Classic layout pairs a circular Twitch image or initials with Twitch badges before the name.
Inset statistics sit above a ruled task heading, numbered satin cards and a centered
focus command. The sample uses the second visible task or the only remaining row.
The countdown and its progress bar describe what happens when the page closes. Long plans rotate in smaller groups within the same slot.

## Props and variants

`card` holds the current public page, `config` the saved task styles or preview draft.
Classic (stored as `banner`), centered and compact layouts share the panel and card glass settings.

## States

Loaded on demand. By default the panel unfolds to the right of the fixed board.
Left, right, above and below reserve a transparent area even while the viewer is away.
A choice, expiry or moderation closes the panel. Replace list keeps the full-page transition.
The gap is measured in source pixels and the alignment slider moves along the chosen edge.
Empty check-ins show a welcome. The last completion can show an eight-second celebration.
Initials remain visible until a picture loads and on image errors. The compact layout
keeps its text-only identity. Countdown progress stays in the horizontal bar.
The help bar uses the same optional chunk and can appear above or below the tasks.
The preview uses local example badges. OBS uses the viewer's Twitch images when available.
The preview stays visible until the owner switches pages.

## Accessibility

Numbers and a focus label accompany the color. Motion respects reduced motion.
Badge names are available as image alternatives. Long names and tasks wrap.

## Do / Don't

Keep numbering aligned with chat. Do not send hidden statistics to the browser.
