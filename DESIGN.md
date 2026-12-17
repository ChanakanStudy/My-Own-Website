---
name: Everyday with ซูหงอน
description: A research logbook for everyday life (timetable, homework, today).
colors:
  paper: "#f8f9fb"
  paper-solid: "#ffffff"
  ink: "#141d3d"
  ink-2: "#46507a"
  ink-3: "#69719a"
  royal: "#1d3fa6"
  cover: "#1a3684"
  kaesad: "#e8542a"
  kaesad-ink: "#bf3c14"
typography:
  ui: "IBM Plex Sans Thai 400/500/600"
  figures: "IBM Plex Mono 400/500 (times, entry numbers only)"
---

# Design: the lab notebook

The owner is an inventor and researcher (ITEX, KIDE, SIIF medals) at Princess Chulabhorn
Science High School Suphanburi, aiming for CEDT at Chulalongkorn. So the planner is a
research logbook, not a generic dashboard.

## The idea

- **Signing in** is the closed hardcover in school royal blue, with a white cover label.
  The form is written on the label's lines. The button says เปิดสมุด (open the notebook),
  and signing in swings the cover open over the first page.
- **Every day is one numbered entry.** The entry number is the day of the year
  (1 Jan = 1, 18 Dec = 352). It appears on the cover label, in the contents list and in
  today's page header.
- **Inside**, the cover stays on the left as the contents list (dotted leaders, page refs),
  and each module is a page of 5 mm grid paper with a lab-notebook header box:
  เรื่อง (topic) | a key number | a second key number or the date.
- Every page ends with a signature line: ผู้บันทึก ซูหงอน, and "failure is data, not defeat",
  the owner's own line.

## Color rules

- Surfaces stay neutral: cool white paper with a faint blue grid.
- Royal blue (PCSHS) carries structure: header boxes, numbers, the cover, primary buttons, checks.
- แคแสด orange (the school tree) means **today** and nothing else: the now line, today's
  column, work due today, anything late, today's date stamp on the cover.
- Subject colors are the user's own data; they show as washed blocks with a darker key stripe.

## Type

- IBM Plex Sans Thai for everything; 400 body, 500 labels, 600 page titles.
- IBM Plex Mono only for figures: times, entry numbers, counts.
- Sentence case, no all-caps labels.

## Motion

- On the cover: the date stamp lands once.
- Signing in: the cover swings open (820 ms).
- Wrong password: the form lines shake.
- Everything respects prefers-reduced-motion.
