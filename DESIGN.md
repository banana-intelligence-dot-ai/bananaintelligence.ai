# DESIGN.md

The design rules for bananaintelligence.ai. The live tokens are the `:root` block in `index.html`; this file says what they mean. If the two disagree, fix one in the same commit.

## Palette

| Token | Light | Dark | Use |
|---|---|---|---|
| `--wall` | `#EFE8D9` | `#12100B` | The page behind the sheets |
| `--paper` | `#FBF8F0` | `#1D1A12` | Each sheet (screens, cards) |
| `--ink` | `#1A1407` | `#F4EFE3` | Text |
| `--ink-2` | ink at 80% | ink at 84% | Body copy |
| `--ink-3` | ink at 68% | ink at 70% | Secondary copy |
| `--line` | ink at 12% | ink at 12% | Hairlines |
| `--banana` | `#FFD23F` | same | The one accent: tape, links, caret, selection |
| `--tape` | banana at 88% | banana at 78% | Tape on the wall |
| `--ring` | `#8F6A00` | `#FFD23F` | Focus ring |

One accent only. Banana is shared with DayStart. No new colors without a change here first.

## Type

Hanken Grotesk only, headings included (`--sans`). No serif.
House scale: 14, 16, 20, 24, 32, 48, 96 px. Known off-scale sizes still in `index.html`: 13, 15 and 84. Snap them when the area is next touched.

## Layout

- The page is the wall. The headline is painted on it; the work is pinned up as real screens.
- Named template: **the wall**. Three rows of real product screens under the hero, drifting in opposite directions, pausing on hover and focus, a static grid under Reduce Motion.
- Real screens only. Never mockups.
- One primary button in view.
- Sections use generous spacing (128 px at desktop in the main blocks).

## Rules

- Voice is Nate's (`nate-speak`): calm, specific, no hype, no em dashes, no exclamation marks.
- Every sentence in the hero, meta descriptions and llms.txt summary is in `claims.txt`, and `python3 -I scripts/claims_check.py` must print PASS before a push to `main`.
- Don't name unannounced or private projects.
