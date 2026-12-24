// 繁體中文（香港用語：屏幕、每星期、私隱、港幣）。香港下載頁的文字；結構在 site/content/countries.mjs。
// 只寫今天做得到的：1.0.1 起 App Store 和 Google Play 的介面、整本聖經和聊天都跟著手機語言（和合本）；
// 朗讀和夜間音訊目前只有英文和西班牙文。價格只從 facts()（美國價格）來。
export const words = ({ F, app }) => ({
  langName: "繁體中文",
  title: "Peace Be Still 應用程式免費下載 · 香港 App Store、Google Play",
  description: "在香港用 App Store 或 Google Play 免費下載 Peace Be Still：神的話語和心態兩條路，揀一條適合你的。手機設定為中文，介面就是繁體中文。沒有廣告，也沒有免費試用。整本聖經用1919年和合本，每天早上一句話，睡前有輕聲的夜間音訊，免費的部分一直免費。",
  h1: "在香港免費下載 Peace Be Still",
  lead: "一款陪你安靜開始一天、也安靜結束一天的手機應用程式，有兩條路可以走。iPhone 和 Android 都可以免費下載，手機語言設定為中文，介面就是繁體中文。",
  doorsH: "兩條路，揀一條",
  doorsP: `${app("door.intro")}${app("door.later")}`,
  faith: {
    h: app("door.faith.title"),
    p: `${app("door.faith.detail")}。中文經文用1919年的和合本，一字不改。`,
    li: [
      "整本聖經免費讀",
      `${app("journey.psalmNights.name")}：睡前輕聲讀一篇詩篇，屏幕保持暗色`,
      `${app("journey.morningWord.name")}：每天早上一節經文和一句大聲說出來的宣告`,
    ],
    links: ["睡前禱告怎麼做（簡體中文）", "睡不著的時候讀的12節經文（簡體中文）", "聖經宣告12句（簡體中文）"],
  },
  mind: {
    h: app("door.mindset.title"),
    p: `${app("door.mindset.detail")}。除非你自己選擇加入，不會有宗教內容。`,
    li: [
      `${app("journey.morningWord.name")}：每天早上一句平靜的話，大聲說出來`,
      `${app("journey.imaginationNights.name")}：在一個場景裡輕聲陪你入睡的夜間音訊`,
      "心裡有事的時候，說出來，得到簡短平靜的回答",
    ],
    links: ["369法則：怎麼做（簡體中文）", "SATS 方法：一步一步來（簡體中文）", "早上的欣賞狂潮（簡體中文）"],
  },
  gw: { h: "這個名字從哪裡來", p: "Peace Be Still 取自耶穌平靜風浪時說的話。夜裡睡前，很多人最想聽的就是這句。" },
  what: {
    h: "免費的有哪些，訂閱多了什麼",
    free: [
      "免費下載，免費的部分一直免費：沒有廣告，也沒有到期自動扣款的免費試用。",
      "整本聖經可以讀，每天早上一句話，日記只存在你的手機裡。",
      "第一個夜間音訊免費，之後每星期一個。",
      `聊天：每天免費 ${F.free} 條訊息（13 至 17 歲每天可以得到一次回答）。`,
    ],
    paid: `訂閱以後，每天晚上都有夜間音訊，所有過去的故事和更長的旅程也都打開。訂閱方案裡，每天最多 ${F.paid} 則聊天訊息受私隱保護，不會被用來訓練 AI。`,
    price: `訂閱在美國是每月 ${F.monthly} 或每年 ${F.yearly}；在香港付款前，App Store 和 Google Play 會用港幣顯示價格。隨時可以在商店的訂閱設定裡取消。`,
  },
  speaks: {
    h: "中文做得到的",
    p: "從 1.0.1 版起，App Store 和 Google Play 都一樣：手機語言設定為中文，介面、整本聖經和聊天都是中文。聽的部分還沒有中文：聖經朗讀是英文（KJV），夜間音訊只有英文和西班牙文。",
  },
  faqH: "下載前大家常問什麼？",
  faq: [
    ["在香港也是免費的嗎？", "是的。在香港的 App Store 和 Google Play 都能免費下載，免費的部分一直免費。訂閱是自己選的，沒有廣告，也沒有到期自動扣款的免費試用。"],
    ["需要開帳戶嗎？", `不用。${app("door.intro")}`],
    ["應用程式有中文嗎？", "有。手機語言設定為中文，介面、整本聖經（和合本）和聊天都是中文。朗讀和夜間音訊目前只有英文和西班牙文。"],
    ["iPhone 和 Android 都能用嗎？", "都能用。點這一頁的 App Store 或 Google Play 按鈕，或在商店搜尋「Peace Be Still」。"],
  ],
  credit: "經文：和合本（1919年版，公有領域），按1919年版用字。",
});
