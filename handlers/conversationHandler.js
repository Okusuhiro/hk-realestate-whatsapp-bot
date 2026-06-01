const { logLead } = require('../services/sheetsService');

const STEPS = {
  LANG: 'lang',
  INTENT: 'intent',
  PROPERTY_TYPE: 'propertyType',
  LOCATION: 'location',
  BUDGET: 'budget',
  BEDROOMS: 'bedrooms',
  SIZE: 'size',
  TIMELINE: 'timeline',
  FINANCING: 'financing',
  MUST_HAVES: 'mustHaves',
  CONDITION: 'condition',
  SELLER_NEED: 'sellerNeed',
  NAME: 'name',
  PHONE: 'phone',
  EMAIL: 'email',
  CONTACT_TIME: 'contactTime',
  CONFIRM: 'confirm',
  EDIT_FIELD: 'editField',
  FREE_TEXT: 'freeText',
  BROWSE: 'browse',
  DONE: 'done',
};

const sessions = new Map();

function createEmptyData() {
  return {
    propertyType: null,
    location: null,
    budget: null,
    bedrooms: null,
    timeline: null,
    financing: null,
    moveInDate: null,
    mustHaves: null,
    size: null,
    condition: null,
    reportTime: null,
    sellerNeed: null,
    name: null,
    phone: null,
    email: null,
    contactTime: null,
    freeTextMessage: null,
  };
}

function createSession() {
  return {
    step: STEPS.LANG,
    language: null,
    intent: null,
    data: createEmptyData(),
    score: null,
    editingField: false,
  };
}

function resetSession(from) {
  sessions.set(from, createSession());
}

function isRestart(messageBody) {
  const text = (messageBody || '').trim().toLowerCase();
  return text === 'restart' || (messageBody || '').trim() === '重新開始';
}

function lang(session) {
  return session.language === 'zh' ? 'zh' : 'en';
}

function t(session, en, zh) {
  return lang(session) === 'zh' ? zh : en;
}

function normalizeInput(messageBody) {
  return (messageBody || '').trim();
}

function isValidChoice(input, min, max) {
  const n = parseInt(input, 10);
  return String(n) === input && n >= min && n <= max;
}

// --- Prompts ---

