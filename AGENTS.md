# 接手说明 / Handover

给以后接手的人或 AI 助手。先读 [README.zh-CN.md](README.zh-CN.md) 和 [CONTRIBUTING.zh-CN.md](CONTRIBUTING.zh-CN.md)。

## 是什么
面向全球 token 用户的中英双语静态网站：https://frog1205.github.io/token-passion/ 。没有后台、数据库、密钥和第三方依赖。合并到 `main` 就自动检查并上线。

## 怎么改
- 内容在 `data/`，一条一个文件；页面在 `src/js/views/`；公式在 `src/js/calc.js`；动画在 `src/js/fx/`。
- 改完跑 `npm run check` 和 `npm test`，都通过再提交。`npm run dev` 本地预览。
- 界面文字写 `tr('中文')`，英文补在 `src/js/lang/en.js`，漏了测试会报。

## 站主定下的规矩
- **不要 AI 味**：不写解释性旁白、口号、自说自话。能用一个词就不用一句话。
- **不放插画和图片**：画面只用流动的文字，配色从朱红到青蓝。要有动效。
- **数据要有公开出处**，优先官网。估算、假设、折算要标明。不编造用户、评价和数字。
- **面向全球**，中英文都要有；不写成某个群的内部网站。
- 覆盖编程、办公、视频创作，不只讲编程。**不讨论本地部署**。
- 各家 token 不等价，比较时按各家自己的计费规则算。

## 自动更新
`.github/workflows/update.yml` 每周一运行 `scripts/update.mjs`，只读各家官网：
- 同系列出了正式新版本，自动换上；价格变了，自动改；检查通过就直接上线。
- 变化超过 3 倍（换版本时 6 倍）、读不到、疑似下架、需要核对特殊规则的，不动数据，写进一条 Issue。
- 全新的系列不会自动加。要加：在 `data/prices.json` 或 `data/video.json` 加一项，再到 `scripts/update.mjs` 的 `slots` 或 `videoSlots` 登记。
- 不自动更新的：套餐月费、工具排行、全球用量、分词倍数。建议每季度人工查一次。

## 自我改进（RSI）
`.github/workflows/rsi.yml` 分三段：think（有模型密钥，只读）、verify（运行改动，没有密钥）、land（能写仓库，不运行改动）。逻辑在 `scripts/rsi/loop.mjs`，体检在 `scripts/rsi/measure.mjs`。
- 别把这三段合并，也别把 `test/`、`scripts/`、`rsi/`、`.github/` 加进可改范围：那样它就能给自己放水。
- 它只会改进量得出来的东西。想让它改进别的方面，先在 `measure.mjs` 里加一把尺子。
- 速度的及格线和波动范围在 `loop.mjs` 的 `limits`。前后两次必须在同一台机器上量，所以 verify 会先量一遍改之前的。
- 许愿只认站主本人开的、贴了 `rsi` 标签的 Issue。
- 页面上不出现「示例」「例如」这类模板字样。没有真实数据时说清是假想的。

## 动效 skill
`skills/glyph-fire/` 是给其他网站用的独立版动效，和本站 `src/js/fx/` 是两份代码，互不影响。改了文件夹要重新打包：在 `skills/` 里删掉旧的 `glyph-fire.skill`，再运行 `zip -r glyph-fire.skill glyph-fire`。
