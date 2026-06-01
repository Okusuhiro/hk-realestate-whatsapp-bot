require('dotenv').config();

const { google } = require('googleapis');

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const PROPERTY_TYPE_LABELS = {
  en: ['Apartment/Condo', 'House/Villa', 'New Development (off-plan)', 'Commercial/Office'],
  zh: ['公寓 / 住宅單位', '獨立屋 / 洋房', '新盤（樓花）', '商業 / 寫字樓'],
};

const BEDROOM_LABELS = {
  en: ['Studio', '1 Bedroom', '2 Bedrooms', '3 Bedrooms', '4 Bedrooms or more'],
  zh: ['開放式', '1房', '2房', '3房', '4房或以上'],
};

const SIZE_LABELS = {
  en: ['Under 500 sqft', '500–1,000 sqft', '1,000–2,000 sqft', '2,000 sqft+'],
  zh: ['500平方呎以下', '500–1,000平方呎', '1,000–2,000平方呎', '2,000平方呎以上'],
};

const CONTACT_TIME_LABELS = {
  en: ['Morning (9am–12pm)', 'Afternoon (12pm–6pm)', 'Evening (6pm–9pm)'],
  zh: ['早上（9am–12pm）', '下午（12pm–6pm）', '晚上（6pm–9pm）'],
};

const MUST_HAVE_LABELS = {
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

const CONDITION_LABELS = {
  en: ['Move-in ready', 'Needs renovation', 'Brand new / never lived in'],
  zh: ['即住', '需要裝修', '全新 / 未住過'],
};

const FINANCING_LABELS = {
  en: ['Cash buyer', 'I need a mortgage', 'Still figuring out'],
  zh: ['全現金', '需要按揭', '仲未決定'],
};

const BUDGET_LABELS = {
  buy: {
    en: [
      'Under HK$5M',
      'HK$5M – $10M',
      'HK$10M – $20M',
      'HK$20M+',
      'Not sure yet',
    ],
    zh: [
      'HK$500萬以下',
      'HK$500萬–$1,000萬',
      'HK$1,000萬–$2,000萬',
      'HK$2,000萬以上',
      '未確定',
    ],
  },
  rent: {
    en: [
      'Under HK$5,000',
      'HK$5,000–$10,000',
      'HK$10,000–$20,000',
      'HK$20,000+',
    ],
    zh: [
      'HK$5,000以下',
      'HK$5,000–$10,000',
      'HK$10,000–$20,000',
      'HK$20,000以上',
    ],
  },
  sell: {
    en: [
      'Under HK$5M',
      'HK$5M–$10M',
      'HK$10M–$20M',
      'HK$20M+',
      'Open to agent advice',
    ],
    zh: [
      'HK$500萬以下',
      'HK$500萬–$1,000萬',
      'HK$1,000萬–$2,000萬',
      'HK$2,000萬以上',
      '希望聽聽代理意見',
    ],
  },
};

const TIMELINE_LABELS = {
  buy: {
    en: ['ASAP (within 1 month)', '1–3 months', '3–6 months', 'Just exploring'],
    zh: ['盡快（1個月內）', '1–3個月', '3–6個月', '只係睇吓'],
  },
  rent: {
    en: ['Immediately', 'Within 1 month', 'Flexible'],
    zh: ['即刻', '1個月內', '時間彈性'],
  },
  sell: {
    en: ['Urgently (within 1 month)', '3–6 months', 'No rush'],
    zh: ['急售（1個月內）', '3–6個月', '唔急'],
  },
  valuation: {
    en: ['Today', 'This week', 'No rush'],
    zh: ['今日', '本週內', '唔急'],
  },
};

function na(value) {
  return value == null || value === '' ? 'N/A' : String(value);
}

function sheetLang(language) {
  return language === 'zh' ? 'zh' : 'en';
}

function choiceLabel(labels, choice) {
  if (choice == null || choice === '') return 'N/A';
  const idx = parseInt(choice, 10) - 1;
  return labels[idx] ?? choice;
}

function formatLanguage(language) {
  if (language === 'zh') return 'ZH';
  if (language === 'en') return 'EN';
  return na(language);
}

function formatScore(score) {
  if (!score) return 'N/A';
  return score.toUpperCase();
}

function formatPropertyType(sessionData) {
  const l = sheetLang(sessionData.language);
  return choiceLabel(PROPERTY_TYPE_LABELS[l], sessionData.propertyType);
}

function formatBudget(sessionData) {
  const { intent, budget, language } = sessionData;
  if (!budget) return 'N/A';
  const labels = BUDGET_LABELS[intent];
  if (!labels) return budget;
  return choiceLabel(labels[sheetLang(language)], budget);
}

function formatBedrooms(sessionData) {
  const { intent, bedrooms, language } = sessionData;
  if (intent !== 'buy' && intent !== 'rent') return 'N/A';
  const l = sheetLang(language);
  return choiceLabel(BEDROOM_LABELS[l], bedrooms);
}

function formatSize(sessionData) {
  const { intent, size, language } = sessionData;
  if (intent !== 'sell' && intent !== 'valuation') return 'N/A';
  const l = sheetLang(language);
  return choiceLabel(SIZE_LABELS[l], size);
}

function formatTimeline(sessionData) {
  const { intent, timeline, language } = sessionData;
  if (!timeline) return 'N/A';
  const labels = TIMELINE_LABELS[intent];
  if (!labels) return timeline;
  return choiceLabel(labels[sheetLang(language)], timeline);
}

function formatFinancing(sessionData) {
  const { intent, financing, language } = sessionData;
  if (intent !== 'buy') return 'N/A';
  const l = sheetLang(language);
  return choiceLabel(FINANCING_LABELS[l], financing);
}

function formatMustHaves(sessionData) {
  const { intent, mustHaves, language } = sessionData;
  if (intent !== 'rent') return 'N/A';
  if (!mustHaves || mustHaves.length === 0) return 'N/A';
  const l = sheetLang(language);
  const labels = mustHaves.map((c) => MUST_HAVE_LABELS[l][parseInt(c, 10) - 1] || c);
  return labels.join(', ');
}

function formatCondition(sessionData) {
  const { intent, condition, language } = sessionData;
  if (intent !== 'sell' && intent !== 'valuation') return 'N/A';
  const l = sheetLang(language);
  return choiceLabel(CONDITION_LABELS[l], condition);
}

function formatContactTime(sessionData) {
  const { contactTime, language } = sessionData;
  const l = sheetLang(language);
  return choiceLabel(CONTACT_TIME_LABELS[l], contactTime);
}

function getServiceAccountCredentials() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not set');
  }
  const parsed = JSON.parse(raw);
  parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  return parsed;
}