const PROMPTS = {
  [STEPS.LANG]: `Welcome! 歡迎！
Please select your language / 請選擇語言：
1. English
2. 廣東話`,

  invalidLang: `Please reply with 1 or 2 / 請回覆 1 或 2：
1. English
2. 廣東話`,

  intent: {
    en: `Hey! 👋 I'm your Real Estate Assistant. What brings you here today?
1. 🔍 I want to BUY a property
2. 🏠 I want to RENT a property
3. 💰 I want to SELL my property
4. 📊 I want a property VALUATION
5. ❓ Just browsing / have a question
6. ✉️ Leave a message`,
    zh: `你好！👋 我係你嘅地產助理。請問你今日想做咩？
1. 🔍 我想買樓
2. 🏠 我想租樓
3. 💰 我想賣樓
4. 📊 我想了解物業估價
5. ❓ 只係睇吓 / 有問題想問
6. ✉️ 留低訊息`,
  },

  freeText: {
    en: "Please type your name, contact number, and what you're looking for in one message. Our agent will get back to you shortly! 😊",
    zh: '請用文字告訴我你嘅姓名、聯絡電話同埋你想搵咩。我哋嘅代理會盡快聯絡你！😊',
  },

  editField: {
    en: 'Which detail would you like to change? Please type the field name (e.g. Budget, Location, Bedrooms)',
    zh: '你想改邊個資料？請輸入項目名稱（例如：預算、地區、房間數目）',
  },

  editFieldInvalid: {
    en: 'Sorry, I didn\'t recognise that field. Please try again (e.g. Budget, Location, Name, Phone)',
    zh: '唔好意思，搵唔到呢個項目。請再試（例如：預算、地區、姓名、電話）',
  },

  propertyType: {
    en: {
      buy: `What type of property are you looking for?
1. Apartment/Condo
2. House/Villa
3. New Development (off-plan)
4. Commercial/Office`,
      rent: `What type of property are you looking for?
1. Apartment/Condo
2. House/Villa
3. New Development (off-plan)
4. Commercial/Office`,
      sell: `What type of property are you selling?
1. Apartment/Condo
2. House/Villa
3. New Development (off-plan)
4. Commercial/Office`,
      valuation: `What type of property are you looking for?
1. Apartment/Condo
2. House/Villa
3. New Development (off-plan)
4. Commercial/Office`,
    },
    zh: {
      buy: `請問你想搵邊類物業？
1. 公寓 / 住宅單位
2. 獨立屋 / 洋房
3. 新盤（樓花）
4. 商業 / 寫字樓`,
      rent: `請問你想搵邊類物業？
1. 公寓 / 住宅單位
2. 獨立屋 / 洋房
3. 新盤（樓花）
4. 商業 / 寫字樓`,
      sell: `請問你想賣咩類型嘅物業？
1. 公寓 / 住宅單位
2. 獨立屋 / 洋房
3. 新盤（樓花）
4. 商業 / 寫字樓`,
      valuation: `請問你想搵邊類物業？
1. 公寓 / 住宅單位
2. 獨立屋 / 洋房
3. 新盤（樓花）
4. 商業 / 寫字樓`,
    },
  },

  location: {
    en: 'Which area or district are you interested in? (e.g. Kowloon, HK Island, New Territories, or a specific MTR station)',
    zh: '請問你鐘意邊區？（例如：九龍、香港島、新界，或者指定港鐵站附近）',
  },

  budget: {
    buy: {
      en: `What is your budget range?
1. Under HK$5M
2. HK$5M – $10M
3. HK$10M – $20M
4. HK$20M+
5. Not sure yet`,
      zh: `請問你嘅預算係幾多？
1. HK$500萬以下
2. HK$500萬–$1,000萬
3. HK$1,000萬–$2,000萬
4. HK$2,000萬以上
5. 未確定`,
    },
    rent: {
      en: `What is your monthly budget?
1. Under HK$5,000
2. HK$5,000–$10,000
3. HK$10,000–$20,000
4. HK$20,000+`,
      zh: `請問你每月租金預算係幾多？
1. HK$5,000以下
2. HK$5,000–$10,000
3. HK$10,000–$20,000
4. HK$20,000以上`,
    },
    sell: {
      en: `What is your target selling price range?
1. Under HK$5M
2. HK$5M–$10M
3. HK$10M–$20M
4. HK$20M+
5. Open to agent advice`,
      zh: `請問你希望嘅放盤價係幾多？
1. HK$500萬以下
2. HK$500萬–$1,000萬
3. HK$1,000萬–$2,000萬
4. HK$2,000萬以上
5. 希望聽聽代理意見`,
    },
  },

  bedrooms: {
    en: `How many bedrooms do you need?
1. Studio
2. One Bedroom
3. Two Bedrooms
4. Three Bedrooms
5. Four Bedrooms or more`,
    zh: `請問你需要幾多房？
1. 開放式
2. 一房
3. 兩房
4. 三房
5. 四房或以上`,
  },

  size: {
    en: `What is the approximate size of the property?
1. Under 500 sqft
2. 500–1,000 sqft
3. 1,000–2,000 sqft
4. 2,000 sqft+`,
    zh: `請問物業大概面積係幾多？
1. 500平方呎以下
2. 500–1,000平方呎
3. 1,000–2,000平方呎
4. 2,000平方呎以上`,
  },

  timeline: {
    buy: {
      en: `What is your buying timeline?
1. ASAP (within 1 month)
2. 1–3 months
3. 3–6 months
4. Just exploring`,
      zh: `請問你打算幾時買？
1. 盡快（1個月內）
2. 1–3個月
3. 3–6個月
4. 只係睇吓`,
    },
    rent: {
      en: `When do you need to move in?
1. Immediately
2. Within 1 month
3. Flexible`,
      zh: `請問你幾時需要搬入？
1. 即刻
2. 1個月內
3. 時間彈性`,
    },
    sell: {
      en: `What is your selling timeline?
1. Urgently (within 1 month)
2. 3–6 months
3. No rush`,
      zh: `請問你幾急出售？
1. 急售（1個月內）
2. 3–6個月
3. 唔急`,
    },
    valuation: {
      en: `When do you need the valuation report?
1. Today
2. This week
3. No rush`,
      zh: `請問你幾時需要估價報告？
1. 今日
2. 本週內
3. 唔急`,
    },
  },

  financing: {
    en: `How are you planning to finance the purchase?
1. Cash buyer
2. I need a mortgage
3. Still figuring out`,
    zh: `請問你打算點付款？
1. 全現金
2. 需要按揭
3. 仲未決定`,
  },

  mustHaves: {
    en: `Any must-haves? Reply with the numbers, e.g. '1 3' for multiple:
1. Pet-friendly
2. Parking included
3. Fully furnished
4. Near MTR
5. Balcony
6. No preference`,
    zh: `有冇必要條件？可以揀多個，例如回覆「1 3」：
1. 可養寵物
2. 有車位
3. 連傢俬
4. 近港鐵站
5. 有露台
6. 冇特別要求`,
  },

  condition: {
    en: `What is the current condition of the property?
1. Move-in ready
2. Needs renovation
3. Brand new / never lived in`,
    zh: `請問物業現時狀況係點？
1. 即住
2. 需要裝修
3. 全新 / 未住過`,
  },

  sellerNeed: {
    en: `What do you need most?
1. Just a valuation estimate
2. I want an agent to list it
3. Both`,
    zh: `請問你最需要咩協助？
1. 只係想估價
2. 想搵代理放盤
3. 兩樣都要`,
  },

  name: {
    en: `Almost done! 🎉 To send you listings / book your viewing / send your report, I just need a few details:
What is your name?`,
    zh: `快完成喇！🎉 為咗幫你安排樓盤 / 睇樓 / 估價報告，需要你留低啲資料：
請問你點稱呼？`,
  },

  phone: {
    en: 'What is your WhatsApp number? (for the agent to reach you)',
    zh: '請問你WhatsApp號碼係幾多？（代理會用呢個號碼聯絡你）',
  },

  email: {
    en: 'Your email address? (optional — press 0 to skip)',
    zh: '你嘅電郵地址？（可選 — 唔想留可以回覆 0）',
  },

  contactTime: {
    en: `What time suits you best for us to contact you?
1. Morning (9am–12pm)
2. Afternoon (12pm–6pm)
3. Evening (6pm–9pm)`,
    zh: `請問你幾時方便我哋聯絡你？
1. 早上（9am–12pm）
2. 下午（12pm–6pm）
3. 晚上（6pm–9pm）`,
  },

  browse: {
    en: `No problem! Can I help you with any of these?
1. 📰 Latest HK property market news
2. 🗺️ District guide (Kowloon / HK Island / New Territories)
3. 🧮 Mortgage calculator
4. 📅 Book a free consultation call
5. 🔍 Start a property search`,
    zh: `冇問題！我可以幫到你：
1. 📰 最新香港樓市資訊
2. 🗺️ 地區介紹（九龍 / 香港島 / 新界）
3. 🧮 按揭計算機
4. 📅 預約免費諮詢
5. 🔍 開始搵樓`,
  },

  done: {
    en: "Hi again! 😊 Type 'restart' or '重新開始' to start a new enquiry, or ask me any question.",
    zh: '你好！😊 回覆「重新開始」或「restart」可以開始新查詢，或者直接問我問題。',
  },
};

