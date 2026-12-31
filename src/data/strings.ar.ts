/** أسماء الحارات خيالية عمدًا حتى لا تُفهم كمواقع توزيع فعلية. */
export const STOPS = {
  'stop.rimal1.a': 'حارة البيّارة', 'stop.rimal1.b': 'حارة الميناء القديم',
  'stop.rimal2.a': 'حارة الخرّوبة', 'stop.rimal2.b': 'حارة السطوح',
  'stop.rimal3.a': 'حارة الحضانة', 'stop.rimal3.b': 'حارة الدرج الأبيض',
  'stop.quick.bread': 'حارة الشبابيك', 'stop.quick.flour': 'حارة الطابون', 'stop.quick.hot': 'حارة الفانوس',
  'stop.quick.veg': 'حارة الدالية', 'stop.quick.water': 'حارة الزير', 'stop.quick.gift': 'حارة المراجيح',
} as const;
export const LINES = { rimal: 'خط الرمال' } as const;
/** ترتيب المهمات في الدفتر؛ كل مهمة تفتح التي بعدها، والسريعة تُفتح بعد أول توصيلة. */
export const MISSIONS = {
  'rimal-1': { title: 'أول توصيلة', note: 'صبح مشمس، والشارع مليان حفر' },
  'rimal-2': { title: 'سلات على الظهر', note: 'زحمة الظهر، والناس كثير بالشارع' },
  'rimal-3': { title: 'حليب قبل المغرب', note: 'الشمس بتغيب، والكراتين قليلة وغالية' },
  'quick-bread': { title: 'خبز الصبح', note: 'لسا سخن من الفرن، والحارة صاحية' },
  'quick-flour': { title: 'طحين بين البرك', note: 'ماسورة انكسرت، والشارع برك ميّ' },
  'quick-hot': { title: 'غدا التكية', note: 'الطبخة خلصت هلأ، والحرارة بتنزل' },
  'quick-veg': { title: 'صناديق الخضرة', note: 'حفر كثير، واللي مش مربوط بيطير' },
  'quick-water': { title: 'ميّ للحارة', note: 'الميّ بتتحرّك، فاللفّة بدها هداوة' },
  'quick-gift': { title: 'طرود العيد', note: 'فوانيس وزينة، والأولاد مستنيين' },
} as const;
export type MissionId = keyof typeof MISSIONS;
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];
