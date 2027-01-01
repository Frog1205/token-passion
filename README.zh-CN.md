# Token Passion

[English](README.md) · 简体中文 · [打开网站](https://frog1205.github.io/token-passion/)

面向全球 token 用户的开源网站：看 token 花在哪、和别人比在什么水平、怎么烧得更值。欢迎任何人参与。

| 页面 | 做什么 |
|---|---|
| token 去哪了 | 记账，或导入 `npx ccusage daily --json` 的真实用量，看钱和 token 烧在哪 |
| 等级 | 从火星到恒星七级看「火力」，再用火候分看烧得值不值；也在这里挂火墙 |
| 焚诀 | 可以直接复制的做法，分省火、旺火、找柴三类 |
| 兵器谱 | 全球开发者用什么工具的公开数据，你自己的配置，以及多个智能体怎么配合、各烧多少 |
| 度量衡 | 在 Claude、GPT、Gemini、DeepSeek 等之间换算 token 和价格 |
| 造梦 | 短剧、短片和广告要烧多少 token、花多少钱 |
| 2027 预测 | 拨翻倍速度推到年底；五个有正反证据的问题放进同一个计算器里比 |

账本只存在访问者自己的浏览器里。网站没有后台、账号和统计。

## 想参与

不会写代码也可以，看 [CONTRIBUTING.md](CONTRIBUTING.zh-CN.md)。

## 本地运行

需要 Node.js 22 以上，不用安装任何依赖。

```bash
npm run dev
```

打开 http://localhost:5173 ，改完文件刷新即可。提交前跑一遍：

```bash
npm test
```

## 上线

1. 推到 GitHub 仓库的 `main` 分支。
2. 仓库 Settings → Pages → Source 选 **GitHub Actions**。
3. 之后每次合并到 `main` 都会自动检查并发布。网站会自动认出仓库地址，GitHub 入口和「去 GitHub 提交」按钮随之生效。

GitHub Pages 在国内有时较慢。`npm run build` 生成的 `dist/` 是纯静态文件，可以放到任何静态托管上；这时请在 `site.config.json` 里填好 `"repo": "用户名/仓库名"`。

## 自动更新

每周一，仓库会自己去各家官网核对模型和价格（`.github/workflows/update.yml`）。出了新版本就换上，价格变了就改，检查通过直接上线。拿不准的不动，写进一条 [Issue](https://github.com/Frog1205/token-passion/issues)。

想马上跑一次：打开 [Actions → Update models and prices](https://github.com/Frog1205/token-passion/actions/workflows/update.yml)，点 **Run workflow**。本地试跑、不写文件：

```bash
npm run update -- --dry
```

## 自我改进（RSI）

每周三、周六，网站给自己体检一次（`.github/workflows/rsi.yml`）：

1. 量出问题：打开速度、无障碍、对比度、手机上太小的按钮、溢出、报错。
2. 让模型提一个改动，在隔离环境里测试。
3. 分数变好才上线，否则放弃。成败都记在 `rsi/log.json`。
4. 每四轮，它按战绩重写自己的工作手册 `rsi/playbook.md`。新版不如旧版就退回。

它改不了测试、护栏、体检标准、数据和工作流。

打开速度按慢速手机量（1.6 Mbps、150 毫秒延迟），取三次的中位数：

| | 及格线 |
|---|---|
| 主要内容出现 | 2.5 秒内 |
| 加载时画面跳动 | 不超过 0.1 |
| 第一次打开的下载量 | 600 KB 内 |

前两条是 [web.dev](https://web.dev/articles/vitals) 的「良好」标准。小波动不算进步；撤掉字体或让画面变空来换速度，直接判输。

**启用**：在 [Settings → Secrets and variables → Actions](https://github.com/Frog1205/token-passion/settings/secrets/actions) 加一个 `RSI_API_KEY`，默认用 MiniMax。换别家兼容 OpenAI 接口的模型，在 Variables 里设 `RSI_BASE_URL` 和 `RSI_MODEL`。**停用**：删掉密钥。

**许愿**：站主自己开一条 Issue，贴上 `rsi` 标签。它做好后放在单独的分支，等站主决定。

换人或换 AI 工具接手，先看 [AGENTS.md](AGENTS.md)。

## 把动效用到别的网站

字做的火、海、星，都在 [`skills/glyph-fire`](skills/glyph-fire)，不依赖第三方库。

- **用 Claude**：下载 [glyph-fire.skill](https://github.com/Frog1205/token-passion/raw/main/skills/glyph-fire.skill)，在管理技能的页面上传，然后说「用字火动效做首页」。
- **用 Claude Code**：把 `skills/glyph-fire` 文件夹复制到 `~/.claude/skills/`。
- **直接写代码**：复制 `assets/` 里的 `glyph-fx.js` 和 `glyph-fx.css`，照着 `demo.html` 用。

## 目录

```
data/        所有内容，一条一个文件，改这里不用懂代码
src/         网页：index.html、style.css、js/views/ 每页一个文件
src/js/calc.js   全部公式，改了要同步改测试
src/js/fx/   动效：flame.js 字火、glyphs.js 字粒子、motion.js 循环与暂停
scripts/     校验、打包、本地预览
test/        测试
```

## 数据说明

- `data/facts.json`：全球没有官方统计，全球数取自第三方 Throughput Index 的估算；中国数为国家数据局口径，转引自媒体报道；Google 和 OpenRouter 由其公布的月、周用量折算成每天。
- 汇率写在 `data/prices.json` 的 `usdCny`，英文版按它换算成美元。
- `data/prices.json` 的单价逐家从官网核对，文件里有日期和链接。`tok` 是同一段文字相对 GPT（o200k）的 token 倍数，`tokBy` 写明是实测还是估算。
- `data/adoption.json` 是工具使用排行，来自 Stack Overflow、JetBrains 和 OpenRouter，口径不同，分开展示。
- `data/tools.json` 的套餐价格查于 2026 年 12 月，多为第三方整理，以官网为准。
- `data/scenarios/` 里的参数是为讨论设的假设，不是预测。

## 许可

代码 [MIT](LICENSE)，`data/` 里的内容 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)。标题字体 Noto Serif SC（思源宋体）使用 [OFL 1.1](src/fonts/OFL.txt)。

## 多语言

- 首次打开按浏览器语言选中文或英文，右上角可切换，链接加 `?lang=en` 或 `?lang=zh` 可指定。
- 界面文案：代码里写 `tr('中文')`，译文放 `src/js/lang/en.js`。漏翻会被 `npm test` 拦下。
- `data/` 里的内容：加一个 `"en": { … }`，只写要翻译的字段。用英文写的内容则加 `"zh"`。没有译文就显示原文。
- 加新语言：新建 `src/js/lang/xx.js`，在 `src/js/i18n.js` 登记。

## 设计约定

- 画面只用字，不放插画和图片。颜色来自「炉火纯青」：越热越蓝，从朱红 `--f3` 到青蓝 `--f0`，都在 `src/style.css` 开头。
- 所有动画都走 `fx/motion.js` 的 `loop`：离开屏幕就停，系统设置了减少动态时只画一帧。
