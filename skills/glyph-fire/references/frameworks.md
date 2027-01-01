# Frameworks

The module is safe to import on a server, but effects must start in the browser after the element exists. Always stop them on unmount.

## React and Next.js

Put `glyph-fx.js` in `src/lib/` and import `glyph-fx.css` once in the root layout.

```jsx
'use client';
import { useEffect, useRef } from 'react';
import { field } from '@/lib/glyph-fx';

export function GlyphField({ shape = 'fire', power = 1, className }) {
  const box = useRef(null), fx = useRef(null);
  useEffect(() => { fx.current = field(box.current, { shape, power }); return () => fx.current.stop(); }, [shape]);
  useEffect(() => { fx.current?.set(power); }, [power]);
  return <div ref={box} className={className} aria-hidden="true" />;
}
```

Pass a `<div>`, not a `<canvas>`. React Strict Mode mounts twice, and each run then gets a fresh canvas. The `<div>` needs a height. Keep a custom shape object outside the component so it does not restart on every render.

`ignite` rewrites an element's contents, so React must not manage them too. Set the text as HTML and let the effect replace it. The text is still in the server-rendered page:

```jsx
const escapeHtml = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export function Ignite({ text }) {
  const h = useRef(null);
  useEffect(() => { ignite(h.current, text); }, [text]);
  return <h1 ref={h} dangerouslySetInnerHTML={{ __html: escapeHtml(text) }} />;
}
```

`beam` returns HTML with escaped characters: `<div dangerouslySetInnerHTML={{ __html: beam(0.6) }} />`.

For TypeScript without `allowJs`, add `declare module '@/lib/glyph-fx';` to a `.d.ts` file.

## Vue

```vue
<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue';
import { field } from '@/lib/glyph-fx';
const box = ref(); let fx;
onMounted(() => { fx = field(box.value, { shape: 'sea' }); });
onBeforeUnmount(() => fx?.stop());
</script>
<template><div ref="box" aria-hidden="true" style="height:100%" /></template>
```

## Plain pages that swap views

Let each view return the effects it started, and stop them before drawing the next:

```js
let live = [];
const go = (view) => swap(() => { live.forEach((x) => x.stop()); main.innerHTML = ''; live = view(main); });
```
