// Ophthalmology Morning Smart Review
// Single <audio> element pre-baked Neural MP3 playback (en-US-AvaMultilingualNeural), ZERO synthetic sound effects.
// Smooth horizontal swipe (Right = Understood, Left = Review Again) + Undo toast + Double-Tap instant read-aloud & Arabic translation.

(function () {
  'use strict';

  const STORAGE_KEY = 'minor_ophth_morning_review_v1';

  const CLUSTERS = [
    { id: 'c_anat_ref', title: '1. التشريح والانكسار (L01–L02)', sub: 'Anatomy of the Eye & Refractive Errors', icon: '👁️' },
    { id: 'c_ext_ant',  title: '2. الجفون والملتحمة (L03–L04)', sub: 'Eyelid & Conjunctival Disorders', icon: '🩺' },
    { id: 'c_lens_glc', title: '3. العدسة والساد والجلوكوما (L05–L06)', sub: 'Lens, Cataract & Glaucoma', icon: '🔍' },
    { id: 'c_cor_uv',   title: '4. القرنية والصلبة والعنبية (L07–L08)', sub: 'Cornea, Sclera & Uveitis', icon: '🧪' },
    { id: 'c_neu_ret',  title: '5. طب العيون العصبي والشبكية (L09–L10)', sub: 'Neuro-Ophthalmology & Retina', icon: '🧠' },
    { id: 'c_orb_trm',  title: '6. الحجاج والرضوض والطوارئ (L11–L12)', sub: 'Orbit, Ocular Trauma & Emergencies', icon: '🚨' },
    { id: 'c_ped_sys',  title: '7. الأطفال والأمراض الجهازية (L13–L14)', sub: 'Pediatric Ophth & Systemic Diseases/Drugs', icon: '💊' },
    { id: 'c_osce',     title: '8. محطات الـ OSCE والأجهزة', sub: 'Slit Lamp, Fundoscopy, 90D, Tonometry & Cases', icon: '📸' },
    { id: 'c_cheat',    title: '9. المتشابهات والأرقام الذهبية', sub: '74 Confusables & 89 Golden Numbers', icon: '⚖️' }
  ];

  const CLUSTER_MAP = {};
  CLUSTERS.forEach(c => { CLUSTER_MAP[c.id] = c; });

  const SPEED_LEVELS = [
    { rate: 0.78, label: '0.78x بطيء' },
    { rate: 0.92, label: '0.92x واضح' },
    { rate: 1.0,  label: '1.0x طبيعي' },
    { rate: 1.15, label: '1.15x سريع' }
  ];
  const FONT_LEVELS = ['sm', 'md', 'lg'];

  const defaultState = {
    activeSubject: 'ophth',
    activeView: 'flashcards',
    activeDeck: 'smart_all',
    subFilter: 'all',
    osceGroup: 'all',
    searchQuery: '',
    showAr: true,
    theme: 'morning',
    fontIdx: 1,
    speedIdx: 2,
    mastered: [],
    review: [],
    starred: [],
    positions: {}
  };

  let state = loadState();
  state.activeSubject = 'ophth';
  if (state.speedIdx >= SPEED_LEVELS.length || state.speedIdx < 0) state.speedIdx = 2;
  let masteredSet = new Set(state.mastered);
  let reviewSet = new Set(state.review);
  let starredSet = new Set(state.starred);
  let isAnimatingSwipe = false;

  let autoPlayActive = false;
  let autoPlayTimer = null;
  let autoPlayToken = 0;

  let lastAction = null;
  let undoTimer = null;

  // Prepare all 280 Ophthalmology cards
  const ALL_CARDS = (window.FLASHCARDS_DATA || []).map(card => {
    const cl = CLUSTER_MAP[card.clusterKey] || CLUSTERS[0];
    return Object.assign({}, card, {
      clusterId: cl.id,
      clusterTitle: cl.title.replace(/^\d+\.\s*/, '')
    });
  });

  const MCQ_ONLY_CARDS = ALL_CARDS.filter(c => c.part === 'mcq');
  const OSCE_CARDS = ALL_CARDS.filter(c => c.part === 'osce');
  const OFFICIAL_OSPE_CARDS = ALL_CARDS.filter(c => c.isOfficialOspe);
  const IRIS_CARDS = ALL_CARDS.filter(c => c.isIris);
  const SLIDE_SUMMARY_CARDS = ALL_CARDS.filter(c => c.part === 'slides');
  const CHEAT_SWIPE_CARDS = ALL_CARDS.filter(c => c.part === 'cheat');
  const STAR_ANNOTATED_CARDS = ALL_CARDS.filter(c => c.isStar);
  const IMAGE_CARDS = ALL_CARDS.filter(c => !!c.img);

  const SMART_DECKS = [
    {
      id: 'smart_all',
      title: `كل بطاقات المراجعة (${ALL_CARDS.length} بطاقة)`,
      sub: '١. أسئلة MCQ ← ٢. محطات OSCE ← ٣. خلاصة المحاضرات ← ٤. المتشابهات',
      icon: '✅',
      getCards: () => ALL_CARDS
    },
    {
      id: 'smart_mcq',
      title: `أسئلة الـ MCQ فقط (${MCQ_ONLY_CARDS.length} سؤال)`,
      sub: 'L01–L14 (المحاضرات + Iris) مع شرح الخيارات',
      icon: '📝',
      getCards: () => MCQ_ONLY_CARDS
    },
    {
      id: 'smart_official_ospe',
      title: `صور الـ OSPE المطلوبة للاختبار (${OFFICIAL_OSPE_CARDS.length} محطة)`,
      sub: 'ملف الاختبار الرسمي (بعد استبعاد الـ14 صفًّا المحذوفة) + imp',
      icon: '🎯',
      getCards: () => OFFICIAL_OSPE_CARDS
    },
    {
      id: 'smart_osce',
      title: `كل محطات الـ OSCE/OSPE (${OSCE_CARDS.length} بطاقة)`,
      sub: 'OSPE المطلوب + الأجهزة + Skill Labs',
      icon: '📸',
      getCards: () => OSCE_CARDS
    },
    {
      id: 'smart_iris',
      title: `أسئلة Iris الإضافية (${IRIS_CARDS.length} بطاقة)`,
      sub: '322 سؤالًا فريدًا + 12 قاعدة حفظ سريعة من IrisEyeQuiz',
      icon: '✨',
      getCards: () => IRIS_CARDS
    },
    {
      id: 'smart_stars',
      title: `تحديدات Females/Males وخط اليد ⭐ (${STAR_ANNOTATED_CARDS.length})`,
      sub: 'التحديدات الصفراء والنجوم وملاحظات الدكاترة',
      icon: '⭐',
      getCards: () => STAR_ANNOTATED_CARDS
    },
    {
      id: 'smart_review',
      title: 'أعدها لي 🔁 (سحبتها يسارًا)',
      sub: 'البطاقات التي تحتاج إعادة أو عليها نجمة مفضلة',
      icon: '🔁',
      getCards: () => ALL_CARDS.filter(c => reviewSet.has(c.id) || starredSet.has(c.id))
    },
    {
      id: 'smart_slides',
      title: `خلاصة المحاضرات المدمجة L01–L14 (${SLIDE_SUMMARY_CARDS.length})`,
      sub: 'زبدة كل محاضرة + إضافات Females و Males',
      icon: '📋',
      getCards: () => SLIDE_SUMMARY_CARDS
    },
    {
      id: 'smart_cheat',
      title: `المتشابهات والأرقام الذهبية (${CHEAT_SWIPE_CARDS.length})`,
      sub: 'بطاقات سريعة لآخر ربع ساعة قبل القاعة',
      icon: '⚖️',
      getCards: () => CHEAT_SWIPE_CARDS
    }
  ];

  // DOM References
  const $ = id => document.getElementById(id);
  const els = {
    sidebar: $('sidebar'),
    sidebarToggle: $('sidebarToggle'),
    sidebarBackdrop: $('sidebarBackdrop'),
    brandSub: $('brandSub'),
    searchInput: $('searchInput'),
    searchClear: $('searchClear'),
    smartDeckList: $('smartDeckList'),
    clusterDeckList: $('clusterDeckList'),
    globalMasteredText: $('globalMasteredText'),
    globalMasteredFill: $('globalMasteredFill'),
    themeToggle: $('themeToggle'),
    fontDown: $('fontDown'),
    fontUp: $('fontUp'),
    activeDeckTitle: $('activeDeckTitle'),
    cardPositionText: $('cardPositionText'),
    subFilterPills: $('subFilterPills'),
    speakQBtn: $('speakQBtn'),
    speakABtn: $('speakABtn'),
    speedBtn: $('speedBtn'),
    autoPlayBtn: $('autoPlayBtn'),
    autoPlayIcon: $('autoPlayIcon'),
    autoPlayLabel: $('autoPlayLabel'),
    autoReadBanner: $('autoReadBanner'),
    autoReadStatusText: $('autoReadStatusText'),
    autoReadStopBtn: $('autoReadStopBtn'),
    nowReadingBar: $('nowReadingBar'),
    nowReadingText: $('nowReadingText'),
    nowReadingStopBtn: $('nowReadingStopBtn'),
    nowReadingSteps: $('nowReadingSteps'),
    cardQuestionBox: $('cardQuestionBox'),
    cardAnswerBox: $('cardAnswerBox'),
    cardWhyBox: $('cardWhyBox'),
    cardSpotBox: $('cardSpotBox'),
    speakWhyBtn: $('speakWhyBtn'),
    speakSpotBtn: $('speakSpotBtn'),
    toggleArBtn: $('toggleArBtn'),
    deckProgressFill: $('deckProgressFill'),
    emptyState: $('emptyState'),
    emptyTitle: $('emptyTitle'),
    emptyDesc: $('emptyDesc'),
    resetFilterBtn: $('resetFilterBtn'),
    flashcard: $('flashcard'),
    stampRight: $('stampRight'),
    stampLeft: $('stampLeft'),
    swipeHintBar: $('swipeHintBar'),
    cardUnitBadge: $('cardUnitBadge'),
    cardClusterBadge: $('cardClusterBadge'),
    cardSourceBadge: $('cardSourceBadge'),
    cardSpecialBadge: $('cardSpecialBadge'),
    cardStatusBadge: $('cardStatusBadge'),
    cardIdTag: $('cardIdTag'),
    starBtn: $('starBtn'),
    enQuestion: $('enQuestion'),
    cardImgWrap: $('cardImgWrap'),
    cardImg: $('cardImg'),
    cardImgCap: $('cardImgCap'),
    zoomCardImgBtn: $('zoomCardImgBtn'),
    mcqOptionsList: $('mcqOptionsList'),
    vocabStrip: $('vocabStrip'),
    vocabChips: $('vocabChips'),
    arQuestionBox: $('arQuestionBox'),
    arQuestion: $('arQuestion'),
    answerLabelText: $('answerLabelText'),
    enAnswer: $('enAnswer'),
    arAnswer: $('arAnswer'),
    explainWhy: $('explainWhy'),
    explainSpot: $('explainSpot'),
    explainWhyTitle: $('explainWhyTitle'),
    explainSpotTitle: $('explainSpotTitle'),
    cardDock: $('cardDock'),
    prevBtn: $('prevBtn'),
    nextBtn: $('nextBtn'),
    markReviewBtn: $('markReviewBtn'),
    markMasteredBtn: $('markMasteredBtn'),
    undoToast: $('undoToast'),
    undoMsg: $('undoMsg'),
    undoBtn: $('undoBtn'),
    dtReaderCard: $('dtReaderCard'),
    dtEnText: $('dtEnText'),
    dtArText: $('dtArText'),
    dtReplayBtn: $('dtReplayBtn'),
    dtCloseBtn: $('dtCloseBtn'),
    imgModal: $('imgModal'),
    imgModalPic: $('imgModalPic'),
    imgModalCap: $('imgModalCap'),
    imgModalClose: $('imgModalClose'),
    osceSearch: $('osceSearch'),
    osceFilterBar: $('osceFilterBar'),
    osceGrid: $('osceGrid'),
    mainpointsSearch: $('mainpointsSearch'),
    mainpointsJumpBar: $('mainpointsJumpBar'),
    mainpointsContainer: $('mainpointsContainer'),
    confusableSearch: $('confusableSearch'),
    confusablesGrid: $('confusablesGrid'),
    numbersGrid: $('numbersGrid'),
    comparisonsGrid: $('comparisonsGrid'),
    tricksGrid: $('tricksGrid')
  };

  // ---------- STORAGE ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, defaultState);
      const parsed = JSON.parse(raw);
      return Object.assign({}, defaultState, parsed, {
        positions: Object.assign({}, parsed.positions || {})
      });
    } catch (e) {
      return Object.assign({}, defaultState);
    }
  }

  function saveState() {
    state.mastered = Array.from(masteredSet);
    state.review = Array.from(reviewSet);
    state.starred = Array.from(starredSet);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  // ---------- DECK RESOLUTION ----------
  function getDeckMeta(deckId) {
    const smart = SMART_DECKS.find(d => d.id === deckId);
    if (smart) return smart;
    const cl = CLUSTERS.find(c => c.id === deckId);
    if (cl) {
      return {
        id: cl.id,
        title: cl.title,
        sub: cl.sub,
        icon: cl.icon,
        getCards: () => ALL_CARDS.filter(c => c.clusterId === cl.id)
      };
    }
    return SMART_DECKS[0];
  }

  function getActiveCards() {
    const query = (state.searchQuery || '').trim().toLowerCase();
    let cards;
    if (query) {
      cards = ALL_CARDS.filter(c => {
        const vocabStr = (c.vocab || []).map(v => (v.w || '') + ' ' + (v.ar || '')).join(' ');
        const optStr = (c.options || []).join(' ');
        const hay = (c.unit + ' ' + c.q + ' ' + c.a + ' ' + optStr + ' ' + c.q_ar + ' ' + c.a_ar + ' ' + vocabStr + ' ' + c.why + ' ' + c.spot + ' ' + (c.imgCap || '')).toLowerCase();
        return hay.includes(query);
      });
    } else {
      cards = getDeckMeta(state.activeDeck).getCards();
    }

    if (state.subFilter === 'unmastered') cards = cards.filter(c => !masteredSet.has(c.id));
    else if (state.subFilter === 'review') cards = cards.filter(c => reviewSet.has(c.id) || starredSet.has(c.id));
    else if (state.subFilter === 'images') cards = cards.filter(c => !!c.img);
    return cards;
  }

  function currentPositionKey() {
    if ((state.searchQuery || '').trim()) return 'search_' + state.searchQuery.trim().toLowerCase();
    return state.activeDeck;
  }

  function getCurrentIndex(cards) {
    if (!cards.length) return -1;
    const saved = state.positions[currentPositionKey()];
    if (saved && typeof saved.cardId === 'number') {
      const found = cards.findIndex(c => c.id === saved.cardId);
      if (found !== -1) return found;
      if (typeof saved.idx === 'number') return Math.max(0, Math.min(saved.idx, cards.length - 1));
    }
    return 0;
  }

  function setCurrentPosition(cards, idx) {
    if (!cards.length) return;
    const safeIdx = Math.max(0, Math.min(idx, cards.length - 1));
    state.positions[currentPositionKey()] = { cardId: cards[safeIdx].id, idx: safeIdx };
    saveState();
  }

  // ---------- TEXT & HIGHLIGHTING ----------
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function highlightQuestion(text, hlList) {
    if (!text) return '';
    if (!Array.isArray(hlList) || !hlList.length) return escapeHtml(text);
    const sorted = hlList.filter(h => h && h.t && h.t.trim().length > 1).slice().sort((a, b) => b.t.length - a.t.length);
    const lower = text.toLowerCase();
    const spans = [];
    for (const item of sorted) {
      const needle = item.t.trim().toLowerCase();
      let start = 0;
      while (start < lower.length) {
        const pos = lower.indexOf(needle, start);
        if (pos === -1) break;
        const end = pos + needle.length;
        if (!spans.some(s => pos < s.end && end > s.start)) {
          spans.push({ start: pos, end, kind: item.k || 'trigger' });
          break;
        }
        start = pos + 1;
      }
    }
    if (!spans.length) return escapeHtml(text);
    spans.sort((a, b) => a.start - b.start);
    let html = '', cur = 0;
    for (const sp of spans) {
      if (sp.start > cur) html += escapeHtml(text.slice(cur, sp.start));
      const cls = sp.kind === 'neg' ? 'hl-neg' : (sp.kind === 'term' ? 'hl-term' : 'hl-trigger');
      html += `<span class="${cls}">${escapeHtml(text.slice(sp.start, sp.end))}</span>`;
      cur = sp.end;
    }
    if (cur < text.length) html += escapeHtml(text.slice(cur));
    return html;
  }

  function splitIntoSentences(text) {
    if (!text) return [];
    const clean = String(text).trim();
    if (!clean) return [];
    return clean.split(/(?<=[.?!])\s+(?=[A-Z0-9"'(])/).filter(p => p && p.trim().length > 0);
  }

  function renderQuestionWithSentences(text, hlList) {
    const sents = splitIntoSentences(text);
    if (sents.length <= 1) return `<span class="dt-sent" data-dt-kind="q">${highlightQuestion(text, hlList)}</span>`;
    return sents.map(s => `<span class="dt-sent" data-dt-kind="q">${highlightQuestion(s, hlList)}</span>`).join(' ');
  }

  function renderExplainWithSentences(text, kind) {
    const sents = splitIntoSentences(text);
    if (!sents.length) return '';
    return sents.map(s => {
      const arMatch = s.match(/\(([^)]*[\u0600-\u06FF][^)]*)\)\.?$/);
      const arHint = arMatch ? arMatch[1].trim() : '';
      return `<span class="dt-sent" data-dt-kind="${kind}" data-dt-ar="${escapeHtml(arHint)}">${escapeHtml(s)}</span>`;
    }).join(' ');
  }

  // ---------- OPHTHALMOLOGY SPEECH & ARABIC GLOSSARY ----------
  const OPHTH_ACRONYMS = {
    IOP: 'I-O-P', RAPD: 'R-A-P-D', CRAO: 'C-R-A-O', CRVO: 'C-R-V-O', BRVO: 'B-R-V-O',
    POAG: 'P-O-A-G', PACG: 'P-A-C-G', AACG: 'A-A-C-G', HSV: 'H-S-V', HZV: 'H-Z-V',
    EOM: 'E-O-M', CN: 'cranial nerve', OCT: 'O-C-T', VA: 'visual acuity', VF: 'visual field',
    NPDR: 'N-P-D-R', PDR: 'P-D-R', AMD: 'A-M-D', ROP: 'R-O-P', GCA: 'G-C-A', ESR: 'E-S-R',
    CRP: 'C-R-P', LPI: 'L-P-I', PRP: 'P-R-P', VEGF: 'V-E-G-F', IOL: 'I-O-L', PSC: 'P-S-C',
    KPs: 'K-Ps', OSCE: 'O-S-C-E', MCQ: 'M-C-Q', CT: 'C-T', MRI: 'M-R-I', IV: 'I-V',
    RD: 'retinal detachment', PVD: 'P-V-D', CSME: 'C-S-M-E', NVD: 'N-V-D', NVE: 'N-V-E',
    '90D': '90 diopter', '78D': '78 diopter', '20D': '20 diopter'
  };
  const OPHTH_ACR_RE = new RegExp('\\b(' + Object.keys(OPHTH_ACRONYMS).join('|') + ')\\b', 'g');

  function normalizeForSpeech(text) {
    return String(text || '')
      .replace(/[\u0600-\u06FF]+/g, '')
      .replace(/\(\s*\)/g, '')
      .replace(/\be\.g\.,?/gi, 'for example,')
      .replace(/\bi\.e\.,?/gi, 'that is,')
      .replace(/\bvs\.?/gi, 'versus')
      .replace(/&/g, ' and ')
      .replace(/\s*\/\s*/g, ' or ')
      .replace(OPHTH_ACR_RE, m => OPHTH_ACRONYMS[m])
      .replace(/\s+/g, ' ')
      .trim();
  }

  const OPHTH_GLOSSARY_AR = {
    'not': 'ليس / ما عدا (نفي — انتبه للخيار المستثنى)',
    'except': 'ما عدا (ابحث عن الخيار غير الصحيح)',
    'first': 'أول خطوة فورية (الأولوية الأولى)',
    'most common': 'الأكثر شيوعًا',
    'myopia': 'قصر النظر — الصورة أمام الشبكية — يُصحّح بعدسة مقعّرة سالبة (-)',
    'hyperopia': 'طول النظر — الصورة خلف الشبكية — يُصحّح بعدسة محدّبة موجبة (+)',
    'astigmatism': 'اللابؤرية — تقوّس غير منتظم للقرنية — يُصحّح بعدسة أسطوانية (Cylindrical)',
    'presbyopia': 'قصوّ البصر الشيخي بعد سن 40 — ضعف التكيّف والعدسة — نظارة قراءة (+)',
    'chalazion': 'بردة الجفن — التهاب حبيبي غير مؤلم في غدة ميبوميوس',
    'hordeolum': 'شحاذ/دمل الجفن — التهاب بكتيري مؤلم حاد (Staph aureus)',
    'blepharitis': 'التهاب حافة الجفون المزمن مع قشور عند الرموش',
    'entropion': 'انقلاب الجفن للداخل (الرموش تحك القرنية)',
    'ectropion': 'انقلاب الجفن للخارج (مع تدميع وجفاف)',
    'ptosis': 'تدلي الجفن العلوي (CN III أو Horner أو Myasthenia gravis)',
    'pterygium': 'الظفرة — نسيج ليفي وعائي مثلث يزحف من الملتحمة على القرنية',
    'pinguecula': 'الشحيمة — كتلة صفراء على الملتحمة ولا تعبر إلى القرنية',
    'trachoma': 'التراخوما — عدوى Chlamydia trachomatis (Herbert pits و Arlt line)',
    'cataract': 'الساد (المياه البيضاء) — عتامة العدسة — فقدان نظر تدريجي غير مؤلم',
    'glaucoma': 'الجلوكوما (الزرق) — اعتلال العصب البصري مع فقدان المجال البصري وارتفاع ضغط العين غالبًا',
    'angle closure': 'الجلوكوما الحادة مغلقة الزاوية — عين حمراء مؤلمة جدًا، حدقة متوسعة ثابتة، قرنية ضبابية، طارئة!',
    'poag': 'الجلوكوما المزمنة مفتوحة الزاوية — صامتة بلا ألم، فقدان محيطي تدريجي وتقعر القرص البصري',
    'keratitis': 'التهاب القرنية / قرحة القرنية — ألم شديد ورهاب ضوء وصبغة فلوريسين موجبة',
    'dendritic': 'قرحة شجيرية متفرعة (علامة مميزة لفيروس الهربس HSV — ممنوع الكورتيزون الموضعي!)',
    'hypopyon': 'تجمّع صديد أبيض في قاع الحجرة الأمامية (قرحة بكتيرية/فطرية أو التهاب عنبية شديد)',
    'hyphema': 'تجمّع دم في الحجرة الأمامية للعين (بعد رضّ مباشر للعين)',
    'uveitis': 'التهاب العنبية — عين حمراء مؤلمة مع رهاب ضوء، حدقة ضيقة (miosis)، خلايا و flare و KPs',
    'synechiae': 'التصاقات القزحية بالعدسة (posterior) أو بالقرنية (anterior)',
    'episcleritis': 'التهاب فوق الصلبة — ألم خفيف، يبيضّ (blanches) بقطرة Phenylephrine',
    'scleritis': 'التهاب الصلبة — ألم عميق مبرّح يوقظ من النوم، لون بنفسجي، لا يبيضّ بـ Phenylephrine',
    'rapd': 'عيب الحدقة الوارد النسبي (Marcus Gunn pupil) — توسّع الحدقة عند نقل الضوء للعين المصابة',
    'papilledema': 'وذمة القرص البصري الثنائية بسبب ارتفاع ضغط داخل الجمجمة (ICP)',
    'optic neuritis': 'التهاب العصب البصري — فقدان نظر حاد مع ألم عند تحريك العين وضعف تمييز الألوان و RAPD (مرتبط بـ MS)',
    'horner': 'متلازمة هورنر: تدلي جفن خفيف + تضيق حدقة (miosis) + انعدام تعرق (anhidrosis)',
    'crao': 'انسداد الشريان الشبكي المركزي — فقدان نظر مفاجئ غير مؤلم + بقعة كرزية حمراء (Cherry-red spot)',
    'crvo': 'انسداد الوريد الشبكي المركزي — منظر الدم والرعد (Blood & thunder fundus) بنزوف في كل الأرباع',
    'retinal detachment': 'انفصال الشبكية — ومضات ضوئية (flashes) وعوائم (floaters) وستارة سوداء تحجب الرؤية',
    'diabetic retinopathy': 'اعتلال الشبكية السكري — أمهات دم دقيقة، نزوف، نتحات، وأوعية جديدة (PDR)',
    'proptosis': 'جحوظ العين للأمام (مرض جريفز/الغدة الدرقية، التهاب الحجاج، أو أورام الحجاج)',
    'orbital cellulitis': 'التهاب الحجاج الخلوي (خلف الحاجز) — جحوظ + ألم بحركة العين + ازدواجية — طارئة تحتاج CT ومضاد وريدي!',
    'preseptal cellulitis': 'التهاب ما قبل الحاجز (الجفن فقط) — لا جحوظ، حركة العين طبيعية والنظر سليم',
    'blowout fracture': 'كسر أرضية الحجاج — انحصار العضلة المستقيمة السفلية مع تقييد النظر للأعلى وخدر الخد',
    'chemical burn': 'حرق كيميائي للعين (القلويات أخطر من الأحماض) — الغسل الفوري المستمر قبل أي فحص!',
    'amblyopia': 'كسل العين عند الأطفال — يُعالج بتصحيح الانكسار وتغطية العين السليمة (patching)',
    'leukocoria': 'بياض الحدقة عند الأطفال — يجب استبعاد الورم الأرومي الشبكي (Retinoblastoma) والساد الخلقي فورًا!',
    'retinoblastoma': 'الورم الأرومي الشبكي (أخطر ورم خبيث داخلي في عين الطفل — علامته Leukocoria و strabismus)',
    'slit lamp': 'المصباح الشقي (Slit Lamp Biomicroscope) — لفحص القسم الأمامي بدقة عالية وبمساعدة عدسة 90D لفحص قاع العين',
    'ophthalmoscope': 'منظار قاع العين (Fundoscopy) — لفحص القرص البصري والشبكية والأوعية والـ Red reflex',
    '90d': 'عدسة 90D — تُستخدم مع الـ Slit Lamp لفحص قاع العين والبقعة الصفراء والقرص البصري بصورة مجسمة مقلوبة',
    'gonioscopy': 'منظار الزاوية (Gonioscope) — لتقييم زاوية الحجرة الأمامية والتفريق بين الزاوية المفتوحة والمغلقة',
    'tonometry': 'قياس ضغط العين (Goldmann Applanation Tonometry — المعيار الذهبي، الطبيعي 10–21 mmHg)',
    'fluorescein': 'صبغة الفلوريسين — تتوهج بالأخضر تحت الضوء الأزرق الكوبالتي لكشف قرح وسحجات القرنية و Seidel test',
    'seidel': 'اختبار سايدل — خروج سائل مائي يصبغ بالفلوريسين يدل على ثقب مفتوح في كرة العين (Open globe!)'
  };

  let activeDtEl = null;
  let lastDtPayload = null;

  function clearDtHighlight() {
    if (activeDtEl) { activeDtEl.classList.remove('dt-speaking'); activeDtEl = null; }
  }
  function hideDtReader() {
    clearDtHighlight();
    els.dtReaderCard.hidden = true;
  }

  function resolveArabicForDoubleTap(enText, kind, card, inlineAr) {
    const cleanEn = String(enText || '').replace(/[\u0600-\u06FF]+/g, '').replace(/\(\s*\)/g, '').trim();
    const lower = cleanEn.toLowerCase();

    if (kind === 'a' && card && card.a_ar) return card.a_ar;

    if (kind === 'hl' || cleanEn.split(/\s+/).length <= 4) {
      if (card && Array.isArray(card.vocab)) {
        const hit = card.vocab.find(v => v.w && (v.w.toLowerCase() === lower || lower.includes(v.w.toLowerCase()) || v.w.toLowerCase().includes(lower)));
        if (hit) return hit.ar;
      }
      if (OPHTH_GLOSSARY_AR[lower]) return OPHTH_GLOSSARY_AR[lower];
      for (const [k, v] of Object.entries(OPHTH_GLOSSARY_AR)) {
        if (k.length >= 3 && (lower.includes(k) || k.includes(lower))) return v;
      }
      if (kind === 'hl' && card && card.q_ar) return `في سياق السؤال: ${card.q_ar}`;
    }

    if (kind === 'q' && card && card.q_ar) return card.q_ar;

    const foundTerms = [];
    if (card && Array.isArray(card.vocab)) {
      for (const v of card.vocab) {
        if (v.w && v.w.length >= 3 && lower.includes(v.w.toLowerCase())) {
          foundTerms.push(`${v.w}: ${v.ar}`);
        }
      }
    }
    for (const [k, v] of Object.entries(OPHTH_GLOSSARY_AR)) {
      if (k.length >= 4 && lower.includes(k) && !foundTerms.some(t => t.toLowerCase().startsWith(k))) {
        foundTerms.push(`${k}: ${v}`);
        if (foundTerms.length >= 3) break;
      }
    }
    const parts = [];
    if (inlineAr) parts.push(inlineAr);
    if (foundTerms.length) parts.push(foundTerms.slice(0, 3).join(' • '));
    if (!inlineAr && card && card.a_ar) parts.push(`الإجابة: ${card.a_ar}`);
    return parts.join(' — ') || (card && card.a_ar) || 'قراءة الجملة بالإنجليزية';
  }

  function speakAndShowDoubleTap(enText, arText, kind, card, targetEl) {
    const spokenEn = normalizeForSpeech(enText);
    const displayEn = String(enText || '').replace(/\([^)]*[\u0600-\u06FF][^)]*\)/g, '').replace(/\s+/g, ' ').trim() || enText;
    if (!spokenEn) return;

    clearDtHighlight();
    if (targetEl) { activeDtEl = targetEl; activeDtEl.classList.add('dt-speaking'); }
    lastDtPayload = { enText: displayEn, spokenEn, arText, kind, card };
    els.dtEnText.textContent = displayEn;
    els.dtArText.textContent = arText;
    els.dtReaderCard.hidden = false;

    if (kind === 'a' && card && AUDIO_MANIFEST[`a_${card.id}`]) {
      playCardSequenced(card, 'answer', true, () => clearDtHighlight());
    } else {
      speakShortWord(spokenEn, () => clearDtHighlight());
    }
  }

  // ---------- SINGLE <audio> NEURAL MP3 ENGINE (ZERO SYNTHETIC SFX) ----------
  const AUDIO_MANIFEST = window.AUDIO_MANIFEST || {};
  const AUDIO_PACK_URLS = window.AUDIO_PACK_URLS || [];
  const aiAudio = new Audio();
  aiAudio.preload = 'auto';
  let loadedAudioUrl = '';
  const preloadedAudioUrls = new Set();
  let audioSegmentTimer = null;
  let audioLoadTimer = null;
  let audioPlaySeq = 0;
  let preferredVoice = null;

  function applyAudioRate(audioEl) {
    const rate = SPEED_LEVELS[state.speedIdx].rate;
    audioEl.playbackRate = rate;
    if ('preservesPitch' in audioEl) audioEl.preservesPitch = true;
    if ('webkitPreservesPitch' in audioEl) audioEl.webkitPreservesPitch = true;
  }

  function preloadAudioUrl(url) {
    if (!url || preloadedAudioUrls.has(url)) return;
    preloadedAudioUrls.add(url);
    try {
      const warm = document.createElement('link');
      warm.rel = 'prefetch';
      warm.href = url;
      document.head.appendChild(warm);
    } catch (e) {}
  }

  function preloadPack(packIdx, rawStart = 0) {
    if (typeof packIdx !== 'number') return;
    const pack = AUDIO_PACK_URLS[packIdx];
    const parts = pack && Array.isArray(pack.parts) ? pack.parts : [];
    const part = parts.find(p => rawStart >= Number(p.start || 0) && rawStart < Number(p.start || 0) + Number(p.duration || 0)) || parts[0];
    if (part) preloadAudioUrl(part.url);
  }

  function preloadAroundCard(cards, idx) {
    if (!cards.length || idx < 0) return;
    const cur = cards[idx];
    const qS = AUDIO_MANIFEST[`q_${cur.id}`];
    if (qS) preloadPack(qS[0], qS[1]);
    const wS = AUDIO_MANIFEST[`why_${cur.id}`];
    if (wS) preloadPack(wS[0], wS[1]);
    if (idx + 1 < cards.length) {
      const nS = AUDIO_MANIFEST[`q_${cards[idx + 1].id}`];
      if (nS) preloadPack(nS[0], nS[1]);
    }
  }

  function pickFallbackVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    return (
      voices.find(v => /en[-_]US/i.test(v.lang) && /Natural|Neural|Google US English|Samantha|Ava|Aria/i.test(v.name)) ||
      voices.find(v => /en[-_]US/i.test(v.lang)) ||
      voices.find(v => /^en/i.test(v.lang)) ||
      null
    );
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => { preferredVoice = pickFallbackVoice(); };
    preferredVoice = pickFallbackVoice();
  }

  function stopSpeech() {
    audioPlaySeq++;
    if (audioSegmentTimer) { clearInterval(audioSegmentTimer); audioSegmentTimer = null; }
    if (audioLoadTimer) { clearTimeout(audioLoadTimer); audioLoadTimer = null; }
    try {
      aiAudio.pause();
      aiAudio.onended = null;
      aiAudio.onerror = null;
      aiAudio.onloadedmetadata = null;
      aiAudio.oncanplay = null;
    } catch (e) {}
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    els.speakQBtn.classList.remove('speaking');
    els.speakABtn.classList.remove('speaking');
    if (els.speakWhyBtn) els.speakWhyBtn.classList.remove('speaking');
    if (els.speakSpotBtn) els.speakSpotBtn.classList.remove('speaking');
    clearReadingHighlight();
    document.querySelectorAll('.mp-audio-btn.speaking').forEach(b => {
      b.classList.remove('speaking');
      b.textContent = '🔊 استمع للزبدة';
    });
  }

  function speakShortWord(text, onEndCallback) {
    if (!('speechSynthesis' in window) || !text) {
      if (onEndCallback) onEndCallback();
      return;
    }
    stopSpeech();
    const cleanText = normalizeForSpeech(text);
    if (!cleanText) { if (onEndCallback) onEndCallback(); return; }
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'en-US';
    utter.rate = Math.min(1.05, SPEED_LEVELS[state.speedIdx].rate);
    if (!preferredVoice) preferredVoice = pickFallbackVoice();
    if (preferredVoice) utter.voice = preferredVoice;
    let done = false;
    const finish = () => { if (done) return; done = true; if (onEndCallback) onEndCallback(); };
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
  }

  const STAGE_ORDER = ['question', 'answer', 'why', 'spot'];

  function clearReadingHighlight() {
    [els.cardQuestionBox, els.cardAnswerBox, els.cardWhyBox, els.cardSpotBox].forEach(b => {
      if (b) b.classList.remove('reading-active-section');
    });
    document.querySelectorAll('.dt-sent.reading-now').forEach(el => el.classList.remove('reading-now'));
    if (els.nowReadingBar) els.nowReadingBar.hidden = true;
    if (els.nowReadingSteps) els.nowReadingSteps.querySelectorAll('.nr-step').forEach(b => b.classList.remove('active', 'done'));
  }

  function setReadingHighlight(stage, card) {
    [els.cardQuestionBox, els.cardAnswerBox, els.cardWhyBox, els.cardSpotBox].forEach(b => {
      if (b) b.classList.remove('reading-active-section');
    });
    document.querySelectorAll('.dt-sent.reading-now').forEach(el => el.classList.remove('reading-now'));

    const isSlide = !!(card && card.isSlideSummary);
    const isCheat = !!(card && card.isCheatCard);
    const meta = {
      question: {
        box: els.cardQuestionBox,
        label: isSlide ? '🔊 يقرأ الآن (١/٤): خلاصة المحاضرة' : (isCheat ? '🔊 يقرأ الآن (١/٤): عنوان الملخص' : '🔊 يقرأ الآن (١/٤): السؤال — Question'),
        pill: isSlide ? '١. المحاضرة' : '١. السؤال'
      },
      answer: {
        box: els.cardAnswerBox,
        label: (isSlide || isCheat) ? '🔊 يقرأ الآن (٢/٤): المفاتيح السريعة' : '🔊 يقرأ الآن (٢/٤): الإجابة الصحيحة — Answer',
        pill: (isSlide || isCheat) ? '٢. المفاتيح' : '٢. الإجابة'
      },
      why: {
        box: els.cardWhyBox,
        label: isSlide ? '🔊 يقرأ الآن (٣/٤): نقاط المحاضرة والتحديدات' : '🔊 يقرأ الآن (٣/٤): السبب واستبعاد الخيارات الخاطئة',
        pill: isSlide ? '٣. النقاط' : '٣. السبب والخيارات'
      },
      spot: {
        box: els.cardSpotBox,
        label: isSlide ? '🔊 يقرأ الآن (٤/٤): إضافات Females/Males وخط اليد' : '🔊 يقرأ الآن (٤/٤): مفتاح الامتحان و الـ OSCE',
        pill: isSlide ? '٤. الإضافات' : '٤. المفتاحية'
      }
    };

    const cur = meta[stage];
    if (!cur) return;
    if (els.nowReadingBar) els.nowReadingBar.hidden = false;
    if (els.nowReadingText) els.nowReadingText.textContent = cur.label;

    const curIdx = STAGE_ORDER.indexOf(stage);
    if (els.nowReadingSteps) {
      els.nowReadingSteps.querySelectorAll('.nr-step').forEach(btn => {
        const st = btn.dataset.nrStage;
        const stIdx = STAGE_ORDER.indexOf(st);
        if (meta[st]) btn.textContent = meta[st].pill;
        btn.classList.toggle('active', st === stage);
        btn.classList.toggle('done', stIdx !== -1 && stIdx < curIdx);
      });
    }

    if (cur.box) {
      cur.box.classList.add('reading-active-section');
      try { cur.box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }
  }

  function playAudioRange(packIdx, rawStart, rawEnd, mySeq, sentEls, onDone) {
    const pack = AUDIO_PACK_URLS[packIdx];
    const parts = pack && Array.isArray(pack.parts) ? pack.parts : [];
    if (!parts.length || rawEnd - rawStart < 0.25) {
      if (mySeq === audioPlaySeq && onDone) onDone();
      return;
    }
    const startSec = Math.max(0, rawStart - 0.03);
    const stopSec = rawEnd + 0.04;
    const clipDur = Math.max(0.5, stopSec - startSec);
    const plan = parts.map(part => {
      const partStart = Number(part.start || 0);
      const partEnd = partStart + Number(part.duration || 0);
      const globalStart = Math.max(startSec, partStart);
      const globalEnd = Math.min(stopSec, partEnd);
      if (!part.url || globalEnd <= globalStart) return null;
      return {
        url: part.url,
        partStart,
        globalEnd,
        localStart: Math.max(0, globalStart - partStart)
      };
    }).filter(Boolean);
    if (!plan.length) {
      if (mySeq === audioPlaySeq && onDone) onDone();
      return;
    }
    plan.forEach(item => preloadAudioUrl(item.url));
    let settled = false, lastHlIdx = -1, playPartIdx = 0;

    const finish = () => {
      if (settled || mySeq !== audioPlaySeq) return;
      settled = true;
      if (audioLoadTimer) { clearTimeout(audioLoadTimer); audioLoadTimer = null; }
      if (audioSegmentTimer) { clearInterval(audioSegmentTimer); audioSegmentTimer = null; }
      document.querySelectorAll('.dt-sent.reading-now').forEach(el => el.classList.remove('reading-now'));
      try { aiAudio.pause(); } catch (e) {}
      if (onDone) onDone();
    };

    const onErr = () => {
      if (settled || mySeq !== audioPlaySeq) return;
      settled = true;
      if (audioLoadTimer) { clearTimeout(audioLoadTimer); audioLoadTimer = null; }
      if (audioSegmentTimer) { clearInterval(audioSegmentTimer); audioSegmentTimer = null; }
      loadedAudioUrl = '';
      if (autoPlayActive) stopAutoPlay();
      else stopSpeech();
      if (els.nowReadingBar) els.nowReadingBar.hidden = false;
      if (els.nowReadingText) els.nowReadingText.textContent = 'تعذّر تحميل الصوت — تأكد من الاتصال واضغط زر القراءة مجددًا.';
    };

    const highlightAt = globalTime => {
      if (!Array.isArray(sentEls) || !sentEls.length) return;
      const ratio = Math.min(0.999, Math.max(0, (globalTime - startSec) / clipDur));
      const tIdx = Math.min(sentEls.length - 1, Math.floor(ratio * sentEls.length));
      if (tIdx === lastHlIdx) return;
      if (lastHlIdx >= 0 && sentEls[lastHlIdx]) sentEls[lastHlIdx].classList.remove('reading-now');
      lastHlIdx = tIdx;
      if (sentEls[tIdx]) {
        sentEls[tIdx].classList.add('reading-now');
        try { sentEls[tIdx].scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
      }
    };

    const playNextPart = () => {
      if (settled || mySeq !== audioPlaySeq) return;
      if (playPartIdx >= plan.length) { finish(); return; }
      const current = plan[playPartIdx];
      let started = false, advanced = false;

      const advancePart = () => {
        if (advanced || settled || mySeq !== audioPlaySeq) return;
        advanced = true;
        if (audioLoadTimer) { clearTimeout(audioLoadTimer); audioLoadTimer = null; }
        if (audioSegmentTimer) { clearInterval(audioSegmentTimer); audioSegmentTimer = null; }
        aiAudio.onended = null;
        aiAudio.onerror = null;
        aiAudio.onloadedmetadata = null;
        aiAudio.oncanplay = null;
        try { aiAudio.pause(); } catch (e) {}
        playPartIdx += 1;
        playNextPart();
      };

      const startPlayback = () => {
        if (started || settled || mySeq !== audioPlaySeq) return;
        started = true;
        if (audioLoadTimer) { clearTimeout(audioLoadTimer); audioLoadTimer = null; }
        aiAudio.oncanplay = null;
        aiAudio.onloadedmetadata = null;
        try { aiAudio.currentTime = current.localStart; } catch (e) {}
        applyAudioRate(aiAudio);
        aiAudio.onended = advancePart;
        aiAudio.onerror = onErr;
        if (audioSegmentTimer) clearInterval(audioSegmentTimer);
        const startedAt = Date.now();
        let entered = false, lastT = aiAudio.currentTime, lastProg = Date.now();
        audioSegmentTimer = setInterval(() => {
          if (settled || mySeq !== audioPlaySeq) { clearInterval(audioSegmentTimer); audioSegmentTimer = null; return; }
          if (aiAudio.seeking) return;
          const ct = Number(aiAudio.currentTime) || 0;
          const globalTime = current.partStart + ct;
          if (globalTime >= startSec - 0.5 && globalTime < stopSec) entered = true;
          if (Math.abs(ct - lastT) > 0.05) { lastT = ct; lastProg = Date.now(); }
          else if (Date.now() - lastProg > 25000) { onErr(); return; }
          highlightAt(globalTime);
          if (globalTime >= current.globalEnd && (entered || Date.now() - startedAt > 900)) advancePart();
        }, 40);
        const p = aiAudio.play();
        if (p && typeof p.catch === 'function') p.catch(onErr);
      };

      if (loadedAudioUrl === current.url && aiAudio.src && aiAudio.readyState >= 2) {
        startPlayback();
      } else {
        aiAudio.onerror = onErr;
        aiAudio.onloadedmetadata = startPlayback;
        aiAudio.oncanplay = startPlayback;
        audioLoadTimer = setTimeout(onErr, 25000);
        if (loadedAudioUrl !== current.url || !aiAudio.src) {
          loadedAudioUrl = current.url;
          aiAudio.src = current.url;
          aiAudio.load();
        } else if (aiAudio.readyState >= 1) {
          startPlayback();
        }
      }
    };

    playNextPart();
  }

  function playCardSequenced(card, startStage, singleOnly, onEndCallback) {
    if (!card) { if (onEndCallback) onEndCallback(); return; }
    stopSpeech();
    const mySeq = ++audioPlaySeq;
    const stages = singleOnly ? [startStage] : STAGE_ORDER.slice(Math.max(0, STAGE_ORDER.indexOf(startStage || 'question')));
    els.speakQBtn.classList.add('speaking');

    const mapSeg = {
      question: AUDIO_MANIFEST[`q_${card.id}`],
      answer: AUDIO_MANIFEST[`a_${card.id}`],
      why: AUDIO_MANIFEST[`why_${card.id}`],
      spot: AUDIO_MANIFEST[`spot_${card.id}`]
    };

    let sIdx = 0;
    const runNext = () => {
      if (mySeq !== audioPlaySeq) return;
      if (sIdx >= stages.length) {
        els.speakQBtn.classList.remove('speaking');
        els.speakABtn.classList.remove('speaking');
        if (els.speakWhyBtn) els.speakWhyBtn.classList.remove('speaking');
        if (els.speakSpotBtn) els.speakSpotBtn.classList.remove('speaking');
        clearReadingHighlight();
        if (onEndCallback) onEndCallback();
        return;
      }
      const st = stages[sIdx++];
      setReadingHighlight(st, card);
      els.speakABtn.classList.toggle('speaking', st === 'answer');
      if (els.speakWhyBtn) els.speakWhyBtn.classList.toggle('speaking', st === 'why');
      if (els.speakSpotBtn) els.speakSpotBtn.classList.toggle('speaking', st === 'spot');

      const seg = mapSeg[st];
      const sentNodes = st === 'why' ? Array.from(els.explainWhy.querySelectorAll('.dt-sent'))
        : (st === 'spot' ? Array.from(els.explainSpot.querySelectorAll('.dt-sent')) : null);

      if (seg) playAudioRange(seg[0], seg[1], seg[2], mySeq, sentNodes, runNext);
      else runNext();
    };
    runNext();
  }

  // ---------- AUTO-READ ON SWIPE ----------
  function stopAutoPlay() {
    autoPlayActive = false;
    autoPlayToken++;
    if (autoPlayTimer) { clearTimeout(autoPlayTimer); autoPlayTimer = null; }
    stopSpeech();
    els.autoPlayBtn.classList.remove('active');
    els.autoPlayIcon.textContent = '▶';
    els.autoPlayLabel.textContent = 'تلقائي';
    els.autoReadBanner.hidden = true;
  }

  function startAutoPlay() {
    const cards = getActiveCards();
    if (!cards.length) return;
    autoPlayActive = true;
    const token = ++autoPlayToken;
    els.autoPlayBtn.classList.add('active');
    els.autoPlayIcon.textContent = '❚❚';
    els.autoPlayLabel.textContent = 'إيقاف';
    els.autoReadBanner.hidden = false;
    runAutoPlayStep(token);
  }

  function runAutoPlayStep(token) {
    if (!autoPlayActive || token !== autoPlayToken) return;
    const cards = getActiveCards();
    if (!cards.length) { stopAutoPlay(); return; }
    const idx = getCurrentIndex(cards);
    const card = cards[idx];
    els.autoReadStatusText.textContent = `قراءة تلقائية (${idx + 1} من ${cards.length}) — اسحب يمينًا أو يسارًا للتالية متى شئت`;
    playCardSequenced(card, 'question', false, () => {
      if (!autoPlayActive || token !== autoPlayToken) return;
      els.autoReadStatusText.textContent = `انتهت القراءة (${idx + 1} من ${cards.length}) — اسحب للبطاقة التالية ليقرأها تلقائيًا`;
    });
  }

  function triggerAutoReadForCurrentCard() {
    if (!autoPlayActive) return;
    if (autoPlayTimer) { clearTimeout(autoPlayTimer); autoPlayTimer = null; }
    runAutoPlayStep(++autoPlayToken);
  }

  // ---------- UNDO & SWIPE DECISIONS ----------
  function hideUndoToast() {
    if (undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
    els.undoToast.hidden = true;
  }

  function showUndoToast(msg, snapshot) {
    lastAction = snapshot;
    els.undoMsg.textContent = msg;
    els.undoToast.hidden = false;
    if (undoTimer) clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { els.undoToast.hidden = true; lastAction = null; }, 4800);
  }

  function performUndo() {
    if (!lastAction) return;
    const snap = lastAction;
    lastAction = null;
    hideUndoToast();
    stopSpeech();
    if (snap.wasMastered) masteredSet.add(snap.cardId); else masteredSet.delete(snap.cardId);
    if (snap.wasReview) reviewSet.add(snap.cardId); else reviewSet.delete(snap.cardId);
    state.positions[snap.posKey] = { cardId: snap.cardId, idx: snap.prevIdx };
    saveState();
    renderAll(true);
    triggerAutoReadForCurrentCard();
  }

  function resetCardVisualTransform() {
    els.flashcard.classList.remove('dragging', 'swiping-right', 'swiping-left', 'fly-right', 'fly-left');
    els.flashcard.style.transform = '';
    els.flashcard.style.opacity = '';
    els.stampRight.style.opacity = '0';
    els.stampLeft.style.opacity = '0';
  }

  function commitCardDecision(decision) {
    if (isAnimatingSwipe) return;
    const cards = getActiveCards();
    if (!cards.length) return;
    stopSpeech();

    const idx = getCurrentIndex(cards);
    const card = cards[idx];
    const posKey = currentPositionKey();
    const snapshot = {
      cardId: card.id, prevIdx: idx, posKey,
      wasMastered: masteredSet.has(card.id),
      wasReview: reviewSet.has(card.id)
    };

    isAnimatingSwipe = true;
    els.flashcard.classList.remove('dragging', 'card-enter');
    if (decision === 'mastered') {
      els.stampRight.style.opacity = '1'; els.stampLeft.style.opacity = '0';
      els.flashcard.classList.add('fly-right');
    } else {
      els.stampLeft.style.opacity = '1'; els.stampRight.style.opacity = '0';
      els.flashcard.classList.add('fly-left');
    }

    setTimeout(() => {
      if (decision === 'mastered') { reviewSet.delete(card.id); masteredSet.add(card.id); }
      else { masteredSet.delete(card.id); reviewSet.add(card.id); }
      saveState();

      const updated = getActiveCards();
      if (updated.length) {
        if (state.subFilter === 'unmastered' || state.subFilter === 'review' || state.activeDeck === 'smart_review') {
          setCurrentPosition(updated, Math.min(idx, updated.length - 1));
        } else {
          setCurrentPosition(updated, Math.min(idx + 1, updated.length - 1));
        }
      }
      resetCardVisualTransform();
      isAnimatingSwipe = false;
      renderAll(true);
      triggerAutoReadForCurrentCard();
      showUndoToast(decision === 'mastered' ? '✅ تم حفظها في المتقن' : '🔁 أُضيفت لقائمة المراجعة', snapshot);
    }, 230);
  }

  // ---------- IMAGE LIGHTBOX ----------
  function openImageModal(src, caption) {
    if (!src) return;
    els.imgModalPic.src = src;
    els.imgModalCap.textContent = caption || '';
    els.imgModal.hidden = false;
  }
  function closeImageModal() {
    els.imgModal.hidden = true;
    els.imgModalPic.removeAttribute('src');
  }

  // ---------- RENDERING ----------
  function renderGlobalProgress() {
    const count = masteredSet.size;
    const total = ALL_CARDS.length;
    els.globalMasteredText.textContent = `${count} / ${total}`;
    els.globalMasteredFill.style.width = `${total ? Math.round((count / total) * 100) : 0}%`;
  }

  function renderSidebar() {
    const isSearching = !!(state.searchQuery || '').trim();
    els.smartDeckList.innerHTML = SMART_DECKS.map(deck => {
      const cards = deck.getCards();
      const mCount = cards.filter(c => masteredSet.has(c.id)).length;
      const pct = cards.length ? Math.round((mCount / cards.length) * 100) : 0;
      const active = !isSearching && state.activeDeck === deck.id;
      const pos = state.positions[deck.id];
      const hint = (pos && cards.length) ? `مكانك: ${Math.min((pos.idx || 0) + 1, cards.length)}/${cards.length}` : deck.sub;
      return `
        <button class="deck-item ${active ? 'active' : ''}" data-deck="${deck.id}">
          <div class="deck-item-top">
            <span class="deck-item-title"><span>${deck.icon}</span><span>${escapeHtml(deck.title)}</span></span>
            <span class="deck-item-count">${cards.length}</span>
          </div>
          <div class="deck-item-sub"><span>${escapeHtml(hint)}</span><span>${pct}%</span></div>
          <div class="deck-mini-bar"><div class="deck-mini-fill" style="width:${pct}%"></div></div>
        </button>`;
    }).join('');

    els.clusterDeckList.innerHTML = CLUSTERS.map(cl => {
      const cards = ALL_CARDS.filter(c => c.clusterId === cl.id);
      const mCount = cards.filter(c => masteredSet.has(c.id)).length;
      const pct = cards.length ? Math.round((mCount / cards.length) * 100) : 0;
      const active = !isSearching && state.activeDeck === cl.id;
      const pos = state.positions[cl.id];
      const hint = (pos && cards.length) ? `محفوظ عند ${Math.min((pos.idx || 0) + 1, cards.length)} من ${cards.length}` : `${mCount} متقن من ${cards.length}`;
      return `
        <button class="deck-item ${active ? 'active' : ''}" data-deck="${cl.id}">
          <div class="deck-item-top">
            <span class="deck-item-title"><span>${cl.icon}</span><span>${escapeHtml(cl.title)}</span></span>
            <span class="deck-item-count">${cards.length}</span>
          </div>
          <div class="deck-item-sub"><span>${escapeHtml(hint)}</span><span>${pct}%</span></div>
          <div class="deck-mini-bar"><div class="deck-mini-fill" style="width:${pct}%"></div></div>
        </button>`;
    }).join('');
  }

  function renderCardOnly(animateEnter) {
    const cards = getActiveCards();
    const isSearching = !!(state.searchQuery || '').trim();
    const deckMeta = getDeckMeta(state.activeDeck);

    els.activeDeckTitle.textContent = isSearching ? `نتائج البحث: «${state.searchQuery.trim()}»` : deckMeta.title;

    if (!cards.length) {
      els.cardPositionText.textContent = '0 بطاقات';
      els.deckProgressFill.style.width = '0%';
      els.flashcard.hidden = true;
      els.swipeHintBar.hidden = true;
      els.cardDock.hidden = true;
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.flashcard.hidden = false;
    els.swipeHintBar.hidden = false;
    els.cardDock.hidden = false;

    if (animateEnter) {
      els.flashcard.classList.remove('card-enter');
      void els.flashcard.offsetWidth;
      els.flashcard.classList.add('card-enter');
    }

    const idx = getCurrentIndex(cards);
    const card = cards[idx];
    state.positions[currentPositionKey()] = { cardId: card.id, idx };
    preloadAroundCard(cards, idx);

    const partLabels = { mcq: '١. أسئلة MCQ', osce: '٢. محطة OSCE', slides: '٣. خلاصة محاضرة', cheat: '٤. متشابهات وأرقام' };
    els.cardPositionText.textContent = `${idx + 1} / ${cards.length} — ${partLabels[card.part] || ''}`;
    els.deckProgressFill.style.width = `${Math.round(((idx + 1) / cards.length) * 100)}%`;

    els.cardUnitBadge.textContent = card.unit;
    els.cardClusterBadge.textContent = card.clusterTitle;
    els.cardSourceBadge.textContent = card.sourceTag || 'Highlighted';

    if (card.isOsce) {
      els.cardSpecialBadge.hidden = false;
      els.cardSpecialBadge.textContent = card.isImp
        ? '🔥 OSPE المطلوب ★ imp'
        : (card.isOfficialOspe ? '🎯 OSPE المطلوب للاختبار' : '📸 OSCE Visual / Equipment');
    } else if (card.isStar) {
      els.cardSpecialBadge.hidden = false;
      els.cardSpecialBadge.textContent = card.isIris ? '⭐ Iris High-Yield / Repeated MCQ' : '⭐ تحديد Females/Males أو خط اليد';
    } else {
      els.cardSpecialBadge.hidden = true;
    }

    if (masteredSet.has(card.id)) {
      els.cardStatusBadge.hidden = false;
      els.cardStatusBadge.textContent = 'متقن ✓';
      els.cardStatusBadge.classList.remove('review');
    } else if (reviewSet.has(card.id)) {
      els.cardStatusBadge.hidden = false;
      els.cardStatusBadge.textContent = 'للمراجعة 🔁';
      els.cardStatusBadge.classList.add('review');
    } else {
      els.cardStatusBadge.hidden = true;
    }

    els.cardIdTag.textContent = `#${card.id}`;
    const isStarred = starredSet.has(card.id);
    els.starBtn.textContent = isStarred ? '★' : '☆';
    els.starBtn.classList.toggle('starred', isStarred);

    els.enQuestion.innerHTML = renderQuestionWithSentences(card.q, card.hl);

    // Real Clinical / Equipment Photo
    if (card.img) {
      els.cardImg.src = card.img;
      els.cardImgCap.textContent = card.imgCap || `صورة من ${card.unit}`;
      els.cardImgWrap.hidden = false;
    } else {
      els.cardImg.removeAttribute('src');
      els.cardImgWrap.hidden = true;
    }

    // 4-Option MCQ List (Full answer shown immediately!)
    if (Array.isArray(card.options) && card.options.length) {
      const letters = ['A', 'B', 'C', 'D'];
      els.mcqOptionsList.hidden = false;
      els.mcqOptionsList.innerHTML = card.options.map((opt, i) => {
        const ltr = letters[i] || String(i + 1);
        const cleanOpt = String(opt).replace(/^[A-D][\.\)\:]\s*/i, '');
        const isRight = (card.correctLetter || '').toUpperCase() === ltr;
        return `
          <div class="mcq-opt ${isRight ? 'is-correct' : ''} dt-sent" data-dt-kind="opt" title="نقرتين لقراءة الخيار">
            <span class="mcq-opt-letter">${ltr}</span>
            <span>${escapeHtml(cleanOpt)}${isRight ? ' ✓' : ''}</span>
          </div>`;
      }).join('');
    } else {
      els.mcqOptionsList.hidden = true;
      els.mcqOptionsList.innerHTML = '';
    }

    // Vocab Chips
    if (Array.isArray(card.vocab) && card.vocab.length) {
      els.vocabStrip.hidden = false;
      els.vocabChips.innerHTML = card.vocab.map(v => `
        <button type="button" class="vocab-chip" data-speak="${escapeHtml(v.w)}" data-ar="${escapeHtml(v.ar)}">
          <span class="vocab-en">${escapeHtml(v.w)}</span>
          <span class="vocab-sep">←</span>
          <span class="vocab-ar">${escapeHtml(v.ar)}</span>
        </button>`).join('');
    } else {
      els.vocabStrip.hidden = true;
    }

    els.arQuestion.textContent = card.q_ar || '';
    els.arQuestionBox.hidden = !state.showAr || !card.q_ar;

    // Answer & Full Explanations (Always visible immediately)
    els.answerLabelText.textContent = card.isSlideSummary ? 'المفاتيح الذهبية للمحاضرة' : (card.isCheatCard ? 'القاعدة السريعة' : 'الإجابة الصحيحة');
    els.enAnswer.textContent = card.a;
    els.arAnswer.textContent = card.a_ar ? ('المعنى بالعربي: ' + card.a_ar) : '';

    if (card.isSlideSummary) {
      els.explainWhyTitle.textContent = 'تفصيص المحاضرة — Females / Males / Highlighted';
      els.explainSpotTitle.textContent = '⭐ إضافات وملاحظات الدكتور بخط اليد';
    } else if (card.isCheatCard) {
      els.explainWhyTitle.textContent = 'المقارنة والتفصيل — Key Contrasts & Numbers';
      els.explainSpotTitle.textContent = '🎯 مصائد الـ MCQ الشائعة';
    } else {
      els.explainWhyTitle.textContent = 'السبب السريري واستبعاد الخيارات الخاطئة — Why Right & Why Wrong';
      els.explainSpotTitle.textContent = '🎯 مفتاح الامتحان و الـ OSCE — Exam Cue & Trap';
    }

    els.explainWhy.innerHTML = renderExplainWithSentences(card.why || '', 'why');
    els.explainSpot.innerHTML = renderExplainWithSentences(card.spot || '', 'spot');

    if (animateEnter) {
      hideDtReader();
      const ms = $('mainStage');
      if (ms) ms.scrollTop = 0;
    }

    els.prevBtn.disabled = idx <= 0;
    els.nextBtn.disabled = idx >= cards.length - 1;
    els.markReviewBtn.classList.toggle('active-mark', reviewSet.has(card.id));
    els.markMasteredBtn.classList.toggle('active-mark', masteredSet.has(card.id));
  }

  function renderOsceAtlas(filterText) {
    const all = window.OSCE_VISUAL_DATA || [];
    const q = (filterText || '').trim().toLowerCase();
    const list = all.filter(it => {
      if (state.osceGroup === 'official_ospe') {
        if (!it.isOfficialOspe) return false;
      } else if (state.osceGroup !== 'all' && it.group !== state.osceGroup) {
        return false;
      }
      if (!q) return true;
      return (it.unit + ' ' + it.title + ' ' + it.title_ar + ' ' + it.diagnosis + ' ' + it.how_to_identify + ' ' + it.treatment_or_use + ' ' + it.osce_pearl).toLowerCase().includes(q);
    });

    if (!list.length) {
      els.osceGrid.innerHTML = '<div class="empty-state"><h3>لا توجد صور مطابقة</h3><p>جرّب كلمة مثل slit lamp أو 90D أو dendritic أو cataract.</p></div>';
      return;
    }

    els.osceGrid.innerHTML = list.map(it => `
      <article class="osce-card">
        <div class="osce-card-top">
          <div class="osce-badge-row">
            <span class="badge badge-unit">${escapeHtml(it.unit)}</span>
            <span class="badge badge-cluster">${escapeHtml(it.category || 'Clinical')}</span>
          </div>
          <button type="button" class="zoom-img-btn" data-zoom-src="${escapeHtml(it.src)}" data-zoom-cap="${escapeHtml(it.title + ' — ' + it.diagnosis)}">🔍 تكبير</button>
        </div>
        <div class="osce-img-box" data-zoom-src="${escapeHtml(it.src)}" data-zoom-cap="${escapeHtml(it.title + ' — ' + it.diagnosis)}">
          <img src="${escapeHtml(it.src)}" alt="${escapeHtml(it.title)}" loading="lazy">
        </div>
        <div class="osce-title-en dt-ref-item" data-speak="${escapeHtml(it.title)}" data-ar="${escapeHtml(it.title_ar)}">${escapeHtml(it.title)}</div>
        <div class="osce-title-ar">${escapeHtml(it.title_ar)}</div>
        <div class="osce-field dt-ref-item" data-speak="${escapeHtml(it.diagnosis)}" data-ar="${escapeHtml(it.title_ar)}"><strong>Diagnosis / Device:</strong> ${escapeHtml(it.diagnosis)}</div>
        <div class="osce-field dt-ref-item" data-speak="${escapeHtml(it.how_to_identify)}" data-ar="${escapeHtml(it.title_ar)}"><strong>How to Identify:</strong> ${escapeHtml(it.how_to_identify)}</div>
        <div class="osce-field dt-ref-item" data-speak="${escapeHtml(it.treatment_or_use)}" data-ar="${escapeHtml(it.title_ar)}"><strong>Treatment / Clinical Use:</strong> ${escapeHtml(it.treatment_or_use)}</div>
        ${it.osce_pearl ? `<div class="osce-field osce-pearl dt-ref-item" data-speak="${escapeHtml(it.osce_pearl)}" data-ar="${escapeHtml(it.title_ar)}"><strong>OSCE Pearl:</strong> ${escapeHtml(it.osce_pearl)}</div>` : ''}
      </article>`).join('');
  }

  function tagBadgeClass(t) {
    const l = String(t || '').toLowerCase();
    if (l.includes('female') || l.includes('★') || l.includes('star')) return 'src-fem';
    if (l.includes('male')) return 'src-male';
    if (l.includes('hand') || l.includes('extra') || l.includes('highlight')) return 'src-hand';
    return 'src-core';
  }

  function sourceLinksForPoint(lectureId, sectionIndex, pointIndex) {
    const map = window.MORNING_SOURCE_MAP || {};
    const entry = map[`${lectureId}:${sectionIndex}:${pointIndex}`];
    if (!entry) return '<div class="mp-source-status">لم تُثبت إحالة دقيقة لهذه النقطة بعد.</div>';
    if (entry.status === 'unmatched') return '<div class="mp-source-status">لم يُعثر على صفحة دقيقة لهذه النقطة في ملفات المحاضرات المتاحة؛ لا توجد إحالة موثّقة.</div>';
    if (!Array.isArray(entry.sources) || !entry.sources.length) {
      return entry.status === 'contradiction'
        ? '<div class="mp-source-status">مصادر هذه النقطة متعارضة؛ راجعها يدويًا قبل اعتماد الإحالة.</div>'
        : '<div class="mp-source-status">لم تُثبت إحالة دقيقة لهذه النقطة بعد.</div>';
    }
    const validSources = entry.sources.filter(source =>
      source && /^\.\.\/assets\/morning-sources\/[A-Za-z0-9_./-]+\.jpg$/.test(String(source.href || '')) &&
      Number.isInteger(source.page) && source.page > 0
    );
    const links = validSources.map(source => `<a class="mp-source-link" href="${escapeHtml(source.href)}" target="_blank" rel="noopener">${escapeHtml(source.label || 'Source')} · p.${escapeHtml(source.page)} ↗</a>`).join('');
    if (!links) return '<div class="mp-source-status">لم تُثبت إحالة محلية صالحة لهذه النقطة بعد.</div>';
    const status = entry.status === 'partial'
      ? '<span class="mp-source-status">إحالة جزئية: الصفحة تدعم جزءًا من النقطة فقط.</span>'
      : entry.status === 'contradiction'
        ? '<span class="mp-source-status">مصادر هذه النقطة متعارضة؛ راجع الإحالات قبل اعتمادها.</span>'
        : '';
    return `<div class="mp-source-list">${links}${status}</div>`;
  }

  function renderMainPoints(filterText) {
    const list = window.LECTURES_MAIN_POINTS || [];
    const q = (filterText || '').trim().toLowerCase();
    const filtered = q ? list.filter(lec => {
      const hay = [
        lec.id, lec.title, lec.title_ar,
        ...(lec.extras || []).map(x => x.note + ' ' + x.ar),
        ...(lec.sections || []).flatMap(s => [s.heading, s.heading_ar, ...(s.points || []).map(p => p.en + ' ' + p.ar)])
      ].join(' ').toLowerCase();
      return hay.includes(q);
    }) : list;

    els.mainpointsJumpBar.innerHTML = filtered.map((lec, i) => `
      <button type="button" class="mp-jump-chip ${i === 0 ? 'active' : ''}" data-mp-target="mp-${escapeHtml(lec.id)}">${escapeHtml(lec.id)}</button>
    `).join('');

    if (!filtered.length) {
      els.mainpointsContainer.innerHTML = '<div class="empty-state"><h3>لا توجد محاضرة مطابقة</h3></div>';
      return;
    }

    els.mainpointsContainer.innerHTML = filtered.map(lec => `
      <article class="mp-card" id="mp-${escapeHtml(lec.id)}">
        <div class="mp-card-head">
          <div class="mp-title-block">
            <span class="mp-num-badge">${escapeHtml(lec.id)}</span>
            <div>
              <div class="mp-title-en">${escapeHtml(lec.title)}</div>
              <div class="mp-title-ar">${escapeHtml(lec.title_ar)}</div>
            </div>
          </div>
          <div class="mp-head-actions">
            <button type="button" class="mp-audio-btn" data-mp-speak="${escapeHtml(lec.id)}">🔊 استمع للزبدة</button>
            <button type="button" class="mp-open-btn" data-mp-unit="${escapeHtml(lec.id)}">أسئلة ${escapeHtml(lec.id)} 🎯</button>
          </div>
        </div>

        ${(lec.extras && lec.extras.length) ? `
          <div class="mp-stars-box">
            <div class="mp-stars-head">⭐ إضافات ونجوم وملاحظات الدكتور بخط اليد (Females / Males)</div>
            ${lec.extras.map(ex => `
              <div class="mp-star-item dt-ref-item" data-speak="${escapeHtml(ex.note)}" data-ar="${escapeHtml(ex.ar || '')}">
                <div class="mp-star-en"><span class="src-tag ${tagBadgeClass(ex.version)}">${escapeHtml(ex.version || 'Extra')} ${ex.page ? 'p.' + escapeHtml(ex.page) : ''}</span> ${escapeHtml(ex.note)}</div>
                ${ex.ar ? `<div class="mp-star-ar">${escapeHtml(ex.ar)}</div>` : ''}
              </div>`).join('')}
          </div>` : ''}

        <div class="mp-points-grid">
          ${(lec.sections || []).map((sec, sectionIndex) => `
            <div class="mp-sec-card">
              <div class="mp-sec-head">
                <span dir="ltr">${escapeHtml(sec.heading)}</span>
                <span>${escapeHtml(sec.heading_ar || '')}</span>
              </div>
              ${(sec.points || []).map((pt, pointIndex) => `
                <div class="mp-pt-row dt-ref-item" data-speak="${escapeHtml(pt.en)}" data-ar="${escapeHtml(pt.ar || '')}">
                  <div class="mp-pt-en"><span class="src-tag ${tagBadgeClass(pt.tag)}">${escapeHtml(pt.tag || 'Core')}</span>${escapeHtml(pt.en)}</div>
                  ${pt.ar ? `<div class="mp-pt-ar">${escapeHtml(pt.ar)}</div>` : ''}
                  ${sourceLinksForPoint(lec.id, sectionIndex, pointIndex)}
                </div>`).join('')}
            </div>`).join('')}
        </div>

        ${(lec.images && lec.images.length) ? `
          <div class="mp-img-strip">
            ${lec.images.map(im => `
              <div class="mp-thumb" data-zoom-src="${escapeHtml(im.src)}" data-zoom-cap="${escapeHtml(im.title + ' — ' + im.diagnosis)}">
                <img src="${escapeHtml(im.src)}" alt="${escapeHtml(im.title)}" loading="lazy">
                <div class="mp-thumb-cap">${escapeHtml(im.title)}</div>
              </div>`).join('')}
          </div>` : ''}
      </article>`).join('');
  }

  function speakLectureSummary(lecId, btnEl) {
    const wasSpeaking = btnEl.classList.contains('speaking');
    stopSpeech();
    if (wasSpeaking) return;
    const seg = AUDIO_MANIFEST[`mp_${lecId}`];
    btnEl.classList.add('speaking');
    btnEl.textContent = '⏹ إيقاف الصوت';
    const mySeq = ++audioPlaySeq;
    const done = () => {
      if (mySeq === audioPlaySeq) {
        btnEl.classList.remove('speaking');
        btnEl.textContent = '🔊 استمع للزبدة';
      }
    };
    if (seg) playAudioRange(seg[0], seg[1], seg[2], mySeq, null, done);
    else done();
  }

  function renderConfusables(filterText) {
    const list = (window.OPHTH_CHEATSHEET && window.OPHTH_CHEATSHEET.confusables) || [];
    const q = (filterText || '').trim().toLowerCase();
    const filtered = q ? list.filter(x => (x.unit + ' ' + x.a + ' ' + x.b + ' ' + x.diff_en + ' ' + x.diff_ar + ' ' + x.trap).toLowerCase().includes(q)) : list;
    els.confusablesGrid.innerHTML = filtered.map(it => `
      <article class="conf-card">
        <div class="conf-title">
          <span>${escapeHtml(it.a)} vs ${escapeHtml(it.b)}</span>
          <span class="badge badge-unit">${escapeHtml(it.unit)}</span>
        </div>
        <div class="conf-diff-en dt-ref-item" data-speak="${escapeHtml(it.a + ' versus ' + it.b + '. ' + it.diff_en)}" data-ar="${escapeHtml(it.diff_ar)}">${escapeHtml(it.diff_en)}</div>
        <div class="conf-diff-ar">${escapeHtml(it.diff_ar)}</div>
        ${it.trap ? `<div class="conf-tip dt-ref-item" data-speak="${escapeHtml(it.trap)}" data-ar="${escapeHtml(it.diff_ar)}"><strong>MCQ Trap:</strong> ${escapeHtml(it.trap)}</div>` : ''}
      </article>`).join('');
  }

  function renderCheatSheet() {
    const cs = window.OPHTH_CHEATSHEET || { numbers: [], comparisons: [], tricks: [] };
    if (els.tricksGrid && Array.isArray(cs.tricks)) {
      els.tricksGrid.innerHTML = cs.tricks.map(t => `
        <div class="num-card dt-ref-item" data-speak="${escapeHtml(t.speak || t.title)}" data-ar="${escapeHtml(t.body)}">
          <div class="num-big">⚡ #${escapeHtml(t.num)}</div>
          <div class="num-key" dir="ltr">${escapeHtml(t.title)}</div>
          <div class="num-ar">${escapeHtml(t.body)}</div>
        </div>`).join('');
    }
    els.comparisonsGrid.innerHTML = (cs.comparisons || []).map(tb => `
      <div class="comp-card">
        <h4>${escapeHtml(tb.title)}</h4>
        <table class="comp-table">
          <thead><tr>${tb.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
          <tbody>
            ${tb.rows.map(row => `<tr class="dt-ref-item" data-speak="${escapeHtml(row.join('. '))}" data-ar="${escapeHtml(tb.title)}">${row.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>`).join('');

    els.numbersGrid.innerHTML = (cs.numbers || []).map(n => `
      <div class="num-card dt-ref-item" data-speak="${escapeHtml(n.num + '. ' + n.label_en)}" data-ar="${escapeHtml(n.label_ar)}">
        <div class="num-big">${escapeHtml(n.num)} <span style="font-size:11px;color:var(--ink-muted)">(${escapeHtml(n.unit)})</span></div>
        <div class="num-key">${escapeHtml(n.label_en)}</div>
        <div class="num-ar">${escapeHtml(n.label_ar)}</div>
      </div>`).join('');
  }

  function syncUiControls() {
    document.body.setAttribute('data-theme', state.theme);
    els.themeToggle.textContent = state.theme === 'morning' ? '🌙' : '☀️';
    document.body.setAttribute('data-font', FONT_LEVELS[state.fontIdx] || 'md');
    document.body.setAttribute('data-subject', state.activeSubject);
    els.speedBtn.textContent = SPEED_LEVELS[state.speedIdx].label;
    els.toggleArBtn.classList.toggle('active', state.showAr);
    els.toggleArBtn.textContent = state.showAr ? 'ترجمة ✓' : 'ترجمة ✕';

    els.brandSub.textContent = `Ophthalmology • ${ALL_CARDS.length} بطاقة + ${(window.OSCE_VISUAL_DATA || []).length} صورة OSCE`;

    const effectiveView = state.activeView;
    document.querySelectorAll('.mode-tab').forEach(btn => {
      const active = btn.dataset.view === effectiveView;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    ['flashcards', 'osce', 'mainpoints', 'confusables', 'cheatsheet'].forEach(v => {
      const panel = $('view-' + v);
      if (panel) panel.hidden = effectiveView !== v;
    });

    els.subFilterPills.querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.filter === state.subFilter));
    els.osceFilterBar.querySelectorAll('.osce-chip').forEach(c => c.classList.toggle('active', c.dataset.osceGroup === state.osceGroup));
    els.searchInput.value = state.searchQuery || '';
    els.searchClear.hidden = !(state.searchQuery || '').length;
  }

  function renderAll(animateEnter) {
    syncUiControls();
    renderGlobalProgress();
    renderSidebar();
    renderCardOnly(!!animateEnter);
  }

  function goRelative(delta) {
    stopSpeech();
    const cards = getActiveCards();
    if (!cards.length) return;
    const idx = getCurrentIndex(cards);
    const nextIdx = Math.max(0, Math.min(idx + delta, cards.length - 1));
    if (nextIdx !== idx) {
      setCurrentPosition(cards, nextIdx);
      renderAll(true);
      triggerAutoReadForCurrentCard();
    }
  }

  function closeSidebarMobile() {
    els.sidebar.classList.remove('open');
    els.sidebarBackdrop.hidden = true;
  }

  // ---------- SMOOTH HORIZONTAL SWIPE GESTURE ----------
  const SWIPE_THRESHOLD = 66;
  let dragActive = false, gestureLock = null, startX = 0, startY = 0, lastDx = 0, justSwiped = false;

  function isInteractiveTarget(t) { return !!(t && t.closest('button, a, input, .vocab-chip, .card-diagram-img')); }

  function beginDrag(x, y, target) {
    if (isAnimatingSwipe || isInteractiveTarget(target)) return false;
    dragActive = true; gestureLock = null; startX = x; startY = y; lastDx = 0;
    return true;
  }

  function moveDrag(x, y, e) {
    if (!dragActive || isAnimatingSwipe) return;
    const dx = x - startX, dy = y - startY;
    if (!gestureLock) {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        gestureLock = 'swipe';
        els.flashcard.classList.add('dragging');
      } else {
        gestureLock = 'scroll';
        dragActive = false;
        return;
      }
    }
    if (gestureLock === 'swipe') {
      if (e && e.cancelable) e.preventDefault();
      lastDx = dx;
      const rot = Math.max(-10, Math.min(10, dx * 0.032));
      els.flashcard.style.transform = `translate3d(${dx}px, 0, 0) rotate(${rot}deg)`;
      const prog = Math.min(1, Math.abs(dx) / SWIPE_THRESHOLD);
      if (dx > 16) {
        els.flashcard.classList.add('swiping-right'); els.flashcard.classList.remove('swiping-left');
        els.stampRight.style.opacity = String(prog); els.stampLeft.style.opacity = '0';
      } else if (dx < -16) {
        els.flashcard.classList.add('swiping-left'); els.flashcard.classList.remove('swiping-right');
        els.stampLeft.style.opacity = String(prog); els.stampRight.style.opacity = '0';
      } else {
        els.flashcard.classList.remove('swiping-right', 'swiping-left');
        els.stampRight.style.opacity = '0'; els.stampLeft.style.opacity = '0';
      }
    }
  }

  function endDrag() {
    if (!dragActive) return;
    dragActive = false;
    const wasSwipe = gestureLock === 'swipe';
    gestureLock = null;
    if (!wasSwipe) return;
    justSwiped = true;
    setTimeout(() => { justSwiped = false; }, 120);
    if (lastDx >= SWIPE_THRESHOLD) commitCardDecision('mastered');
    else if (lastDx <= -SWIPE_THRESHOLD) commitCardDecision('review');
    else resetCardVisualTransform();
  }

  els.flashcard.addEventListener('touchstart', e => { if (e.touches.length === 1) beginDrag(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true });
  els.flashcard.addEventListener('touchmove', e => { if (dragActive && e.touches.length === 1) moveDrag(e.touches[0].clientX, e.touches[0].clientY, e); }, { passive: false });

  // Double-tap sentence reader on flashcard
  let lastTapTime = 0, lastTapX = 0, lastTapY = 0, lastDtFireTime = 0;

  function handleDoubleTapTarget(target) {
    const now = Date.now();
    if (now - lastDtFireTime < 220) return;
    const cards = getActiveCards();
    if (!cards.length) return;
    const card = cards[getCurrentIndex(cards)];
    if (!target || target.closest('button, a, input, img')) return;

    const hlEl = target.closest('.hl-trigger, .hl-neg, .hl-term');
    if (hlEl) {
      lastDtFireTime = now;
      const en = hlEl.textContent.trim();
      speakAndShowDoubleTap(en, resolveArabicForDoubleTap(en, 'hl', card, ''), 'hl', card, hlEl);
      return;
    }
    const ansEl = target.closest('#enAnswer');
    if (ansEl) {
      lastDtFireTime = now;
      speakAndShowDoubleTap(card.a, resolveArabicForDoubleTap(card.a, 'a', card, ''), 'a', card, ansEl);
      return;
    }
    const sentEl = target.closest('.dt-sent');
    if (sentEl) {
      lastDtFireTime = now;
      const kind = sentEl.dataset.dtKind || 'why';
      const en = sentEl.textContent.trim();
      speakAndShowDoubleTap(en, resolveArabicForDoubleTap(en, kind, card, sentEl.dataset.dtAr || ''), kind, card, sentEl);
    }
  }

  els.flashcard.addEventListener('touchend', e => {
    const wasDrag = gestureLock === 'swipe' || Math.abs(lastDx) > 10;
    endDrag();
    if (wasDrag || isAnimatingSwipe || !e.changedTouches || !e.changedTouches.length) { lastTapTime = 0; return; }
    const t = e.changedTouches[0], now = Date.now();
    if (now - lastTapTime <= 360 && Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY) < 32) {
      lastTapTime = 0;
      if (e.cancelable) e.preventDefault();
      handleDoubleTapTarget(e.target);
    } else {
      lastTapTime = now; lastTapX = t.clientX; lastTapY = t.clientY;
    }
  }, { passive: false });
  els.flashcard.addEventListener('touchcancel', endDrag, { passive: true });
  els.flashcard.addEventListener('dblclick', e => { if (!justSwiped && !isAnimatingSwipe) handleDoubleTapTarget(e.target); });
  els.flashcard.addEventListener('mousedown', e => { if (e.button === 0) beginDrag(e.clientX, e.clientY, e.target); });
  window.addEventListener('mousemove', e => { if (dragActive) moveDrag(e.clientX, e.clientY, e); });
  window.addEventListener('mouseup', endDrag);

  function attachRefDoubleTap(container) {
    if (!container) return;
    let tTime = 0, tX = 0, tY = 0;
    const fire = target => {
      if (!target || target.closest('button, input, a, img')) return;
      const el = target.closest('.dt-ref-item');
      if (!el) return;
      const en = el.dataset.speak || el.textContent.trim();
      const ar = el.dataset.ar || resolveArabicForDoubleTap(en, 'why', null, '');
      speakAndShowDoubleTap(en, ar, 'why', null, el);
    };
    container.addEventListener('dblclick', e => fire(e.target));
    container.addEventListener('touchend', e => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const t = e.changedTouches[0], now = Date.now();
      if (now - tTime <= 360 && Math.hypot(t.clientX - tX, t.clientY - tY) < 32) {
        tTime = 0;
        if (e.cancelable) e.preventDefault();
        fire(e.target);
      } else { tTime = now; tX = t.clientX; tY = t.clientY; }
    }, { passive: false });
  }

  // ---------- EVENT LISTENERS ----------
  document.querySelectorAll('.mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      if (autoPlayActive) stopAutoPlay();
      stopSpeech();
      state.activeSubject = 'ophth';
      state.activeView = btn.dataset.view;
      saveState();
      syncUiControls();
    });
  });

  function handleDeckClick(e) {
    const item = e.target.closest('.deck-item');
    if (!item) return;
    stopSpeech();
    state.searchQuery = '';
    state.activeDeck = item.dataset.deck;
    state.activeView = 'flashcards';
    saveState();
    renderAll(true);
    closeSidebarMobile();
    triggerAutoReadForCurrentCard();
  }
  els.smartDeckList.addEventListener('click', handleDeckClick);
  els.clusterDeckList.addEventListener('click', handleDeckClick);

  els.sidebarToggle.addEventListener('click', () => {
    const open = els.sidebar.classList.toggle('open');
    els.sidebarBackdrop.hidden = !open;
  });
  els.sidebarBackdrop.addEventListener('click', closeSidebarMobile);

  els.searchInput.addEventListener('input', () => {
    if (autoPlayActive) stopAutoPlay();
    state.searchQuery = els.searchInput.value;
    state.activeView = 'flashcards';
    saveState();
    renderAll(false);
  });
  els.searchClear.addEventListener('click', () => {
    state.searchQuery = '';
    saveState();
    renderAll(false);
  });

  els.subFilterPills.addEventListener('click', e => {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    stopSpeech();
    state.subFilter = pill.dataset.filter;
    saveState();
    renderAll(true);
    triggerAutoReadForCurrentCard();
  });

  els.resetFilterBtn.addEventListener('click', () => {
    state.subFilter = 'all';
    state.searchQuery = '';
    if (state.activeDeck === 'smart_review') state.activeDeck = 'smart_all';
    saveState();
    renderAll(true);
  });

  // Image Zoom Handlers
  els.cardImg.addEventListener('click', () => openImageModal(els.cardImg.src, els.cardImgCap.textContent));
  els.zoomCardImgBtn.addEventListener('click', () => openImageModal(els.cardImg.src, els.cardImgCap.textContent));
  els.imgModalClose.addEventListener('click', closeImageModal);
  els.imgModal.addEventListener('click', e => { if (e.target === els.imgModal) closeImageModal(); });

  document.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom-src]');
    if (z) {
      e.stopPropagation();
      openImageModal(z.dataset.zoomSrc, z.dataset.zoomCap || '');
    }
  });

  // Voice & Audio Controls
  els.speakQBtn.addEventListener('click', () => {
    if (els.speakQBtn.classList.contains('speaking')) { stopSpeech(); return; }
    const cards = getActiveCards();
    if (cards.length) playCardSequenced(cards[getCurrentIndex(cards)], 'question', false);
  });
  els.speakABtn.addEventListener('click', () => {
    if (els.speakABtn.classList.contains('speaking')) { stopSpeech(); return; }
    const cards = getActiveCards();
    if (cards.length) playCardSequenced(cards[getCurrentIndex(cards)], 'answer', true);
  });
  els.speakWhyBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (els.speakWhyBtn.classList.contains('speaking')) { stopSpeech(); return; }
    const cards = getActiveCards();
    if (cards.length) playCardSequenced(cards[getCurrentIndex(cards)], 'why', false);
  });
  els.speakSpotBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (els.speakSpotBtn.classList.contains('speaking')) { stopSpeech(); return; }
    const cards = getActiveCards();
    if (cards.length) playCardSequenced(cards[getCurrentIndex(cards)], 'spot', true);
  });
  els.nowReadingStopBtn.addEventListener('click', () => { if (autoPlayActive) stopAutoPlay(); else stopSpeech(); });
  els.nowReadingSteps.addEventListener('click', e => {
    const step = e.target.closest('.nr-step');
    if (!step) return;
    const cards = getActiveCards();
    if (cards.length) playCardSequenced(cards[getCurrentIndex(cards)], step.dataset.nrStage, false);
  });

  els.speedBtn.addEventListener('click', () => {
    state.speedIdx = (state.speedIdx + 1) % SPEED_LEVELS.length;
    applyAudioRate(aiAudio);
    saveState();
    syncUiControls();
  });

  els.autoPlayBtn.addEventListener('click', () => { if (autoPlayActive) stopAutoPlay(); else startAutoPlay(); });
  els.autoReadStopBtn.addEventListener('click', stopAutoPlay);

  els.vocabChips.addEventListener('click', e => {
    const chip = e.target.closest('.vocab-chip');
    if (!chip) return;
    e.stopPropagation();
    const cards = getActiveCards();
    const card = cards.length ? cards[getCurrentIndex(cards)] : null;
    speakAndShowDoubleTap(chip.dataset.speak, chip.dataset.ar || resolveArabicForDoubleTap(chip.dataset.speak, 'hl', card, ''), 'hl', card, chip);
  });

  els.dtReplayBtn.addEventListener('click', () => {
    if (!lastDtPayload) return;
    if (lastDtPayload.kind === 'a' && lastDtPayload.card && AUDIO_MANIFEST[`a_${lastDtPayload.card.id}`]) {
      playCardSequenced(lastDtPayload.card, 'answer', true);
    } else {
      speakShortWord(lastDtPayload.spokenEn);
    }
  });
  els.dtCloseBtn.addEventListener('click', () => { stopSpeech(); hideDtReader(); });

  // OSCE Filters & Search
  els.osceFilterBar.addEventListener('click', e => {
    const ch = e.target.closest('.osce-chip');
    if (!ch) return;
    state.osceGroup = ch.dataset.osceGroup;
    saveState();
    syncUiControls();
    renderOsceAtlas(els.osceSearch.value);
  });
  els.osceSearch.addEventListener('input', () => renderOsceAtlas(els.osceSearch.value));

  // Main Points Controls
  els.mainpointsSearch.addEventListener('input', () => renderMainPoints(els.mainpointsSearch.value));
  els.mainpointsJumpBar.addEventListener('click', e => {
    const ch = e.target.closest('.mp-jump-chip');
    if (!ch) return;
    els.mainpointsJumpBar.querySelectorAll('.mp-jump-chip').forEach(c => c.classList.remove('active'));
    ch.classList.add('active');
    const el = $(ch.dataset.mpTarget);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  els.mainpointsContainer.addEventListener('click', e => {
    const sp = e.target.closest('.mp-audio-btn');
    if (sp) { e.stopPropagation(); speakLectureSummary(sp.dataset.mpSpeak, sp); return; }
    const op = e.target.closest('.mp-open-btn');
    if (op) {
      e.stopPropagation();
      const unitId = op.dataset.mpUnit;
      const firstIdx = ALL_CARDS.findIndex(c => c.unit === unitId && c.part === 'mcq');
      if (firstIdx !== -1) {
        state.activeDeck = 'smart_all';
        state.subFilter = 'all';
        state.searchQuery = '';
        state.activeView = 'flashcards';
        state.positions['smart_all'] = { cardId: ALL_CARDS[firstIdx].id, idx: firstIdx };
        saveState();
        renderAll(true);
      }
    }
  });

  els.confusableSearch.addEventListener('input', () => renderConfusables(els.confusableSearch.value));

  attachRefDoubleTap(els.osceGrid);
  attachRefDoubleTap(els.mainpointsContainer);
  attachRefDoubleTap(els.confusablesGrid);
  attachRefDoubleTap(els.numbersGrid);
  attachRefDoubleTap(els.comparisonsGrid);

  els.toggleArBtn.addEventListener('click', () => {
    state.showAr = !state.showAr;
    saveState();
    syncUiControls();
    renderCardOnly(false);
  });
  els.themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'morning' ? 'dawn' : 'morning';
    saveState();
    syncUiControls();
  });
  els.fontDown.addEventListener('click', () => { state.fontIdx = Math.max(0, state.fontIdx - 1); saveState(); syncUiControls(); });
  els.fontUp.addEventListener('click', () => { state.fontIdx = Math.min(FONT_LEVELS.length - 1, state.fontIdx + 1); saveState(); syncUiControls(); });

  els.starBtn.addEventListener('click', e => {
    e.stopPropagation();
    const cards = getActiveCards();
    if (!cards.length) return;
    const card = cards[getCurrentIndex(cards)];
    if (starredSet.has(card.id)) starredSet.delete(card.id); else starredSet.add(card.id);
    saveState();
    renderAll(false);
  });

  els.markReviewBtn.addEventListener('click', () => commitCardDecision('review'));
  els.markMasteredBtn.addEventListener('click', () => commitCardDecision('mastered'));
  els.undoBtn.addEventListener('click', performUndo);
  els.prevBtn.addEventListener('click', () => goRelative(-1));
  els.nextBtn.addEventListener('click', () => goRelative(1));

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !els.imgModal.hidden) { closeImageModal(); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (state.activeSubject !== 'ophth' || state.activeView !== 'flashcards') return;
    if (e.key === 'ArrowRight') commitCardDecision('mastered');
    else if (e.key === 'ArrowLeft') commitCardDecision('review');
    else if (e.key.toLowerCase() === 'r') els.speakQBtn.click();
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); performUndo(); }
  });

  // Initial Render
  renderOsceAtlas('');
  renderMainPoints('');
  renderConfusables('');
  renderCheatSheet();
  renderAll(false);
})();
