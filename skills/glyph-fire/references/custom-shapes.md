# Custom shapes

## A new hero: GLSL

A shape answers one question for a point on the canvas: how strong is it here, and what colour? The library turns the answer into characters, glow and motion.

```js
const smoke = {
  v: 0.5,   // how fast characters drift up: fire 1, sea 0.16, star 0.1
  ash: 0,   // 1 adds loose characters above the shape, as in fire
  place: (w, h) => (w < 800 ? { x: w * 0.5, y: 0, w: w * 0.24, h: h * 0.66 } : { x: w * 0.76, y: 0, w: w * 0.1, h: h }), // clear of the heading
  glsl: `vec2 field(vec2 p){
    vec2 q = p / vec2(W, H);                         // y: 0 base, 1 top
    float y = clamp(q.y, 0., 1.);
    q.x += (fbm(vec2(q.x * 1.3, q.y * 3.2 - T * .45)) - .47) * 2.6 * y; // curl
    float d = 0.;
    for (int i = 0; i < 2; i++) {                    // two strands that wind round each other
      float s = float(i) * 3.14, c = sin(y * 7. - T * .9 + s) * (.12 + .75 * y);
      d = max(d, 1. - abs(q.x - c) / (.16 + .55 * y));
    }
    d *= .15 + fbm(vec2(q.x * 1.8, q.y * 5. - T * .7)) * 1.7;       // gaps
    d *= smoothstep(0., .06, q.y) * smoothstep(1., .35, q.y) * K;   // fade at both ends
    return vec2(clamp(d, 0., 1.), y);
  }`,
};
field(canvas, { shape: smoke });
```

- `p` is in device pixels from the origin set by `place`, y up. Divide by `W` and `H` first.
- Return strength 0 to 1 and colour 0 (`--f0`) to 1 (`--f3`). Strength sets character size and glow. Under about 0.15 characters become dots, so a soft fall-off gives a natural edge.
- Available: `T` seconds, `K` power 0 to 1, `M` pointer from the origin, `h1(vec2)` random, `n2(vec2)` noise, `fbm(vec2)` layered noise averaging about 0.47, `smax(a, b)` soft join.
- Multiply strength by `K`, or `power` and the opening growth do nothing.
- WebGL 1: loops need constant limits, and write `1.` rather than `1`.
- `field` runs twice per pixel. Keep to about 10 `fbm` calls for phones.

To bend with the pointer, move the coordinates near it before anything else:
```glsl
vec2 m = (p - M) / W; q.x += m.x * exp(-dot(m, m) * 2.4) * .6 * K;
```

Three things make a shape look alive: two or more sine waves at unrelated speeds, noise that moves through the shape faster than the outline moves, and an edge that frays more than the core. If it looks like a flat blob, the strength is too even; lower it between crests so the character sizes vary.

## A new formation: one function

Given character `i` of `n` at time `t` in a `w` by `h` box, return where it goes:

```js
import { swarm, hash } from './glyph-fx.js';
const spiral = (i, n, t, w, h) => {
  const u = i / n, a = u * 18 + t * 0.4, r = u * Math.min(w, h) * 0.46;
  return [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, u, 0.4 + 0.6 * u, 0.7 + u * 0.6]; // x, y, colour, alpha, scale
};
swarm(canvas, spiral, { n: 240, size: 13 });
```

It must depend only on its arguments. Use `hash(i)` for randomness that stays put; `Math.random()` flickers.

## Drawing from data

```js
import { stage, sheet, hash } from './glyph-fx.js';
const s = stage(el, (ctx, w, h, t, dt) => {
  const ink = sheet(16, s.canvas);                        // cached, cheap to call every frame
  ink.draw(ctx, hash(7) * 400, 0.5, w / 2, h / 2, 14, 1); // character, colour 0..1, x, y, size, alpha
});
```

Draw lines and labels with ordinary canvas calls after resetting `ctx.globalAlpha = 1`. Ease values towards new data with `v += (target - v) * Math.min(1, dt * 5)`, and jump straight there when `still()` is true.