const PROPERTY_TYPE_LABELS = {
  en: ['Apartment/Condo', 'House/Villa', 'New Development (off-plan)', 'Commercial/Office'],
  zh: ['公寓 / 住宅單位', '獨立屋 / 洋房', '新盤（樓花）', '商業 / 寫字樓'],
};

const SIZE_LABELS = {
  en: ['Under 500 sqft', '500–1,000 sqft', '1,000–2,000 sqft', '2,000 sqft+'],
  zh: ['500平方呎以下', '500–1,000平方呎', '1,000–2,000平方呎', '2,000平方呎以上'],
};

const CONTACT_TIME_LABELS = {
  en: {
    1: 'in the morning (9am–12pm)',
    2: 'in the afternoon (12pm–6pm)',
    3: 'in the evening (6pm–9pm)',
  },
  zh: {
    1: '早上（9am–12pm）',
    2: '下午（12pm–6pm）',
    3: '晚上（6pm–9pm）',
  },
};

const SELL_VALUATION_RANGES = {
  1: 'HK$3M–5M',
  2: 'HK$5M–10M',
  3: 'HK$10M–20M',
  4: 'HK$20M+',
  5: 'HK$5M–15M',
};

const BROWSE_RESPONSES = {
  en: {
    1: '📰 Latest HK property market news:\nPrices in core districts remain steady with selective buyer interest. New launches in the New Territories continue to attract first-time buyers. Ask us for a detailed district report anytime!',
    2: '🗺️ District guide:\n• Kowloon — Great MTR connectivity, diverse price points\n• HK Island — Premium locations, strong rental demand\n• New Territories — More space, growing infrastructure\nReply with a district for more details!',
    3: '🧮 Mortgage calculator:\nAs a rough guide, monthly repayments are typically 40–50% of your gross income. For a HK$8M property at ~4% over 30 years, expect ~HK$38,000/month. Our agent can run exact numbers for you!',
    4: '📅 Book a free consultation call:\nGreat choice! Start a property search (option 5) and leave your details — an agent will call you at your preferred time.',
  },
  zh: {
    1: '📰 最新香港樓市資訊：\n核心區樓價保持穩定，買家選擇性入市。新界新盤繼續吸引首置買家。想了解某區詳情隨時問我！',
    2: '🗺️ 地區介紹：\n• 九龍 — 交通方便，價錢選擇多\n• 香港島 — 地段優越，租務需求強\n• 新界 — 空間較大，基建發展快\n想知某區詳情可以回覆區名！',
    3: '🧮 按揭計算機：\n一般建議每月供款不超過月入40–50%。以HK$800萬物業、4%息、30年計，每月約HK$38,000。代理可以幫你計精確數字！',
    4: '📅 預約免費諮詢：\n好選擇！請揀「5. 開始搵樓」留低資料，代理會喺你方便嘅時間聯絡你！',
  },
};

const INTENT_BY_CHOICE = {
  1: 'buy',
  2: 'rent',
  3: 'sell',
  4: 'valuation',
  5: 'browse',
  6: 'message',
};

const QUESTION_COUNTS = {
  buy: 10,
  rent: 10,
  sell: 11,
  valuation: 9,
  message: 1,
};

const INTENT_DISPLAY = {
  en: {
    buy: 'Buy',
    rent: 'Rent',
    sell: 'Sell',
    valuation: 'Valuation',
    browse: 'Browse',
    message: 'Leave a message',
  },
  zh: {
    buy: '買樓',
    rent: '租樓',
    sell: '賣樓',
    valuation: '物業估價',
    browse: '瀏覽',
    message: '留低訊息',
  },
};

const SELLER_NEED_LABELS = {
  en: ['Just a valuation estimate', 'I want an agent to list it', 'Both'],
  zh: ['只係想估價', '想搵代理放盤', '兩樣都要'],
};

const SUMMARY_LABELS = {
  en: {
    intent: 'Intent',
    name: 'Name',
    phone: 'Phone',
    email: 'Email',
    propertyType: 'Property type',
    location: 'Location',
    budget: 'Budget',
    bedrooms: 'Bedrooms',
    size: 'Size',
    timeline: 'Timeline',
    financing: 'Financing',
    mustHaves: 'Must-haves',
    condition: 'Condition',
    sellerNeed: 'Assistance needed',
    contactTime: 'Contact time',
    message: 'Your message',
  },
  zh: {
    intent: '意向',
    name: '姓名',
    phone: '電話',
    email: '電郵',
    propertyType: '物業類型',
    location: '地區',
    budget: '預算',
    bedrooms: '房間數目',
    size: '面積',
    timeline: '時間',
    financing: '付款方式',
    mustHaves: '必要條件',
    condition: '物業狀況',
    sellerNeed: '所需協助',
    contactTime: '聯絡時間',
    message: '你的訊息',
  },
};

