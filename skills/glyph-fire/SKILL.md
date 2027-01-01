---
name: glyph-fire
description: Build websites whose moving images are made entirely of text characters - a WebGL fire, sea or star drawn with letters or Chinese characters, glyph particles that form charts, piles and orbits, headings that ignite one character at a time, flowing text bars and click sparks. The look and code come from the Token Passion site. Use this whenever the user wants the "Token Passion" effects, 字火 / 文字火焰 / 文字粒子 / 活字动效 / 字做的火, ASCII or typographic animation, an animated text hero, or asks to copy or reuse this animation style on another site, landing page, portfolio, poster or web app. Also use it when someone wants a striking animated hero without stock images or illustrations, even if they never mention characters.
license: MIT
---

# Glyph fire

Everything that moves is a character. No pictures, no video, no libraries. The effect works because one idea runs through the whole page: the same letters burn in the hero, pile up as data, flow in the bars and fly off the buttons.

## Files

| File | Use |
|---|---|
| `assets/glyph-fx.js` | All effects in one ES module, no dependencies. Copy it into the project unchanged. |
| `assets/glyph-fx.css` | Styles for headings, bars, buttons, sparks and view changes. Copy it too. |
| `assets/demo.html` | A working page with every effect and three looks (`?look=fire`, `sea`, `star`). Read it before wiring a page; it is also a good starting point. Open it through a local server (`python3 -m http.server`), because browsers block modules on `file://`. |
| `references/api.md` | Every function and option. Read when you need more than the quick start. |
| `references/custom-shapes.md` | How to write a new hero shape or particle formation. Read when fire, sea and star do not fit the subject. |
| `references/frameworks.md` | React, Next.js, Vue and plain pages that swap views. Read for any framework. |
| `scripts/subset_font.py` | Cuts a heavy Chinese font from megabytes to what the site uses. |

Copy the library instead of rewriting it. It already handles off-screen pausing, high-density screens, reduced motion, lost WebGL contexts, late fonts and clean-up, which are easy to miss.

## Make it belong to this site

Do these before writing code. They decide whether the result looks designed or looks like a copied fire.

1. **Find the subject's own motion.** Fire suits energy, cost, cooking, launches. Sea suits travel, calm, water, sound. Star suits space, music, night, identity. Otherwise write a shape: rain, smoke, a tree, a heartbeat.
2. **Choose 40 to 64 characters from the subject's vocabulary.** A coffee site burns 豆焙香苦. People lean in and read them, so use real words' characters and leave out anything awkward. Latin sites can use letters, or mix scripts for a global feel.
3. **Choose a four-colour ramp, `--f0` to `--f3`.** It runs from the core or depth to the tip or edge. Two opposing poles look best, such as blue to vermilion. Four shades of one hue look flat.
4. **Keep everything else quiet.** Plain ground, one heavy display face, one ordinary text face, lots of space. The characters are the decoration, so no cards, gradients, icons or illustrations competing with them.

## Quick start

```html
<link rel="stylesheet" href="glyph-fx.css">
<style>
:root{--f0:#1230ff;--f1:#2c5bff;--f2:#ff6a3c;--f3:#f0321e;--gfx-hot:#ff4a22}
.hero{position:relative;height:clamp(640px,100svh,940px);overflow:hidden}
.hero>canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y}
.hero>div{position:relative;pointer-events:none}.hero a,.hero button{pointer-events:auto}
</style>
<section class="hero"><canvas id="sky" aria-hidden="true"></canvas><div><h1 id="t">Two lines<br>at most</h1></div></section>
<script type="module">
import { config, field, ignite, sparkOn } from './glyph-fx.js';
config({ chars: '豆焙香苦…' });
ignite(document.querySelector('#t'));
field(document.querySelector('#sky'), { shape: 'fire' });
sparkOn();
</script>
```

The pointer bends the shape. Text above the canvas needs `pointer-events:none`, or the shape stops reacting there.

| Want | Use |
|---|---|
| The hero | `field(canvas, { shape })`: one per screen |
| A small moving emblem beside a link or title | `swarm(canvas, 'orbit')`: eight formations, or your own function |
| Real quantities | `heap(el, [12, 90, 260], { unit })`: one character = one unit |
| A share or a bar chart | `beam(0.6)`: returns HTML |
| A main heading | `ignite(h1)` |
| Section headings | `class="gfx-cool"`: cools from hot to ink on scroll |
| One giant word or number | `class="gfx-heat"` |
| A changing number | `roll(el, 1258)` |
| Buttons | `class="gfx-btn"` and `sparkOn()` |
| Changing view | `swap(() => render())` |

## What makes it good

- **One large effect per screen.** A fire, a heap and an orbit in view together cancel each other out. Follow a loud section with a quiet one.
- **Let characters carry meaning.** A heap where one character is a trillion tokens says something. Write the unit beside it. If the numbers are imagined, say so there too.
- **Keep the words readable.** Put the shape where the heading is not: to the right on wide screens, below on phones. The built-in shapes do this. Check that a long heading does not run into it, and adjust `place` if it does.
- **Never hide text until it animates.** If a script fails or someone scrolls fast, hidden text is lost. `gfx-cool` only changes colour and position for this reason.
- **Write short copy.** The page is dramatic already. Cut slogans and sentences that explain the design.
- **Use a heavy display face.** Thin strokes vanish at 11 to 15px. Noto Serif SC 900 is the original; a heavy slab or grotesque works for Latin.

## Weight and speed

The code is about 10 KB compressed. The font is the heavy part: a full Chinese weight is several megabytes, and even split by range it was most of the original site's download. Once the copy settles, run:

```bash
pip install fonttools brotli
python scripts/subset_font.py NotoSerifSC-Black.otf fonts/display.woff2 src/
```

Keep the `chars` string in a scanned file so its characters are included. Check the font's licence; Noto Serif SC is under the SIL Open Font License and its licence file should travel with it.

If a page draws its content with a script, keep the footer hidden until then. Otherwise the footer shows first and jumps.

## Check before finishing

Look at real screenshots. This is visual work, and code that runs can still look wrong.

1. About 1280px and 390px wide, after 4 seconds so the shape has grown. Is the heading clear? Does anything scroll sideways?
2. With `prefers-reduced-motion: reduce`. The shape should appear, finished and still.
3. In dark mode if the site has one. The glow adapts to the background, but the ramp usually needs lighter colours.
4. Scroll to the bottom, click a button, watch the console for errors.

Headless Chromium needs `--use-gl=swiftshader --enable-webgl --ignore-gpu-blocklist`, or the hero falls back to drifting particles. Software rendering is slow, so judge smoothness on a real phone and tell the user if you could not.
