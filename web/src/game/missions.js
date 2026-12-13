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
    outro: 'Tamasur ki chhaya bikhar gayi. Damodar ke upar sooraj ugta hai — aur har tirtha ki jyoti phir jal uthti hai.',
  },
];

export const ENDING = [
  { title: 'Vijay', img: 'story/dawn.jpg', text: 'Navami ki raat beet gayi. Dashami ki subah poore Bharat mein deepak jal rahe the.' },
  { title: 'Rishi', img: 'story/dawn.jpg', text: 'Rishi ne trishul Guru ko lautaya. "Jyoti kabhi bujhti nahi, Rishi — bas kisi ke haath ka intezaar karti hai."' },
  { title: 'Samaapt', img: 'story/guru.jpg', text: 'Dhanyavaad khelne ke liye. Ab "Tirtha Yatra" (endless) mode mein apni taakat aazmao, ya Hard mode mein kahani dobara khelo.' },
];

// endless mode: a new random scene and a harder wave every round
export function yatraWave(n) {
  const pool = n < 3 ? ['bhoot'] : n < 6 ? ['bhoot', 'bhoot', 'pishach', 'rakshas'] : ['bhoot', 'pishach', 'rakshas', 'rakshas'];
  const count = 3 + Math.floor(n * 1.4);
  const enemies = {};
  for (let i = 0; i < count; i++) { const t = pool[Math.floor(Math.random() * pool.length)]; enemies[t] = (enemies[t] || 0) + 1; }
  if (n % 5 === 4) return { type: 'boss', boss: ['andhvir', 'shilaasur', 'tamasur'][Math.floor(n / 5) % 3] };
  return { type: 'wave', label: `Yatra — Lehar ${n + 1}`, enemies: Object.entries(enemies) };
}
