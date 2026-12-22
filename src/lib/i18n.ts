// v8 Hindi/Hinglish toggle for core UI strings (nav, headings, buttons).
// Listing content stays as published by companies — only chrome translates.
export type Lang = 'en' | 'hi';

const STRINGS = {
  home: ['Home', 'होम'],
  find: ['Find internships', 'इंटर्नशिप खोजो'],
  departments: ['Departments', 'विभाग'],
  dashboard: ['Dashboard', 'डैशबोर्ड'],
  profile: ['My Profile & Skills', 'मेरी प्रोफ़ाइल'],
  tracker: ['My applications', 'मेरी अर्ज़ियाँ'],
  alerts: ['Alerts', 'अलर्ट'],
  companies: ['Companies', 'कंपनियाँ'],
  guide: ['How to use', 'कैसे इस्तेमाल करें'],
  more: ['More', 'और'],
  searchPlaceholder: ['Search role, company, city… try "markting" (typos OK!)', 'रोल, कंपनी, शहर खोजो… typo भी चलेगा!'],
  findBtn: ['Find internships', 'खोजो'],
  refresh: ['Refresh now', 'अभी रिफ़्रेश करो'],
  heroTitle: ['Internships for Indian students — by department first', 'भारतीय छात्रों के लिए इंटर्नशिप — विभाग के हिसाब से'],
  heroSub: ['Live listings from Indian company career pages, matched to your department, level and skills. No sign-up.', 'भारतीय कंपनियों की लाइव लिस्टिंग, तुम्हारे विभाग और स्किल्स से मैच। कोई साइन-अप नहीं।'],
  browseDept: ['Browse by department', 'विभाग से खोजो'],
  newFeatured: ['New & featured for you', 'तुम्हारे लिए नई लिस्टिंग'],
  howItWorks: ['How it works', 'कैसे काम करता है'],
  mapTitle: ['Internships across India', 'पूरे भारत में इंटर्नशिप'],
  mapNote: ['Real state-border map — tap any state to inspect it. Counts are live listings.', 'असली राज्य-सीमा मैप — किसी राज्य पर टैप करो। गिनती लाइव है।'],
  save: ['Save', 'सेव करो'],
  saved: ['Saved', 'सेव किया'],
  apply: ['Apply', 'अप्लाई करो'],
  details: ['Details', 'जानकारी'],
  share: ['Share', 'शेयर करो'],
  compare: ['Compare', 'तुलना'],
  follow: ['Follow', 'फ़ॉलो करो'],
  following: ['Following ✓', 'फ़ॉलो किया ✓'],
  installApp: ['Install app', 'ऐप इंस्टॉल करो'],
  clearFilters: ['Clear filters', 'फ़िल्टर हटाओ'],
  indiaOnly: ['India only', 'सिर्फ़ भारत'],
  closingSoon: ['Closing soon', 'जल्दी बंद होने वाली'],
  govPortals: ['Government internship portals', 'सरकारी इंटर्नशिप पोर्टल'],
  seeAll: ['See all', 'सब देखो'],
  viewListings: ['View listings', 'लिस्टिंग देखो'],
  liveRadar: ['Live radar on', 'लाइव रडार चालू'],
  darkMode: ['Dark mode', 'डार्क मोड'],
  lightMode: ['Light mode', 'लाइट मोड'],
} as const;

export type StringKey = keyof typeof STRINGS;
export function t(lang: Lang, key: StringKey): string {
  return STRINGS[key][lang === 'hi' ? 1 : 0];
}
export const ALL_KEYS = Object.keys(STRINGS) as StringKey[];
export function hasBothLanguages(): boolean {
  return ALL_KEYS.every((k) => STRINGS[k][0].length > 0 && STRINGS[k][1].length > 0);
}
