// =============================================================================
// missions.js — the RISHI story: 8 missions across 6 tirthas, as pure data.
// WHY: Story + level design should be editable without touching game code.
//      Each mission is a list of OBJECTIVE steps the director (game.js) runs
//      one after another.
// STEP TYPES:
//   tutorial — teaches controls (move, jump, dodge, attack, heavy, special)
//   wave     — defeat a fixed group of enemies:  enemies: [[type, count], ...]
//   deepak   — light N lamps (hold E near each) while enemies keep arriving
//   survive  — stay alive for `time` seconds against a stream of enemies
//   defend   — protect the Ganga aarti for `time` seconds (it has its own HP)
//   boss     — fight a boss (andhvir / shilaasur / tamasur)
// NEXT: game.js → Director reads MISSIONS[i].steps.
// =============================================================================

export const STORY_INTRO = [
  { title: 'Navami ki Raat', img: 'scenes/damodar.jpg', text: 'Damodar nadi ke kinare ek chhota sa gaon. Durga Puja ki Navami ki raat, jab har ghar mein deepak jalte hain…' },
  { title: 'Tamasur jaagta hai', img: 'story/rise.jpg', text: 'Nadi ke neeche, andhere ke lok Tamas-lok se Tamasur uthta hai. Wo tirthon ki akhand jyoti bujhaakar Bharat ko andhkaar mein dubona chahta hai.' },
  { title: 'Rishi', img: 'story/guru.jpg', text: 'Guru Vidyadhar ko Tamasur ki sena utha le gayi. Unka trishul ab Rishi ke haath mein hai. Har tirtha ki jyoti phir se jalani hogi.' },
];

