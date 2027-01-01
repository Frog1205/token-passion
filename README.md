# Token Passion

English · [简体中文](README.zh-CN.md) · [Live site](https://frog1205.github.io/token-passion/)

An open site for people who burn AI tokens: see where yours go, how you compare, and how to get more out of them. In English and Chinese. Anyone can contribute.

| Page | What it does |
|---|---|
| Where tokens go | Keep a ledger or import `npx ccusage daily --json`, and see where tokens and money flow |
| Levels | Seven levels from Spark to Star, plus a heat score for how much of it was useful. The Wall of Fire lives here |
| Burn Book | Techniques you can copy: burn less, burn better, find fuel |
| Arsenal | Public data on which tools developers use, your own setup, and what different agent formations cost |
| Measures | Convert tokens and prices between Claude, GPT, Gemini, DeepSeek and others |
| Dream Reel | How many tokens and how much money a short drama, film or ad takes |
| 2027 Forecast | Set a doubling time and project to year end. Weigh five questions with evidence on both sides |

Ledgers stay in the visitor's own browser. There is no backend, account or tracking.

## Run it

Node.js 22 or later. Nothing to install.

```bash
npm run dev
```

Open http://localhost:5173 and refresh after each edit. Before you submit:

```bash
npm test
```

## Deploy

1. Push to `main` on GitHub.
2. In Settings → Pages, set Source to **GitHub Actions**.
3. Every merge to `main` is checked and deployed. The site picks up the repository address by itself.

`npm run build` writes plain static files to `dist/`, so any static host works. If you host it elsewhere, set `"repo": "owner/name"` in `site.config.json`.

## Automatic updates

Every Monday the repository checks each vendor's own site for models and prices (`.github/workflows/update.yml`). New versions and new prices go live once the tests pass. Anything doubtful is left alone and written to an [issue](https://github.com/Frog1205/token-passion/issues).

To run it now, open [Actions → Update models and prices](https://github.com/Frog1205/token-passion/actions/workflows/update.yml) and press **Run workflow**. To try it locally without writing files:

```bash
npm run update -- --dry
```

## Self-improvement (RSI)

Every Wednesday and Saturday the site checks itself (`.github/workflows/rsi.yml`):

1. Measure problems: load speed, accessibility, contrast, small tap targets, overflow, errors.
2. Ask a model for one change and test it in isolation.
3. Keep it only if the score improves. Every result goes to `rsi/log.json`.
4. Every four rounds it rewrites its own playbook, `rsi/playbook.md`, from that record. A worse version is rolled back.

It cannot touch the tests, guardrails, measurements, data or workflows.

Load speed is measured on a simulated slow phone (1.6 Mbps, 150 ms latency), median of three runs:

| | Pass |
|---|---|
| Main content appears | within 2.5 s |
| Layout shift while loading | 0.1 or less |
| First-visit download | within 600 KB |

The first two are the "good" thresholds from [web.dev](https://web.dev/articles/vitals). Small fluctuations do not count as progress, and dropping the display font or emptying the page to gain speed is an automatic loss.

**Turn on:** add `RSI_API_KEY` under [Settings → Secrets and variables → Actions](https://github.com/Frog1205/token-passion/settings/secrets/actions). MiniMax is the default. For another OpenAI-compatible model, set the variables `RSI_BASE_URL` and `RSI_MODEL`. **Turn off:** delete the key.

**Wishes:** the owner opens an issue and adds the `rsi` label. The result waits on its own branch for the owner to decide.

Taking over this project? Start with [AGENTS.md](AGENTS.md).

## Use the effects on another site

The fire, sea and star made of characters live in [`skills/glyph-fire`](skills/glyph-fire), with no dependencies.

- **Claude:** download [glyph-fire.skill](https://github.com/Frog1205/token-passion/raw/main/skills/glyph-fire.skill), upload it where you manage skills, then ask for "a landing page with the glyph fire effect".
- **Claude Code:** copy the `skills/glyph-fire` folder to `~/.claude/skills/`.
- **By hand:** copy `glyph-fx.js` and `glyph-fx.css` from `assets/` and follow `demo.html`.

## Layout

```
data/            content, one file per item
src/             index.html, style.css, js/views/ (one file per page)
src/js/lang/     translations
src/js/calc.js   every formula, covered by tests
src/js/fx/       motion: flame.js, glyphs.js, motion.js
scripts/         checks, build, local preview
```

## Languages

- The first visit follows the browser language. Switch at the top right, or link with `?lang=en` or `?lang=zh`.
- Interface text is written as `tr('中文')` with translations in `src/js/lang/en.js`. `npm test` fails if one is missing.
- Content in `data/` can carry an `"en"` or `"zh"` object with only the translated fields. Without one, the original is shown.
- To add a language, create `src/js/lang/xx.js` and register it in `src/js/i18n.js`.

## About the numbers

- `data/facts.json`: there is no official global count. The world figure is a third-party estimate from Throughput Index. China's figures come from the National Data Administration via the press. Google and OpenRouter figures are converted to daily from what they publish.
- `data/prices.json`: prices checked on each vendor's own site, with date and links in the file. `tok` is how many tokens the same text makes relative to GPT (o200k), and `tokBy` says whether that was measured (实测) or estimated (估算).
- `data/adoption.json`: tool rankings from Stack Overflow, JetBrains and OpenRouter. They measure different things, so they are shown separately.
- `data/tools.json`: plan prices checked in December 2026, mostly from third-party roundups. The vendor's page is the final word.
- Parameters in `data/scenarios/` are assumptions for discussion.

## License

Code is [MIT](LICENSE). Content in `data/` is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Noto Serif SC is under the [OFL 1.1](src/fonts/OFL.txt).

Contributions welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).
