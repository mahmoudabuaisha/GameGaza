import { t } from '../core/lang';
import type { Cue } from '../data/dialogue';
import type { LineId } from '../data/lines';
import { STREETS, type Quirk } from './lines';
import type { FirmId, JobId, TouchId } from './rules';

export const NAME = t('نعمّرها', 'Nammerha');
export const YARD = t('ساحة فرز الركام', 'Rubble sorting yard');
/** كلام طلبية: اسمها، ومين طلبها، وشو بيحكي، وشو بيقول لما تخلص. */
interface Job { name: string; who: string; say: string; end: string }
interface Odd extends Job { tip: string; /** إذا وصلت الحمولة تعبانة */ sad: string }
interface StreetText { note: string; start: string; house: Job; plot: Job; odd: Odd }
const j = (name: string, who: string, say: string, end: string): Job => ({ name, who, say, end });
const o = (name: string, who: string, say: string, tip: string, end: string, sad: string): Odd => ({ name, who, say, tip, end, sad });
/** لافتات البيوت عربية دائمًا، مثل لافتات الشارع. */
export const HOUSE_SIGN: Record<LineId, string> = { rimal: 'مخبز الحارة', shati: 'مسمكة الموج', nasr: 'مكتبة القلم', shujaiya: 'مدرسة الزيتونة', jabalia: 'عيادة الحارة', nuseirat: 'حلويات السوق', zawaida: 'معصرة البيّارة', deir: 'قهوة النخلات', khan: 'منجرة الختيار', mawasi: 'مكتبة الرمل' };
export const TEXT: Record<LineId, StreetText> = {
  rimal: { note: t('أول شارع، ومنه بدينا', 'The first street, where it all began'), start: t('الأرض مفحوصة وجاهزة. نشيل هالكوم، وبعدها بنحكي شو نبني.', 'The ground has been checked and it is ready. We shift this heap, then we talk about what to build.'),
    house: j(t('مخبز الحارة', 'The corner bakery'), t('العم صبحي الفرّان', 'Sobhi the baker'), t('إيدي نسيت ريحة العجين. جيبلي الفرن، والباقي عليّ.', 'My hands have forgotten the smell of dough. Bring me the oven and leave the rest to me.'), t('أول رغيف إلك يا معلّم، وبلا دور!', 'The first loaf is yours, boss, and no queueing!')),
    plot: j(t('ملعب الأولاد', 'The kids\' playground'), t('تولين، 9 سنين', 'Toleen, aged 9'), t('بدنا أرجوحة. وسحسيلة. وإذا ضل مكان، أرجوحة كمان.', 'We want a swing. And a slide. And if there is room, another swing.'), t('ما لحقنا نشدّ آخر برغي، والأرجوحة مشغولة!', 'We had not tightened the last bolt and the swing was already taken!')),
    odd: o(t('كعكة العرس', 'The wedding cake'), t('أم العريس', 'The groom\'s mother'), t('ثلاث طوابق كريما وعريسين فوق. إذا وقع العريس، بيأجّلوا العرس.', 'Three storeys of cream with a couple on top. If the groom falls off, they postpone the wedding.'), t('اللفّة السريعة بتطعج الكريما أكثر من الحفرة.', 'A fast bend ruins cream more than a pothole does.'), t('العريس واقف والعروس واقفة. زغردي يا أم العريس!', 'Groom standing, bride standing. Let the cheering begin!'), t('صارت كعكة بطابق ونص. الطعم نفسه، والعريس بيضحك.', 'It is now a storey-and-a-half cake. Same taste, and the groom is laughing.')) },
  shati: { note: t('ريحة بحر، والصيادين صاحيين قبلك', 'Sea air, and the fishermen are up before you'), start: t('هون البيوت كتف بكتف. افتح عينك بالزقاق، والركام مفحوص وجاهز.', 'Houses stand shoulder to shoulder here. Eyes open in the alleys. The rubble is checked and ready.'),
    house: j(t('مسمكة الموج', 'The Wave fish grill'), t('أبو يوسف الصيّاد', 'Abu Yousef the fisherman'), t('السمك عنّا بيوصل وهو بيسلّم. بدّه بس شوّاية تستقبله.', 'Our fish arrives still saying hello. All it needs is a grill to welcome it.'), t('ريحة السردين وصلت الزقاق الثالث. الدور بدا!', 'The smell of sardines has reached the third alley. The queue has begun!')),
    plot: j(t('مرسى الحسكات', 'The boat yard'), t('شباب الميناء', 'The harbour lads'), t('حسكتين ومكان نصلّح فيه الشباك. البحر عليه الباقي.', 'Two skiffs and a place to mend nets. The sea will do the rest.'), t('الحسكة الزرقا إلها اسم من هلأ: «المستعجلة».', 'The blue skiff already has a name: "In a Hurry".')),
    odd: o(t('حوض السمك', 'The fish tank'), t('سيلا، 11 سنة', 'Seela, aged 11'), t('فيه تسع سمكات، وكل وحدة بتعرف اسمها. لا تدوّخهم!', 'Nine fish, and every one knows its name. Do not make them dizzy!'), t('الميّ بتتحرّك مع كل لفّة وفرملة. خلّي القيادة ناعمة.', 'The water moves with every bend and brake. Keep it smooth.'), t('التسع سمكات بيسلّموا عليك. وحدة بس دايخة، وهي دايمًا دايخة.', 'All nine fish say hello. One looks dizzy, but it always does.'), t('نص الميّ عالطريق. السمك بخير، بس زعلان وبدّه اعتذار.', 'Half the water is on the road. The fish are fine, but they expect an apology.')) },
  nasr: { note: t('زحمة وبسطات، وزمور له معنى', 'Traffic, stalls, and horns with meaning'), start: t('هون الزحمة بتصحى قبل الديك. حمّل على مهلك، واطلع على مهلك.', 'The traffic here wakes before the rooster. Load slowly, and pull out slowly.'),
    house: j(t('مكتبة القلم', 'The Pen bookshop'), t('الأستاذ فريد', 'Mr Farid'), t('لمّيت الكتب من تحت الغبار كتاب كتاب. بدها رفوف وسقف بس.', 'I gathered these books out of the dust one by one. All they need is shelves and a roof.'), t('أول زبون سأل عن رواية، وثاني زبون سأل: في قهوة؟', 'The first customer asked for a novel. The second asked: is there coffee?')),
    plot: j(t('ساحة النافورة', 'Fountain square'), t('لجنة الحي', 'The neighbourhood committee'), t('بدنا مكان الواحد يقعد فيه بلا سبب. ونافورة، عشان يصير في سبب.', 'We want somewhere to sit for no reason. And a fountain, so there is a reason.'), t('النافورة اشتغلت، والأولاد صاروا يقيسوا مين بيرش أبعد.', 'The fountain works, and the kids are measuring who can splash furthest.')),
    odd: o(t('حمام السطوح', 'The rooftop pigeons'), t('أبو السعيد الكشّاش', 'Abu Al-Saeed, pigeon keeper'), t('أربع أقفاص حمام زاجل. الزمور بيجنّنهم، فانسى إنه عندك زمور.', 'Four cages of homing pigeons. Horns drive them wild, so forget you have one.'), t('كل ضربة زمور بتفزّع الحمام. والفرملة الناعمة بتهدّيه.', 'Every honk scares them. Soft brakes calm them.'), t('كلهم هون! والأبيض وصل قبلنا بشوي.', 'They are all here! The white one got here a little before us.'), t('في كم واحد طلع مشوار. زاجل، بيعرف الطريق وبيرجع عالعصر.', 'A few went for a fly. They are homing pigeons, they will be back by afternoon.')) },
  shujaiya: { note: t('ركام كثير، وناس ما بتستسلم للصبح', 'Plenty of rubble, and people who never sleep in'), start: t('هون الكوم كبير، بس الحيل أكبر. أول نقلة بتفتح النفس.', 'The heap is big here, but so are the shoulders. The first scoop gets you going.'),
    house: j(t('مدرسة الزيتونة', 'Olive Tree school'), t('المعلمة رنا', 'Rana the teacher'), t('بعلّمهم تحت الشجرة من زمان. الشجرة شاطرة، بس ما فيها لوح.', 'I have been teaching them under the tree. It is a clever tree, but it has no blackboard.'), t('أول حصة حساب: قدّيش شبابيك؟ أربعة! شاطرين.', 'First maths lesson: how many windows? Four! Well done.')),
    plot: j(t('ملعب الفريق', 'The team pitch'), t('كابتن مجد، 12 سنة', 'Captain Majd, aged 12'), t('بنلعب بين حجرين، وكل مرة بنتخانق: جول ولا مش جول؟ بدنا مرمى.', 'We play between two stones and always argue: goal or no goal? We need real goalposts.'), t('أول جول بالملعب الجديد. والحارس بيقول مش جول!', 'The first goal on the new pitch. And the keeper says it was not one!')),
    odd: o(t('كنبة ستّي', 'Grandma\'s sofa'), t('ستّي فاطمة', 'Grandma Fatima'), t('قعد عليها ثلاث أجيال وما اشتكت. جيبها واقفة على رجليها الأربعة.', 'Three generations have sat on it and it never complained. Bring it standing on all four legs.'), t('كبيرة وعالية وبتميل باللفّات. سوق كأن ستّي قاعدة عليها.', 'Big, tall and it leans in bends. Drive as if Grandma were sitting on it.'), t('ستّي قعدت، والشاي وصل. المشوار انتهى رسميًا.', 'Grandma has sat down and the tea has arrived. The job is officially over.'), t('رجل وحدة قصرت. حطّينا تحتها كتاب، وستّي بتقول أحسن من أول.', 'One leg came out shorter. We put a book under it, and Grandma says it is better than before.')) },
  jabalia: { note: t('الحفر إلها أسماء، والناس إلها نكت', 'The potholes have names and the people have jokes'), start: t('الحفر هون أكثر من الشارع. بس الأرض نظيفة ومفحوصة، يلا.', 'There are more potholes than road here. But the ground is checked and clear, so off we go.'),
    house: j(t('عيادة الحارة', 'The neighbourhood clinic'), t('الدكتورة هبة', 'Dr Hiba'), t('بشتغل من شنطة صار إلها سنة. بدي باب، وثلاجة أدوية، وكرسي ما بيهتز.', 'I have worked out of a bag for a year. I want a door, a medicine fridge and a chair that does not wobble.'), t('أول مراجع جاي يشكي من ظهره. قلناله: من أي حفرة؟', 'The first visitor came about his back. We asked: which pothole was it?')),
    plot: j(t('محطة الميّ', 'The water station'), t('المهندس سامي', 'Sami the engineer'), t('ثلاث خزانات ومضخّة، وكل بيت بيعبّي وهو بيسولف.', 'Three tanks and a pump, and every home fills up while having a chat.'), t('الحنفيات الخمسة شغّالين، والسوالف شغّالة أكثر.', 'All five taps are running, and the gossip is running faster.')),
    odd: o(t('ساعة سيدي', 'Grandpa\'s clock'), t('سيدي حسن', 'Grandpa Hassan'), t('عمرها أكبر مني وبتكذب خمس دقايق بس. كل خبطة بتزيد الكذبة.', 'It is older than me and only lies by five minutes. Every knock makes the lie bigger.'), t('كل حفرة بتدقّ الساعة. لفّ عن الحفر.', 'Every pothole makes it chime. Steer around them.'), t('دقّت عالوقت بالزبط! سيدي مش مصدّق.', 'It struck exactly on time! Grandpa cannot believe it.'), t('صارت تدقّ 13 دقّة. سيدي مبسوط: «وقت زيادة».', 'It now strikes thirteen. Grandpa is delighted: "extra time".')) },
  nuseirat: { note: t('السوق هون ما بينام، بيغمّض عين', 'The market here never sleeps, it only blinks'), start: t('ورا هالكوم كان أحلى سوق بالوسطى. خلّينا نرجّعه.', 'Behind this heap was the best market in the middle area. Let us bring it back.'),
    house: j(t('حلويات السوق', 'The market sweet shop'), t('الحاج نعيم الحلواني', 'Naeem the pastry cook'), t('الكنافة ما بتستنّى حدا. جيبلي الفرن والصواني وشوف الدور لوين بيوصل.', 'Kunafa waits for no one. Bring me the oven and trays and see how far the queue goes.'), t('أول صينية خلصت قبل ما تبرد. وهاي حصتك، خبّيتها.', 'The first tray went before it cooled. I hid your share.')),
    plot: j(t('سوق الحارة', 'The street market'), t('أم سليم، بيّاعة الخضرة', 'Umm Saleem, greengrocer'), t('بسطة تحت الشمس بندورتها بتصير صلصة لحالها. بدنا ظل وصناديق.', 'On a stall in the sun the tomatoes make their own sauce. We need shade and crates.'), t('ست بسطات، وكل بيّاع بيقول بندورته أحلى. اسمع وما تحكم.', 'Six stalls, and each seller says theirs are the sweetest. Listen, and do not judge.')),
    odd: o(t('بطيخ عالسكّين', 'Watermelons'), t('أبو رزق البطّيخي', 'Abu Rizq the melon man'), t('كل وحدة مختارها بالدقّة عليها. مدوّرات، وبيحبّوا الحرية.', 'I chose each one by knocking on it. They are round, and they love freedom.'), t('باللفّة السريعة البطيخ بينط من المقطورة.', 'Take a bend fast and they jump off the trailer.'), t('وصلوا كلهم! حمار وحلاوة يا معلّم.', 'Every one made it! Red and sweet, boss.'), t('اللي هرب عالطريق أكلوه الجيران. ودعولك.', 'The neighbours ate the ones that escaped. They send their thanks.')) },
  zawaida: { note: t('بيّارات وطين، والهوا بيشفي', 'Orchards and mud, and air that does you good'), start: t('انتبه للطين، بيمسك العجل زي القرايب. والركام قليل وخفيف.', 'Mind the mud, it holds your wheels like a relative. The rubble is light.'),
    house: j(t('معصرة البيّارة', 'The orchard olive press'), t('أبو زيتون', 'Abu Zeitoun'), t('الزيتون استوى وما في معصرة. الحجر ثقيل، بس الزيت خفيف عالقلب.', 'The olives are ripe and there is no press. The stone is heavy, but the oil is easy on the heart.'), t('أول قطرة زيت! خبزة وزعتر، وبنكمّل شغل بكرة.', 'The first drop of oil! Bread and zaatar, and we carry on tomorrow.')),
    plot: j(t('مشتل الحارة', 'The plant nursery'), t('هديل، مهندسة زراعية', 'Hadeel, farm engineer'), t('تسع صواني أشتال، طول كل وحدة إصبع. بعد شهرين بتطعمي شارع.', 'Nine trays of seedlings, each a finger tall. In two months they feed a street.'), t('سقيناهم وغنّينالهم. العلم بيقول السقي أهم، بس احتياط.', 'We watered them and sang to them. Science says water matters more, but just in case.')),
    odd: o(t('خلايا النحل', 'The beehives'), t('العم إدريس النحّال', 'Idris the beekeeper'), t('خمس خلايا والنحل نايم. المشوار هادي، والعسل إلك. المشوار مش هادي، إركض.', 'Five hives, bees asleep. Quiet trip: honey for you. Noisy trip: run.'), t('الحفر والخبط بيصحّوا النحل. لفّ عنهم وامشي بهداوة.', 'Potholes and knocks wake the bees. Go around them, gently.'), t('ولا نحلة صحيت! العم إدريس بيقول أنت نحّال بالفطرة.', 'Not one bee woke up! Idris says you are a born beekeeper.'), t('النحل صاحي ومعصّب، بس لقى الزهر وسامحنا.', 'The bees are awake and cross, but they found flowers and forgave us.')) },
  deir: { note: t('نخل وغروب، وقعدة ما إلها آخر', 'Palms, sunset and a sit-down with no end'), start: t('الغروب هون بيستاهل شارع يليق فيه. يلا نفضّي المكان.', 'The sunset here deserves a street to match. Let us clear the space.'),
    house: j(t('قهوة النخلات', 'The Palms café'), t('أبو كريم القهوجي', 'Abu Kareem, café owner'), t('عندي الزبائن والطاولة والنكتة. ناقصني الحيطان والثلاجة.', 'I have the customers, the table and the jokes. I am missing walls and a fridge.'), t('أول كاسة شاي عالبيت. والثانية عليك، هيك الأصول.', 'The first tea is on the house. The second is on you, those are the rules.')),
    plot: j(t('ملعب السلّة', 'The basketball court'), t('سلمى، 14 سنة', 'Salma, aged 14'), t('بنتمرّن على حلقة معلّقة بنخلة. النخلة بتميل، وإحنا صرنا نسجّل بالهوا.', 'We practise on a ring tied to a palm. The palm sways, so we learned to shoot in the wind.'), t('أول رمية دخلت من النص! طبعًا ما حدا كان مصوّر.', 'The first shot went in from half court! Of course nobody was filming.')),
    odd: o(t('بلالين العيد', 'The party balloons'), t('زين، 7 سنين', 'Zain, aged 7'), t('عيد ميلادي اليوم وعندي ستة وعشرين صاحب. لا تخلّيهم يطيروا!', 'It is my birthday and I have twenty-six friends. Do not let them fly away!'), t('فوق 35 كيلو بالساعة الهوا بيسحب البلالين.', 'Above 35 km/h the wind pulls them away.'), t('كل البلالين وصلت! زين وزّعها بثانيتين.', 'Every balloon made it! Zain gave them all away in two seconds.'), t('في كم بلونة سبقتنا عالسما. زين بيقول: خلّيها تتفرّج.', 'A few went on ahead into the sky. Zain says: let them watch.')) },
  khan: { note: t('طريق طويلة، وخشب بيحكي حكايات', 'A long road, and timber with stories'), start: t('البلد هون أهل صنعة. فضّيلهم المكان وشوف الشغل.', 'This is a town of craftsmen. Clear them some space and watch.'),
    house: j(t('منجرة الختيار', 'The old man\'s joinery'), t('المعلّم جابر النجّار', 'Jaber the carpenter'), t('الحارة بدها أبواب. كل باب بعمله بيرجّع عيلة تسكّره وتفتحه.', 'The street needs doors. Every door I make gives a family something to open and close.'), t('أول باب جاهز، ولقينا إنه بيزيّق. هيك الباب الأصلي.', 'The first door is ready, and it creaks. That is how you know it is a real one.')),
    plot: j(t('مسرح الدبكة', 'The dabke stage'), t('فرقة السنابل', 'The Sanabel troupe'), t('بندبك عالتراب والغبار بيدبك معنا. بدنا خشبة وسمّاعات.', 'We dance on dirt and the dust dances with us. We need a stage and speakers.'), t('الخشبة صمدت قدّام أول دبكة. شغل متين!', 'The stage survived its first dabke. Solid work!')),
    odd: o(t('خروفين وعنيدين', 'Two stubborn sheep'), t('أبو عوّاد الراعي', 'Abu Awwad the shepherd'), t('واحد اسمه «لا»، والثاني «مش هلأ». إذا غيّروا مكانهم، الحق بطبعهم.', 'One is called No and the other Not Now. If they change seats, it is just who they are.'), t('كل شوي خروف بيغيّر مكانه، والوزن بيتغيّر معه. صحّح الدركسيون.', 'Every so often one moves, and the weight moves with it. Correct your steering.'), t('وصلوا رايقين! «لا» وافق لأول مرة بحياته.', 'They arrived relaxed! No said yes for the first time in his life.'), t('وصلوا بخير بس زعلانين منك. كمشة شعير وبيرضوا.', 'They are fine but sulking. A handful of barley will fix it.')) },
  mawasi: { note: t('رمل وبحر وطيارات ورق، وآخر الخط', 'Sand, sea and kites, and the end of the line'), start: t('آخر شارع عالخريطة، ورح يكون أحلاهم. الرمل بيسامح، يلا.', 'The last street on the map, and it will be the best. Sand is forgiving, so off we go.'),
    house: j(t('مكتبة الرمل', 'The library on the sand'), t('نور، أمينة المكتبة', 'Noor the librarian'), t('عندي ثلاثمية كتاب بستة شوالات. الأولاد بيقروا، والشوالات تعبت.', 'I have three hundred books in six sacks. The kids keep reading and the sacks are worn out.'), t('أول إعارة: كتاب عن البحر، لولد ساكن قدّام البحر.', 'First loan: a book about the sea, to a boy who lives in front of it.')),
    plot: j(t('سينما عالرمل', 'Cinema on the sand'), t('عمر، مخرج المستقبل', 'Omar, future director'), t('الفيلم جاهز والجمهور جاهز. ناقصنا شاشة أكبر من شرشف ستّي.', 'The film is ready and so is the audience. We need a screen bigger than Grandma\'s bedsheet.'), t('العرض الأول الليلة، والبطل قاعد بالصف الأول بيصفّق لحاله.', 'Premiere tonight, and the star is in the front row clapping for himself.')),
    odd: o(t('الطيارة العملاقة', 'The giant kite'), t('نادي الطيارات', 'The kite club'), t('أكبر طيارة ورق بالساحل، وعرضها أعرض من حلمنا. وصّلها وهي عالأرض!', 'The biggest kite on the coast, wider than our dreams. Keep it on the ground till you get here!'), t('فوق 35 كيلو بالساعة الطيارة بتحاول تطير، والورق بيتمزّق.', 'Above 35 km/h the kite tries to take off and the paper tears.'), t('طلعت! شايفها؟ وكل الساحل شايفها.', 'It is up! Can you see it? The whole coast can.'), t('الورق تمزّق شوي، رقّعناها بلون ثاني وصارت أحلى.', 'The paper tore a little. We patched it in another colour and it looks better.')) },
};
const WHERE: Record<JobId, string> = { rubble: t('من الشارع لساحة الفرز', 'From the street to the sorting yard'), house: t('من مخزن مواد البناء للشارع', 'From the building yard to the street'), plot: t('من مخزن مواد البناء للشارع', 'From the building yard to the street'), odd: t('من المخزن للشارع، توصيلة خاصة', 'From the yard to the street, special delivery') };
/** كل ما تعرضه ورقة الطلبية. */
export function jobText(l: LineId, id: JobId): { name: string; who: string; say: string; where: string; tip: string } {
  const T = TEXT[l], where = WHERE[id]; if (id === 'rubble') return { name: t('رحّل الركام', 'Clear the rubble'), who: t('أبو العبد', 'Abu al-Abed'), say: T.start, where, tip: t('حمّل كثير بتوفّر رحلة، بس الحمل العالي بيوقع باللفّات.', 'Load more and you save a trip, but a high load drops in the bends.') };
  const q = T[id]; return { name: q.name, who: q.who, say: q.say, where, tip: id === 'odd' ? T.odd.tip : id === 'house' ? t('الشبابيك إزاز. كل شباك بيوصل مكسور، بنركّب مكانه نايلون.', 'The windows are glass. Any that arrives broken gets plastic sheeting instead.') : t('الشتلات بتزعل من اللفّات السريعة. اللي بتوصل ذبلانة بتنزرع ذبلانة.', 'The saplings hate fast bends. Any that arrive limp get planted limp.') };
}
export const TOUCH_TEXT: Record<TouchId, [string, string]> = {
  lights: [t('حبال لمبات', 'String lights'), t('فوق الشارع كله', 'Over the whole street')],
  trees: [t('شجر عالرصيف', 'Pavement trees'), t('ظل للواقفين عالدور', 'Shade for the queue')],
  mural: [t('جدارية', 'A mural'), t('الأولاد بيختاروا الرسمة', 'The kids pick the picture')],
  tea: [t('قعدة شاي', 'Tea corner'), t('قدّام المحل', 'In front of the shop')],
  solar: [t('إنارة شمسية', 'Solar street lamps'), t('بتبيّن بالسهرة', 'You will see them in the evening')],
};
export const FIRM_TEXT: Record<FirmId, [string, string]> = {
  truck: [t('شاحنة', 'A truck'), t('بتحمل أكثر من ضعف البكب', 'Carries over twice the pickup')],
  springs: [t('سست جديدة', 'New springs'), t('الحفر بتأذي الحمولة أقل', 'Potholes hurt the load less')],
  straps: [t('أحزمة تثبيت', 'Ratchet straps'), t('اللفّات والفرامل بتأذي أقل', 'Bends and brakes hurt it less')],
  digger: [t('دلو كبير للجرّافة', 'A bigger digger bucket'), t('نقلتين بكل تنزيلة', 'Two scoops in every drop')],
  workshop: [t('ورشة تصليح', 'A repair workshop'), t('المكسور بيتصلّح قبل التركيب', 'Breakages are fixed before they go in')],
  partner: [t('فان وسوّاق ثاني', 'A second van and driver'), t('حمّودة بيشيل 3 نقلات ركام مع كل رحلة', 'Hamouda shifts 3 more scoops on every rubble trip')],
};
export const RANKS = [t('بكب وحلم', 'A pickup and a dream'), t('ورشة صغيرة', 'A small outfit'), t('شركة الحارة', 'The neighbourhood firm'), t('معلّمين القطاع', 'Masters of the Strip'), t('أهل العمار', 'The people who build')];
/** ما يقوله أبو العبد لما الحمولة الغريبة تزعل. */
export const QUIRK_LINES: Record<Quirk, string[]> = {
  sway: [t('العريس مال! خفّف، خفّف!', 'The groom is leaning! Slow down!'), t('الكريما وصلت السقف.', 'There is cream on the roof.')],
  slosh: [t('السمك بيلفّ معنا، شوي شوي.', 'The fish are going round with us. Easy.'), t('كاسة ميّ وقعت عليّ. فيها سمكة؟', 'A splash just hit me. Was there a fish in it?')],
  horn: [t('اترك الزمور! الحمام طار عقله.', 'Leave the horn! The pigeons are losing it.'), t('قلنالك حمام! ممنوع الزمور.', 'We said pigeons! No horn.')],
  wind: [t('خفّف، الهوا بيسحبها!', 'Slow down, the wind is taking it!'), t('شوي وبنطير إحنا كمان.', 'Any faster and we take off too.')],
  restless: [t('غيّر مكانه! امسك الدركسيون.', 'He has moved! Hold the wheel.'), t('هاد عنده رأي بكل إشي.', 'That one has an opinion on everything.'), t('ماااع. ترجمة: سوق أحسن.', 'Baaa. Translation: drive better.')],
  roll: [t('هربت بطيخة!', 'A melon got away!'), t('البطيخ بدّه يتمشّى. خفّف باللفّة.', 'The melons fancy a walk. Slow down in the bend.')],
  bees: [t('سامع زنّة؟ لا تقولي إنهم صحيوا.', 'Do you hear buzzing? Tell me they are not awake.'), t('سكّر الشباك! النحل صحي!', 'Close the window! The bees are up!')],
  chime: [t('دقّت! قدّيش الساعة؟ ما حدا بيعرف.', 'It struck! What time is it? Nobody knows.'), t('كل حفرة بساعة.', 'One hour per pothole.')],
  bulky: [t('الكنبة مالت! ستّي حاسّة فيها.', 'The sofa is leaning! Grandma can feel it.')],
};
/** أي حمولة غريبة في هذا الخط. */
export const quirkOf = (l: LineId) => STREETS[l].odd.quirk;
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
  hello: [t('هاد جارنا، كل يوم بيسأل: إيمتى بتخلصوا؟', 'That is our neighbour. Every day: when will you finish?')],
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
  arrive: [t('شارع جديد! خلّينا نتعرّف عالجيران.', 'A new street! Let us meet the neighbours.')],
  party: [t('الليلة الشارع كله سهران. اقعد، الشاي عالنار.', 'Tonight the whole street is staying up. Sit down, the tea is on.')],
} as const;
export type Moment = keyof typeof MOMENTS;
