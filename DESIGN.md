---
name: TeacherHub
description: Clean white product with one strong blue, for independent English teachers and their students.
colors:
  blue: "#2450FF"
  blue-hover: "#1A3CCB"
  blue-pale: "#E9EDFF"
  blue-soft: "#CBD5FF"
  on-blue: "#E4E9FF"
  black: "#0A0A0A"
  white: "#FFFFFF"
  wash: "#FAFAFA"
  canvas: "#F4F5F7"
  tint: "#F0F0F0"
  hairline: "#E5E5E5"
  field-line: "#808080"
  gray-text: "#5C5F66"
  alert: "#B3261E"
typography:
  hero:
    fontFamily: "General Sans, sans-serif"
    fontSize: "clamp(2.375rem, 6vw, 3.75rem)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
  heading:
    fontFamily: "General Sans, sans-serif"
    fontSize: "clamp(1.875rem, 4.5vw, 3rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.035em"
  screen-title:
    fontFamily: "General Sans, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  title:
    fontFamily: "General Sans, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  body:
    fontFamily: "General Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "General Sans, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  control: "12px"
  card: "20px"
  panel: "24px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  section: "80px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.blue-hover}"
  button-outline:
    backgroundColor: "{colors.white}"
    textColor: "{colors.black}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 20px"
  now-card:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: "20px"
  card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.black}"
    rounded: "{rounded.card}"
    padding: "16px"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.black}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 14px"
---

# Design System: TeacherHub

<!-- Written before the web app exists. Once apps/web has real tokens and components, refresh it with `/impeccable document`. -->

## Overview

**Creative North Star: "The Clean Page"**

White space, near-black type and one strong blue. Large, tightly set headlines carry the
personality; everything else stays small and calm. Controls are soft pills, content sits
in generously rounded cards, and one solid blue card marks what matters now.

References shown by the product owner set the mood only. The layouts, copy and components
here are TeacherHub's own. Never reproduce another product's page structure, headline
pattern, logo, mascot, copy or images.

The approved look of the landing page and dashboard, with its animations, is in
[docs/design/landing-preview.html](docs/design/landing-preview.html). Match its layout and
motion, but rebuild it with real components. Its students, prices and plans are placeholders;
the published prices are the ones under Pricing.

**Key Characteristics:**

- White, near-black and one blue. No second accent.
- One typeface, with contrast coming from size and weight.
- Pill buttons, rounded cards, 1px hairlines.
- One blue card per app screen.
- Motion on the landing page tells the story of a lesson; the app stays still.
- Light theme only in the MVP.

## Colors

### Primary
- **Blue** (`blue`): primary buttons, the now card, links, focus rings, progress and the
  current item in charts. `blue-hover` is its hover state and the text color on
  `blue-pale`. `on-blue` is secondary text inside blue areas.
- **Pale Blue** (`blue-pale`): the active navigation item, editable values, vocabulary
  chips. **Soft Blue** (`blue-soft`): the other bars in a chart.

### Neutral
- **Black** (`black`): text and headlines.
- **White** (`white`): the page and the cards. **Wash** (`wash`): the mobile app background.
- **Canvas** (`canvas`): the desktop dashboard and pricing section background.
- **Tint** (`tint`): avatars and neutral chips.
- **Hairline** (`hairline`): card borders and dividers.
- **Field Line** (`field-line`): borders of form controls.
- **Gray Text** (`gray-text`): secondary text. No lighter gray is allowed for text.

### Functional exception
- **Alert** (`alert`): form errors, overdue charges and destructive actions. Nothing else.

### Named Rules

**The One Blue Card Rule.** In the app, at most one blue card per screen, for what
matters now: the current or next lesson, or the amount due today. Buttons do not count.

**The One Accent Rule.** Never add a second accent. Levels, billing types and statuses are
told apart by label, weight or icon.

**The Never Color Alone Rule.** Every status has a word or an icon. Overdue uses `alert`
with the word "Atrasada".

## Typography

**Typeface:** General Sans, from Fontshare. Self-host it with `next/font/local` and keep
its license file in the repository.

### Hierarchy
- **Hero** (600, up to 3.75rem): landing headline only, two short lines at most.
- **Heading** (600, up to 3rem): landing section headings.
- **Screen title** (600, 1.75rem): one per app screen.
- **Title** (600, 1.125rem): card titles, section titles, student names in detail views.
- **Body** (400, 1rem): default text. Inputs never go below 16px, or iOS zooms in.
- **Label** (500, 0.875rem): metadata, form labels, chips. Navigation labels may be
  0.75rem; nothing is smaller.

Use tabular numerals for times, money and credits. Sentence case everywhere, except the
optional small tracked line above a landing heading. Never use that line inside the app.
Mark English lesson content with `lang="en"`.

## Layout

