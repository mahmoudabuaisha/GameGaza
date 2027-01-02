import { t } from '../core/lang';
import type { Cue } from '../data/dialogue';
import type { JobId, TouchId } from './rules';

export const NAME = t('نعمّرها', 'Nammerha');
export const PLACES = [t('أرض المخبز', 'Bakery lot'), t('أرض الملعب', 'Playground lot'), t('ساحة فرز الركام', 'Rubble sorting yard')];
export const JOB_TEXT: Record<JobId, { name: string; who: string; say: string; where: string; tip: string }> = {
  rubble: { name: t('رحّل الركام', 'Clear the rubble'), who: t('أبو العبد', 'Abu Al-Abed'), say: t('الأرض مفحوصة وجاهزة. نشيل هالكوم، وبعدها بنحكي شو نبني.', 'The ground has been checked and it is ready. We shift this heap, then we talk about what to build.'), where: t('من الشارع لساحة الفرز', 'From the street to the sorting yard'), tip: t('حمّل كثير بتوفّر رحلة، بس الحمل العالي بيوقع باللفّات.', 'Load more and you save a trip, but a high load drops in the bends.') },
  bakery: { name: t('مخبز الحارة', 'The corner bakery'), who: t('العم صبحي الفرّان', 'Sobhi the baker'), say: t('إيدي نسيت ريحة العجين. جيبلي الفرن، والباقي عليّ.', 'My hands have forgotten the smell of dough. Bring me the oven and leave the rest to me.'), where: t('من مخزن مواد البناء للشارع', 'From the building yard to the street'), tip: t('الفرن ثقيل والشبابيك إزاز. كل شباك بيوصل مكسور، بنركّب مكانه نايلون.', 'The oven is heavy and the windows are glass. Any window that arrives broken gets plastic sheeting instead.') },
  play: { name: t('ملعب الأولاد', 'The kids\' playground'), who: t('تولين، ٩ سنين', 'Toleen, aged 9'), say: t('بدنا أرجوحة. وسحسيلة. وإذا ضل مكان، أرجوحة كمان.', 'We want a swing. And a slide. And if there is room, another swing.'), where: t('من مخزن مواد البناء للشارع', 'From the building yard to the street'), tip: t('الشتلات بتزعل من اللفّات السريعة. اللي بتوصل ذبلانة بتنزرع ذبلانة.', 'The saplings hate fast bends. Any that arrive limp get planted limp.') },
};
export const TOUCH_TEXT: Record<TouchId, [string, string]> = {
  lights: [t('حبال لمبات', 'String lights'), t('فوق الشارع كله', 'Over the whole street')],
  trees: [t('شجر عالرصيف', 'Pavement trees'), t('ظل للواقفين عالدور', 'Shade for the queue')],
  mural: [t('جدارية الملعب', 'Playground mural'), t('الأولاد بيختاروا الرسمة', 'The kids pick the picture')],
  tea: [t('قعدة شاي', 'Tea corner'), t('قدّام المخبز', 'In front of the bakery')],
  solar: [t('إنارة شمسية', 'Solar street lamps'), t('بتبيّن بالسهرة', 'You will see them in the evening')],
  truck: [t('شاحنة للشركة', 'A truck for the firm'), t('بتحمل أكثر من ضعف البكب', 'Carries over twice the pickup')],
};
/** كلام الطريق. الموقف الذي ليس له كلام هنا يمرّ بصمت. */
export const LINES: Partial<Record<Cue, string[]>> = {
  start: [t('توكّلنا على الله، الشارع بيستنّانا.', 'Off we go. The street is waiting for us.'), t('يلا يا معلّم، اليوم في شغل بيبيّن.', 'Come on, boss. Today the work will show.')],
  heavy: [t('المقطورة عم تتنهّد. اعطي الفرامل وقتها.', 'The trailer is sighing. Give the brakes some time.')],
  pothole: [t('سلّم عالحفرة، بنمرّ عنها كل يوم.', 'Say hello to the pothole. We pass it every day.'), t('هاي الحفرة إلها عنوان بريدي.', 'That pothole has its own postcode.'), t('ظهري حكى معي هلأ.', 'My back just spoke to me.')],
  corner: [t('اللفّة هاي بدها هداوة، الحمل بيميل!', 'Gently round this one, the load is leaning!'), t('شوي شوي، إحنا مش بالملاهي.', 'Easy, this is not the funfair.')],
  spill: [t('وقفنا! خلّيني ألمّ اللي وقع.', 'Stop! Let me pick up what fell.')],
  brake: [t('فرملة ناعمة يا معلّم، الحمل مش مربوط بالدعاء.', 'Soft brakes, boss. This load is not tied down with prayers.')],
  crash: [t('ولا يهمّك، حديد بحديد. المهم الناس.', 'Never mind, it is only metal. People are what matters.')],
  wall: [t('الحيط مش مستعجل، ليش إحنا مستعجلين؟', 'The wall is in no hurry. Why are we?')],
  person: [t('الناس أول! وقّفنا والحمد لله.', 'People first! We stopped, thank God.')],
  jack: [t('المقطورة بدها تحكي معك وجه لوجه. اطلع لقدّام.', 'The trailer wants a word face to face. Pull forward.')],
  offroad: [t('هاد رمل مش شارع، ارجع عالإسفلت.', 'That is sand, not road. Back on the asphalt.')],
  puddle: [t('الإسمنت والميّ أصحاب، بس مش هلأ!', 'Cement and water are friends, but not yet!')],
  half: [t('نص الطريق. ريحة الشغل الجديد طلعت.', 'Halfway. I can smell new work.')],
  park: [t('قرّبنا. اوقف جوّا المستطيل الأصفر.', 'Nearly there. Stop inside the yellow box.')],
  idle: [t('إذا بدك ننام هون، بجيب الفراش.', 'If we are sleeping here, I will fetch the mattress.')],
  horn: [t('سمعوك لحد البحر.', 'They heard you down at the sea.')],
  hello: [t('هاد جارنا، كل يوم بيسأل: إيمتى الخبز؟', 'That is our neighbour. Every day: when is the bread?')],
  startle: [t('خفّف شوي، خوّفنا الجار.', 'Slow down, we startled the neighbour.')],
};
/** جمل لا تأتي من القيادة. */
export const MOMENTS = {
  load: [t('الثقيل تحت وقدّام. وإذا احترت، رتّبتها عنك.', 'Heavy things low and forward. If you are stuck, I will stack it for you.')],
  dig: [t('الجرّافة رايحة جاي. نزّل لما تصير فوق المكان اللي بدك إياه.', 'The digger swings back and forth. Drop when it is over the spot you want.')],
  digFull: [t('هيك بكفّي! أكثر من هيك المقطورة بتزعل.', 'That is plenty! Any more and the trailer will sulk.')],
  tip: [t('الحجر المليح بيرجع حيطان، والباقي بيصير أساس شوارع.', 'The good stone goes back into walls, the rest goes under new roads.')],
  cleared: [t('شايف؟ كان في أرض تحت! هلأ شو نبني أول؟', 'See? There was ground under there! So what do we build first?')],
  more: [t('ضل شوية. رحلة كمان وبتبيّن الأرض.', 'A bit left. One more trip and we will see the ground.')],
  bakery: [t('أول رغيف إلك يا معلّم، وبلا دور!', 'The first loaf is yours, boss, and no queueing!')],
  play: [t('ما لحقنا نشدّ آخر برغي، والأرجوحة مشغولة!', 'We had not tightened the last bolt and the swing was already taken!')],
  party: [t('الليلة الشارع كله سهران. اقعد، الشاي عالنار.', 'Tonight the whole street is staying up. Sit down, the tea is on.')],
} as const;
export type Moment = keyof typeof MOMENTS;