const FIELD_ALIASES = {
  en: [
    { step: STEPS.INTENT, keys: ['intent'] },
    { step: STEPS.NAME, keys: ['name'] },
    { step: STEPS.PHONE, keys: ['phone', 'whatsapp', 'contact number', 'number'] },
    { step: STEPS.EMAIL, keys: ['email'] },
    { step: STEPS.PROPERTY_TYPE, keys: ['property type', 'property', 'type'] },
    { step: STEPS.LOCATION, keys: ['location', 'area', 'district'] },
    { step: STEPS.BUDGET, keys: ['budget', 'price'] },
    { step: STEPS.BEDROOMS, keys: ['bedrooms', 'bedroom', 'rooms'] },
    { step: STEPS.SIZE, keys: ['size', 'sqft', 'area size'] },
    { step: STEPS.TIMELINE, keys: ['timeline', 'time'] },
    { step: STEPS.FINANCING, keys: ['financing', 'mortgage', 'payment'] },
    { step: STEPS.MUST_HAVES, keys: ['must-haves', 'must haves', 'must have'] },
    { step: STEPS.CONDITION, keys: ['condition'] },
    { step: STEPS.SELLER_NEED, keys: ['seller need', 'assistance', 'help'] },
    { step: STEPS.CONTACT_TIME, keys: ['contact time', 'contact'] },
  ],
  zh: [
    { step: STEPS.INTENT, keys: ['意向', '意圖'] },
    { step: STEPS.NAME, keys: ['姓名', '名', '名字'] },
    { step: STEPS.PHONE, keys: ['電話', '聯絡電話', '號碼', 'whatsapp'] },
    { step: STEPS.EMAIL, keys: ['電郵', 'email'] },
    { step: STEPS.PROPERTY_TYPE, keys: ['物業類型', '物業', '類型'] },
    { step: STEPS.LOCATION, keys: ['地區', '區', '位置'] },
    { step: STEPS.BUDGET, keys: ['預算', '價錢', '價格'] },
    { step: STEPS.BEDROOMS, keys: ['房間', '房間數目', '睡房', '房'] },
    { step: STEPS.SIZE, keys: ['面積', '呎'] },
    { step: STEPS.TIMELINE, keys: ['時間', '時間表'] },
    { step: STEPS.FINANCING, keys: ['付款', '付款方式', '按揭', '財務'] },
    { step: STEPS.MUST_HAVES, keys: ['必要條件', '條件'] },
    { step: STEPS.CONDITION, keys: ['狀況', '物業狀況'] },
    { step: STEPS.SELLER_NEED, keys: ['協助', '所需協助', '放盤'] },
    { step: STEPS.CONTACT_TIME, keys: ['聯絡時間', '聯絡'] },
  ],
};

function getQuestionCount(intent) {
  return QUESTION_COUNTS[intent] || 0;
}

function getProgressMessage(session) {
  const count = getQuestionCount(session.intent);
  if (count === 0) return '';
  if (lang(session) === 'zh') {
    return `好！我會問你${count}條簡短問題，幫你配對合適嘅代理。開始啦！👍`;
  }
  return `Great! I'll ask you ${count} short questions to help match you with the right agent. Let's start! 👍`;
}

function formatMustHavesForSummary(session) {
  const { mustHaves } = session.data;
  if (!mustHaves || mustHaves.length === 0) return 'N/A';
  const l = lang(session);
  const MUST_LABELS = {
    en: [
      'Pet-friendly',
      'Parking included',
      'Fully furnished',
      'Near MTR',
      'Balcony',
      'No preference',
    ],
    zh: ['可養寵物', '有車位', '連傢俬', '近港鐵站', '有露台', '冇特別要求'],
  };
  return mustHaves
    .map((c) => MUST_LABELS[l][parseInt(c, 10) - 1] || c)
    .join(', ');
}

function formatBudgetForSummary(session) {
  const { intent, budget } = session.data;
  if (!budget) return 'N/A';
  const l = lang(session);
  const labels = PROMPTS.budget[intent]?.[l];
  if (!labels) return budget;
  const lines = labels.split('\n').filter((line) => /^\d+\./.test(line));
  const idx = parseInt(budget, 10) - 1;
  if (lines[idx]) return lines[idx].replace(/^\d+\.\s*/, '');
  return budget;
}

function formatTimelineForSummary(session) {
  const { intent, timeline } = session.data;
  if (!timeline) return 'N/A';
  const l = lang(session);
  const intentKey = intent === 'valuation' ? 'valuation' : intent;
  const labels = PROMPTS.timeline[intentKey]?.[l];
  if (!labels) return timeline;
  const lines = labels.split('\n').filter((line) => /^\d+\./.test(line));
  const idx = parseInt(timeline, 10) - 1;
  if (lines[idx]) return lines[idx].replace(/^\d+\.\s*/, '');
  return timeline;
}

