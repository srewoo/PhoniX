# DESIGN.md: PhoniX visual direction

Source: product owner answers during brainstorming (2026-11-30). The agent transcribed them; it did not invent them.

## Identity
- Product: PhoniX, a phonics learning app for children aged 4 to 12 (Android app + Chrome extension).
- Personality: warm, playful, calm. Encouraging, never pushy. Should not feel "babyish" to a 10 year old.
- Companion / mascot: an owl (original, simple SVG, drawn in the palette below). The child picks the owl's colour at first launch.

## Palette (owner chose "warmer / more playful")
- Base: warm cream `#FFF8EE`
- Core 1: soft peach `#F6C9A8`
- Core 2: butter yellow `#F7E3A1`
- Core 3: mint `#BFE3CF`
- Accent (one deliberate accent, used only on the primary "next/play" action): muted coral `#E07A5F`
- Text: deep cocoa `#3D2C2E` (never pure black)
- All text must meet WCAG AA against its background.

## Typography
- Andika (SIL, OFL): built for early literacy, single-storey "a" and "g" matching how children are taught to write. Bundled locally, works offline.
- Letters and words being taught are always very large.

## Mood and motion
- Soft and playful. Motion responds to the child (a letter snaps in, the owl hops when a sound is right). No idle looping.
- Slightly bouncy easing allowed for feedback moments. Respect `prefers-reduced-motion`.

## Sound
- Soft acoustic music per world (kalimba, soft piano, gentle marimba). Low by default, one-tap mute, ducks under speech.
- Feedback: soft chimes. Never a buzzer or "fail" sound.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2
