// 简体中文（新加坡：新元）。新加坡下载页的文字；结构在 site/content/countries.mjs。
// 只写今天做得到的：1.0.1 起 App Store 和 Google Play 的界面、整本圣经和聊天都跟着手机语言（和合本）；
// 朗读和夜间音频目前只有英文和西班牙文。价格只从 facts()（美国价格）来。
export const words = ({ F, app }) => ({
  langName: "简体中文",
  title: "Peace Be Still 应用免费下载 · 新加坡 App Store、Google Play",
  description: "在新加坡用 App Store 或 Google Play 免费下载 Peace Be Still：神的话语和心态两条路，选一条适合你的。手机设成中文，界面就是简体中文。没有广告，也没有免费试用。整本圣经用1919年和合本，每天早上一句话，睡前有轻声的夜间音频，免费的部分一直免费。",
  h1: "在新加坡免费下载 Peace Be Still",
  lead: "一款陪你安静开始一天、也安静结束一天的手机应用，有两条路可以走。iPhone 和 Android 都能免费下载，手机语言设成中文，界面就是简体中文。",
  doorsH: "两条路，选一条",
  doorsP: `${app("door.intro")}${app("door.later")}`,
  faith: {
    h: app("door.faith.title"),
    p: `${app("door.faith.detail")}。中文经文用1919年的和合本，一字不改。`,
    li: [
      "整本圣经免费读",
      `${app("journey.psalmNights.name")}：睡前轻声读一篇诗篇，屏幕保持暗色`,
      `${app("journey.morningWord.name")}：每天早上一节经文和一句大声说出来的宣告`,
    ],
    links: ["睡前祷告怎么做", "睡不着的时候读的12节经文", "圣经宣告12句"],
  },
  mind: {
    h: app("door.mindset.title"),
    p: `${app("door.mindset.detail")}。除非你自己选择加入，不会有宗教内容。`,
    li: [
      `${app("journey.morningWord.name")}：每天早上一句平静的话，大声说出来`,
      `${app("journey.imaginationNights.name")}：在一个场景里轻声陪你入睡的夜间音频`,
      "心里有事的时候，说出来，得到简短平静的回答",
    ],
    links: ["369法则：怎么做", "SATS 方法：一步一步来", "早上的欣赏狂潮"],
  },
  gw: { h: "这个名字从哪里来", p: "Peace Be Still 取自耶稣平静风浪时说的话。夜里睡前，很多人最想听的就是这一句。" },
  what: {
    h: "免费的有哪些，订阅多了什么",
    free: [
      "免费下载，免费的部分一直免费：没有广告，也没有到期自动扣费的免费试用。",
      "整本圣经可以读，每天早上一句话，日记只存在你的手机里。",
      "第一个夜间音频免费，之后每周一个。",
      `聊天：每天免费 ${F.free} 条消息（13 至 17 岁每天可以得到一次回答）。`,
    ],
    paid: `订阅以后，每天晚上都有夜间音频，所有过去的故事和更长的旅程也都打开。订阅方案里，每天最多 ${F.paid} 条聊天消息是私密的，不会被用来训练 AI。`,
    price: `订阅在美国是每月 ${F.monthly} 或每年 ${F.yearly}；在新加坡付款前，App Store 和 Google Play 会用新元显示价格。随时可以在商店的订阅设置里取消。`,
  },
  speaks: {
    h: "中文做得到的",
    p: "从 1.0.1 版起，App Store 和 Google Play 都一样：手机语言设成中文，界面、整本圣经和聊天都是中文。听的部分还没有中文：圣经朗读是英文（KJV），夜间音频只有英文和西班牙文。",
  },
  faqH: "下载前大家常问什么？",
  faq: [
    ["在新加坡也是免费的吗？", "是的。在新加坡的 App Store 和 Google Play 都能免费下载，免费的部分一直免费。订阅是自己选的，没有广告，也没有到期自动扣费的免费试用。"],
    ["需要注册账号吗？", `不用。${app("door.intro")}`],
    ["应用有中文吗？", "有。手机语言设成中文，界面、整本圣经（和合本）和聊天都是中文。朗读和夜间音频目前只有英文和西班牙文。"],
    ["iPhone 和 Android 都能用吗？", "都能用。点这一页的 App Store 或 Google Play 按钮，或在商店搜索“Peace Be Still”。"],
  ],
  credit: "经文：和合本（1919年版，公有领域），按1919年版用字，由繁体原文转成简体。",
});