function formatFinancingForSummary(session) {
  const { financing } = session.data;
  if (!financing) return 'N/A';
  const l = lang(session);
  const lines = PROMPTS.financing[l].split('\n').filter((line) => /^\d+\./.test(line));
  const idx = parseInt(financing, 10) - 1;
  if (lines[idx]) return lines[idx].replace(/^\d+\.\s*/, '');
  return financing;
}

function getSummaryLines(session) {
  const l = lang(session);
  const labels = SUMMARY_LABELS[l];
  const { intent, data } = session;
  const lines = [];

  lines.push(`${labels.intent}: ${INTENT_DISPLAY[l][intent] || intent}`);

  if (intent === 'message') {
    lines.push(`${labels.message}: ${data.freeTextMessage || 'N/A'}`);
    return lines;
  }

  if (data.name) lines.push(`${labels.name}: ${data.name}`);
  if (data.phone) lines.push(`${labels.phone}: ${data.phone}`);
  lines.push(`${labels.email}: ${data.email || 'N/A'}`);

  if (data.propertyType) {
    lines.push(
      `${labels.propertyType}: ${getLabel(PROPERTY_TYPE_LABELS[l], data.propertyType)}`
    );
  }
  if (data.location) lines.push(`${labels.location}: ${data.location}`);
  if (data.budget) lines.push(`${labels.budget}: ${formatBudgetForSummary(session)}`);
  if (intent === 'buy' || intent === 'rent') {
    const bedroomLabels =
      l === 'zh'
        ? ['開放式', '1房', '2房', '3房', '4房或以上']
        : ['Studio', '1 Bedroom', '2 Bedrooms', '3 Bedrooms', '4 Bedrooms or more'];
    lines.push(
      `${labels.bedrooms}: ${
        data.bedrooms ? getLabel(bedroomLabels, data.bedrooms) : 'N/A'
      }`
    );
  }
  if (intent === 'sell' || intent === 'valuation') {
    lines.push(`${labels.size}: ${getLabel(SIZE_LABELS[l], data.size)}`);
  }
  if (data.timeline) lines.push(`${labels.timeline}: ${formatTimelineForSummary(session)}`);
  if (intent === 'buy' && data.financing) {
    lines.push(`${labels.financing}: ${formatFinancingForSummary(session)}`);
  }
  if (intent === 'rent' && data.mustHaves) {
    lines.push(`${labels.mustHaves}: ${formatMustHavesForSummary(session)}`);
  }
  if ((intent === 'sell' || intent === 'valuation') && data.condition) {
    const condLines = PROMPTS.condition[l].split('\n').filter((line) => /^\d+\./.test(line));
    const idx = parseInt(data.condition, 10) - 1;
    const condVal = condLines[idx]
      ? condLines[idx].replace(/^\d+\.\s*/, '')
      : data.condition;
    lines.push(`${labels.condition}: ${condVal}`);
  }
  if (intent === 'sell' && data.sellerNeed) {
    lines.push(
      `${labels.sellerNeed}: ${getLabel(SELLER_NEED_LABELS[l], data.sellerNeed)}`
    );
  }
  if (data.contactTime) {
    lines.push(
      `${labels.contactTime}: ${CONTACT_TIME_LABELS[l][data.contactTime] || data.contactTime}`
    );
  }

  return lines;
}

function getConfirmPrompt(session) {
  const l = lang(session);
  const header =
    l === 'zh' ? '以下係你嘅資料摘要：' : "Here's a summary of your details:";
  const body = getSummaryLines(session).join('\n\n');
  const footer =
    l === 'zh'
      ? '\n\n是否全部正確？\n\n✅ 1. 係，提交\n✏️ 2. 唔係，我想修改'
      : '\n\nIs everything correct?\n\n✅ 1. Yes, submit\n✏️ 2. No, I want to change something';
  return `${header}\n\n${body}${footer}`;
}

function getEditFieldPrompt(session) {
  return PROMPTS.editField[lang(session)];
}

function resolveEditField(input, session) {
  const normalized = input.toLowerCase().trim();
  const aliases = FIELD_ALIASES[lang(session)];

  for (const { step, keys } of aliases) {
    if (keys.some((key) => normalized === key || normalized.includes(key))) {
      if (!isStepApplicableForIntent(step, session.intent)) continue;
      return step;
    }
  }
  return null;
}

function isStepApplicableForIntent(step, intent) {
  if (step === STEPS.INTENT) return true;
  if (intent === 'message') return false;
  if ([STEPS.NAME, STEPS.PHONE, STEPS.EMAIL, STEPS.CONTACT_TIME].includes(step)) {
    return true;
  }
  if (step === STEPS.BUDGET && intent === 'valuation') return false;
  if (step === STEPS.BEDROOMS) return intent === 'buy' || intent === 'rent';
  if (step === STEPS.SIZE) return intent === 'sell' || intent === 'valuation';
  if (step === STEPS.FINANCING) return intent === 'buy';
  if (step === STEPS.MUST_HAVES) return intent === 'rent';
  if (step === STEPS.CONDITION) return intent === 'sell' || intent === 'valuation';
  if (step === STEPS.SELLER_NEED) return intent === 'sell';
  if (
    [
      STEPS.PROPERTY_TYPE,
      STEPS.LOCATION,
      STEPS.TIMELINE,
      STEPS.BUDGET,
    ].includes(step)
  ) {
    return ['buy', 'rent', 'sell', 'valuation'].includes(intent);
  }
  return false;
}