export const MISSIONS = [
  {
    id: 1, title: 'Navami ki Raat', place: 'Damodar Gaon', scene: 'damodar',
    story: { title: 'Pehla Kadam', text: 'Gaon ke deepak ek-ek karke bujh rahe hain. Chhaya-bhoot andhere se nikal rahe hain. Trishul uthao, Rishi.' },
    steps: [
      { type: 'tutorial' },
      { type: 'wave', label: 'Chhaya-bhooton ko roko', enemies: [['bhoot', 3]] },
      { type: 'deepak', label: 'Gaon ke 3 deepak jalao (E dabaye rakho)', count: 3, pool: ['bhoot'], every: 5, maxAlive: 3 },
      { type: 'wave', label: 'Gaon ko bachao', enemies: [['bhoot', 5]] },
      { type: 'wave', label: 'Aakhri hamla', enemies: [['bhoot', 6]] },
    ],
    outro: 'Gaon ki jyoti phir jal uthi. Par bhooton ke nishaan Rajrappa ki or jaate hain.',
  },
  {
    id: 2, title: 'Sangam ki Chattanein', place: 'Rajrappa', scene: 'rajrappa',
    story: { title: 'Rajrappa', text: 'Damodar aur Bhairavi ke sangam par chattanein khud jaag uthi hain. Pashan-rakshas — patthar ke rakshas — raasta rok rahe hain.' },
    steps: [
      { type: 'hint', text: 'Pashan-rakshas par halke vaar kam lagte hain. Heavy attack (L / Right-click) dabaye rakho aur chhodo!' },
      { type: 'wave', label: 'Pashan-rakshas ko todo', enemies: [['rakshas', 1]] },
      { type: 'wave', label: 'Sangam saaf karo', enemies: [['bhoot', 4], ['rakshas', 1]] },
      { type: 'survive', label: 'Sangam par tike raho', time: 60, pool: ['bhoot', 'bhoot', 'rakshas'], every: 3.5, maxAlive: 5 },
      { type: 'wave', label: 'Chattanon ke rakshak', enemies: [['rakshas', 2], ['bhoot', 3]] },
    ],
    outro: 'Sangam shaant hua. Upar mandir se ek bhaari garjana aati hai…',
  },
  {
    id: 3, title: 'Chhinnamastika ka Aangan', place: 'Rajrappa Mandir', scene: 'rajrappa_temple',
    story: { title: 'Andhvir', img: 'story/battle.jpg', text: 'Mandir ke aangan mein Tamasur ka senapati Andhvir khada hai — aankhon par patti, haath mein gada. Wo dekh nahi sakta, par andhadhundh daudta hai.' },
    steps: [
      { type: 'deepak', label: 'Aangan ke 2 deepak jalao', count: 2, pool: ['bhoot'], every: 4, maxAlive: 4 },
      { type: 'wave', label: 'Senapati ke sainik', enemies: [['bhoot', 4], ['rakshas', 1]] },
      { type: 'hint', text: 'Andhvir seedha daudta hai. Side mein dodge (Shift) karo — wo deewar se takrayega aur kuch der hilega nahi!' },
      { type: 'boss', boss: 'andhvir' },
    ],
    outro: 'Andhvir gir gaya. Mandir ki jyoti lauti. Uske gale ki maala par Kashi ka chinh hai.',
  },
  {
    id: 4, title: 'Deepon ki Seedhiyan', place: 'Kashi', scene: 'kashi',
    story: { title: 'Kashi', text: 'Ghaton ki seedhiyon par hazaron deepak bujhe pade hain. Aasmaan se Vayu-pishach teer barsa rahe hain.' },
    steps: [
      { type: 'hint', text: 'Vayu-pishach udte hain aur door se teer chalate hain. Unke paas jaakar maaro, ya Jyoti Astra (Q) chalao.' },
      { type: 'wave', label: 'Vayu-pishach', enemies: [['pishach', 3]] },
      { type: 'deepak', label: 'Ghat ke 4 deepak jalao', count: 4, pool: ['bhoot', 'pishach'], every: 4, maxAlive: 5 },
      { type: 'wave', label: 'Ghat ki raksha', enemies: [['pishach', 3], ['bhoot', 4]] },
      { type: 'survive', label: 'Teeron ki baarish jhelo', time: 50, pool: ['pishach', 'bhoot', 'bhoot'], every: 3, maxAlive: 6 },
    ],
    outro: 'Seedhiyan roshan ho gayin. Ab Ganga aarti ka samay hai — aur Tamas ki sena use rokne aa rahi hai.',
  },
  {
    id: 5, title: 'Ganga Aarti ki Raksha', place: 'Kashi', scene: 'kashi_aarti',
    story: { title: 'Aarti', text: 'Aarti ki thaali hi Kashi ki akhand jyoti hai. Jab tak aarti poori na ho, use bujhne mat dena.' },
    steps: [
      { type: 'defend', label: 'Aarti ki raksha karo', time: 75, pool: ['bhoot', 'bhoot', 'pishach'], every: 2.8, maxAlive: 6, aartiHp: 220 },
      { type: 'wave', label: 'Aakhri lehar', enemies: [['rakshas', 2], ['pishach', 2], ['bhoot', 3]] },
      { type: 'defend', label: 'Sandhya aarti — aakhri pal', time: 45, pool: ['bhoot', 'rakshas', 'pishach'], every: 2.5, maxAlive: 7, aartiHp: 160 },
    ],
    outro: 'Aarti ki jyoti aur tez ho gayi. Uski roshni dakshin ki or, Hampi ke khandharon ki taraf ishaara karti hai.',
  },
  {
    id: 6, title: 'Vijayanagara ke Khandahar', place: 'Hampi', scene: 'hampi',
    story: { title: 'Shilaasur', text: 'Hampi ki chattanon mein Shilaasur soya tha — patthar ka samrat. Tamasur ne use jaga diya hai.' },
    steps: [
      { type: 'wave', label: 'Khandaharon ke pehredaar', enemies: [['rakshas', 2], ['bhoot', 3]] },
      { type: 'survive', label: 'Patthar ki sena', time: 45, pool: ['rakshas', 'bhoot', 'pishach'], every: 3.2, maxAlive: 5 },
      { type: 'hint', text: 'Shilaasur zameen par maarta hai to lehar (ring) failti hai — Space se kood kar ya dodge karke bacho!' },
      { type: 'boss', boss: 'shilaasur' },
    ],
    outro: 'Shilaasur toot kar ret ban gaya. Uske dil mein ek gufa ka naksha mila — Ellora.',
  },
  {
    id: 7, title: 'Kailasa ki Gufayein', place: 'Ellora', scene: 'ellora',
    story: { title: 'Ellora', text: 'Ek hi chattan se kaata gaya Kailasa mandir. Gufaon mein Guru Vidyadhar ki awaaz goonj rahi hai…' },
    steps: [
      { type: 'deepak', label: 'Gufa ke 4 deepak jalao', count: 4, pool: ['bhoot', 'pishach', 'rakshas'], every: 3.5, maxAlive: 6 },
      { type: 'wave', label: 'Gufa ke rakshak', enemies: [['rakshas', 2], ['pishach', 2], ['bhoot', 4]] },
      { type: 'survive', label: 'Guru tak raasta banao', time: 60, pool: ['bhoot', 'rakshas', 'pishach', 'bhoot'], every: 2.6, maxAlive: 7 },
      { type: 'wave', label: 'Tamas ke kuleen yoddha', enemies: [['rakshas', 3], ['pishach', 3]] },
    ],
    outro: 'Guru Vidyadhar mil gaye. "Rishi, Tamasur Damodar ke neeche hai. Andhkaar ko sirf antim jyoti hara sakti hai."',
  },
  {
    id: 8, title: 'Damodar ke Neeche', place: 'Tamas-lok', scene: 'tamaslok',
    story: { title: 'Tamas-lok', text: 'Nadi ke neeche ek ulta sansaar — jahan roshni sirf Rishi ke trishul mein bachi hai. Ab antim yuddh.' },
    steps: [
      { type: 'wave', label: 'Tamas ki sena', enemies: [['bhoot', 4], ['pishach', 2], ['rakshas', 1]] },
      { type: 'survive', label: 'Andhkaar se guzro', time: 45, pool: ['bhoot', 'pishach', 'rakshas'], every: 2.4, maxAlive: 7 },
      { type: 'hint', text: 'Tamasur peeche se prakat hota hai. Jab wo dhuan bane, turant dodge karo!' },
      { type: 'boss', boss: 'tamasur' },
    ],
    outro: 'Tamasur gir gaya… par uska mukut chhah tukdon mein toot kar Bharat bhar mein bikhar gaya. Har tukda ek naya asur ban raha hai.',
  },
  // ===========================================================================
  // ACT II — JHARKHAND KI JYOTI (v2 Final Edition)
  // Tamasur's crown shattered into 6 shards (Tamas-ansh). Each shard takes a body.
  // Rishi must collect them before they rejoin under the deepest dark.
  // ===========================================================================
  {
    id: 9, act: 2, title: 'Jharne ki Awaaz', place: 'Hundru Jharna', scene: 'hundru',
    story: { title: 'Adhyay 2 — Toota Mukut', img: 'story/shards.jpg', text: 'Guru Vidyadhar: "Tamasur ka mukut chhah Tamas-ansh mein toot gaya hai. Pehla ansh Hundru ke paani mein utra hai — wahan ke bhoot ab paani se bane hain."' },
    steps: [
      { type: 'hint', text: 'Jal-bhoot bahut tez hain aur jaldi vaar karte hain. Unke vaar se pehle dodge (Shift) ki aadat daalo.' },
      { type: 'wave', label: 'Jal-bhoot', enemies: [['jalbhoot', 3]] },
      { type: 'deepak', label: 'Jharne ke 4 deepak jalao', count: 4, pool: ['jalbhoot', 'bhoot'], every: 4, maxAlive: 5 },
      { type: 'survive', label: 'Jharne ke kinare tike raho', time: 60, pool: ['jalbhoot', 'bhoot', 'pishach'], every: 2.8, maxAlive: 6 },
      { type: 'wave', label: 'Paani ki sena', enemies: [['jalbhoot', 4], ['rakshas', 1]] },
    ],
    outro: 'Paani mein ansh ki chamak dikhi — wo jungle ki or bah gaya, Betla ki taraf.',
  },
  {
    id: 10, act: 2, title: 'Van ka Rakshak', place: 'Betla', scene: 'betla',
    story: { title: 'Betla', text: 'Betla ke purane qile mein jungle ka rakshak rehta tha. Tamas-ansh ne use bhatka diya hai — ab wo Vanrakshas hai.' },
    steps: [
      { type: 'wave', label: 'Qile ke pehredaar', enemies: [['bhoot', 4], ['rakshas', 2]] },
      { type: 'deepak', label: 'Qile ki 3 mashaalein jalao', count: 3, pool: ['bhoot', 'jalbhoot', 'rakshas'], every: 3.5, maxAlive: 6 },
      { type: 'survive', label: 'Jungle ki chhaya', time: 55, pool: ['bhoot', 'pishach', 'rakshas', 'jalbhoot'], every: 2.6, maxAlive: 7 },
      { type: 'hint', text: 'Vanrakshas daudta bhi hai aur patthar bhi fenkta hai. Charge ko side-dodge karo, pattharon ke beech mein mat ruko.' },
      { type: 'boss', boss: 'vanrakshas' },
    ],
    outro: 'Vanrakshas shaant hua — wo phir se jungle ka rakshak ban gaya. Pehla Tamas-ansh Rishi ke trishul mein qaid hai. (1/6)',
  },
  {
    id: 11, act: 2, title: 'Doobta Sooraj', place: 'Netarhat', scene: 'netarhat',
    story: { title: 'Netarhat', text: 'Netarhat ki choti par sooraj doob raha hai, aur us ke saath Tamas ki aandhi chadh rahi hai. Choti ke chhote mandir ki jyoti bachani hai.' },
    steps: [
      { type: 'hint', text: 'Agni-pishach door se aag ke teer chalate hain aur zyada chot dete hain. Unhe pehle maaro.' },
      { type: 'wave', label: 'Agni-pishach', enemies: [['agnipishach', 3]] },
      { type: 'defend', label: 'Mandir ki jyoti bachao', time: 80, pool: ['bhoot', 'agnipishach', 'jalbhoot'], every: 2.7, maxAlive: 6, aartiHp: 240 },
      { type: 'wave', label: 'Aandhi ke asur', enemies: [['agnipishach', 3], ['rakshas', 2]] },
    ],
    outro: 'Raat aa gayi, par jyoti bachi rahi. Door Parasnath ki chotiyan andhere mein doob rahi hain.',
  },
  {
    id: 12, act: 2, title: 'Baadal ke Upar', place: 'Parasnath', scene: 'parasnath',
    story: { title: 'Parasnath', text: 'Baadalon ke upar safed mandir. Yahan ki shanti Tamas ko sabse zyada chubhti hai — isliye uski sena sabse pehle yahin aayi.' },
    steps: [
      { type: 'deepak', label: 'Chotiyon ke 5 deepak jalao', count: 5, pool: ['bhoot', 'pishach', 'agnipishach'], every: 3.2, maxAlive: 6 },
      { type: 'wave', label: 'Baadalon ke pishach', enemies: [['pishach', 3], ['agnipishach', 2]] },
      { type: 'survive', label: 'Hawa ke beech tike raho', time: 65, pool: ['pishach', 'agnipishach', 'bhoot', 'rakshas'], every: 2.5, maxAlive: 7 },
      { type: 'wave', label: 'Choti ke rakshak', enemies: [['rakshas', 3], ['agnipishach', 2]] },
    ],
    outro: 'Chotiyan phir chamak uthin. Upar se Rishi ko Maluti ke mandiron par laal dhuan dikhta hai.',
  },
  {
    id: 13, act: 2, title: 'Mitti ke Mandir', place: 'Maluti', scene: 'maluti',
    story: { title: 'Maluti', text: 'Maluti — sau se zyada terracotta mandiron ka gaon. Inki mitti mein kahaniyan khudi hain. Tamas un kahaniyon ko mitaana chahta hai.' },
    steps: [
      { type: 'wave', label: 'Gaon mein ghuse bhoot', enemies: [['bhoot', 5], ['jalbhoot', 2]] },
      { type: 'deepak', label: 'Mandiron ke 4 deepak jalao', count: 4, pool: ['bhoot', 'jalbhoot', 'rakshas'], every: 3.2, maxAlive: 6 },
      { type: 'wave', label: 'Pashan ki tukdi', enemies: [['rakshas', 3], ['bhoot', 3]] },
      { type: 'survive', label: 'Kahaniyon ki raksha', time: 70, pool: ['bhoot', 'jalbhoot', 'agnipishach', 'rakshas'], every: 2.4, maxAlive: 7 },
    ],
    outro: 'Ek boodhi maa Rishi ko batati hai: "Baba Dham mein aaj raat badi aarti hai. Asur wahan zaroor aayenge."',
  },
  {
    id: 14, act: 2, title: 'Baba Dham ki Aarti', place: 'Deoghar', scene: 'deoghar',
    story: { title: 'Deoghar', text: 'Hazaron deepakon wali aarti — Jharkhand ki sabse badi jyoti. Agar ye bujhi, to Tamas-ansh poore pradesh ko andhera kar dega.' },
    steps: [
      { type: 'wave', label: 'Aangan saaf karo', enemies: [['bhoot', 4], ['agnipishach', 2], ['rakshas', 1]] },
      { type: 'defend', label: 'Aarti ki raksha karo', time: 90, pool: ['bhoot', 'jalbhoot', 'agnipishach', 'rakshas'], every: 2.4, maxAlive: 7, aartiHp: 260 },
      { type: 'wave', label: 'Ansh ke rakshak', enemies: [['rakshas', 3], ['jalbhoot', 3], ['agnipishach', 2]] },
      { type: 'defend', label: 'Aakhri aarti', time: 50, pool: ['jalbhoot', 'agnipishach', 'rakshas'], every: 2.2, maxAlive: 8, aartiHp: 180 },
    ],
    outro: 'Aarti poori hui. Uski jyoti mein Guru ka sandesh: "Agla ansh poorab gaya hai — Konark, jahan sooraj ka rath khada hai." Adhyay 2 samaapt.',
  },
  // ===========================================================================
  // ACT III — BHARAT YATRA
  // ===========================================================================
  {
    id: 15, act: 3, title: 'Grahan', place: 'Konark', scene: 'konark',
    story: { title: 'Adhyay 3 — Bharat Yatra', img: 'story/yatra.jpg', text: 'Konark par aasmaan mein kaala grahan laga hai. Doosra Tamas-ansh ne grahan ka roop le liya hai — Grahanasur.' },
    steps: [
      { type: 'wave', label: 'Grahan ki chhaya', enemies: [['bhoot', 4], ['agnipishach', 3]] },
      { type: 'deepak', label: 'Rath ke 4 pahiyon par deepak jalao', count: 4, pool: ['agnipishach', 'bhoot', 'rakshas'], every: 3, maxAlive: 6 },
      { type: 'hint', text: 'Grahanasur gaayab hokar peeche aata hai aur aag ke gole chalata hai. Ruko mat — chalte raho.' },
      { type: 'boss', boss: 'grahanasur' },
    ],
    outro: 'Grahan hata, Konark par chaandni lauti. Doosra ansh qaid. (2/6)',
  },
  {
    id: 16, act: 3, title: 'Jheel ki Lalten', place: 'Chilika', scene: 'chilika',
    story: { title: 'Chilika', text: 'Chilika ke machhuaron ki naavon ki laltenein ek-ek karke bujh rahi hain. Paani ke neeche kuch bada hil raha hai.' },
    steps: [
      { type: 'wave', label: 'Kinare ke jal-bhoot', enemies: [['jalbhoot', 5]] },
      { type: 'deepak', label: 'Naavon ki 5 laltenein jalao', count: 5, pool: ['jalbhoot', 'pishach'], every: 3, maxAlive: 6 },
      { type: 'survive', label: 'Jheel ka toofan', time: 70, pool: ['jalbhoot', 'jalbhoot', 'pishach', 'rakshas'], every: 2.3, maxAlive: 8 },
      { type: 'wave', label: 'Gehre paani ki sena', enemies: [['jalbhoot', 4], ['rakshas', 2], ['pishach', 2]] },
    ],
    outro: 'Laltenein jal gayin. Paani ka asur bhaag kar Sundarban ke daldal mein chhup gaya.',
  },
  {
    id: 17, act: 3, title: 'Daldal ka Asur', place: 'Sundarban', scene: 'sundarbans',
    story: { title: 'Sundarban', text: 'Mangrove ki jadon ke beech hari dhund. Teesra ansh yahan Jalakshas ban gaya hai — paani mein gaayab, paani se prakat.' },
    steps: [
      { type: 'survive', label: 'Dhund mein raasta banao', time: 60, pool: ['jalbhoot', 'bhoot', 'agnipishach'], every: 2.5, maxAlive: 7 },
      { type: 'wave', label: 'Jadon ke rakshak', enemies: [['jalbhoot', 4], ['rakshas', 2]] },
      { type: 'hint', text: 'Jalakshas bahut tez hai. Uske charge ke baad wo thoda thakta hai — tabhi heavy vaar maaro.' },
      { type: 'boss', boss: 'jalakshas' },
    ],
    outro: 'Daldal saaf hua. Teesra ansh qaid. (3/6) Ab hawa mein ret ki khushboo hai — pashchim ki or.',
  },
  {
    id: 18, act: 3, title: 'Safed Registan', place: 'Rann of Kutch', scene: 'rann',
    story: { title: 'Rann', text: 'Poonam ki raat, safed namak ka maidan. Yahan chhupne ki koi jagah nahi — na Rishi ke liye, na asuron ke liye.' },
    steps: [
      { type: 'wave', label: 'Khule maidan ki ladai', enemies: [['bhoot', 5], ['agnipishach', 3]] },
      { type: 'survive', label: 'Chaandni mein tike raho', time: 75, pool: ['bhoot', 'agnipishach', 'rakshas', 'jalbhoot'], every: 2.2, maxAlive: 8 },
      { type: 'deepak', label: 'Door ki jhopdiyon ke 4 deepak jalao', count: 4, pool: ['agnipishach', 'rakshas'], every: 3, maxAlive: 6 },
      { type: 'wave', label: 'Ret ki aandhi', enemies: [['rakshas', 4], ['agnipishach', 3]] },
    ],
    outro: 'Aandhi Jaisalmer ki taraf mud gayi. Qile mein chautha ansh jaag raha hai.',
  },
  {
    id: 19, act: 3, title: 'Sone ka Qila', place: 'Jaisalmer', scene: 'jaisalmer',
    story: { title: 'Jaisalmer', text: 'Sone jaise patthar ka qila. Uski neenv mein Marukaal jaga hai — ret ka kaal, jiske kadmon se zameen kaanpti hai.' },
    steps: [
      { type: 'wave', label: 'Qile ke darwaze', enemies: [['rakshas', 3], ['bhoot', 4]] },
      { type: 'survive', label: 'Ret ki baarish', time: 55, pool: ['rakshas', 'agnipishach', 'bhoot'], every: 2.4, maxAlive: 7 },
      { type: 'hint', text: 'Marukaal ki zameen-lehrein (rings) kood kar paar karo. Phase 3 mein lehrein do baar aati hain!' },
      { type: 'boss', boss: 'marukaal' },
    ],
    outro: 'Marukaal ret mein bikhar gaya. Chautha ansh qaid. (4/6) Uski ret mein dakshin ke gopuram ki parchhaai dikhti hai.',
  },
  {
    id: 20, act: 3, title: 'Gopuram ki Chhaya', place: 'Madurai', scene: 'madurai',
    story: { title: 'Madurai', text: 'Khambhon ki lambi galiyaan aur peetal ke deepak. Raat ki aarti ka samay hai — aur Tamas ki sena khambhon ke peeche chhupi hai.' },
    steps: [
      { type: 'wave', label: 'Khambhon ke peeche se', enemies: [['bhoot', 5], ['jalbhoot', 3]] },
      { type: 'defend', label: 'Aarti ki raksha karo', time: 95, pool: ['bhoot', 'jalbhoot', 'agnipishach', 'rakshas'], every: 2.2, maxAlive: 8, aartiHp: 280 },
      { type: 'wave', label: 'Peetal aur patthar', enemies: [['rakshas', 3], ['agnipishach', 3], ['jalbhoot', 2]] },
    ],
    outro: 'Aarti ke baad pujari kehte hain: "Uttar mein Himalaya par barf kaali ho rahi hai." Adhyay 3 lagbhag poora.',
  },
  {
    id: 21, act: 3, title: 'Barf ka Daitya', place: 'Himalaya Dham', scene: 'kedarnath',
    story: { title: 'Himalaya', text: 'Barf mein dhanse patthar ke mandir ke saamne paanchva ansh Himdaitya ban gaya hai. Uske saath barf ke rakshas — Him-rakshas.' },
    steps: [
      { type: 'hint', text: 'Him-rakshas par halke vaar lagbhag bekaar hain. Heavy attack poora charge karke maaro.' },
      { type: 'wave', label: 'Him-rakshas', enemies: [['himrakshas', 2]] },
      { type: 'deepak', label: 'Barf mein 4 deepak jalao', count: 4, pool: ['himrakshas', 'jalbhoot', 'bhoot'], every: 3.5, maxAlive: 6 },
      { type: 'survive', label: 'Barfeela toofan', time: 60, pool: ['himrakshas', 'jalbhoot', 'agnipishach'], every: 2.6, maxAlive: 7 },
      { type: 'boss', boss: 'himdaitya' },
    ],
    outro: 'Himdaitya pighal gaya. Paanchva ansh qaid. (5/6) Par chhatha ansh khud Tamas-lok ka darwaza khol raha hai — Ladakh ke darre mein. Adhyay 3 samaapt.',
  },
  // ===========================================================================
  // ACT IV — ANTIM JYOTI
  // ===========================================================================
  {
    id: 22, act: 4, title: 'Bhanwar', place: 'Ladakh ka Darra', scene: 'ladakh',
    story: { title: 'Adhyay 4 — Antim Jyoti', img: 'story/vortex.jpg', text: 'Aasmaan mein kaala bhanwar. Usme se Tamas ki poori sena utar rahi hai. Darwaza band karne ke liye uske chaaron or deepak jalane honge.' },
    steps: [
      { type: 'wave', label: 'Bhanwar se utri sena', enemies: [['bhoot', 4], ['jalbhoot', 3], ['agnipishach', 2]] },
      { type: 'deepak', label: 'Darre ke 5 deepak jalao', count: 5, pool: ['jalbhoot', 'agnipishach', 'himrakshas', 'bhoot'], every: 2.6, maxAlive: 7 },
      { type: 'survive', label: 'Darwaza band hone tak tike raho', time: 90, pool: ['jalbhoot', 'agnipishach', 'himrakshas', 'rakshas', 'bhoot'], every: 2.0, maxAlive: 9 },
      { type: 'wave', label: 'Aakhri sainik', enemies: [['himrakshas', 2], ['rakshas', 2], ['agnipishach', 3]] },
    ],
    outro: 'Bhanwar band hone se pehle Rishi usme kood jaata hai. Chhatha ansh — aur asli Tamasur — neeche intezaar kar rahe hain.',
  },
  {
    id: 23, act: 4, title: 'Tamas-garbh', place: 'Tamas-garbh', scene: 'tamasgarbh',
    story: { title: 'Tamas-garbh', text: 'Andhkaar ka garbh. Paanchon ansh trishul mein kaanp rahe hain — wo apne raja ke paas lautna chahte hain. Saamne singhasan par Mahatamas — Tamasur ka asli roop.' },
    steps: [
      { type: 'survive', label: 'Garbh mein utro', time: 60, pool: ['jalbhoot', 'agnipishach', 'himrakshas', 'bhoot'], every: 2.1, maxAlive: 8 },
      { type: 'wave', label: 'Singhasan ke rakshak', enemies: [['himrakshas', 2], ['jalbhoot', 4], ['agnipishach', 3]] },
      { type: 'hint', text: 'Mahatamas sab bosson ke vaar jaanta hai. Ghabrao mat — har vaar pehle dikhta hai. Amrit (H) bacha ke rakhna.' },
      { type: 'boss', boss: 'mahatamas' },
    ],
    outro: 'Chhah ansh ek ho kar jyoti ban gaye. Mahatamas us roshni mein pighal gaya. Par uski aakhri saans Damodar ki or bhaagi…',
  },
  {
    id: 24, act: 4, title: 'Suryoday', place: 'Damodar Gaon', scene: 'suryoday',
    story: { title: 'Dashami ki Subah', text: 'Jahan kahani shuru hui thi — Damodar ka gaon. Sooraj ugne mein bas kuch pal baaki. Tamas ki aakhri chhaya gaon ki aarti bujhana chahti hai.' },
    steps: [
      { type: 'wave', label: 'Aakhri chhaya', enemies: [['bhoot', 6], ['jalbhoot', 3]] },
      { type: 'defend', label: 'Suryoday tak aarti bachao', time: 120, pool: ['bhoot', 'jalbhoot', 'agnipishach', 'rakshas', 'himrakshas'], every: 2.0, maxAlive: 9, aartiHp: 320 },
      { type: 'wave', label: 'Andhkaar ki aakhri saans', enemies: [['himrakshas', 2], ['rakshas', 2], ['jalbhoot', 3], ['agnipishach', 3]] },
    ],
    outro: 'Sooraj Damodar ke upar uga. Is baar andhera sach mein khatam hua.',
  },
];

