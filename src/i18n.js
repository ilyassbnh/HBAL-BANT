// Lightweight i18n for Hbal o Bant: Moroccan Darija (Arabic), French, English

const STORAGE_KEY = "hbal_bant_lang";

export const TRANSLATIONS = {
  ar: {
    dir: "rtl",
    htmlLang: "ary",
    pageTitle: "حبال و بنط — 2V2 & 1V1",
    brandMark: "حب",
    brandTitle: "حبال و بنط",
    navPlay: "لعب",
    navCalc: "حساب",
    navRules: "؟",
    soundOn: "صوت",
    soundOff: "ساكت",
    historyBtn: "تاريخ",
    barakaBtn: "بركة",
    lobbyTitle: "حبال و بنط",
    lobbySub: "لعبة مغربية 2v2 أولا 1v1 · 40 ورقة · روندا، ترينغا، ضربة، حبل، قاعة والبنكة تال 41.",
    yourName: "سميتك",
    namePlaceholder: "مثلا: أمين",
    formatLabel: "النوع",
    offlineTitle: "أوفلاين",
    offlineSub: "لعب بوحدك مع البوتات",
    solo2v2: "لعب بوحدك مع البوتات (2V2)",
    solo1v1: "لعب بوحدك ضد بوت (1V1)",
    onlineTitle: "أونلاين",
    onlineSub: "مع صحابك فين ما كانو",
    createTable: "حل طبلة",
    roomNamePlaceholder: "سمية البيت (اختياري)",
    createRoomBtn: "صاوب بيت",
    joinTable: "دخل لطبلة",
    roomCodePlaceholder: "كود البيت",
    joinBtn: "دخل",
    roomLabel: "البيت",
    onlinePill: "أونلاين",
    localPill: "محلي",
    playersCount: "{count} / {max} لاعبين",
    copyLink: "نسخ الرابط",
    linkCopied: "الرابط تنسخ! صيفطو لصحابك",
    roomCodeMsg: "كود البيت: {code}",
    renameBtn: "بدل",
    waitSub1v1: "طرح 1v1. برك على بلاصة خاوية باش تبدل بلاصتك.",
    waitSub2v2: "قرعة ديال 12 كتحدد الفريق والوزاع ملي كيبدا الطرح. إلا كنتو 3 صحاب، تقدرو تزيدو بوت ف البلاصة 4.",
    teamUs: "حنا",
    teamThem: "هوما",
    playerN: "لاعب {n}",
    seatN: "بلاصة {n}",
    botRemove: "بوت · برك باش تحيدو",
    youTag: "(نتا)",
    hostTag: "صاحب البيت",
    botTag: "بوت",
    readyTag: "واجد",
    openSeat: "بلاصة خاوية",
    clickToSit: "برك باش تجلس هنا",
    addBotBtn: "+ زيد بوت",
    fillBots3v1: "زيد بوت (3 صحاب + 1 بوت)",
    fillBots: "عمر بالبوتات",
    waitingMore: "باقي {n} لاعبين...",
    start1v1: "بدا الطرح 1V1",
    start2v2: "بدا الطرح 2V2",
    waitingPlayers: "تسنى لاعبين...",
    defaultYou: "نتا",
    defaultHost: "لاعب 1",
    defaultPlayer: "لاعب",
    tar7L9a3a: "طرح القاعة",
    yourTurn: "دورك",
    roundOf: "جولة {r} من {t}",
    cardsDealer: "{c} وراق · الوزاع: {dealer}",
    derbaShort: "ضربة {rank}",
    hbelShort: "حبل {rank}",
    limitTag: "حد ({n})",
    sghirShort: "صغير",
    kbirShort: "كبير",
    defa3Sghir: "دفعة صغير",
    defa3Kbir: "دفعة كبير",
    bountUnit: "بنط",
    hbelUnit: "حبل",
    skipBtn: "فوت",
    dealN: "توزيعة {n}",
    winUs: "حنا ربحنا الطرح!",
    winThem: "هوما ربحو الطرح!",
    winSingle: "{name} ربح الطرح!",
    newMatch: "طرح جديد",
    waitNewMatch: "تسنى صاحب البيت يبدا طرح جديد...",
    historyTitle: "تاريخ البنكة والجولات",
    closeBtn: "سد",
    emptyHistory: "ما كاين والو دابا",
    rulesTitle: "قوانين حبال و بنط",
    rulesGotIt: "فهمت",
    rulesHtml: `
      <li><strong>الجلسة (2v2 أولا 1v1):</strong> ف 2v2 صاحبك كيجلس قدامك (حنا ضد هوما). ف 1v1 كتلعب راس براس. قرعة ديال 12 كتحدد شكون يوزع الأول والفرق، والوزاع ديما كيلعب الأخير.</li>
      <li><strong>التوزيع:</strong> 40 ورقة (1–7، 10، 11، 12). الطبلة كتبدا خاوية: ف <strong>2v2</strong> 3 جولات وف <strong>1v1</strong> 5 جولات.</li>
      <li><strong>الماكلة:</strong> لعب نفس الرقم باش تاكل الورقة وكل ما تابعها تصاعديا (7 → 10 → 11 → 12). الوزاع كيعطي ماكلتو لصاحبو.</li>
      <li><strong>ضربة / حبل / 2 حبال:</strong> ورقة تحطات ← لي ضربها = <strong>ضربة (+1 بنط)</strong> ← الورقة الثالثة = <strong>حبل (+1 حبل)</strong> ← الورقة الرابعة = <strong>2 حبال (+2 حبل)</strong>. لي تضرب كيخسر الوراق والبنط، غير الأخير لي كيخلص!</li>
      <li><strong>ميسا:</strong> خوي الطبلة كاملة = <strong>+1 بنط</strong> (من غير الورقة الأخيرة ف طرح القاعة).</li>
      <li><strong>روندا و ترينغا:</strong> جوج بحال بحال = <strong>روندا (+1 بنط)</strong>؛ جوج روندات أولا 4 = <strong>دوبل روندا (+2 بنط)</strong>؛ 3 = <strong>ترينغا (+1 حبل)</strong>. <em>ف أول جولة ف الطرح ما كيتحسبوش.</em> إلا كانت ترينغا كتخلص ف البلاصة؛ روندا كتسنى تال آخر جولة (ف التعادل لي دار ضربة كيدي كلشي).</li>
      <li><strong>طرح القاعة (آخر ورقة):</strong> الوزاع كلا ب 12 = <strong>+1 حبل</strong>؛ كلا ب 1 = <strong>الخصم +1 حبل</strong>؛ ما كلاش = <strong>الخصم +1 حبل</strong> وآخر واحد كلا كيدي لي بقى ف الطبلة.</li>
      <li><strong>حساب الماكلة:</strong> كل ورقة فوق 20 كتعطي <strong>+1 بنط</strong>.</li>
      <li><strong>البنكة والربح:</strong> 5 بنط = 1 حبل · 4 حبل = دفعة صغير (20) · 4 حبل + 1 بنط = دفعة كبير (21). لي جمعهم بجوج (41) كيربح! ملي كيبقاو ≤ 3 بنط، روندا وترينغا وميسا كيتحبسو.</li>
    `,
    // Callouts
    callout2Hbel: "2 حبال!",
    callout2HbelSub: "{actor} · +2 حبل",
    calloutHbel: "حبل!",
    calloutHbelSub: "{actor} · +1 حبل",
    calloutQaa12: "قاعة ب 12!",
    calloutQaa1: "قاعة ب 1!",
    calloutNoQaa: "ما كايناش قاعة!",
    calloutOppHbel: "الخصم +1 حبل",
    calloutDerbaMissa: "ضربة + ميسا!",
    calloutDerbaMissaSub: "{actor} · +2 بنط",
    calloutDerba: "ضربة!",
    calloutDerbaSub: "{actor} · +1 بنط",
    calloutMissa: "ميسا!",
    calloutMissaSub: "{actor} خوى الطبلة · +1 بنط",
    calloutLastEat: "آخر ماكلة!",
    calloutLastEatSub: "{actor} جمع {n} وراق",
    // Bonuses & Qaa
    bonusRonda: "روندا",
    bonusDoubleRonda: "دوبل روندا",
    bonusTringa: "ترينغا",
    qaa12: "قاعة ب 12",
    qaa1: "قاعة ب 1",
    noQaa: "ما كايناش قاعة",
    // Network
    errPeer: "مشكل ف الأنترنت (PeerJS). عاود الصفحة وجرب مرة أخرى.",
    statusCreating: "كيصاوب البيت {code}...",
    statusReady: "البيت {code} واجد",
    statusLocalReady: "البيت المحلي {code} واجد",
    errCode: "دخل كود البيت صحيح.",
    errNeedPlayers: "خصك {n} لاعبين باش تبدا الطرح.",
    errStarted: "الطرح بدا ديجا.",
    errFull: "البيت عامر ({n}/{n} لاعبين).",
    // Calculator
    calcTitle: "حساب يدوي",
    calcUndo: "رجع",
    calcReset: "عاود",
    calcDiff: "الفرق",
    calcLeading: "{name} رابح",
    calcTied: "معادلين",
    calcWonBanner: "{name} جمعو 2 دفعات ف البنكة وربحو!",
    calcLimitBanner: "الحد خدام ل {list} — روندا، ميسا وترينغا محبوسين",
    calcLeft: "باقي {n}",
    calcWinnerTag: "رابح",
    calcBatches: "{n}/2 دفعات",
    calcMaklaPrompt: "دخل عدد الماكلة (1 - 20 · كل ورقة = +1 بنط):",
    calcActDerba: "ضربة",
    calcActMissa: "ميسا",
    calcActHbel: "حبل",
    calcAct2Hbal: "2 حبال",
    calcActRonda: "روندا",
    calcActTringa: "ترينغا",
    calcActQaa12: "قاعة ب 12",
    calcActQaa1: "قاعة ب 1",
    calcActNoQaa: "ما كايناش قاعة",
    calcActMakla: "ماكلة",
  },

  fr: {
    dir: "ltr",
    htmlLang: "fr",
    pageTitle: "Hbal o Bant — 2V2 & 1V1",
    brandMark: "HB",
    brandTitle: "HBAL O BANT",
    navPlay: "JOUER",
    navCalc: "CALCUL",
    navRules: "?",
    soundOn: "SON",
    soundOff: "MUET",
    historyBtn: "HISTO",
    barakaBtn: "QUITTER",
    lobbyTitle: "HBAL O BANT",
    lobbySub: "Jeu de cartes marocain 2v2 ou 1v1 · 40 cartes · Ronda, Tringa, Derba, Hbel, Qaa et Banque jusqu'à 41.",
    yourName: "VOTRE NOM",
    namePlaceholder: "EX : AMINE",
    formatLabel: "FORMAT",
    offlineTitle: "HORS LIGNE",
    offlineSub: "Jouer seul contre les bots",
    solo2v2: "JOUER SOLO CONTRE BOTS (2V2)",
    solo1v1: "JOUER SOLO CONTRE BOT (1V1)",
    onlineTitle: "EN LIGNE",
    onlineSub: "Avec vos amis partout",
    createTable: "CRÉER UNE TABLE",
    roomNamePlaceholder: "NOM DE SALLE (OPTIONNEL)",
    createRoomBtn: "CRÉER",
    joinTable: "REJOINDRE",
    roomCodePlaceholder: "CODE DE SALLE",
    joinBtn: "REJOINDRE",
    roomLabel: "SALLE",
    onlinePill: "EN LIGNE",
    localPill: "LOCAL",
    playersCount: "{count} / {max} JOUEURS",
    copyLink: "COPIER LE LIEN",
    linkCopied: "Lien copié ! Envoyez-le à vos amis",
    roomCodeMsg: "Code de salle : {code}",
    renameBtn: "MODIFIER",
    waitSub1v1: "Partie 1v1. Cliquez sur un siège libre pour changer de place.",
    waitSub2v2: "Le tirage du 12 décide les équipes et le donneur. À 3 amis, ajoutez un bot sur le 4e siège.",
    teamUs: "NOUS",
    teamThem: "EUX",
    playerN: "JOUEUR {n}",
    seatN: "SIÈGE {n}",
    botRemove: "BOT · CLIQUER POUR RETIRER",
    youTag: "(VOUS)",
    hostTag: "HÔTE",
    botTag: "BOT",
    readyTag: "PRÊT",
    openSeat: "SIÈGE LIBRE",
    clickToSit: "CLIQUER POUR S'ASSEOIR",
    addBotBtn: "+ AJOUTER BOT",
    fillBots3v1: "AJOUTER BOT (3 AMIS + 1 BOT)",
    fillBots: "REMPLIR DE BOTS",
    waitingMore: "ENCORE {n} JOUEUR(S)...",
    start1v1: "LANCER LA PARTIE 1V1",
    start2v2: "LANCER LA PARTIE 2V2",
    waitingPlayers: "EN ATTENTE...",
    defaultYou: "VOUS",
    defaultHost: "JOUEUR 1",
    defaultPlayer: "JOUEUR",
    tar7L9a3a: "DERNIER TOUR",
    yourTurn: "À VOUS",
    roundOf: "TOUR {r} SUR {t}",
    cardsDealer: "{c} CARTES · DONNEUR : {dealer}",
    derbaShort: "DERBA {rank}",
    hbelShort: "HBEL {rank}",
    limitTag: "LIMITE ({n})",
    sghirShort: "PETIT",
    kbirShort: "GRAND",
    defa3Sghir: "PETITE BANQUE",
    defa3Kbir: "GRANDE BANQUE",
    bountUnit: "BOUNT",
    hbelUnit: "HBEL",
    skipBtn: "PASSER",
    dealN: "DONNE {n}",
    winUs: "NOUS AVONS GAGNÉ !",
    winThem: "ILS ONT GAGNÉ !",
    winSingle: "{name} A GAGNÉ !",
    newMatch: "NOUVELLE PARTIE",
    waitNewMatch: "En attente que l'hôte lance une nouvelle partie...",
    historyTitle: "HISTORIQUE DES TOURS",
    closeBtn: "FERMER",
    emptyHistory: "RIEN POUR L'INSTANT",
    rulesTitle: "RÈGLES DE HBAL O BANT",
    rulesGotIt: "COMPRIS",
    rulesHtml: `
      <li><strong>Format (2v2 ou 1v1) :</strong> En 2v2, votre partenaire est en face de vous (Nous vs Eux). En 1v1, duel face à face. Le tirage du 12 désigne le premier donneur et les équipes.</li>
      <li><strong>Distribution :</strong> 40 cartes (1–7, 10, 11, 12). La table démarre vide : 3 tours en <strong>2v2</strong> et 5 tours en <strong>1v1</strong>.</li>
      <li><strong>Capture (Makla) :</strong> Jouez le même chiffre pour prendre la carte et toute suite montante (7 → 10 → 11 → 12).</li>
      <li><strong>Derba / Hbel / 2 Hbal :</strong> Carte posée → prise immédiate = <strong>Derba (+1 Bount)</strong> → 3e identique = <strong>Hbel (+1 Hbel)</strong> → 4e identique = <strong>2 Hbal (+2 Hbel)</strong>. Seul le dernier frappeur encaisse !</li>
      <li><strong>Missa :</strong> Vider la table = <strong>+1 Bount</strong> (sauf sur la toute dernière carte).</li>
      <li><strong>Ronda &amp; Tringa :</strong> Paire = <strong>Ronda (+1 Bount)</strong> ; 2 paires ou carré = <strong>Double Ronda (+2 Bount)</strong> ; brelan = <strong>Tringa (+1 Hbel)</strong>. <em>Non comptés au tout premier tour.</em></li>
      <li><strong>Qaa (Dernière carte) :</strong> Donneur prend avec 12 = <strong>+1 Hbel</strong> ; prend avec 1 = <strong>Adversaire +1 Hbel</strong> ; ne prend pas = <strong>Adversaire +1 Hbel</strong> et le dernier preneur ramasse le reste.</li>
      <li><strong>Compte des cartes :</strong> Chaque carte au-delà de 20 vaut <strong>+1 Bount</strong>.</li>
      <li><strong>Banque &amp; Victoire :</strong> 5 Bount = 1 Hbel · 4 Hbel = Petite Banque (20) · 4 Hbel + 1 Bount = Grande Banque (21). Les deux (41 pts) gagnent ! À ≤ 3 Bount de la victoire, Ronda/Tringa/Missa sont bloqués.</li>
    `,
    callout2Hbel: "2 HBAL !",
    callout2HbelSub: "{actor} · +2 HBEL",
    calloutHbel: "HBEL !",
    calloutHbelSub: "{actor} · +1 HBEL",
    calloutQaa12: "QAA AU 12 !",
    calloutQaa1: "QAA À L'AS !",
    calloutNoQaa: "PAS DE QAA !",
    calloutOppHbel: "ADVERSAIRE +1 HBEL",
    calloutDerbaMissa: "DERBA + MISSA !",
    calloutDerbaMissaSub: "{actor} · +2 BOUNT",
    calloutDerba: "DERBA !",
    calloutDerbaSub: "{actor} · +1 BOUNT",
    calloutMissa: "MISSA !",
    calloutMissaSub: "{actor} VIDE LA TABLE · +1 BOUNT",
    calloutLastEat: "DERNIÈRE PRISE !",
    calloutLastEatSub: "{actor} RAMASSE {n} CARTES",
    bonusRonda: "RONDA",
    bonusDoubleRonda: "DOUBLE RONDA",
    bonusTringa: "TRINGA",
    qaa12: "QAA AU 12",
    qaa1: "QAA AU 1",
    noQaa: "PAS DE QAA",
    errPeer: "Erreur réseau (PeerJS). Actualisez la page et réessayez.",
    statusCreating: "Création de la salle {code}...",
    statusReady: "Salle {code} prête",
    statusLocalReady: "Salle locale {code} prête",
    errCode: "Entrez un code de salle valide.",
    errNeedPlayers: "Il faut {n} joueurs pour lancer la partie.",
    errStarted: "La partie a déjà commencé.",
    errFull: "Salle pleine ({n}/{n} joueurs).",
    calcTitle: "CALCULATEUR MANUEL",
    calcUndo: "ANNULER",
    calcReset: "RÉINITIALISER",
    calcDiff: "ÉCART",
    calcLeading: "{name} EN TÊTE",
    calcTied: "ÉGALITÉ",
    calcWonBanner: "{name} A GAGNÉ LES 2 BANQUES !",
    calcLimitBanner: "LIMITE ACTIVE POUR {list} — RONDA, MISSA & TRINGA BLOQUÉS",
    calcLeft: "RESTE {n}",
    calcWinnerTag: "GAGNANT",
    calcBatches: "{n}/2 BANQUES",
    calcMaklaPrompt: "Nombre de cartes en plus (1 - 20 · 1 carte = +1 Bount) :",
    calcActDerba: "DERBA",
    calcActMissa: "MISSA",
    calcActHbel: "HBEL",
    calcAct2Hbal: "2 HBAL",
    calcActRonda: "RONDA",
    calcActTringa: "TRINGA",
    calcActQaa12: "QAA 12",
    calcActQaa1: "QAA 1",
    calcActNoQaa: "SANS QAA",
    calcActMakla: "MAKLA",
  },

  en: {
    dir: "ltr",
    htmlLang: "en",
    pageTitle: "Hbal o Bant — 2V2 & 1V1",
    brandMark: "HB",
    brandTitle: "HBAL O BANT",
    navPlay: "PLAY",
    navCalc: "SCORE",
    navRules: "?",
    soundOn: "SOUND",
    soundOff: "MUTE",
    historyBtn: "LOG",
    barakaBtn: "LEAVE",
    lobbyTitle: "HBAL O BANT",
    lobbySub: "Moroccan 2v2 or 1v1 card game · 40 cards · Ronda, Tringa, Derba, Hbel, Qaa & Bank to 41.",
    yourName: "YOUR NAME",
    namePlaceholder: "E.G. AMINE",
    formatLabel: "FORMAT",
    offlineTitle: "OFFLINE",
    offlineSub: "Play solo against bots",
    solo2v2: "PLAY SOLO VS BOTS (2V2)",
    solo1v1: "PLAY SOLO VS BOT (1V1)",
    onlineTitle: "ONLINE",
    onlineSub: "Play with friends anywhere",
    createTable: "CREATE TABLE",
    roomNamePlaceholder: "ROOM NAME (OPTIONAL)",
    createRoomBtn: "CREATE ROOM",
    joinTable: "JOIN TABLE",
    roomCodePlaceholder: "ROOM CODE",
    joinBtn: "JOIN",
    roomLabel: "ROOM",
    onlinePill: "ONLINE",
    localPill: "LOCAL",
    playersCount: "{count} / {max} PLAYERS",
    copyLink: "COPY LINK",
    linkCopied: "Invite link copied! Share it with friends",
    roomCodeMsg: "Room code: {code}",
    renameBtn: "UPDATE",
    waitSub1v1: "1v1 match. Click an empty seat to switch sides.",
    waitSub2v2: "The 12-card draw picks teams & first dealer. With 3 friends, add a bot in the 4th seat.",
    teamUs: "US",
    teamThem: "THEM",
    playerN: "PLAYER {n}",
    seatN: "SEAT {n}",
    botRemove: "BOT · CLICK TO REMOVE",
    youTag: "(YOU)",
    hostTag: "HOST",
    botTag: "BOT",
    readyTag: "READY",
    openSeat: "OPEN SEAT",
    clickToSit: "CLICK TO SIT HERE",
    addBotBtn: "+ ADD BOT",
    fillBots3v1: "ADD BOT (3 FRIENDS + 1 BOT)",
    fillBots: "FILL WITH BOTS",
    waitingMore: "NEED {n} MORE...",
    start1v1: "START 1V1 MATCH",
    start2v2: "START 2V2 MATCH",
    waitingPlayers: "WAITING...",
    defaultYou: "YOU",
    defaultHost: "PLAYER 1",
    defaultPlayer: "PLAYER",
    tar7L9a3a: "FINAL ROUND",
    yourTurn: "YOUR TURN",
    roundOf: "ROUND {r} OF {t}",
    cardsDealer: "{c} CARDS · DEALER: {dealer}",
    derbaShort: "DERBA {rank}",
    hbelShort: "HBEL {rank}",
    limitTag: "LIMIT ({n})",
    sghirShort: "SMALL",
    kbirShort: "BIG",
    defa3Sghir: "SMALL BANK",
    defa3Kbir: "BIG BANK",
    bountUnit: "BOUNT",
    hbelUnit: "HBEL",
    skipBtn: "SKIP",
    dealN: "DEAL {n}",
    winUs: "WE WON THE MATCH!",
    winThem: "THEY WON THE MATCH!",
    winSingle: "{name} WON THE MATCH!",
    newMatch: "NEW MATCH",
    waitNewMatch: "Waiting for host to start a new match...",
    historyTitle: "MATCH & BANK LOG",
    closeBtn: "CLOSE",
    emptyHistory: "NO EVENTS YET",
    rulesTitle: "HBAL O BANT RULES",
    rulesGotIt: "GOT IT",
    rulesHtml: `
      <li><strong>Seating (2v2 or 1v1):</strong> In 2v2, your partner sits across from you (Us vs Them). In 1v1, play head-to-head. The 12-card draw decides the first dealer and teams.</li>
      <li><strong>Dealing:</strong> 40 cards (1–7, 10, 11, 12). Table starts empty: 3 rounds in <strong>2v2</strong> and 5 rounds in <strong>1v1</strong>.</li>
      <li><strong>Capture (Makla):</strong> Play a matching rank to capture that card plus any ascending sequence (7 → 10 → 11 → 12).</li>
      <li><strong>Derba / Hbel / 2 Hbal:</strong> Dropped card → immediate hit = <strong>Derba (+1 Bount)</strong> → 3rd copy = <strong>Hbel (+1 Hbel)</strong> → 4th copy = <strong>2 Hbal (+2 Hbel)</strong>. Only the final hitter scores!</li>
      <li><strong>Missa:</strong> Clear the table = <strong>+1 Bount</strong> (except on the very last card of the deal).</li>
      <li><strong>Ronda &amp; Tringa:</strong> Pair = <strong>Ronda (+1 Bount)</strong>; 2 pairs or 4-of-a-kind = <strong>Double Ronda (+2 Bount)</strong>; 3-of-a-kind = <strong>Tringa (+1 Hbel)</strong>. <em>Disabled on the very first round of the match.</em></li>
      <li><strong>Qaa (Last card):</strong> Dealer captures with 12 = <strong>+1 Hbel</strong>; captures with 1 = <strong>Opponent +1 Hbel</strong>; misses = <strong>Opponent +1 Hbel</strong> and the last capturer takes remaining table cards.</li>
      <li><strong>Card Count (Makla):</strong> Every captured card above 20 gives <strong>+1 Bount</strong>.</li>
      <li><strong>Bank &amp; Win:</strong> 5 Bount = 1 Hbel · 4 Hbel = Small Bank (20) · 4 Hbel + 1 Bount = Big Bank (21). Collect both (41 pts) to win! Within ≤ 3 Bount of winning, Ronda/Tringa/Missa are locked.</li>
    `,
    callout2Hbel: "2 HBAL!",
    callout2HbelSub: "{actor} · +2 HBEL",
    calloutHbel: "HBEL!",
    calloutHbelSub: "{actor} · +1 HBEL",
    calloutQaa12: "QAA WITH 12!",
    calloutQaa1: "QAA WITH 1!",
    calloutNoQaa: "NO QAA!",
    calloutOppHbel: "OPPONENT +1 HBEL",
    calloutDerbaMissa: "DERBA + MISSA!",
    calloutDerbaMissaSub: "{actor} · +2 BOUNT",
    calloutDerba: "DERBA!",
    calloutDerbaSub: "{actor} · +1 BOUNT",
    calloutMissa: "MISSA!",
    calloutMissaSub: "{actor} CLEARED TABLE · +1 BOUNT",
    calloutLastEat: "LAST CAPTURE!",
    calloutLastEatSub: "{actor} COLLECTED {n} CARDS",
    bonusRonda: "RONDA",
    bonusDoubleRonda: "DOUBLE RONDA",
    bonusTringa: "TRINGA",
    qaa12: "QAA WITH 12",
    qaa1: "QAA WITH 1",
    noQaa: "NO QAA",
    errPeer: "Network error (PeerJS). Please refresh and try again.",
    statusCreating: "Creating room {code}...",
    statusReady: "Room {code} ready",
    statusLocalReady: "Local room {code} ready",
    errCode: "Enter a valid room code.",
    errNeedPlayers: "Need {n} players to start.",
    errStarted: "Match already started.",
    errFull: "Room is full ({n}/{n} players).",
    calcTitle: "MANUAL CALCULATOR",
    calcUndo: "UNDO",
    calcReset: "RESET",
    calcDiff: "LEAD",
    calcLeading: "{name} LEADS",
    calcTied: "TIED",
    calcWonBanner: "{name} BANKED BOTH & WON!",
    calcLimitBanner: "ENDGAME LIMIT FOR {list} — RONDA, MISSA & TRINGA LOCKED",
    calcLeft: "{n} LEFT",
    calcWinnerTag: "WINNER",
    calcBatches: "{n}/2 BANKS",
    calcMaklaPrompt: "Enter extra Makla cards (1 - 20 · each card = +1 Bount):",
    calcActDerba: "DERBA",
    calcActMissa: "MISSA",
    calcActHbel: "HBEL",
    calcAct2Hbal: "2 HBAL",
    calcActRonda: "RONDA",
    calcActTringa: "TRINGA",
    calcActQaa12: "QAA 12",
    calcActQaa1: "QAA 1",
    calcActNoQaa: "NO QAA",
    calcActMakla: "MAKLA",
  },
};

