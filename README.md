# Cost of Pink

An interactive board game exploring gender-related economic inequalities, designed for two players or teams sharing one screen.

**[Play in English](https://reneezzz.github.io/cost-of-pink/?lang=en)** · **[中文版](https://reneezzz.github.io/cost-of-pink/?lang=zh)**

Choose a language on the welcome screen or in the top right during play. Switching languages keeps your current turn, card, balances and history.

Each player starts with one $100 bill. Confirm a payment to hand over cash and get change automatically. Your wallet stays with you when roles swap. Expand **The game so far** below the board to review earlier turns.

## 试玩

两个人共用一台电脑，轮流操作。开局时或游戏中均可切换中英文，棋盘和原始卡面保留英文设计。切换语言会保留当前回合、卡牌、余额和记录。普通链接默认使用中文，之后记住手动选择的语言。带有 `?lang=en` 或 `?lang=zh` 的链接会优先使用指定语言。无需安装或登录。进度保存在当前浏览器中，不同设备各自开局。

每人初始 $100，随机分配 Blue／Pink，初始 Blue 先手。掷骰后按落点抽卡，依据当前角色结算。角色交换不交换位置或余额。恰好到达终点获胜；超出则退回。强制付款后余额为 0 或无法支付时，另一方获胜。完整操作说明可在游戏中点击“怎么玩”查看。

## 第一轮原型

每人开局收到一张 $100。确认付款后，钱包会自动选钞、换开大钞和找零。角色互换时，各自保留手里的纸币。页面底部可以展开回合记录。旧存档按原余额还原纸币，开启系统的“减少动态效果”后会直接显示结算结果。

已包含掷骰、抽卡、办公室情境、角色交换、自动结算、胜负判定、回合记录与本机存档。棋子使用 Blue／Pink 的 PNG 图案并保留白边，同时附有固定的 A／B 玩家标记；结束页面为简版。

以下为当前试玩约定，后续将根据反馈调整：

- 每种独立情境卡一张；同类别抽完后洗回弃牌。
- 牌面费用为强制结算，目前没有可选购买。
- 工资卡一张，Blue +$100／Pink +$80；办公室也可能抽到绩效或着装卡。
- 夹克和牛仔裤的 Pink $20 合计包含 $5 包费。
- 当前交通卡仅结算费用，不额外移动。

后续将复查抽卡循环与各牌数量、购买选择、结束页面，以及高额支出对游戏时长的影响。游戏情境与金额用于设计体验，不代表对所有人的现实经历或经济差异的精确测量。

## 本地运行与测试

需要支持 `node:test` 和 `structuredClone` 的 Node.js，无第三方运行依赖。

```sh
npm start
```

打开 http://127.0.0.1:4173 。

```sh
npm test
```

测试覆盖回合、角色交换、终点回退、破产、分类牌堆循环、重复操作、找零与存档状态，并在 200 局模拟对局中逐步核对纸币总额和余额。

## 修改与发布

- `game-data.js`：棋盘路线、卡牌金额与中文说明。
- `locale.js` 包含英文卡牌说明、默认玩家名与双语回合记录，兼容旧版中文存档。
- `game-engine.js`：游戏规则。
- `wallet.js` 负责选钞和找零，`cash.js` 负责钱包布局和纸币动画。
- `app.js`、`index.html`、`style.css`：交互和页面布局。
- `assets/`：从原设计提取的图片。

GitHub Pages 从 `main` 分支根目录发布。后续提交到 `main` 会自动更新同一个游戏网址，无需重新分享链接。更新后刷新网页即可加载新版；若牌组或存档结构改变，应同步更新存档版本并说明是否需要重新开始。

## 素材

保留原平面设计视觉；AI 原文件和本地设计记录不包含在公开仓库中。`assets/printed-rules.png` 是原设计参考，当前网页的有效规则以游戏内说明和本文件为准。
