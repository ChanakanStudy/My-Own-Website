---
name: ChanakanStudy
description: A dark personal hub for work and tools.
colors:
  background: "#0f1416"
  surface: "#151b1e"
  hover: "#1c2426"
  text: "#f4f4eb"
  muted: "#bcc3c7"
  line: "#505b60"
  accent: "#cdef8c"
typography:
  display:
    fontFamily: "Almarai, system-ui, sans-serif"
    fontSize: "clamp(2rem, 8.5vw, 6rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "system-ui, sans-serif"
    fontSize: "clamp(1rem, 2.2vw, 1.9375rem)"
    lineHeight: 1.4
  title:
    fontFamily: "Almarai, system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 2.5vw, 2.375rem)"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "clamp(0.9375rem, 1.65vw, 1.5rem)"
    lineHeight: 1.35
  brand:
    fontFamily: "Almarai, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
rounded:
  panel: "0.75rem"
spacing:
  gutter: "clamp(1rem, 1.5vw, 1.5rem)"
  row-inline: "clamp(1rem, 2.9vw, 2.75rem)"
  row-gap: "clamp(1rem, 3.2vw, 3rem)"
components:
  brand-lockup:
    textColor: "{colors.text}"
    typography: "{typography.brand}"
  destination-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    width: "min(100%, 50.25rem)"
  destination-row:
    textColor: "{colors.text}"
    typography: "{typography.title}"
    padding: "0.875rem clamp(1rem, 2.9vw, 2.75rem)"
  destination-row-hover:
    backgroundColor: "{colors.hover}"
---

# Design System — ChanakanStudy

## Overview

**Creative North Star** — The Dark Launcher

The angular CS mark and the owner’s name establish a clear point of arrival. A matte graphite canvas gives the identity room, and the next actions sit together in a single frame.

- Lime identifies the mark, navigation icons, and keyboard focus.
- Fine rules separate regions and adjacent destinations.
- Fluid type and spacing carry the same hierarchy to narrow screens.

## Colors

### Primary

- **Soft Lime** accents the CS mark, destination icons and arrows, keyboard focus, and text selection.

### Neutral

- **Matte Graphite**, **Panel Graphite**, and **Raised Graphite** distinguish the canvas, the destination panel, and its interactive highlight.
- **Warm White** carries names and prominent copy. **Cool Mist** carries destination captions, status text, and the footer. **Slate Rule** frames the panel and separates rows and page regions.

## Typography

Almarai Bold sets the owner’s name, brand label, and destination titles. System sans sets the introductory caption, destination captions, status text, and footer. Keep the name largest and the destination title visually stronger than its caption.

## Layout

The page stacks a slim brand bar, a flexible main region, and a ruled footer. The centered launcher takes the available width up to `50.25rem`, inside the fluid page gutter. Destinations retain the same three columns as the viewport narrows, with the middle column free to shrink and wrap.

At `40rem` and below, the brand bar and footer become shorter and the brand mark and label shrink. At `48rem` height and below on viewports at least `40rem` wide, main padding contracts to `1.75rem` on both ends.

## Elevation & Depth

Tonal layering and thin borders create separation. The destination panel sits one tone above the page, and hover and keyboard focus shift the active row to the raised tone. An inset lime outline gives keyboard focus a second cue.

## Shapes

The mark uses sharp cuts. The panel has softly rounded outer corners and straight dividers between rows. The first and last rows follow the panel corners where they meet the frame.

## Components

### Brand lockup

Place the lime CS mark beside the site name, with a thin vertical rule between them. Use the existing monogram asset. The adjacent name supplies the text equivalent, so the image has empty alternative text.

### Destination navigation

Give each destination a full-width row with a lime outline icon, a title and caption, and a trailing arrow. Pending destinations use grouped native disclosures. Enter or Space on a focused row reveals its status directly beneath it and closes any previously open row. The arrow turns a quarter turn while open. With reduced motion enabled, the arrow changes direction immediately.

## Do's and Don'ts

- Do keep related destinations in one framed group with a fine divider between rows.
- Do preserve the inset lime focus outline and a full-row target.
- Do reserve the disclosure pattern for destinations that show a status in place.
