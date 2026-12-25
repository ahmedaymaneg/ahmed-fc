/* AHMED FC - data: 24 teams, squads with attributes, settings, strings */
var DATA = (function () {
  function T(id, ar, en, short, c1, c2, text, gk, form, str) {
    return { id: id, ar: ar, en: en, short: short, c1: c1, c2: c2, text: text, gk: gk, gk2: '#0b1736', form: form, str: str };
  }
  var TEAMS = [
    T('ahmed', 'أحمد إف سي', 'AHMED FC', 'AHM', '#ffd400', '#0b1736', '#0b1736', '#22c55e', '4-3-3', 4),
    T('cairo', 'نجوم القاهرة', 'CAIRO STARS', 'CAI', '#d81f3d', '#ffffff', '#ffffff', '#f59e0b', '4-3-3', 4),
    T('alex', 'نسور الإسكندرية', 'ALEX EAGLES', 'ALX', '#1d4ed8', '#ffffff', '#ffffff', '#eab308', '4-4-2', 4),
    T('south', 'صقور الجنوب', 'SOUTH FALCONS', 'SOU', '#6d28d9', '#e9d5ff', '#ffffff', '#22d3ee', '4-3-3', 3),
    T('delta', 'أسود الدلتا', 'DELTA LIONS', 'DLT', '#141414', '#f59e0b', '#f59e0b', '#ef4444', '4-2-3-1', 5),
    T('canal', 'فرسان القناة', 'CANAL KNIGHTS', 'CNL', '#059669', '#ffffff', '#ffffff', '#f97316', '4-4-2', 3),
    T('coast', 'شباب الساحل', 'COAST YOUTH', 'CST', '#0891b2', '#0b1736', '#e6faff', '#facc15', '4-3-3', 3),
    T('oasis', 'أبطال الواحة', 'OASIS HEROES', 'OAS', '#ea580c', '#111827', '#ffffff', '#38bdf8', '4-1-4-1', 2),
    T('west', 'سهام الغرب', 'WEST ARROWS', 'WST', '#9f1239', '#93c5fd', '#ffe4e6', '#4ade80', '4-3-3', 3),
    T('sinai', 'نسور سيناء', 'SINAI EAGLES', 'SIN', '#7c2d12', '#fed7aa', '#fff7ed', '#a3e635', '4-4-2', 2),
    T('nile', 'نادي النيل', 'NILE CLUB', 'NIL', '#0e7490', '#ecfeff', '#ecfeff', '#fb923c', '4-3-3', 3),
    T('giza', 'أهرامات الجيزة', 'GIZA PYRAMIDS', 'GIZ', '#b45309', '#fffbeb', '#fffbeb', '#34d399', '4-2-3-1', 4),
    T('tanta', 'طنطا الرياضي', 'TANTA SC', 'TNT', '#4338ca', '#c7d2fe', '#eef2ff', '#fbbf24', '4-4-2', 2),
    T('mansoura', 'المنصورة', 'MANSOURA', 'MAN', '#047857', '#d1fae5', '#ecfdf5', '#f472b6', '4-3-3', 3),
    T('aswan', 'أسوان الرياضي', 'ASWAN SC', 'ASW', '#be123c', '#fecdd3', '#fff1f2', '#60a5fa', '4-1-4-1', 2),
    T('portsaid', 'بورسعيد', 'PORT SAID', 'PSD', '#1e40af', '#fbbf24', '#eff6ff', '#a78bfa', '4-4-2', 3),
    T('fayoum', 'الفيوم', 'FAYOUM', 'FAY', '#4d7c0f', '#ecfccb', '#f7fee7', '#f87171', '4-3-3', 1),
    T('ismailia', 'الإسماعيلية', 'ISMAILIA', 'ISM', '#0f766e', '#ccfbf1', '#f0fdfa', '#fb7185', '4-2-3-1', 2),
    T('luxor', 'نجوم الأقصر', 'LUXOR STARS', 'LUX', '#7e22ce', '#f3e8ff', '#faf5ff', '#facc15', '4-3-3', 2),
    T('matruh', 'ساحل مطروح', 'MATRUH COAST', 'MTR', '#0369a1', '#e0f2fe', '#f0f9ff', '#f59e0b', '4-4-2', 1),
    T('sharkia', 'شرقية', 'SHARKIA', 'SHK', '#a16207', '#fef9c3', '#fefce8', '#22d3ee', '4-1-4-1', 2),
    T('behira', 'بحيرة', 'BEHIRA', 'BHR', '#155e75', '#a5f3fc', '#ecfeff', '#fbbf24', '4-3-3', 1),
    T('qena', 'قنا', 'QENA', 'QNA', '#86198f', '#fae8ff', '#fdf4ff', '#4ade80', '4-4-2', 1),
    T('redsea', 'البحر الأحمر', 'RED SEA', 'RED', '#b91c1c', '#fee2e2', '#fef2f2', '#38bdf8', '4-3-3', 2)
  ];

  var FIRST = ['كريم', 'مصطفى', 'زياد', 'أدهم', 'طارق', 'يوسف', 'سيف', 'حسام', 'بلال', 'رمزي',
    'نادر', 'عمر', 'مروان', 'شادي', 'حاتم', 'أيمن', 'فارس', 'جلال', 'نبيل', 'وليد',
    'إياد', 'صابر', 'منير', 'رامي', 'خالد', 'سامح', 'عصام', 'معاذ', 'بدر', 'تامر',
    'أمير', 'هاني', 'علي', 'محمود', 'إبراهيم', 'ياسين', 'أنس', 'مالك', 'طه', 'سليمان'];
  var LAST = ['عبد الله', 'سالم', 'الشريف', 'فهمي', 'زكي', 'منصور', 'النجار', 'حمزة', 'راشد', 'سعيد',
    'الجندي', 'عوض', 'شعبان', 'الدسوقي', 'الطحاوي', 'قنديل', 'بدوي', 'السيد', 'عبد الرحمن', 'مهران',
    'الغزالي', 'حجازي', 'عبد العال', 'الشامي', 'بركات', 'سليمان', 'الأنصاري', 'خليل', 'مرسي', 'سيف الدين'];

  function rng(seed) {
    var s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  // 18-man squad: 2 GK, 6 DF, 6 MF, 4 FW. Attributes 40-95 scale with team strength.
  function squad(teamIndex) {
    var t = TEAMS[teamIndex];
    var r = rng(1000 + teamIndex * 7919);
    var base = 46 + (t.str || 3) * 7;
    var plan = ['GK', 'GK', 'DF', 'DF', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW', 'FW', 'FW'];
    var used = {};
    return plan.map(function (pos, i) {
      var name;
      do {
        name = FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)];
      } while (used[name]);
      used[name] = 1;
      function a(bonus) { return Math.max(38, Math.min(95, Math.round(base + bonus + (r() - 0.5) * 14))); }
      var at = { pace: a(0), shoot: a(0), pass: a(0), defend: a(0), physical: a(0) };
      if (pos === 'GK') { at.defend = a(12); at.physical = a(6); at.shoot = a(-25); at.pace = a(-12); at.pass = a(-8); }
      if (pos === 'DF') { at.defend = a(10); at.physical = a(8); at.shoot = a(-14); at.pace = a(-2); }
      if (pos === 'MF') { at.pass = a(10); at.physical = a(2); at.shoot = a(-2); at.pace = a(2); }
      if (pos === 'FW') { at.shoot = a(12); at.pace = a(8); at.defend = a(-16); at.pass = a(-2); }
      var ovr = Math.round((at.pace + at.shoot + at.pass + at.defend + at.physical) / 5);
      return {
        name: name, pos: pos, num: i === 0 ? 1 : (pos === 'GK' ? 12 : i + 1),
        pace: at.pace, shoot: at.shoot, pass: at.pass, defend: at.defend, physical: at.physical, ovr: ovr
      };
    });
  }

  var DIFF = {
    easy:   { key: 'easy',   ar: 'سهل',   react: 0.34, speed: 0.92, passErr: 0.30, tackle: 0.32, keeper: 0.54, shoot: 0.55, press: 1 },
    normal: { key: 'normal', ar: 'متوسط', react: 0.22, speed: 1.00, passErr: 0.18, tackle: 0.45, keeper: 0.68, shoot: 0.70, press: 2 },
    hard:   { key: 'hard',   ar: 'صعب',   react: 0.14, speed: 1.07, passErr: 0.10, tackle: 0.60, keeper: 0.80, shoot: 0.85, press: 2 }
  };

  var LENGTHS = [2, 4, 6];

  var STR = {
    quick: 'مباراة سريعة', tour: 'بطولة', career: 'المسيرة', train: 'تدريب',
    settings: 'الإعدادات', about: 'عن اللعبة', squad: 'التشكيل', bench: 'البدلاء',
    play: 'ابدأ المباراة', yourTeam: 'فريقك', opponent: 'الخصم',
    diff: 'المستوى', length: 'المدة', min: 'دقائق', sound: 'الصوت',
    on: 'مفتوح', off: 'مقفول', back: 'رجوع', resume: 'استكمال',
    restart: 'إعادة', quit: 'الخروج', again: 'مباراة تانية',
    fullTime: 'نهاية المباراة', goal: 'هدف!', paused: 'توقف مؤقت',
    poss: 'الاستحواذ', shots: 'التسديدات', onTarget: 'على المرمى', saves: 'تصديات',
    corners: 'الركنيات', tackles: 'تدخلات', fouls: 'أخطاء',
    tourTitle: 'البطولة', groups: 'دور المجموعات', knockout: 'خروج المغلوب',
    quarter: 'ربع النهائي', semi: 'نصف النهائي', final: 'النهائي',
    champion: 'بطل البطولة', eliminated: 'خرجت من البطولة', newTour: 'بطولة جديدة',
    continue: 'استكمال', credits: 'تصميم وتطوير: أحمد أيمن'
  };

  return {
    TEAMS: TEAMS, DIFF: DIFF, LENGTHS: LENGTHS, STR: STR,
    squad: squad, rng: rng, FIRST: FIRST, LAST: LAST
  };
})();
if (typeof module !== 'undefined') module.exports = DATA;
