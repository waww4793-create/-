import { StoryChapter } from './types';

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 1,
    titleAr: 'الفصل الأول: شرارة الساحة',
    stageId: 'courtyard',
    opponentId: 'kareem',
    difficulty: 'easy',
    introLines: [
      {
        speaker: 'narrator',
        textAr: 'صباح جديد في ثانوية الأبطال... أعلن مجلس الطلبة عن بطولة "ملك الثانوية" لاختبار أقوى المقاتلين في كل قسم.',
      },
      {
        speaker: 'opponent',
        textAr: 'مرحباً! قبل أن تدخل الساحة الرئيسية، يجب أن نرى إن كنت تلتزم بقوانين القتال النظيف.',
      },
      {
        speaker: 'player',
        textAr: 'أنا جاهز يا كريم، دعنا نبدأ بمباراة حقيقية تليق بالثانوية!',
      },
    ],
    winLineAr: 'أحسنت! لديك توازن ممتاز وسرعة استجابة حقيقية. الطريق إلى الممرات مفتوح أمامك.',
  },
  {
    id: 2,
    titleAr: 'الفصل الثاني: صمت المكتبة',
    stageId: 'library',
    opponentId: 'layan',
    difficulty: 'easy',
    introLines: [
      {
        speaker: 'narrator',
        textAr: 'المواجهة التالية تنتقل إلى المكتبة الكبرى حيث تفرض أمينة المكتبة ليان نظاماً صارماً.',
      },
      {
        speaker: 'opponent',
        textAr: 'الخطوات الصاخبة ممنوعة هنا! إذا أردت المرور، عليك الصمود أمام دفاعي أولاً.',
      },
      {
        speaker: 'player',
        textAr: 'سأحترم هدوء المكتبة... لكنني لن أتراجع عن التحدي!',
      },
    ],
    winLineAr: 'مثير للإعجاب، ضرباتك اخترقت دفاعي دون فوضى. احذر من المقاتلين في القاعة الرياضية!',
  },
  {
    id: 3,
    titleAr: 'الفصل الثالث: عملاق المقصف',
    stageId: 'cafeteria',
    opponentId: 'faris',
    difficulty: 'medium',
    introLines: [
      {
        speaker: 'narrator',
        textAr: 'في فترة الاستراحة، امتلأ المقصف بالطلبة لمشاهدة نزال الوزن الثقيل أمام طاولات الغداء.',
      },
      {
        speaker: 'opponent',
        textAr: 'هاها! لا أحد يعبر المقصف دون اختبار قوة ضرباتي! استعد لصينية الحديد!',
      },
      {
        speaker: 'player',
        textAr: 'سأستخدم سرعتي والمراوغة لتفادي ضرباتك الثقيلة يا فارس!',
      },
    ],
    winLineAr: 'يا لها من رشاقة! استطعت إسقاطي رغم وزني. أنت تستحق وجبة طاقة مجانية!',
  },
  {
    id: 4,
    titleAr: 'الفصل الرابع: تحدي السطح عند الغروب',
    stageId: 'rooftop',
    opponentId: 'tariq',
    difficulty: 'medium',
    introLines: [
      {
        speaker: 'narrator',
        textAr: 'مع اقتراب الغروب على سطح الثانوية، يقف طارق بنظارته السوداء منتظراً خصمه التالي.',
      },
      {
        speaker: 'opponent',
        textAr: 'لقد هزمت الجميع في الأسفل... لكن على السطح لا مجال للأخطاء العشوائية.',
      },
      {
        speaker: 'player',
        textAr: 'لنرَ إن كانت نظارتك تستطيع قراءة ضرباتي المتتالية!',
      },
    ],
    winLineAr: 'حركاتك غير متوقعة فعلاً... لم يبقَ أمامك سوى أساطير السنة الأخيرة.',
  },
  {
    id: 5,
    titleAr: 'الفصل الخامس: أسطورة السنة الأخيرة',
    stageId: 'sports_field',
    opponentId: 'rami',
    difficulty: 'hard',
    introLines: [
      {
        speaker: 'narrator',
        textAr: 'تحت أضواء الملعب الرياضي، يظهر رامي بطل السنوات الثلاث الماضية وسط هتاف الطلبة.',
      },
      {
        speaker: 'opponent',
        textAr: 'أخيراً وصلت إلى هنا! ثلاث سنوات لم يجرؤ أحد على كسر سجلي في هذه المدرسة.',
      },
      {
        speaker: 'player',
        textAr: 'كل رقم قياسي وُجد ليُحطم اليوم يا رامي!',
      },
    ],
    winLineAr: 'قوة مذهلة! الآن فقط أصبحت جاهزاً لمواجهة الاختبار الحقيقي من المدير.',
  },
  {
    id: 6,
    titleAr: 'الفصل الأخير: قرار المدير',
    stageId: 'hallways',
    opponentId: 'mansoor',
    difficulty: 'hard',
    introLines: [
      {
        speaker: 'narrator',
        textAr: 'في الممر الرئيسي الهادئ بعد الدوام، يخرج الأستاذ منصور بنفسه ليختبر بطل الثانوية الجديد.',
      },
      {
        speaker: 'opponent',
        textAr: 'لقد أثبتّ جدارتك أمام طلابي، ولكن هل تستطيع الصمود أمام أستاذ الفنون القتالية؟',
      },
      {
        speaker: 'player',
        textAr: 'أتشرف بهذه المواجهة أستاذي... سأقدّم كل ما تعلمته!',
      },
    ],
    winLineAr: 'مبارك لك! لقد أصبحت رسمياً بطل ثانوية الأبطال ورمز الانضباط والقوة!',
  },
];
