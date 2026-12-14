// =============================================================================
// ui.js — every screen that is HTML (not 3D): menus, HUD, story slides, shop.
// WHY: Text, buttons and bars are sharper, more accessible (keyboard focus,
//      screen-reader labels) and much easier to style in HTML/CSS than in WebGL.
// WHAT: UI.screen(name, ...) swaps the full-screen overlay; UI.hud(...) updates
//       bars every frame; toast(), floatText(), loading() for feedback.
// NEXT: game.js calls these; buttons call back into game.js via `actions`.
// =============================================================================
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(actions) {
    this.a = actions;                      // callbacks into the game
    this.overlay = $('#overlay');
    this.hudEl = $('#hud');
    this.toastEl = $('#toast');
    this.dmgLayer = $('#dmg');
    this.loadEl = $('#loading');
    // keyboard navigation for menus: arrows move focus, Enter/Space clicks
    addEventListener('keydown', (e) => {
      if (this.overlay.hidden) return;
      const btns = [...this.overlay.querySelectorAll('button:not([disabled])')];
      if (!btns.length) return;
      const i = btns.indexOf(document.activeElement);
      if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { btns[(i + 1) % btns.length].focus(); e.preventDefault(); }
      if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { btns[(i - 1 + btns.length) % btns.length].focus(); e.preventDefault(); }
    });
  }

  show(html, cls = '') {
    this.overlay.className = cls; this.overlay.innerHTML = html; this.overlay.hidden = false;
    this.overlay.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { this.a.sfx('ui'); this.a[b.dataset.a]?.(b.dataset.v); }));
    const first = this.overlay.querySelector('button'); if (first) setTimeout(() => first.focus(), 30);
  }
  hide() { this.overlay.hidden = true; this.overlay.innerHTML = ''; }

  // ---------------- MAIN MENU ----------------
  menu(save) {
    const started = save.unlocked > 1;
    this.show(`
      <div class="menu">
        <div class="title"><span class="t1">RISHI</span><span class="t2">The Tamas War</span><span class="t3">Final Edition · 24 missions, 4 adhyay</span></div>
        <div class="col">
          <button data-a="continue">${started ? 'Kahani Jaari Rakho' : 'Kahani Shuru Karo'}</button>
          <button data-a="missions">Mission Chuno</button>
          <button data-a="yatra">Tirtha Yatra <small>(endless)</small></button>
          <button data-a="photo">Apni Photo se Arena <small>(AI depth)</small></button>
          <button data-a="shop">Upgrades <small>· ${save.orbs} Jyoti</small></button>
          <button data-a="settings">Settings</button>
          <button data-a="controls">Controls</button>
          <button data-a="credits">Credits</button>
          <button data-a="quit" class="ghost">Exit</button>
        </div>
      </div>`, 'menu-bg');
  }

  missions(save, list) {
    // v2: 24 missions grouped into 4 Adhyay (acts) so the list stays readable
    const ACTS = { 1: 'Adhyay 1 — Navami ki Raat', 2: 'Adhyay 2 — Jharkhand ki Jyoti', 3: 'Adhyay 3 — Bharat Yatra', 4: 'Adhyay 4 — Antim Jyoti' };
    let html = '', cur = 0;
    list.forEach((m, i) => {
      const act = m.act || 1;
      if (act !== cur) { if (cur) html += '</div>'; html += `<h3 class="acthead">${esc(ACTS[act])}</h3><div class="grid">`; cur = act; }
      const locked = i + 1 > save.unlocked;
      const star = save.stars[i] ? '★'.repeat(save.stars[i]) : '';
      html += `<button data-a="startMission" data-v="${i}" ${locked ? 'disabled' : ''}><b>${m.id}. ${esc(m.title)}</b><small>${esc(m.place)} ${locked ? '🔒' : star}</small></button>`;
    });
    html += '</div>';
    this.show(`<div class="panel wide"><h2>Mission Chuno</h2><div class="mscroll">${html}</div><button data-a="back" class="ghost">Wapas</button></div>`);
  }

  // ---------------- STORY SLIDES (Sohrai-painting style frame) ----------------
  story(slides, done) {
    let i = 0;
    const render = () => {
      const s = slides[i];
      // Raji-style cutscene: a full painting (shadow-puppet / scene art) with the text in a scroll below
      const img = s.img || slides.fallbackImg;
      this.show(`<div class="story">${img ? `<div class="storyart" style="background-image:url('./${esc(img)}')"></div>` : ''}<div class="sohrai"><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p>
        <div class="row"><button data-a="_next">${i < slides.length - 1 ? 'Aage ▸' : 'Shuru ▸'}</button><button data-a="_skip" class="ghost">Skip</button></div></div></div>`, 'story-bg');
    };
    this.a._next = () => { i++; if (i >= slides.length) { this.hide(); done(); } else render(); };
    this.a._skip = () => { this.hide(); done(); };
    render();
  }

  pause() {
    this.show(`<div class="panel"><h2>Ruko</h2><div class="col">
      <button data-a="resume">Jaari Rakho</button><button data-a="restart">Mission Dobara</button>
      <button data-a="settings">Settings</button><button data-a="controls">Controls</button><button data-a="toMenu" class="ghost">Main Menu</button></div></div>`);
  }

  result(win, title, lines, nextLabel) {
    this.show(`<div class="panel result ${win ? 'win' : 'lose'}"><h2>${esc(title)}</h2>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}
      <div class="col">${win ? `<button data-a="next">${esc(nextLabel || 'Aage')}</button><button data-a="shop">Upgrades</button>` : '<button data-a="restart">Phir Koshish Karo</button>'}
      <button data-a="toMenu" class="ghost">Main Menu</button></div></div>`);
  }

  shop(save, costs) {
    const U = save.upgrades;
    const row = (key, label, desc) => {
      const lvl = U[key], cost = costs(key, lvl), max = lvl >= 5;
      return `<div class="shoprow"><div><b>${label}</b> <span class="lvl">${'◆'.repeat(lvl)}${'◇'.repeat(5 - lvl)}</span><small>${desc}</small></div>
        <button data-a="buy" data-v="${key}" ${max || save.orbs < cost ? 'disabled' : ''}>${max ? 'MAX' : cost + ' Jyoti'}</button></div>`;
    };
    this.show(`<div class="panel"><h2>Upgrades <span class="orbs">◉ ${save.orbs} Jyoti</span></h2>
      ${row('hp', 'Prana', '+20 max health')}${row('dmg', 'Trishul Shakti', '+15% damage')}
      ${row('energy', 'Dhyan', 'Jyoti energy tez bharti hai')}${row('potion', 'Amrit', '+1 healing potion (H)')}
      <button data-a="back" class="ghost">Wapas</button></div>`);
  }

  settings(s) {
    const opt = (k, v, label) => `<button data-a="set" data-v="${k}:${v}" class="${s[k] === v ? 'on' : ''}">${label}</button>`;
    const vol = (k, label) => `<label>${label} <input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-vol="${k}"></label>`;
    this.show(`<div class="panel"><h2>Settings</h2>
      <div class="setrow"><span>Graphics (points)</span>${opt('quality', 'low', 'Low')}${opt('quality', 'medium', 'Medium')}${opt('quality', 'high', 'High')}</div>
      <div class="setrow"><span>Difficulty</span>${opt('difficulty', 'easy', 'Aasaan')}${opt('difficulty', 'normal', 'Normal')}${opt('difficulty', 'hard', 'Kathin')}</div>
      <div class="setrow"><span>Screen shake</span>${opt('shake', true, 'On')}${opt('shake', false, 'Off')}</div>
      <div class="setrow"><span>FPS counter</span>${opt('fps', true, 'On')}${opt('fps', false, 'Off')}</div>
      <div class="vols">${vol('master', 'Master')}${vol('music', 'Music')}${vol('sfx', 'Effects')}</div>
      <p class="note">Graphics badalne par agla scene naye points ke saath banega.</p>
      <button data-a="back" class="ghost">Wapas</button></div>`);
    this.overlay.querySelectorAll('[data-vol]').forEach((r) => r.addEventListener('input', () => this.a.volume(r.dataset.vol, +r.value)));
  }

  controls() {
    const rows = [['Chalna', 'W A S D / Arrow keys', 'Left stick'], ['Koodna', 'Space', 'A'], ['Dodge (bachao)', 'Shift / K', 'B'],
      ['Trishul vaar (combo x3)', 'J / Left click', 'X'], ['Heavy vaar (daba ke rakho)', 'L / Right click', 'Y'], ['Jyoti Astra (50 energy)', 'Q', 'RB'],
      ['Amrit (heal)', 'H', 'LB'], ['Deepak jalana', 'E (daba ke rakho)', 'RT'], ['Pause', 'Esc', 'Start']];
    this.show(`<div class="panel"><h2>Controls</h2><table>${rows.map((r) => `<tr><td>${r[0]}</td><td><kbd>${r[1]}</kbd></td><td>${r[2]}</td></tr>`).join('')}</table>
      <button data-a="back" class="ghost">Wapas</button></div>`);
  }

  credits() {
    this.show(`<div class="panel credits"><h2>Credits</h2>
      <p><b>Game, story & design:</b> Kanak Prabhakar</p>
      <p>Scenes aur kahani ki paintings: Canva AI se banayi gayi (Kanak ke prompts). Sound aur music code se bana hai.</p>
      <p><b>3D characters:</b> Canva image → TRELLIS (Microsoft, MIT) se 3D model → game mein auto-rig.</p>
      <p><b>Three.js</b> (MIT, incl. GLTFLoader) · <b>Simplex noise GLSL</b> — Ashima Arts / Stefan Gustavson (MIT)</p>
      <p><b>Apni Photo mode:</b> Depth Anything V2 Small (Apache-2.0) via Transformers.js (Apache-2.0)</p>
      <p>Inspired by Bharat ke tirtha: Rajrappa, Kashi, Hampi, Ellora, Hundru, Netarhat, Deoghar, Konark, Madurai, Himalaya — aur Jharkhand ki Sohrai kala.</p>
      <p>© 2026 Kanak Prabhakar · kanakprabhakar.online</p>
      <button data-a="back" class="ghost">Wapas</button></div>`);
  }

  photoPicker() {
    this.show(`<div class="panel"><h2>Apni Photo se Arena</h2>
      <p>Koi bhi photo chuno — apna gaon, college, koi mandir. AI uski depth nikaal kar use 3D yuddh-bhoomi bana dega, aur wahan Tamas ki lehrein aayengi.</p>
      <p class="note">Pehli baar AI model (~25 MB) internet se download hota hai. Photo aapke computer se bahar kahin nahi jaati.</p>
      <label class="file">Photo chuno<input type="file" accept="image/*" id="photoIn"></label>
      <button data-a="back" class="ghost">Wapas</button></div>`);
    $('#photoIn').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) this.a.photoChosen(f); });
  }

  // ---------------- LOADING ----------------
  loading(on, text = '') { this.loadEl.hidden = !on; this.loadEl.querySelector('p').textContent = text; }

  // ---------------- HUD (updated every frame) ----------------
  hudVisible(v) { this.hudEl.hidden = !v; }
  hud(p, info) {
    if (!this._h) this._h = { hp: $('#hpfill'), en: $('#enfill'), pot: $('#potions'), orbs: $('#orbcount'), obj: $('#objective'), boss: $('#bossbar'), bossFill: $('#bossfill'), bossName: $('#bossname'), aarti: $('#aartibar'), aartiFill: $('#aartifill'), fps: $('#fps'), prompt: $('#prompt') };
    const h = this._h;
    h.hp.style.width = (p.hp / p.maxHp) * 100 + '%';
    h.en.style.width = p.energy + '%'; h.en.classList.toggle('ready', p.energy >= 50);
    h.pot.textContent = '⚱'.repeat(p.potions) || '—';
    h.orbs.textContent = info.orbs;
    if (h.obj.textContent !== info.objective) h.obj.textContent = info.objective;
    h.boss.hidden = !info.boss;
    if (info.boss) { h.bossFill.style.width = (info.boss.hp / info.boss.maxHp) * 100 + '%'; h.bossName.textContent = info.boss.name + (info.boss.phase > 1 ? ` · Charan ${info.boss.phase}` : ''); }
    h.aarti.hidden = !info.aarti;
    if (info.aarti) h.aartiFill.style.width = (info.aarti.hp / info.aarti.max) * 100 + '%';
    h.fps.hidden = !info.showFps; if (info.showFps) h.fps.textContent = info.fps + ' FPS · ' + info.points;
    h.prompt.hidden = !info.prompt; if (info.prompt) h.prompt.textContent = info.prompt;
  }

  toast(text, ms = 2600) {
    const d = document.createElement('div'); d.className = 'toastmsg'; d.textContent = text;
    this.toastEl.appendChild(d); setTimeout(() => d.classList.add('out'), ms); setTimeout(() => d.remove(), ms + 600);
  }

  // floating damage numbers projected from 3D to the screen
  floatText(x, y, text, cls = '') {
    const d = document.createElement('div'); d.className = 'dmgnum ' + cls; d.textContent = text;
    d.style.left = x + 'px'; d.style.top = y + 'px'; this.dmgLayer.appendChild(d); setTimeout(() => d.remove(), 900);
  }

  banner(text, sub = '') {
    const b = $('#banner'); b.innerHTML = `<div>${esc(text)}</div><small>${esc(sub)}</small>`; b.className = 'show';
    clearTimeout(this._bt); this._bt = setTimeout(() => (b.className = ''), 2600);
  }
}
