import type { LineId } from './lines';
/** أسماء الحارات خيالية عمدًا حتى لا تُفهم كمواقع توزيع فعلية. */
export const STOPS = {
  'stop.rimal1.a': 'حارة البيّارة', 'stop.rimal1.b': 'حارة الميناء القديم',
  'stop.rimal2.a': 'حارة الخرّوبة', 'stop.rimal2.b': 'حارة السطوح',
  'stop.rimal3.a': 'حارة الحضانة', 'stop.rimal3.b': 'حارة الدرج الأبيض',
  'stop.shati1.a': 'حارة الشبك', 'stop.shati1.b': 'حارة المجداف', 'stop.shati2.a': 'حارة الصدف', 'stop.shati2.b': 'حارة النورس', 'stop.shati3.a': 'حارة الفنار', 'stop.shati3.b': 'حارة الموجة',
  'stop.nasr1.a': 'حارة الساعة', 'stop.nasr1.b': 'حارة الكعك', 'stop.nasr2.a': 'حارة الدوّار الأخضر', 'stop.nasr2.b': 'حارة المكتبة', 'stop.nasr3.a': 'حارة البلكونات', 'stop.nasr3.b': 'حارة الياسمينة',
  'stop.shujaiya1.a': 'حارة القنطرة', 'stop.shujaiya1.b': 'حارة الزيتونات', 'stop.shujaiya2.a': 'حارة الحجر', 'stop.shujaiya2.b': 'حارة الجرن', 'stop.shujaiya3.a': 'حارة المعصرة', 'stop.shujaiya3.b': 'حارة السرو',
  'stop.jabalia1.a': 'حارة الحنفية', 'stop.jabalia1.b': 'حارة الجرار', 'stop.jabalia2.a': 'حارة الحمام', 'stop.jabalia2.b': 'حارة التوتة', 'stop.jabalia3.a': 'حارة المزراب', 'stop.jabalia3.b': 'حارة الغيمة',
  'stop.nuseirat1.a': 'حارة البهارات', 'stop.nuseirat1.b': 'حارة الصواني', 'stop.nuseirat2.a': 'حارة الميزان', 'stop.nuseirat2.b': 'حارة القفف', 'stop.nuseirat3.a': 'حارة القنديل', 'stop.nuseirat3.b': 'حارة السهرة',
  'stop.zawaida1.a': 'حارة البيدر', 'stop.zawaida1.b': 'حارة الساقية', 'stop.zawaida2.a': 'حارة العريشة', 'stop.zawaida2.b': 'حارة الملوخية', 'stop.zawaida3.a': 'حارة الدوالي', 'stop.zawaida3.b': 'حارة الحصّادين',
  'stop.deir1.a': 'حارة العجوة', 'stop.deir1.b': 'حارة السعف', 'stop.deir1.c': 'حارة الناطور', 'stop.deir2.a': 'حارة الفرن', 'stop.deir2.b': 'حارة القطايف', 'stop.deir2.c': 'حارة الندى', 'stop.deir3.a': 'حارة الأرجوحة', 'stop.deir3.b': 'حارة المعمول', 'stop.deir3.c': 'حارة الزينة', 'stop.deir3.d': 'حارة العيدية',
  'stop.khan1.a': 'حارة البوابة', 'stop.khan1.b': 'حارة الخان', 'stop.khan2.a': 'حارة الرحى', 'stop.khan2.b': 'حارة السنابل', 'stop.khan3.a': 'حارة النجمة', 'stop.khan3.b': 'حارة الحكواتي',
  'stop.mawasi1.a': 'ساحة الطيارات', 'stop.mawasi1.b': 'ساحة الكثبان', 'stop.mawasi2.a': 'ساحة الشوادر', 'stop.mawasi2.b': 'ساحة التينة', 'stop.mawasi3.a': 'ساحة القمر', 'stop.mawasi3.b': 'ساحة الموقد', 'stop.mawasi3.c': 'ساحة الصبح',
  'stop.quick.bread.a': 'حارة الشبابيك', 'stop.quick.flour.a': 'حارة الطابون', 'stop.quick.hot.a': 'حارة الفانوس',
  'stop.quick.veg.a': 'حارة الدالية', 'stop.quick.water.a': 'حارة الزير', 'stop.quick.gift': 'حارة المراجيح',
} as const;
/** ترتيب الخطوط هو ترتيب فتحها، من الشمال للجنوب تقريبًا. */
export const LINES: Record<LineId, { name: string; note: string }> = {
  rimal: { name: 'الرمال', note: 'أول مشوار، والحديقة عالطريق' },
  shati: { name: 'مخيم الشاطئ', note: 'أزقّة ضيقة وريحة بحر' },
  nasr: { name: 'النصر والشيخ رضوان', note: 'زحمة وبسطات، والخبز عالصبح' },
  shujaiya: { name: 'الشجاعية والزيتون', note: 'ركام وطرق بديلة، وطحين' },
  jabalia: { name: 'جباليا', note: 'طرق مكسّرة وخزان ميّ' },
  nuseirat: { name: 'النصيرات والبريج', note: 'سوق مليان وأكل سخن' },
  zawaida: { name: 'الزوايدة', note: 'بيّارات وطين وخضرة' },
  deir: { name: 'دير البلح', note: 'نخل وطريق بحر ومحطات كثيرة' },
  khan: { name: 'خانيونس', note: 'طريق طويلة وقافلة' },
  mawasi: { name: 'خيام المواصي', note: 'رمل ومطر وليل، وختام المشوار' },
};
interface Mission { line: LineId; title: string; note: string }
const m = (line: LineId, title: string, note: string): Mission => ({ line, title, note });
/** ترتيب المهمات في الدفتر. */
export const MISSIONS = {
  'rimal-1': m('rimal', 'أول توصيلة', 'صبح مشمس، والشارع مليان حفر'),
  'rimal-2': m('rimal', 'سلات على الظهر', 'زحمة الظهر، والناس كثير بالشارع'),
  'rimal-3': m('rimal', 'حليب قبل المغرب', 'الشمس بتغيب، والكراتين قليلة وغالية'),
  'shati-1': m('shati', 'فجر الصيادين', 'القوارب راجعة، والأزقّة ضيقة'),
  'shati-2': m('shati', 'حليب بالأزقّة', 'حفر وبرك، والكراتين هشّة'),
  'shati-3': m('shati', 'خضرة عالبحر', 'المغرب عالشط، والناس طالعة تتمشّى'),
  'nasr-1': m('nasr', 'خبز الشيخ رضوان', 'الفرن خلّص، والحارة لسا بتصحى'),
  'nasr-2': m('nasr', 'ظهر عالدوّار', 'أكثر ساعة زحمة، خليك صبور'),
  'nasr-3': m('nasr', 'عشا البلكونات', 'الأكل سخن والشارع مليان'),
  'shujaiya-1': m('shujaiya', 'طحين القنطرة', 'ميّ مكسورة بالشارع، والطحين ما بيحبّها'),
  'shujaiya-2': m('shujaiya', 'الطريق مسكّر', 'ركام سكّر الشارع، والأسهم بتدلّك عالبديل'),
  'shujaiya-3': m('shujaiya', 'لفّة المعصرة', 'طريق بديل وبرك، والشمس بوجهك'),
  'jabalia-1': m('jabalia', 'ميّ لجباليا', 'الشوارع مكسّرة، والخزان بيترجرج'),
  'jabalia-2': m('jabalia', 'حليب فوق الحفر', 'أكثر شارع فيه حفر بالبلد'),
  'jabalia-3': m('jabalia', 'ميّ تحت المطر', 'مطر، والفرامل بدها مسافة أطول'),
  'nuseirat-1': m('nuseirat', 'غدا السوق', 'السوق عامر، والحرارة بتنزل'),
  'nuseirat-2': m('nuseirat', 'صناديق للحارات', 'بسطات عالجنبين، والمغرب قرّب'),
  'nuseirat-3': m('nuseirat', 'عشا عالقنديل', 'ليل، والشوارع عالطاقة الشمسية'),
  'zawaida-1': m('zawaida', 'من البيّارة للبيت', 'طريق تراب، والطين بيمسك العجل'),
  'zawaida-2': m('zawaida', 'شتوة عالخضرة', 'مطر وطين، امشي عالناشف'),
  'zawaida-3': m('zawaida', 'حليب آخر النهار', 'طريق زراعية، والشمس نازلة'),
  'deir-1': m('deir', 'ثلاث حارات', 'ثلاث محطات بسفرة وحدة'),
  'deir-2': m('deir', 'خبز مع الندى', 'فجر بين النخل، والخبز سخن'),
  'deir-3': m('deir', 'عيد دير البلح', 'أربع محطات، وفوانيس بكل حارة'),
  'khan-1': m('khan', 'طريق القلعة', 'أطول طريق لحد هلأ، وزّع صبرك'),
  'khan-2': m('khan', 'قافلة الطحين', 'ليان قدّامك بالفان، خليكم مع بعض'),
  'khan-3': m('khan', 'قافلة الليل', 'اتبع ضوّ الفان، والأكل سخن'),
  'mawasi-1': m('mawasi', 'ميّ بين الخيام', 'رمل طري، والطيارات بالسما'),
  'mawasi-2': m('mawasi', 'طحين بالشتا', 'مطر عالرمل، والشادر أهم إشي'),
  'mawasi-3': m('mawasi', 'آخر النهار أول الصبح', 'ليل ومطر وثلاث ساحات، والفريق كله معك'),
  'quick-bread': m('nasr', 'خبز الصبح', 'لسا سخن من الفرن، والحارة صاحية'),
  'quick-flour': m('shujaiya', 'طحين بين البرك', 'ماسورة انكسرت، والشارع برك ميّ'),
  'quick-hot': m('nuseirat', 'غدا التكية', 'الطبخة خلصت هلأ، والحرارة بتنزل'),
  'quick-veg': m('zawaida', 'صناديق الخضرة', 'طين وحفر، واللي مش مربوط بيطير'),
  'quick-water': m('jabalia', 'ميّ للحارة', 'الميّ بتتحرّك، فاللفّة بدها هداوة'),
  'quick-gift': m('rimal', 'طرود العيد', 'فوانيس وزينة، والأولاد مستنيين'),
};
export type MissionId = keyof typeof MISSIONS;
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];
