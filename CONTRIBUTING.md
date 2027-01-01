# Contributing

English · [简体中文](CONTRIBUTING.zh-CN.md)

English or Chinese, either is fine. One language is enough.

## Without code

1. Fill in a form on the Burn Book, Arsenal or Levels page and press **Next**.
2. With a GitHub account, press **Submit on GitHub** and follow the prompts.
3. No account? Signing up is free.

## Editing files

| To do this | Edit this |
|---|---|
| Add a technique | a new `.json` in `data/fenjue/` |
| Add a formation | `data/agents/` |
| Join the Wall of Fire | `data/members/` |
| Add evidence to a 2027 question | `evidence` in `data/scenarios/`, with an https link |
| Translate something | add an `"en"` or `"zh"` object to the file |
| Change level thresholds | `data/levels.json` |
| Add a tool or fix a plan price | `data/tools.json` |
| Update tool rankings | `data/adoption.json`, public sources only |
| Update model prices | `data/prices.json`, with source and date |

The file name must match its `id`: lowercase letters, digits and hyphens. The automatic check tells you what to fix.

`goal` takes one of `省火` (burn less), `旺火` (burn better) or `找柴` (find fuel).

## Rules

1. Only share techniques you have used yourself.
2. Cite a source for data, or say it is an estimate.
3. No keys, bills, internal company material or other people's details.
