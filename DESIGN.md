# DESIGN.md: PhoniX visual direction

Source: product owner answers during brainstorming (2026-11-30). The agent transcribed them; it did not invent them.

## Identity
- Product: PhoniX, a phonics learning app for children aged 4 to 12 (Android app + Chrome extension).
- Personality: warm, playful, calm. Encouraging, never pushy. Should not feel "babyish" to a 10 year old.
- Companion / mascot: an owl (original, simple SVG, drawn in the palette below). The child picks the owl's colour at first launch. Large head with swept ear tufts over a small body, coloured eyes, rows of chest feathers, folded wings and yellow toes; soft shading from the top left and a thin line in its own hue instead of a dark outline. When it teaches (welcome pages, lesson guide) it wears round glasses and holds a pointer; the child's own owl earns its clothes with stars. The brow is never angled down: at this size that reads as cross.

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

## Layout (added 2026-12-28)
- One main action per screen, and it is the only coral thing on it. On the map that is the play button for the next lesson; every other lesson is a small numbered stone.
- Type scale, in `tokens.css`: small 1, body 1.125, lead 1.375, title 1.75, display 2.25, picture 3 rem. Set text with a token, never a number. Letters being taught have their own larger sizes.
- Spacing on an 8 point grid (`--space-2` 8, `4` 16, `6` 24, `8` 32, `12` 48), with 4 and 12 for tight pairs such as a label and its value.
- One full-width scene, on the map only: still, drawn in the palette, changing with the child's world. Lessons stay plain cream so the letters are the only thing to look at.
- Depth comes from solid white cards and one soft shadow. No frosted glass: blur puts changing contrast behind text a child is learning to read, and it is slow on cheap Android phones.
- Light is a soft glow painted into the scene. It does not move.

## Mood and motion
- Soft and playful. Motion responds to the child (a letter snaps in, the owl hops when a sound is right). No idle looping.
- Slightly bouncy easing allowed for feedback moments. Respect `prefers-reduced-motion`.

## Sound
- Soft acoustic music per world (kalimba, soft piano, gentle marimba). Low by default, one-tap mute, ducks under speech.
- Feedback: soft chimes. Never a buzzer or "fail" sound.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2