function getPromptForStep(session, step) {
  const l = lang(session);
  switch (step) {
    case STEPS.INTENT:
      return getIntentPrompt(session);
    case STEPS.PROPERTY_TYPE:
      return getPropertyTypePrompt(session);
    case STEPS.LOCATION:
      return PROMPTS.location[l];
    case STEPS.BUDGET:
      return getBudgetPrompt(session);
    case STEPS.BEDROOMS:
      return PROMPTS.bedrooms[l];
    case STEPS.SIZE:
      return PROMPTS.size[l];
    case STEPS.TIMELINE:
      return getTimelinePrompt(session);
    case STEPS.FINANCING:
      return PROMPTS.financing[l];
    case STEPS.MUST_HAVES:
      return PROMPTS.mustHaves[l];
    case STEPS.CONDITION:
      return PROMPTS.condition[l];
    case STEPS.SELLER_NEED:
      return PROMPTS.sellerNeed[l];
    case STEPS.NAME:
      return PROMPTS.name[l];
    case STEPS.PHONE:
      return PROMPTS.phone[l];
    case STEPS.EMAIL:
      return PROMPTS.email[l];
    case STEPS.CONTACT_TIME:
      return PROMPTS.contactTime[l];
    default:
      return getConfirmPrompt(session);
  }
}

function afterFieldAnswer(session, nextPrompt) {
  if (session.editingField) {
    session.editingField = false;
    session.step = STEPS.CONFIRM;
    return getConfirmPrompt(session);
  }
  return nextPrompt;
}

function goToConfirm(session) {
  session.step = STEPS.CONFIRM;
  return getConfirmPrompt(session);
}

function getIntentPrompt(session) {
  const l = lang(session);
  return PROMPTS.intent[l];
}

function getPropertyTypePrompt(session) {
  const l = lang(session);
  const intent = session.intent || 'buy';
  return PROMPTS.propertyType[l][intent];
}

function getBudgetPrompt(session) {
  const l = lang(session);
  return PROMPTS.budget[session.intent][l];
}

function getTimelinePrompt(session) {
  const l = lang(session);
  const intentKey = session.intent === 'valuation' ? 'valuation' : session.intent;
  return PROMPTS.timeline[intentKey][l];
}

function getBrowsePrompt(session) {
  const l = lang(session);
  return PROMPTS.browse[l];
}

function getLabel(labels, choice) {
  const idx = parseInt(choice, 10) - 1;
  return labels[idx] || choice;
}

function getContactTimeLabel(session) {
  const l = lang(session);
  const choice = session.data.contactTime;
  return CONTACT_TIME_LABELS[l][choice] || choice;
}

function parseMustHaves(input) {
  const parts = input.split(/[\s,、]+/).filter(Boolean);
  const valid = parts.filter((p) => /^[1-6]$/.test(p));
  if (valid.length === 0) return null;
  const unique = [...new Set(valid)];
  if (unique.includes('6')) return ['6'];
  return unique;
}

function computeScore(session) {
  const { intent, data } = session;

  if (intent === 'message') {
    return 'warm';
  }

  const timeline = data.timeline;
  const budget = data.budget;
  const financing = data.financing;

  const budgetNotSure = budget === '5';

  const coldTimeline =
    (intent === 'buy' && ['3', '4'].includes(timeline)) ||
    (intent === 'rent' && timeline === '3') ||
    (intent === 'sell' && timeline === '3') ||
    (intent === 'valuation' && timeline === '3');

  if (coldTimeline || budgetNotSure) {
    return 'cold';
  }

  const hotTimeline = timeline === '1';
  const cashBuyer = financing === '1';
  const hotIntent = intent === 'sell' || intent === 'valuation';

  if (hotTimeline && !budgetNotSure && (cashBuyer || hotIntent)) {
    return 'hot';
  }

  if (timeline === '2' || (budget && !budgetNotSure)) {
    return 'warm';
  }

  return 'cold';
}

function getConfirmationMessage(session) {
  const { intent, data } = session;
  const l = lang(session);
  const name = data.name;
  const contactLabel = getContactTimeLabel(session);
  const location = data.location;
  const propertyTypeLabel = getLabel(PROPERTY_TYPE_LABELS[l], data.propertyType);
  const sizeLabel = getLabel(SIZE_LABELS[l], data.size);
  const priceRange = SELL_VALUATION_RANGES[data.budget] || 'HK$5M–15M';

  if (intent === 'buy' || intent === 'rent') {
    if (l === 'zh') {
      return `搞掂喇，${name}！🎉 跟住係咁：
✅ 我哋會喺24小時內發送最適合你嘅樓盤
📞 代理會喺${contactLabel}聯絡你安排睇樓
💬 隨時可以喺度問問題！`;
    }
    return `You're all set, ${name}! 🎉 Here's what happens next:
✅ We'll send your top matched listings within 24 hours
📞 An agent will contact you ${contactLabel} to arrange viewings
💬 Feel free to message here anytime with questions!`;
  }

  if (intent === 'sell') {
    if (l === 'zh') {
      return `搞掂喇，${name}！🎉
✅ 根據${location}附近最新成交，類似物業估值大約係${priceRange}
📞 認可代理會喺${contactLabel}聯絡你安排免費專業估價
💬 有問題隨時喺度問！`;
    }
    return `You're all set, ${name}! 🎉
✅ Based on recent transactions in ${location}, similar properties are valued around ${priceRange}
📞 A certified agent will contact you ${contactLabel} to arrange a free professional appraisal
💬 Any questions? Just message here!`;
  }

  if (intent === 'valuation') {
    if (l === 'zh') {
      return `搞掂喇，${name}！🎉
✅ 我哋嘅AI估價（${location} ${propertyTypeLabel} ${sizeLabel}）即將發送俾你
📞 認可代理會喺${contactLabel}跟進，提供精準估價
💬 有問題隨時問！`;
    }
    return `You're all set, ${name}! 🎉
✅ Our AI estimate for a ${sizeLabel} ${propertyTypeLabel} in ${location} will be sent shortly
📞 A certified agent will follow up ${contactLabel} for a precise appraisal
💬 Message here anytime!`;
  }

  if (intent === 'message') {
    return t(
      session,
      "Thank you! Our agent will get back to you shortly. 😊",
      '多謝你！我哋嘅代理會盡快聯絡你。😊'
    );
  }

  return t(session, `Thanks, ${name}!`, `多謝，${name}！`);
}