- **Landing:** 1096px content width, left-aligned. It is built from working pieces of the
  product, not from a row of phone mockups. Order:
  1. Hero: headline on the left, the **lesson timeline** on the right (lesson, log,
     summary, payment, each with its time).
  2. Blue panel with 32px corners, holding the desktop dashboard cut off at its bottom edge.
  3. **Rule sentence**: the teacher's policy written as one large sentence, with each
     editable value in a pale blue pill the visitor can tap.
  4. Student area, with one phone.
  5. Pricing.
  6. One closing line and one button.
  On phones, everything stacks and the timeline goes below the headline.
- **App:** design at 375px first, with 16px gutters. The teacher area gets a left sidebar
  from 1024px and uses the width for list plus detail. The student area is one column, at
  most 640px wide.
- App content is left-aligned. Numbers in lists are right-aligned.
- **Desktop dashboard ("Hoje"):** navigation (200px), then the date, a greeting, and four
  white tiles on `canvas`: today's checklist (tall), the lesson in progress (the blue card,
  with a running clock), lessons per weekday, and upcoming lessons with credits used.
- Touch targets are at least 44px. The main action of a form sticks to the bottom on phones.

## Elevation & Depth

Cards are flat, with a 1px `hairline` border and no shadow. Only floating elements cast
one: the bottom navigation, menus, dialogs and toasts (`0 8px 30px rgb(0 0 0 / 0.10)`).

## Shapes

`pill` for buttons, chips, tabs and the bottom navigation. `card` for app cards, `panel`
for large landing panels and dialogs, `control` for inputs. Avatars are circles with
initials.

The screens drawn on the landing page follow the preview at their own small scale: 6px checkboxes,
8px chart bars, a phone frame with 52px corners, and the next lesson's time at 2.5rem (2rem below
360px).

## Components

- **Buttons:** blue pill for the main action, outlined pill for the others. One primary
  per screen. Labels are a verb and its object ("Salvar aula"). An arrow icon is allowed
  only when the button navigates. Focus is a 2px `blue` ring with a 3px offset, `white`
  inside blue areas.
- **Now card (signature):** blue card with the next lesson, its time as the largest text
  and its action as a white pill.
- **Bottom navigation:** floating white pill with icon and label. The active item sits on
  a `blue-pale` pill, in `blue-hover`.
- **Rule sentence (signature):** also used in the policy setup, where each pill opens its
  options. On the landing page it is set from 1.5rem to 2.75rem (500), its own size between
  title and heading. The sentence always reads as correct Portuguese with any value chosen.
- **Segmented tabs:** pills in one row that scrolls horizontally. The active one is blue.
- **Lists:** rows in one card, separated by hairlines: avatar, name, one line of detail,
  and the status or value on the right.
- **Pricing:** three white cards on `canvas`, the recommended one in `blue`, taller and
  with a white button. Each has a name, who it is for, price per month, one button and a
  short feature list. The product owner set the monthly prices: Início R$ 29,90, Profissional
  R$ 49,90 (recommended, and the plan the API sells by default) and Sem limite R$ 89,90. Change
  them only on the owner's decision, and never publish invented prices.
- **Metric tiles:** at most two on the teacher's phone home, always below the now card.
- **Correction:** the student's sentence struck through in `gray-text`, with the corrected
  sentence in `black`, weight 600, below it. Use `<del>` and `<ins>`.
- **Inputs:** label always visible above. An error turns the border `alert` and adds a
  message saying how to fix it.
- **Empty states:** one sentence on what will appear here, and the action that fills it.
- **Icons:** Lucide, 1.75px stroke, always with a label in navigation.
- **App motion:** 150 to 200ms ease-out, only in response to an action.
- **Landing motion:** easing `cubic-bezier(0.22, 1, 0.36, 1)`, each scene plays once.
  - Hero: headline lines slide up, then the timeline draws and its cards arrive in order.
  - Dashboard: tilts flat as it scrolls in, with the two icon tiles moving at different
    speeds; then bars grow and one task checks itself off.
  - Rules: the first value changes three times, and stops for good if the visitor taps one.
  - Student area: the wrong sentence is struck through and the right one appears.
  - Pricing: the side cards slide out from behind the recommended one.
  - Animate only `transform`, `opacity` and small background sizes. Content is visible
    without JavaScript. With `prefers-reduced-motion`, everything appears in its final state.

shadcn/ui provides behavior and accessibility. Restyle it with these tokens.

## Do's and Don'ts

### Do:
- **Do** write interface copy in plain Brazilian Portuguese, in the words teachers use:
  "aula", "reposição", "cobrança", "remarcar".
- **Do** leave generous space around headlines and between groups.
- **Do** design the empty, loading, error and overdue states along with the main one.
- **Do** test with long names and with "R$ 1.250,00".
- **Do** meet WCAG 2.2 AA.

### Don't:
- **Don't** use gradients, decorative glass effects or stock illustrations.
- **Don't** loop animations, hijack scrolling or fade in every section.
- **Don't** set text in `hairline` or `field-line`.
- **Don't** use WhatsApp's green for buttons. Use its icon on a standard pill.
- **Don't** invent testimonials, user counts or prices on the landing page.
- **Don't** shame students about late payments: state the amount, the date and how to pay.
