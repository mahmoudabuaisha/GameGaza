import { t } from '../core/lang';
import { pick, rng } from '../core/math';
import { AID, type AidType, type Rule } from '../data/aid';
export interface Family { name: string; size: number; /** عمر الرضيع بالشهور، 0 يعني لا رضيع */ infant: number; diabetic: boolean; pregnant: boolean; priority: '' | 'elder' | 'pregnant' | 'mobility'; want: Rule; look: 'man' | 'woman' | 'elder' | 'elderW'; /** سطر من يومهم، لا يؤثر في الاختيار */ story: string }
/** أسماء خيالية بالكامل. */
const NAMES = [t('دار أبو سنبل', 'Abu Sunbul family'), t('دار القمحاوي', 'Qamhawi family'), t('دار أبو زعتر', 'Abu Zaatar family'), t('دار البحّار', 'Bahhar family'), t('دار المشمش', 'Mishmish family'), t('دار أبو نعناع', 'Abu Nanaa family'), t('دار الزيتوني', 'Zaytouni family'), t('دار أم الورد', 'Um al-Ward family'), t('دار السنونو', 'Sununu family'), t('دار أبو قنديل', 'Abu Qandil family'), t('دار الليموني', 'Laymouni family'), t('دار الحبّوب', 'Habboub family'), t('دار أبو شمسية', 'Abu Shamsiya family'), t('دار الياسميني', 'Yasmini family'), t('دار أبو فنجان', 'Abu Finjan family'), t('دار الرمّاني', 'Rummani family')];
/** سطر عن يوم العيلة: من أحوال موثّقة في دفتر الأيام، والعائلات نفسها خيالية. */
export const STORIES = [t('نزحوا 5 مرات، والمفتاح لسا بالجيبة', 'Moved 5 times, and still carry the house key'), t('خيمتهم مرتّبة أكثر من قصر', 'Their tent is tidier than a palace'), t('زرعوا نعنع بعلبة حمّص', 'Growing mint in a hummus tin'), t('بيدرّسوا أولاد الحارة عالعصر', 'They teach the lane\'s kids each afternoon'), t('مشغلهم انهدم، ففتحوا تصليح بخيمة', 'Lost their workshop, so they mend things in a tent'), t('واقفين بدور الميّ من الفجر', 'In the water queue since dawn'), t('خبزوا امبارح للحارة كلها', 'Yesterday they baked for the whole lane'), t('غرقت خيمتهم، والجيران استضافوهم', 'Their tent flooded, and the neighbours took them in'), t('بيشحنوا تلفونات الجيران ببلاش', 'They charge the neighbours\' phones for free'), t('رجعوا لحارتهم ونصبوا الخيمة بمحلّ البيت', 'Back in their lane, their tent where the house stood'), t('حافظين اسم كل واحد بالمخيم', 'They know everyone in the camp by name'), t('عندهم عود، وسهرتهم معروفة', 'They own an oud, and their evenings are famous'), t('ضايل من البيت صورة، ومعلّقة بالخيمة', 'One picture left from home, and it hangs in the tent'), t('عملوا أرجوحة من حبل الشادر', 'They made a swing from tarp rope')];
const SPECIAL: Record<Exclude<Rule, 'small' | 'large'>, (f: Omit<Family, 'want' | 'name' | 'story'>) => boolean> = {
  infant: (f) => f.infant > 0, young: (f) => f.infant > 0 && f.infant < 6, older: (f) => f.infant >= 6,
  diabetic: (f) => f.diabetic, pregnant: (f) => f.pregnant, elder: (f) => f.priority === 'elder', mobility: (f) => f.priority === 'mobility',
};
/** الطرد الصحيح من نص البطاقة وحده: الحاجة الخاصة أولًا، ثم عدد الأفراد. */
export function wants(f: Omit<Family, 'want' | 'name' | 'story'>, aid: AidType): Rule {
  const rules = AID[aid].parcels.map((q) => q.rule);
  for (const r of rules) if (r !== 'small' && r !== 'large' && SPECIAL[r](f)) return r;
  return f.size >= 5 && rules.includes('large') ? 'large' : rules.includes('small') ? 'small' : rules[0]!;
}
export function families(seed: number, stop: number, n: number, aid: AidType = 'dry'): Family[] {
  const r = rng(seed * 31 + stop * 977), rules = AID[aid].parcels.map((q) => q.rule), has = (q: Rule) => rules.includes(q);
  // كل محطة تضم كل أنواع الطرود، حتى يتعلّم اللاعب القواعد كلها
  const plan: Rule[] = [...rules];
  while (plan.length < n) plan.push(pick(r, [...rules, ...rules.filter((q) => q === 'large')]));
  plan.length = n;
  const out = plan.map((want, i): Family => {
    const infant = want === 'infant' ? 1 + Math.floor(r() * 11) : want === 'young' ? 1 + Math.floor(r() * 5) : want === 'older' ? 6 + Math.floor(r() * 6) : 0;
    const size = want === 'small' ? 2 + Math.floor(r() * 3) : want === 'large' ? 5 + Math.floor(r() * 5) : 3 + Math.floor(r() * 5);
    const old = want === 'elder' || (!has('elder') && want !== 'mobility' && r() < 0.3), look = want === 'pregnant' ? 'woman' : old ? pick(r, ['elder', 'elderW'] as const) : pick(r, ['man', 'woman'] as const);
    const pregnant = want === 'pregnant' || (!has('pregnant') && infant > 0 && look === 'woman' && r() < 0.5);
    const priority = old ? 'elder' : pregnant ? 'pregnant' : want === 'mobility' || (!has('mobility') && r() < 0.12) ? 'mobility' : '';
    return { name: NAMES[(seed + stop * n + i) % NAMES.length]!, size, infant, diabetic: want === 'diabetic', pregnant, priority, want, look, story: STORIES[(seed * 5 + stop * n + i) % STORIES.length]! };
  });
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  // الأولوية تتقدم الطابور
  return out.sort((a, b) => Number(!!b.priority) - Number(!!a.priority));
}
