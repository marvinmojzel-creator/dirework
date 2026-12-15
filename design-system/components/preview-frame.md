---
source: apps/web/src/components/preview-frame.tsx
tokens: [color.scheme, radius]
---

# Preview Frame

## Purpose

Enlarge the live OBS preview or the draft Theme Center scene without duplicating a browser source.

## Anatomy

A proportionally sized stage, an Enlarge preview button and a native modal dialog with a close button.

## Props and variants

`size` describes the source dimensions. `children` is the current stage.

## States

The stage is either inline or in the dialog. Closing the dialog returns it to its original location.

## Accessibility

Escape closes the modal. The native dialog manages focus and the button labels describe their actions.

## Do / Don't

Keep a single preview mounted to avoid duplicate polling.
