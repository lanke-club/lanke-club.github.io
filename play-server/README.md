# 狼人杀房间后台 (play.lanke.fun)

The page players use is `../pages/play.html` (lanke.fun/play/). This folder is the server it
talks to: a Cloudflare Worker with one Durable Object per room (`src/index.js`).

What it does now: 开房间 → 入座 → 发身份（每人只看到自己的身份，狼人看到能见面的队友）→
房主推进阶段、可移交房主 → 白天投票（警长竞选 / 放逐 / PK：各自手机上投，到时同时公布票型，警长 1.5 票，
放逐和警长自动结算，平票一键 PK，再平则无人出局 / 警徽流失）→ 结束公布身份 → 同座位再来一局. A 房主 who chooses 不上桌 is a human
上帝 and sees every role.

Boards made only of 普狼/白狼王/村民/预言家/女巫/猎人/守卫/白痴 run their nights automatically
(`src/night.js`): round 1 狼人刀人·预言家查验·守卫守护 together, round 2 女巫, then dawn settles
同守同救、毒、猎人开枪状态; 猎人开枪, 白痴翻牌, 自爆(白狼王带人) and 屠边 hints follow. Actions only wait
for each other when one depends on another, through the skills or through players who meet at night.
Other boards stay manual: the 房主 marks deaths. Rooms delete themselves two days after the last change.

    npm install          # once
    npm run dev          # local server on :8787; the page on 127.0.0.1:4000/4011 uses it automatically
    npm run dev:test     # local server with 1–4 s night rounds, for the tests
    npm test             # end-to-end tests against it (room + votes, then a whole 预女猎守 night/day cycle)
    npx wrangler login   # once, with the club's Cloudflare account
    npm run deploy       # publish to play.lanke.fun
