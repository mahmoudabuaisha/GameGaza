import { pick, rng } from '../core/math';
import type { ParcelKind } from '../data/aid';
export interface Family { name: string; size: number; infant: boolean; diabetic: boolean; priority: '' | 'elder' | 'pregnant' | 'mobility'; want: ParcelKind; look: 'man' | 'woman' | 'elder' | 'elderW' }
/** أسماء خيالية بالكامل. */
const NAMES = ['دار أبو سنبل', 'دار القمحاوي', 'دار أبو زعتر', 'دار البحّار', 'دار المشمش', 'دار أبو نعناع', 'دار الزيتوني', 'دار أم الورد', 'دار السنونو', 'دار أبو قنديل', 'دار الليموني', 'دار الحبّوب', 'دار أبو شمسية', 'دار الياسميني', 'دار أبو فنجان', 'دار الرمّاني'];
export const wants = (f: Pick<Family, 'size' | 'infant' | 'diabetic'>): ParcelKind => (f.diabetic ? 'diabetic' : f.infant ? 'infant' : f.size >= 5 ? 'large' : 'small');
export function families(seed: number, stop: number, n: number): Family[] {
  const r = rng(seed * 31 + stop * 977);
  // كل محطة تضم كل أنواع الطرود، حتى يتعلّم اللاعب القواعد كلها
  const plan: ParcelKind[] = ['small', 'large', 'infant', 'diabetic'];
  while (plan.length < n) plan.push(pick(r, ['small', 'large', 'large', 'infant', 'diabetic'] as const));
  plan.length = n;
  const out = plan.map((want, i): Family => {
    const infant = want === 'infant', diabetic = want === 'diabetic';
    const size = want === 'small' ? 2 + Math.floor(r() * 3) : want === 'large' ? 5 + Math.floor(r() * 5) : 3 + Math.floor(r() * 5);
    const look = pick(r, ['man', 'woman', 'elder', 'man', 'woman', 'elderW', 'man', 'woman'] as const);
    const priority = look === 'elder' || look === 'elderW' ? 'elder' : infant && look === 'woman' && r() < 0.5 ? 'pregnant' : r() < 0.12 ? 'mobility' : '';
    return { name: NAMES[(stop * n + i) % NAMES.length]!, size, infant, diabetic, priority, want, look };
  });
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  // الأولوية تتقدم الطابور
  return out.sort((a, b) => Number(!!b.priority) - Number(!!a.priority));
}