let currentLang = "ar";
try {
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
  if (saved && TRANSLATIONS[saved]) currentLang = saved;
} catch {}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  if (!TRANSLATIONS[lang]) return;
  currentLang = lang;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
}

export function t(key, vars = null) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.ar;
  let str = dict[key] ?? TRANSLATIONS.ar[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export function formatBonus(label) {
  if (label === "RONDA") return t("bonusRonda");
  if (label === "DOUBLE RONDA") return t("bonusDoubleRonda");
  if (label === "TRINGA") return t("bonusTringa");
  return label;
}

export function formatQaa(qaaResult) {
  if (qaaResult === "9A3A B 12") return t("qaa12");
  if (qaaResult === "9A3A B 1") return t("qaa1");
  if (qaaResult === "NO 9A3A") return t("noQaa");
  return "";
}

export function applyStaticTranslations() {
  if (typeof document === "undefined") return;
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.ar;
  document.documentElement.lang = dict.htmlLang;
  document.title = dict.pageTitle;

  const dir = dict.dir;
  document.querySelectorAll("[data-dir-sync]").forEach((el) => {
    el.setAttribute("dir", dir);
  });

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (key) el.setAttribute("placeholder", t(key));
  });

  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.getAttribute("data-i18n-html");
    if (key) el.innerHTML = t(key);
  });

  document.querySelectorAll("#langToggle .lang-opt").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.lang === currentLang);
  });
}
