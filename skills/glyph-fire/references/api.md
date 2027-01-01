# API

Everything is exported from `glyph-fx.js`. Anything that animates returns `{ stop, kick }`. Call `stop()` when its element leaves the page. `kick()` redraws after you change data outside an animation frame.

`el` can be a `<canvas>` or a container with a height; a container gets its own canvas, which `stop()` removes. A canvas is tied to WebGL or 2D for life, so never pass the same one to `field` and then to `swarm` or `heap`.

## config({ chars, font, weight })
Call before drawing. Running fields keep their old characters; stop and recreate them to change. `swarm`, `heap`, `field`, `beam` and `sparks` also take `chars` for a single use (for `beam` it is the third argument).

## field(el, options)
| Option | Default | |
|---|---|---|
| `shape` | `'fire'` | `'fire'`, `'sea'`, `'star'` or a shape object |
| `colors` | `--f0` to `--f3` on the canvas | Four CSS colours, or a function returning them. Changes fade in, so a function can react to state. |
| `place` | the shape's own | `(w, h) => ({ x, y, w, h })` in CSS px, origin **bottom left**. Fire and sea: `x, y` is the base, `w` half the width, `h` the height. Star: `x, y` is the centre, `w` the radius. |
| `cell` | 15, or 11 under 800px | Character size. Smaller is finer and looks less like text. |
| `power` | 1 | 0 to 1. Change it later with `.set(p)`; it eases. |
| `dark` | measured from the background | Forces the stronger glow on or off. Set it when the background is an image. |
| `chars` | from `config` | |

Use `power` for state: a flame that grows with a slider, dies when a timer ends, flares on success.

Seven fire colours from cool to hot, core first. Real fire turns blue as it heats. Best on a near-black ground:
```js
['#ff8a4a','#e8381a','#b81c10','#6e120c']  ['#ffc46b','#ff7a2e','#ef3d18','#a81c10']
['#ffe08a','#ffa338','#ff5a1f','#d42a12']  ['#fff0c4','#ffc65c','#ff8430','#f0431c']
['#ffffff','#ffe9cf','#ffb27a','#ff6a3c']  ['#f2f7ff','#b9d2ff','#ffd9c8','#ff8a66']
['#ffffff','#a9c6ff','#4f7dff','#2a46ff']
```

## swarm(el, form, { n = 260, size = 12, mono, chars })
`form` is a name or a function (see custom-shapes.md). `mono` uses one colour instead of the ramp. The pointer pushes characters away.

| Name | Shows | Suits |
|---|---|---|
| `rise` | columns drifting up | quiet background |
| `stream` | one source splitting into four | flows, budgets, routing |
| `bars` | seven rising columns | levels, ranks |
| `page` | lines of text with a scanning light | documents, search, prompts |
| `orbit` | three rings | systems, teams, agents |
| `curve` | growth curve | forecasts |
| `scales` | a balance rocking | comparison, pricing |
| `film` | moving frames | video, media |

Use 150 to 300 characters in a canvas about 150px high.

## heap(el, values, { cols = 20, unit = 1, chars })
One pile per value, equal slots left to right. Keep the total under about 3,000 characters by raising `unit`. Put the numbers under the piles in a grid with the same number of columns, and give the chart a text alternative.

## beam(share, seed, chars) -> HTML string
Needs a parent with a width. Height comes from `--gfx-beam`. It is hidden from screen readers, so show the number as text. `seed` varies the characters.

## ignite(el, text?)
Takes the element's text, or `text` as a string or array of lines. `<br>` is kept; other markup inside is dropped. Words in Latin letters do not break in the middle. 55ms per character, so keep to about 20 characters.

## roll(el, to, show?, ms = 900)
`show(v)` formats each step. Add `font-variant-numeric: tabular-nums` to stop the width shaking.

## sparks(x, y, { n, chars }) and sparkOn(selector)
Viewport coordinates. `sparkOn` ignores keyboard activation, where there is no point to burst from.

## swap(change)
Runs `change` in a view transition when supported, otherwise directly.

## loop(el, draw), stage(el, fn), sheet(size, el, options)
The base for your own effects: see custom-shapes.md.

## CSS variables
`--f0` to `--f3` ramp, `--gfx-hot` ignition colour, `--gfx-font`, `--gfx-out` easing, `--gfx-beam` bar height, `--gfx-btn-hover` button text on hover. Set the ramp on a section to recolour only that section.