function advanceAfterIntent(session) {
  if (session.intent === 'browse') {
    session.step = STEPS.BROWSE;
    return getBrowsePrompt(session);
  }
  if (session.intent === 'message') {
    session.step = STEPS.FREE_TEXT;
    return `${getProgressMessage(session)}\n\n${PROMPTS.freeText[lang(session)]}`;
  }
  session.step = STEPS.PROPERTY_TYPE;
  return `${getProgressMessage(session)}\n\n${getPropertyTypePrompt(session)}`;
}

function advanceAfterLocation(session) {
  if (session.intent === 'valuation') {
    session.step = STEPS.SIZE;
    return PROMPTS.size[lang(session)];
  }
  session.step = STEPS.BUDGET;
  return getBudgetPrompt(session);
}

function advanceAfterBudget(session) {
  if (session.intent === 'buy' || session.intent === 'rent') {
    session.step = STEPS.BEDROOMS;
    return PROMPTS.bedrooms[lang(session)];
  }
  session.step = STEPS.SIZE;
  return PROMPTS.size[lang(session)];
}

function advanceAfterBedroomsOrSize(session) {
  session.step = STEPS.TIMELINE;
  return getTimelinePrompt(session);
}

function advanceAfterTimeline(session) {
  const { intent } = session;

  if (intent === 'buy') {
    session.step = STEPS.FINANCING;
    return PROMPTS.financing[lang(session)];
  }
  if (intent === 'rent') {
    session.step = STEPS.MUST_HAVES;
    return PROMPTS.mustHaves[lang(session)];
  }
  if (intent === 'sell') {
    session.step = STEPS.CONDITION;
    return PROMPTS.condition[lang(session)];
  }
  if (intent === 'valuation') {
    session.step = STEPS.CONDITION;
    return PROMPTS.condition[lang(session)];
  }

  session.step = STEPS.NAME;
  return PROMPTS.name[lang(session)];
}

function advanceAfterCondition(session) {
  if (session.intent === 'sell') {
    session.step = STEPS.SELLER_NEED;
    return PROMPTS.sellerNeed[lang(session)];
  }
  session.step = STEPS.NAME;
  return PROMPTS.name[lang(session)];
}

function startLeadCapture(session) {
  session.step = STEPS.NAME;
  return PROMPTS.name[lang(session)];
}

async function finishLeadCapture(from, session) {
  session.score = computeScore(session);
  session.step = STEPS.DONE;

  const confirmation = getConfirmationMessage(session);

  await logLead({
    from,
    ...session.data,
    language: session.language,
    intent: session.intent,
    score: session.score,
  });

  return confirmation;
}

async function finishFreeTextLead(from, session) {
  session.score = 'warm';
  session.step = STEPS.DONE;

  const confirmation = getConfirmationMessage(session);

  await logLead({
    from,
    ...session.data,
    language: session.language,
    intent: session.intent,
    score: session.score,
  });

  return confirmation;
}