export const ENDING = [
  { title: 'Vijay', img: 'scenes/suryoday.jpg', text: 'Navami ki raat beet gayi. Dashami ki subah Hundru se Himalaya tak, poore Bharat mein deepak jal rahe the.' },
  { title: 'Rishi', img: 'story/dawn.jpg', text: 'Rishi ne trishul Guru ko lautaya. "Jyoti kabhi bujhti nahi, Rishi — bas kisi ke haath ka intezaar karti hai."' },
  { title: 'Samaapt', img: 'story/guru.jpg', text: 'Dhanyavaad khelne ke liye. Ab "Tirtha Yatra" (endless) mode mein apni taakat aazmao, ya Hard mode mein kahani dobara khelo.' },
];

// endless mode: a new random scene and a harder wave every round
export function yatraWave(n) {
  const pool = n < 3 ? ['bhoot'] : n < 6 ? ['bhoot', 'bhoot', 'pishach', 'rakshas'] : n < 12 ? ['bhoot', 'pishach', 'rakshas', 'jalbhoot', 'agnipishach'] : ['jalbhoot', 'agnipishach', 'rakshas', 'himrakshas'];
  const count = 3 + Math.floor(n * 1.4);
  const enemies = {};
  for (let i = 0; i < count; i++) { const t = pool[Math.floor(Math.random() * pool.length)]; enemies[t] = (enemies[t] || 0) + 1; }
  if (n % 5 === 4) { const B = ['andhvir', 'shilaasur', 'vanrakshas', 'grahanasur', 'jalakshas', 'marukaal', 'himdaitya', 'tamasur', 'mahatamas']; return { type: 'boss', boss: B[Math.floor(n / 5) % B.length] }; }
  return { type: 'wave', label: `Yatra — Lehar ${n + 1}`, enemies: Object.entries(enemies) };
}
