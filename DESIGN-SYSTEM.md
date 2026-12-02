---
name: "Verbe — Editorial Conjugation Studio"
description: "High-contrast minimalist editorial design system for a daily French verb conjugation trainer, inspired by contemporary studio galleries and tactile card rituals."
---

## Overview

Verbe is a calm, focused daily French verb conjugation studio. Every day presents a single French verb and six core tenses as tactile cards on a pristine gallery canvas. The interface pairs stark typographic clarity with warm terracotta accents and expressive card-back illustrations unlocked when a tense is mastered on the first daily attempt.

The visual language is **Minimalist Editorial**: generous white space, crisp ink-black typography, hair-thin structural dividers, and signature asymmetric arch-cornered cards (`rounded-tl-arch`) that echo gallery print editions.

## Colors

The palette anchors on pure gallery white and deep studio ink (`#000000` / `#1C1B1B`), punctuated by a warm terracotta accent (`#A63A21`) for daily attempt indicators, active focus states, and unlocked milestones.

- **Primary:** Deep studio ink for the daily verb centerpiece, primary actions, and active tense headers.
- **Secondary:** Warm terracotta for daily attempt badges, streak accents, and interactive highlights.
- **Surfaces:** Pure white canvas with subtle warm-stone tonal steps (`surface-container-low`, `surface-container`) for card fronts and input wells.
- **Success:** Botanical forest green reserved strictly for verified correct conjugations.

```yaml
colors:
  accent: "#A63A21"
  success: "#1E6B43"
  on-success: "#FFFFFF"
  light:
    primary: "#000000"
    on-primary: "#FFFFFF"
    primary-container: "#1C1B1B"
    on-primary-container: "#858383"
    secondary: "#A63A21"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDAD2"
    on-secondary-container: "#6F1300"
    tertiary: "#000000"
    on-tertiary: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFFFFF"
    on-background: "#1C1B1B"
    surface: "#FFFFFF"
    surface-dim: "#DDD9D8"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F7F3F2"
    surface-container: "#F1EDEC"
    surface-container-high: "#EBE7E6"
    surface-container-highest: "#E5E2E1"
    on-surface: "#1C1B1B"
    surface-variant: "#E0E3E3"
    on-surface-variant: "#444748"
    outline: "#747878"
    outline-variant: "#C4C7C7"
    inverse-surface: "#313030"
    inverse-on-surface: "#F4F0EF"
  dark:
    primary: "#C8C6C5"
    on-primary: "#313030"
    primary-container: "#141414"
    on-primary-container: "#807E7E"
    secondary: "#FFB4A3"
    on-secondary: "#630F00"
    secondary-container: "#89250E"
    on-secondary-container: "#FFA089"
    tertiary: "#CAC6C4"
    on-tertiary: "#32302F"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#141313"
    on-background: "#E5E2E1"
    surface: "#141313"
    surface-dim: "#141313"
    surface-bright: "#3A3939"
    surface-container-lowest: "#0E0E0E"
    surface-container-low: "#1C1B1B"
    surface-container: "#201F1F"
    surface-container-high: "#2B2A2A"
    surface-container-highest: "#353434"
    on-surface: "#E5E2E1"
    surface-variant: "#444748"
    on-surface-variant: "#C4C7C7"
    outline: "#8E9192"
    outline-variant: "#444748"
    inverse-surface: "#E5E2E1"
    inverse-on-surface: "#313030"
```

## Typography

A three-voice editorial hierarchy supporting both Cyrillic UI copy and French diacritics: **STIX Two Text** for commanding literary display titles (the daily verb and tense headers), **Commissioner** for crisp UI labels, pronouns, and conjugation inputs, and **Source Code Pro** for studio metadata, timestamps, and attempt counters.

```yaml
typography:
  display-lg:
    fontFamily: "STIX Two Text"
    fontSize: 72px
    fontWeight: 700
    lineHeight: 76px
    letterSpacing: -1.5px
  display-lg-mobile:
    fontFamily: "STIX Two Text"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.75px
  display-md:
    fontFamily: "STIX Two Text"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 46px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "STIX Two Text"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "STIX Two Text"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Commissioner"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.5px
```

## Layout & Spacing

Desktop-first **Fixed-Max-Width Gallery Grid** (`max-w-[1360px]`) centered on a full-bleed white canvas. The top region frames the daily verb centerpiece with generous breathing room; the lower region presents all six tense cards in a balanced 6-column horizontal strip (`grid-cols-6`) with `16px` gutters so every tense is scannable at once without scrolling. On smaller viewports, the grid collapses to 3 columns (`md:grid-cols-3`) and 1 column (`grid-cols-1`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Flat tonal layering with crisp `1px` ghost outlines (`outline-variant`) instead of drop shadows. Interactive focus shifts an input well from `surface-container-low` to `surface-container-lowest` with a `1px` `primary` border. Flipped reward cards rely on full-bleed artwork edge-to-edge within the card frame.

## Shapes

Clean architectural rectangles paired with a signature **asymmetrical top-left arch** (`rounded-tl-arch`, `48px`) on the six tense cards, directly echoing editorial gallery print cards. Inputs and buttons use crisp `8px` (`DEFAULT`) or `9999px` (`full`) pill radii.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  arch: 48px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and tactile. Input focus and button feedback respond in `100ms`, while a solved tense card performs a deliberate `500ms` 3D Y-axis flip to unveil its back-side illustration. All motion respects `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  card-flip:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, precise, encouraging without fluff. Example: *"1 попытка в день · Осталась 1"* instead of *"Ура! Попробуй угадать!"*.
- **Capitalisation:** Sentence case for Russian UI labels and hints; standard French orthography for verb infinitives, tense names, and pronouns (`je`, `tu`, `il / elle`, `nous`, `vous`, `ils / elles`).
- **Button and action labels:** Clear verb phrases (*"Проверить"*, *"Перевернуть"*, *"Открыть формы"*).
- **Error & locked states:** When the single daily attempt is used with errors, highlight the incorrect inputs in `error` and reveal the correct form cleanly without nagging.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
