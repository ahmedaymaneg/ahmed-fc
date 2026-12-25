/* AHMED FC - data: teams, kits, names, settings, strings */
var DATA = (function () {
  var TEAMS = [
    { id: 'ahmed', name: 'AHMED FC', ar: 'أحمد إف سي', short: 'AHM',
      c1: '#ffd400', c2: '#0b1736', text: '#0b1736', gk: '#22c55e', gk2: '#0b1736', form: '4-3-3' },
    { id: 'cairo', name: 'CAIRO STARS', ar: 'نجوم القاهرة', short: 'CAI',
      c1: '#d81f3d', c2: '#ffffff', text: '#ffffff', gk: '#f59e0b', gk2: '#111827', form: '4-3-3' },
    { id: 'alex', name: 'ALEX EAGLES', ar: 'نسور الإسكندرية', short: 'ALX',
      c1: '#1d4ed8', c2: '#ffffff', text: '#ffffff', gk: '#eab308', gk2: '#111827', form: '4-4-2' },
    { id: 'south', name: 'SOUTH FALCONS', ar: 'صقور الجنوب', short: 'SOU',
      c1: '#6d28d9', c2: '#e9d5ff', text: '#ffffff', gk: '#22d3ee', gk2: '#0f172a', form: '4-3-3' },
    { id: 'delta', name: 'DELTA LIONS', ar: 'أسود الدلتا', short: 'DLT',
      c1: '#141414', c2: '#f59e0b', text: '#f59e0b', gk: '#ef4444', gk2: '#111827', form: '4-2-3-1' },
    { id: 'canal', name: 'CANAL KNIGHTS', ar: 'فرسان القناة', short: 'CNL',
      c1: '#059669', c2: '#ffffff', text: '#ffffff', gk: '#f97316', gk2: '#0f172a', form: '4-4-2' },
    { id: 'coast', name: 'COAST YOUTH', ar: 'شباب الساحل', short: 'CST',
      c1: '#0891b2', c2: '#0b1736', text: '#e6faff', gk: '#facc15', gk2: '#0b1736', form: '4-3-3' },
    { id: 'oasis', name: 'OASIS HEROES', ar: 'أبطال الواحة', short: 'OAS',
      c1: '#ea580c', c2: '#111827', text: '#ffffff', gk: '#38bdf8', gk2: '#111827', form: '4-1-4-1' },
    { id: 'west', name: 'WEST ARROWS', ar: 'سهام الغرب', short: 'WST',
      c1: '#9f1239', c2: '#93c5fd', text: '#ffe4e6', gk: '#4ade80', gk2: '#111827', form: '4-3-3' }
  ];

  var FIRST = ['كريم', 'مصطفى', 'زياد', 'أدهم', 'طارق', 'يوسف', 'سيف', 'حسام', 'بلال', 'رمزي',
    'نادر', 'عمر', 'مروان', 'شادي', 'حاتم', 'أيمن', 'فارس', 'جلال', 'نبيل', 'وليد',
    'إياد', 'صابر', 'منير', 'رامي', 'خالد', 'سامح', 'عصام', 'معاذ', 'بدر', 'تامر'];
  var LAST = ['عبد الله', 'سالم', 'الشريف', 'فهمي', 'زكي', 'منصور', 'النجار', 'حمزة', 'راشد', 'سعيد',
    'الجندي', 'عوض', 'شعبان', 'الدسوقي', 'الطحاوي', 'قنديل', 'بدوي', 'السيد', 'عبد الرحمن', 'مهران'];

  var DIFF = {
    easy:   { key: 'easy',   ar: 'سهل',   react: 0.34, speed: 0.90, passErr: 0.30, tackle: 0.30, keeper: 0.52, shoot: 0.55, press: 1 },
    normal: { key: 'normal', ar: 'متوسط', react: 0.22, speed: 1.00, passErr: 0.18, tackle: 0.45, keeper: 0.68, shoot: 0.70, press: 2 },
    hard:   { key: 'hard',   ar: 'صعب',   react: 0.14, speed: 1.07, passErr: 0.10, tackle: 0.60, keeper: 0.80, shoot: 0.85, press: 2 }
  };

  var LENGTHS = [2, 4, 6]; // minutes

  var STR = {
    play: 'ابدأ المباراة',
    quick: 'مباراة سريعة',
    tour: 'بطولة',
    train: 'تدريب',
    settings: 'الإعدادات',
    about: 'عن اللعبة',
    yourTeam: 'فريقك',
    opponent: 'الخصم',
    diff: 'المستوى',
    length: 'مدة المباراة',
    min: 'دقائق',
    sound: 'الصوت',
    on: 'مفتوح',
    off: 'مقفول',
    back: 'رجوع',
    resume: 'استكمال',
    restart: 'إعادة المباراة',
    quit: 'الخروج للقائمة',
    again: 'مباراة تانية',
    fullTime: 'نهاية المباراة',
    goal: 'هدف!',
    kickoff: 'ضربة البداية',
    paused: 'توقف مؤقت',
    poss: 'الاستحواذ',
    shots: 'التسديدات',
    onTarget: 'على المرمى',
    saves: 'تصديات',
    corners: 'الركنيات',
    fouls: 'أخطاء',
    tournament: 'البطولة',
    quarter: 'ربع النهائي',
    semi: 'نصف النهائي',
    final: 'النهائي',
    champion: 'بطل البطولة',
    eliminated: 'خرجت من البطولة',
    newTour: 'بطولة جديدة',
    continue: 'استكمال البطولة',
    trainHint: 'تدريب حر: سدّد على المرمى',
    credits: 'تصميم وتطوير: أحمد أيمن'
  };

  function playerNames(seed) {
    // deterministic-ish list of 11 names per team
    var out = [], k = seed * 7 + 3;
    for (var i = 0; i < 11; i++) {
      k = (k * 31 + 17) % 9973;
      var a = FIRST[k % FIRST.length];
      var b = LAST[(k * 3 + i) % LAST.length];
      out.push(a + ' ' + b);
    }
    return out;
  }

  return { TEAMS: TEAMS, DIFF: DIFF, LENGTHS: LENGTHS, STR: STR, playerNames: playerNames };
})();
if (typeof module !== 'undefined') module.exports = DATA;