async function handleMessage(from, messageBody) {
  const input = normalizeInput(messageBody);

  if (isRestart(input)) {
    resetSession(from);
    return PROMPTS[STEPS.LANG];
  }

  if (!sessions.has(from)) {
    sessions.set(from, createSession());
  }

  const session = sessions.get(from);

  if (session.step === STEPS.DONE) {
    return PROMPTS.done[lang(session)];
  }

  switch (session.step) {
    case STEPS.LANG: {
      if (input === '1') {
        session.language = 'en';
        session.step = STEPS.INTENT;
        return getIntentPrompt(session);
      }
      if (input === '2') {
        session.language = 'zh';
        session.step = STEPS.INTENT;
        return getIntentPrompt(session);
      }
      return PROMPTS.invalidLang;
    }

    case STEPS.INTENT: {
      if (!isValidChoice(input, 1, 6)) {
        return getIntentPrompt(session);
      }
      session.intent = INTENT_BY_CHOICE[parseInt(input, 10)];
      const next = advanceAfterIntent(session);
      return afterFieldAnswer(session, next);
    }

    case STEPS.PROPERTY_TYPE: {
      if (!isValidChoice(input, 1, 4)) {
        return getPropertyTypePrompt(session);
      }
      session.data.propertyType = input;
      session.step = STEPS.LOCATION;
      return afterFieldAnswer(session, PROMPTS.location[lang(session)]);
    }

    case STEPS.LOCATION: {
      if (!input) {
        return PROMPTS.location[lang(session)];
      }
      session.data.location = input;
      return afterFieldAnswer(session, advanceAfterLocation(session));
    }

    case STEPS.BUDGET: {
      const max = session.intent === 'rent' ? 4 : 5;
      if (!isValidChoice(input, 1, max)) {
        return getBudgetPrompt(session);
      }
      session.data.budget = input;
      return afterFieldAnswer(session, advanceAfterBudget(session));
    }

    case STEPS.BEDROOMS: {
      if (!isValidChoice(input, 1, 5)) {
        return PROMPTS.bedrooms[lang(session)];
      }
      session.data.bedrooms = input;
      return afterFieldAnswer(session, advanceAfterBedroomsOrSize(session));
    }

    case STEPS.SIZE: {
      if (!isValidChoice(input, 1, 4)) {
        return PROMPTS.size[lang(session)];
      }
      session.data.size = input;
      return afterFieldAnswer(session, advanceAfterBedroomsOrSize(session));
    }

    case STEPS.TIMELINE: {
      const maxByIntent = { buy: 4, rent: 3, sell: 3, valuation: 3 };
      const max = maxByIntent[session.intent] || 4;
      if (!isValidChoice(input, 1, max)) {
        return getTimelinePrompt(session);
      }
      session.data.timeline = input;
      return afterFieldAnswer(session, advanceAfterTimeline(session));
    }

    case STEPS.FINANCING: {
      if (!isValidChoice(input, 1, 3)) {
        return PROMPTS.financing[lang(session)];
      }
      session.data.financing = input;
      return afterFieldAnswer(session, startLeadCapture(session));
    }

    case STEPS.MUST_HAVES: {
      const parsed = parseMustHaves(input);
      if (!parsed) {
        return PROMPTS.mustHaves[lang(session)];
      }
      session.data.mustHaves = parsed;
      return afterFieldAnswer(session, startLeadCapture(session));
    }

    case STEPS.CONDITION: {
      if (!isValidChoice(input, 1, 3)) {
        return PROMPTS.condition[lang(session)];
      }
      session.data.condition = input;
      return afterFieldAnswer(session, advanceAfterCondition(session));
    }

    case STEPS.SELLER_NEED: {
      if (!isValidChoice(input, 1, 3)) {
        return PROMPTS.sellerNeed[lang(session)];
      }
      session.data.sellerNeed = input;
      return afterFieldAnswer(session, startLeadCapture(session));
    }

    case STEPS.NAME: {
      if (!input) {
        return PROMPTS.name[lang(session)];
      }
      session.data.name = input;
      session.step = STEPS.PHONE;
      return afterFieldAnswer(session, PROMPTS.phone[lang(session)]);
    }

    case STEPS.PHONE: {
      if (!input) {
        return PROMPTS.phone[lang(session)];
      }
      session.data.phone = input;
      session.step = STEPS.EMAIL;
      return afterFieldAnswer(session, PROMPTS.email[lang(session)]);
    }

    case STEPS.EMAIL: {
      if (input === '0') {
        session.data.email = null;
      } else if (!input) {
        return PROMPTS.email[lang(session)];
      } else {
        session.data.email = input;
      }
      session.step = STEPS.CONTACT_TIME;
      return afterFieldAnswer(session, PROMPTS.contactTime[lang(session)]);
    }

    case STEPS.CONTACT_TIME: {
      if (!isValidChoice(input, 1, 3)) {
        return PROMPTS.contactTime[lang(session)];
      }
      session.data.contactTime = input;
      return afterFieldAnswer(session, goToConfirm(session));
    }

    case STEPS.CONFIRM: {
      if (input === '1') {
        return finishLeadCapture(from, session);
      }
      if (input === '2') {
        session.step = STEPS.EDIT_FIELD;
        return getEditFieldPrompt(session);
      }
      return getConfirmPrompt(session);
    }

    case STEPS.EDIT_FIELD: {
      const fieldStep = resolveEditField(input, session);
      if (!fieldStep) {
        return `${PROMPTS.editFieldInvalid[lang(session)]}\n\n${getEditFieldPrompt(session)}`;
      }
      session.editingField = true;
      session.step = fieldStep;
      if (fieldStep === STEPS.INTENT) {
        session.intent = null;
      }
      return getPromptForStep(session, fieldStep);
    }

    case STEPS.FREE_TEXT: {
      if (!input) {
        return PROMPTS.freeText[lang(session)];
      }
      session.data.freeTextMessage = input;
      return finishFreeTextLead(from, session);
    }

    case STEPS.BROWSE: {
      if (!isValidChoice(input, 1, 5)) {
        return getBrowsePrompt(session);
      }
      const choice = parseInt(input, 10);
      if (choice === 5) {
        session.intent = null;
        session.step = STEPS.INTENT;
        return getIntentPrompt(session);
      }
      const response = BROWSE_RESPONSES[lang(session)][choice];
      return `${response}\n\n${getBrowsePrompt(session)}`;
    }

    default:
      session.step = STEPS.LANG;
      return PROMPTS[STEPS.LANG];
  }
}

module.exports = {
  handleMessage,
  sessions,
  STEPS,
};