function buildRow(sessionData) {
  return [
    new Date().toISOString(),
    na(sessionData.from),
    formatLanguage(sessionData.language),
    na(sessionData.intent),
    na(sessionData.name),
    na(sessionData.phone),
    sessionData.email ? sessionData.email : 'N/A',
    formatPropertyType(sessionData),
    na(sessionData.location),
    formatBudget(sessionData),
    formatBedrooms(sessionData),
    formatSize(sessionData),
    formatTimeline(sessionData),
    formatFinancing(sessionData),
    formatMustHaves(sessionData),
    formatCondition(sessionData),
    formatContactTime(sessionData),
    formatScore(sessionData.score),
    'New Lead',
    na(sessionData.freeTextMessage),
  ];
}

async function logLead(sessionData) {
  try {
    const auth = new google.auth.GoogleAuth({
      credentials: getServiceAccountCredentials(),
      scopes: SCOPES,
    });

    const sheets = google.sheets({ version: 'v4', auth });
    const spreadsheetId = process.env.GOOGLE_SHEET_ID;

    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'Sheet1!A:T',
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [buildRow(sessionData)],
      },
    });

    console.log(`[SHEET] Lead logged for: ${sessionData.phone || sessionData.from}`);
  } catch (error) {
    console.error('[SHEET] Error logging lead:', error);
  }
}

module.exports = {
  logLead,
};
