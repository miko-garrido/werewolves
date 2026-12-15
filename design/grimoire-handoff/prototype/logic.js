const ART = @@ART@@;
const ROLES = @@ROLES@@;
const BY = {}; ROLES.forEach((r, i) => { r.i = i; BY[r.k] = r; });
const WOLF = ['Werewolf', 'Alpha_Werewolf', 'Backlash_Werewolf', 'Tough_Werewolf'];
const NAMES = ['Ana', 'Bruno', 'Kenji', 'Lia', 'Marco', 'Noor', 'Theo', 'Yuki'];
const JOIN = { en: 'Join Lobby', es: 'Unirse', de: 'Beitreten', zh: '加入大厅', pt: 'Entrar no Lobby', fr: 'Rejoindre le salon' };
const TEAM = { Villagers: ['Villagers', 'color:#1c2450'], Werewolves: ['Werewolves', 'color:#741510'], Neutral: ['Neutral', 'color:#5a2a5c'], Monster: ['Monster', 'color:#5a2a5c'], Serial_Killer: ['Serial Killer', 'color:#5a2a5c'] };
const COL = { join: '#c98f7a', lobby: '#c98f7a', cast: '#a9b07a', rules: '#8fa6b8', guide: '#c7a35e', night: '#8d95bd', day: '#d8b35a', trial: '#c4694f', pass: '#b98fa6', log: '#b98fa6', over: '#c98f7a' };
const ICON = { join: 7, lobby: 7, cast: 2, rules: 4, guide: 3, night: 0, day: 1, trial: 4, log: 6, pass: 5, over: 2 };
const LABEL = { join: 'Sign in', lobby: 'Lobby', cast: 'Characters', rules: 'House rules', guide: 'How to play', night: 'Night', day: 'Accusation', trial: 'Lynch Vote', log: 'Game Log', over: 'Game Over', pass: 'Pass the book' };
const MOOD = { night: 'night', day: 'day', trial: 'trial' };
const PROMPTS = ['Who looks the most suspicious right now?', 'Who would die first in a zombie apocalypse?', 'Who has the cutest smile?', 'Who is the most lightweight drinker?'];
const pos = (i, c, r) => `background-position:${((i % c) / (c - 1) * 100).toFixed(2)}% ${(Math.floor(i / c) / (r - 1) * 100).toFixed(2)}%`;
const thumb = (k) => pos(BY[k].i, 6, 4);
const art = (w, f) => (f.team === 'Werewolves' ? w : w);
const clock = (s) => `${Math.floor(s / 60)}:${('0' + (s % 60)).slice(-2)}`;

const entry = (e) => { const t = e.text, i = e.priv ? 6 : /begun: Night/.test(t) ? 0 : /begun: Acc/.test(t) ? 1 : /killed\.|lynched! They|killed They/.test(t) ? 2 : /trial|lynched/.test(t) ? 4 : 7; return { text: t, cls: e.priv ? 'priv' : '', st: `--i:${(i / 7 * 100).toFixed(2)}%` }; };

class Component extends DCLogic {
  state = {
    phase: 'closed', view: 'join', side: 'R', wet: false, flat: false, size: null,
    name: '', code: 'W', lang: 'en', error: '', gameCode: 'W', signed: false, inGame: false,
    players: [], chat: [], draft: '', roles: ['Villager', 'Werewolf', 'Seer', 'Witch', 'Hunter', 'Cupid'], sel: 'Seer', startMsg: '',
    pnp: false, solo: false, pg: true, ghost: true, noTime: false, adminChat: false, tn: '90', ta: '90', tl: '60', saved: true, newCode: '',
    round: 1, game: 'night', left: 90, total: 90, paused: false, log: [], news: '', acc: {}, target: null, target2: null, slot: 1, potion: 'heal', acted: false, vision: '', actErr: '', feedback: '',
    slept: false, sleepers: 1, vote: '', result: '', accused: null, actor: null, done: [], winner: null, voted: false, votes: 2, slip: null,
  };
  rootEl = null; stageEl = null; canvasEl = null; eng = null; timers = [];
  root = (e) => { this.rootEl = e; };
  stage = (e) => { this.stageEl = e; if (e && this.lastM) e.style.transform = this.lastM; else if (e) this.place(); };
  canvas = (e) => { this.canvasEl = e; };

  later(fn, ms) { const t = setTimeout(() => { if (!this.gone) fn(); }, ms); this.timers.push(t); return t; }
  isStill() { return this.props.mode === 'still'; }
  roleOf(p) { return BY[p.role] || BY.Villager; }

  componentDidMount() {
    const start = this.props.view || '';
    if (start && start !== 'closed') this.seed(start);
    this.measure();
    if (this.isStill()) return;
    const G = window.Grimoire; const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      if (!G) throw new Error('scene script missing');
      const probe = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2'); if (!probe) throw new Error('no WebGL'); const lose = probe.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      this.eng = G.create({ canvas: this.canvasEl, art: ART, reduce, box: this.box, onMatrix: (m) => { this.lastM = m; if (this.stageEl) this.stageEl.style.transform = m; } });
      this.fit(); this.sync();
    } catch (e) { console.warn('3D view unavailable, showing flat pages', e); this.setState({ flat: true }); }
    this.ro = new ResizeObserver(() => { this.measure(); this.fit(); }); this.ro.observe(this.rootEl);
    this.onVis = () => this.eng && this.eng.visible(!document.hidden && this.seen !== false); document.addEventListener('visibilitychange', this.onVis);
    if (window.IntersectionObserver) { this.io = new IntersectionObserver((es) => { this.seen = es[es.length - 1].isIntersecting; this.onVis(); }); this.io.observe(this.rootEl); }
    this.tick = setInterval(() => this.second(), 1000);
  }
  componentWillUnmount() { this.gone = true; this.timers.forEach(clearTimeout); clearInterval(this.tick); this.ro && this.ro.disconnect(); this.io && this.io.disconnect(); document.removeEventListener('visibilitychange', this.onVis); this.eng && this.eng.destroy(); }
  componentDidUpdate() { this.sync(); if (this.isStill() || this.state.flat) this.place(); }

  box = (p) => [-(p.pw + 140), -(p.ph / 2 + 90)];
  measure() { const e = this.rootEl; if (!e) return; const w = e.clientWidth, h = e.clientHeight; if (!w || !h) return; const s = this.state.size; if (!s || s.w !== w || s.h !== h) this.setState({ size: { w, h } }); }
  fit() { if (!this.eng || !this.rootEl) return; this.eng.resize(this.rootEl.clientWidth, this.rootEl.clientHeight, window.devicePixelRatio || 1); }
  plan() { const s = this.state.size || { w: 1440, h: 900 }; return window.Grimoire ? window.Grimoire.plan(s.w, s.h) : { single: s.w / s.h < 0.95, pw: s.w / s.h < 0.95 ? Math.min(620, Math.max(360, s.w * 0.98)) : 600, ph: 780 }; }
  place() {
    if (!this.stageEl || this.eng) return; const s = this.state.size; if (!s) return; const p = this.plan(), sd = this.state.side === 'R' ? 1 : -1;
    if (window.Grimoire) this.stageEl.style.transform = window.Grimoire.stillMatrix(s.w, s.h, sd, (q) => this.box(q)[0], (q) => this.box(q)[1]);
    else { const k = Math.min(s.w / (p.single ? p.pw : p.pw * 2 + 120), s.h / (p.ph + 110)); const ox = p.single ? (sd > 0 ? 140 + p.pw * 1.5 : 140 + p.pw * 0.5) : 140 + p.pw; this.stageEl.style.transform = `translate(${s.w / 2}px,${s.h / 2}px) scale(${k}) translate(${-ox}px,${-(p.ph / 2 + 70)}px)`; }
  }
  mood() { const s = this.state; if (!s.inGame) return 'dusk'; if (s.view === 'pass' || s.view === 'log' || s.view === 'cast' || s.view === 'guide') return MOOD[s.game] || 'dusk'; return MOOD[s.view] || 'dusk'; }
  sync() {
    const g = this.eng; if (!g) return; const s = this.state; g.mood(this.mood()); g.side(s.side === 'R' ? 1 : -1);
    g.burn(s.inGame && !s.noTime && s.total && s.game !== 'over' ? s.left / s.total : 1);
    const key = JSON.stringify([s.phase === 'closed' ? 0 : 1, this.tabSpec()]); if (key !== this.tabKey) { this.tabKey = key; g.setTabs(this.tabSpec()); }
    const p = this.plan(); const sl = !p.single && this.slipKind() ? { x: p.pw, y: -90, w: 240, h: 330, rot: 7, color: '#e9d6b4' } : null; const sk = JSON.stringify(sl); if (sk !== this.slipKey) { this.slipKey = sk; g.setSlip(sl); }
  }
  slipKind() { const s = this.state; if (s.phase === 'closed' || !s.signed) return ''; if (s.inGame) return s.pnp || s.game === 'over' ? '' : 'admin'; return 'qr'; }

  /* ---- tabs ---- */
  tabNames() { const s = this.state; if (!s.signed) return ['join', 'cast', 'guide']; if (!s.inGame) return ['lobby', 'cast', 'rules', 'guide']; if (s.game === 'over') return ['over', 'cast', 'guide']; if (s.pnp) return ['pass', 'cast', 'guide']; return [s.game, 'log', 'cast', 'guide']; }
  tabSpec() {
    const p = this.plan(), v = this.state.view, names = this.tabNames(), cur = (n) => n === v || (n === 'pass' && this.state.actor !== null);
    if (p.single) { const w = (p.pw - 20) / 4 - 4; const out = []; for (const sd of [-1, 1]) names.forEach((n, i) => out.push({ n, x: (sd < 0 ? -p.pw : 0) + 10 + i * (w + 4), w, out: cur(n) ? 66 : 54, color: COL[n], sd })); return out; }
    const X = [-556, -380, 64, 240]; return names.map((n, i) => ({ n, x: names.length === 3 && i ? X[i + 1] : X[i], w: 164, out: cur(n) ? 72 : 50, color: COL[n], sd: 0 }));
  }
  order(v) { const n = this.tabNames().indexOf(v); return n < 0 ? 0 : n; }
  go(v, patch, dir) {
    if (this.busy) { if (patch) this.later(() => this.go(v, patch, dir), 250); return; } const s = this.state; if (v === s.view && !patch) return;
    const d = dir || (this.order(v) >= this.order(s.view) ? 1 : -1); const side = v === 'join' ? 'R' : 'L';
    const next = { ...(patch || {}), view: v, side, slip: null };
    if (!this.eng) { this.setState({ ...next, wet: false }); return; }
    this.busy = true; this.setState({ wet: true, slip: null });
    this.later(() => this.eng.turn(d, () => this.setState(next), () => { this.busy = false; this.setState({ wet: false }); }), 170);
  }

  /* ---- opening ---- */
  openBook = () => { if (this.state.phase !== 'closed') return; if (!this.eng) { this.setState({ phase: 'open' }); return; } this.eng.hover(false); this.setState({ phase: 'opening', wet: true }); this.eng.open(() => this.setState({ phase: 'open', wet: false })); };
  hoverOn = () => this.eng && this.eng.hover(true);
  hoverOff = () => this.eng && this.eng.hover(false);
  look = (e) => { if (!this.eng || this.state.phase !== 'closed') return; const r = this.rootEl.getBoundingClientRect(); this.eng.look((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); };
  turnL = () => this.setState({ side: 'L' });
  turnR = () => this.setState({ side: 'R' });

  /* ---- sign in ---- */
  join = (e) => {
    e.preventDefault(); const s = this.state, n = s.name.trim();
    if (!n) return this.setState({ error: 'Name is required (no special chars).' });
    if (!s.code.trim()) return this.setState({ error: 'Game code is required.' });
    if (s.code.trim().toUpperCase() !== s.gameCode) return this.setState({ error: 'Invalid game code.' });
    this.go('lobby', { error: '', signed: true, ...this.newLobby(n) }, 1);
  };
  newLobby(n) { const others = NAMES.filter((x) => x.toLowerCase() !== n.toLowerCase()).slice(0, 7); return { players: [n, ...others].map((name, id) => ({ id, name, alive: true, admin: id === 0, role: '' })), chat: [{ who: 'Marco', text: 'Who has the snacks?' }, { who: 'Lia', text: 'Last time Theo was the Fool and nobody noticed.' }, { who: 'Yuki', text: 'ready when you are' }], draft: '' }; }
  send = (e) => { e.preventDefault(); const s = this.state, t = s.draft.trim(); if (!t) return; this.setState({ chat: [...s.chat, { who: this.you().name, text: t }], draft: '' }); this.later(() => this.rootEl.querySelectorAll('.msgs').forEach((m) => { m.scrollTop = m.scrollHeight; }), 40); };
  you() { return this.state.players[0] || { name: this.state.name || 'You', role: 'Seer', alive: true, id: 0 }; }

  /* ---- roles ---- */
  wolvesFor(n) { return n >= 4 && n <= 6 ? 1 : n <= 8 ? 2 : n <= 11 ? 3 : n <= 16 ? 4 : Math.max(1, Math.floor(n * 0.25)); }
  deal() {
    const s = this.state, n = s.players.length, r = s.roles; const extra = Math.max(0, this.wolvesFor(n) - r.filter((k) => WOLF.includes(k)).length); const over = r.length + extra - n;
    const list = [...r, ...Array(extra).fill('Werewolf')]; while (list.length < n) list.push('Villager');
    const c = {}; list.forEach((k) => { c[k] = (c[k] || 0) + 1; }); const text = over > 0 ? `Too many roles selected! Deselect ${over} role(s).` : Object.entries(c).map(([k, q]) => { const nm = BY[k].n; return q > 1 ? `${q} ${/wolf$/i.test(nm) ? nm.replace(/wolf$/i, 'wolves') : nm + 's'}` : nm; }).join(', ');
    return { list, over, text };
  }
  toggleRole(k) { const r = this.state.roles; this.setState({ roles: r.includes(k) ? r.filter((x) => x !== k) : [...r, k] }); }
  randomRoles = () => { const n = Math.max(4, this.state.players.length); let best = null, bd = 9; for (let i = 0; i < 100; i++) { const q = 2 + Math.floor(Math.random() * (Math.min(24, n) - 1)); const set = ROLES.map((r) => r.k).sort(() => 0.5 - Math.random()).slice(0, q); const extra = Math.max(0, this.wolvesFor(n) - set.filter((k) => WOLF.includes(k)).length); if (set.length + extra > n) continue; const d = Math.abs(set.reduce((a, k) => a + BY[k].r, 0)); if (d < bd) { bd = d; best = set; } if (d <= 0.5) break; } if (best) this.setState({ roles: best }); };

  /* ---- the game ---- */
  start = () => {
    const s = this.state, d = this.deal(); if (d.over > 0 || s.players.length < 4) return; const mine = this.props.you || 'Seer'; let list = [...d.list]; const at = list.indexOf(mine); if (at >= 0) list.splice(at, 1); else { const v = list.lastIndexOf('Villager'); if (WOLF.includes(mine) && list.includes('Werewolf')) list.splice(list.indexOf('Werewolf'), 1); else list.splice(v >= 0 ? v : 0, 1); }
    list.sort(() => 0.5 - Math.random()); const players = s.players.map((p, i) => ({ ...p, alive: !(i === 0 && this.props.dead), role: i === 0 ? mine : list[i - 1] }));
    const log = [{ text: 'A new phase has begun: Night.' }]; if (WOLF.includes(mine)) { const m = players.filter((p) => p.id && WOLF.includes(p.role)).map((p) => p.name); log.push({ priv: true, text: m.length ? `You are a Werewolf. Your fellow Werewolves are: ${m.join(', ')}.` : 'You are the lone Werewolf.' }); }
    this.go(s.pnp ? 'pass' : 'night', { inGame: true, players, log, round: 1, ...this.fresh('night'), winner: null, voted: false, votes: 2, noTime: s.noTime || s.pnp }, 1);
  };
  fresh(g) { const s = this.state; const t = Math.max(30, parseInt(g === 'night' ? s.tn : g === 'day' ? s.ta : s.tl, 10) || 60); return { game: g, left: t, total: t, target: null, target2: null, slot: 1, acted: false, vision: '', actErr: '', feedback: '', slept: false, sleepers: 1, vote: '', result: '', done: [], actor: null, ...(g === 'day' ? { acc: {} } : {}) }; }
  second() { const s = this.state; if (!s.inGame || s.noTime || s.paused || s.game === 'over' || s.phase !== 'open' || s.left <= 0) return; this.setState({ left: s.left - 1 }); }
  actorP() { const s = this.state; return s.actor === null ? this.you() : s.players.find((p) => p.id === s.actor) || this.you(); }
  advanceSoon(ms) { clearTimeout(this.adv); this.adv = this.later(() => this.nextPhase(), ms); }
  nextPhase = () => {
    clearTimeout(this.adv); const s = this.state; if (!s.inGame || s.game === 'over') return; let { players, log, round, acc, accused } = s; let g = 'day', news = '';
    const alive = () => players.filter((p) => p.alive);
    const kill = (id) => { players = players.map((p) => (p.id === id ? { ...p, alive: false } : p)); };
    if (s.game === 'night') {
      const wolfTarget = WOLF.includes(this.you().role) && s.target > 0 ? s.target : null; const prey = alive().filter((p) => p.id && !WOLF.includes(p.role)); const v = wolfTarget !== null ? players.find((p) => p.id === wolfTarget) : prey[(round * 3) % Math.max(1, prey.length)];
      const mine = this.roleOf(this.you()).k; const saved = v && ((mine === 'Bodyguard' && s.target === v.id) || (mine === 'Witch' && s.potion === 'heal' && s.target === v.id));
      if (v && !saved) { kill(v.id); news = `Remnants of a body were found! ${v.name} was killed. They were a ${BY[v.role].n}.`; } else news = 'The sun rises, and no one was killed.';
      log = [...log, { text: news }, { text: 'A new phase has begun: Accusation.' }]; g = 'day';
    } else if (s.game === 'day') {
      const top = Object.entries(acc).sort((a, b) => b[1] - a[1]); if (top.length && (top.length < 2 || top[0][1] > top[1][1])) { accused = +top[0][0]; const a = players.find((p) => p.id === accused); log = [...log, { text: `${a.name} is on trial!` }]; g = 'trial'; } else { log = [...log, { text: 'No accusations. Sleeping...' }, { text: 'A new phase has begun: Night.' }]; g = 'night'; round += 1; }
    } else {
      const a = players.find((p) => p.id === accused); const yes = s.vote === 'YES' || (s.vote === '' && s.pnp && s.done.length); if (a && yes) { kill(a.id); log = [...log, { text: `${a.name} was lynched! They were a ${BY[a.role].n}.` }]; if (a.role === 'Fool') return this.finish(players, [...log, { text: `The Fool ${a.name} tricked you all and got lynched for a Solo Win!` }], 'Fool'); } else log = [...log, { text: 'No one was lynched.' }];
      log = [...log, { text: 'A new phase has begun: Night.' }]; g = 'night'; round += 1;
    }
    const w = alive().filter((p) => WOLF.includes(p.role)).length, o = alive().length - w; if (!w) return this.finish(players, log, 'Villagers'); if (w >= o) return this.finish(players, log, 'Werewolves');
    const patch = { ...this.fresh(g), players, log, round, news: news || s.news, accused, slip: null }; const show = s.pnp ? 'pass' : g; if (s.pnp || s.view === s.game || s.view === 'pass') this.go(show, patch, 1); else this.setState(patch);
  };
  finish(players, log, winner) { this.go('over', { players, log, winner, game: 'over', actor: null, slip: null, left: 0 }, 1); }
  settle(extra) { const s = this.state; if (s.pnp && s.actor !== null) { this.setState({ ...extra, done: [...s.done, s.actor] }); return; } this.setState(extra); this.advanceSoon(s.game === 'night' ? 6500 : 4200); }
  actNight = () => {
    const s = this.state, r = this.roleOf(this.actorP()), two = r.k === 'Cupid' || r.k === 'Backlash_Werewolf'; const nm = (id) => (id === -1 || id === null ? 'Nobody' : (s.players.find((p) => p.id === id) || {}).name);
    if (two && s.target === s.target2) return this.setState({ actErr: 'Cannot select the same person twice!' });
    const pot = { heal: 'Heal Potion', poison: 'Poison Potion', none: 'nothing' }[s.potion]; const f = r.f.replace('{target}', nm(s.target)).replace('{target2}', nm(s.target2)).replace('{potion}', pot); let vision = '';
    if ((r.k === 'Seer' || r.k === 'Random_Seer' || r.k === 'Sorcerer') && s.target > -1) { const t = s.players.find((p) => p.id === s.target), w = WOLF.includes(t.role) || t.role === 'Monster'; vision = `Your vision reveals that ${t.name} is a ${r.k === 'Sorcerer' ? BY[t.role].n : w ? 'Werewolf' : 'Villager'}.`; }
    this.settle({ acted: true, actErr: '', feedback: f, vision, log: vision && !s.pnp ? [...s.log, { priv: true, text: vision }] : s.log });
  };
  accuse = () => {
    const s = this.state, t = s.target; const acc = { ...s.acc }; const who = this.actorP(); if (t > -1) acc[t] = (acc[t] || 0) + 1; const log = [...s.log, { text: `${who.name} accuses ${t === -1 ? 'Nobody' : s.players.find((p) => p.id === t).name}!` }];
    const extra = { acted: true, acc, log }; if (s.pnp) return this.settle(extra); this.setState(extra);
    const others = s.players.filter((p) => p.alive && p.id); others.slice(0, 5).forEach((p, i) => this.later(() => { const q = this.state; if (q.game !== 'day') return; const pick = i % 3 === 2 || t === -1 ? others[(i + 2) % others.length].id : t; if (pick === p.id) return; this.setState({ acc: { ...q.acc, [pick]: (q.acc[pick] || 0) + 1 }, log: [...q.log, { text: `${p.name} accuses ${q.players.find((z) => z.id === pick).name}!` }] }); }, 500 + i * 520)); this.advanceSoon(5200);
  };
  castVote(v) { const s = this.state; if (s.pnp) return this.settle({ vote: v }); this.setState({ vote: v, result: 'Waiting for result...' }); this.advanceSoon(3000); }
  sleep = () => { this.setState({ slept: true, sleepers: this.state.sleepers + 1 }); };
  rematch = () => { const n = this.state.players.length; this.setState({ voted: true, votes: 3 }); for (let i = 4; i <= n; i++) this.later(() => this.setState({ votes: i }), (i - 3) * 380); this.later(() => this.go('lobby', { inGame: false, game: 'night', winner: null, log: [], players: this.state.players.map((p) => ({ ...p, alive: true, role: '' })), noTime: this.state.pnp ? true : this.state.noTime }, -1), (n - 2) * 380 + 900); };

  /* ---- pass and play ---- */
  askWho(p) { this.setState({ slip: { kind: 'who', title: 'Identity Check', text: `Are you ${p.name}?`, yes: `Yes, I am ${p.name}`, no: 'No, go back', onYes: () => this.setState({ slip: { kind: 'ready', title: 'Confirm Identity', text: `Make sure ${p.name} has the device. Don't show the screen to anyone else.`, yes: 'I am Ready', no: 'Cancel', onYes: () => this.go(this.state.game, { actor: p.id, target: null, target2: null, slot: 1, acted: false, vision: '', feedback: '', vote: '', slept: false, slip: null }, 1) } }) } }); }
  askForce = () => this.setState({ slip: { kind: 'force', title: 'Force Next Phase', text: 'This will skip remaining turns for this phase. Are you sure?', yes: 'Yes, Force Next Phase', no: 'Cancel', onYes: () => { this.setState({ slip: null }); this.nextPhase(); } } });
  backToHub = () => { const s = this.state; const all = s.players.filter((p) => p.alive).every((p) => s.done.includes(p.id)); this.go('pass', { actor: null }, -1); if (all) this.later(() => this.nextPhase(), 1600); };

  /* ---- slips ---- */
  openQr = () => this.setState({ slip: { kind: 'qr', qr: true, title: 'Scan to join' } });
  openAdmin = () => this.setState({ slip: { kind: 'admin', admin: true, title: 'Admin Controls' } });
  closeSlip = () => this.setState({ slip: null });
  togglePause = () => this.setState({ paused: !this.state.paused });

  set = (k) => (e) => this.setState({ [k]: e.target.value, error: '' });
  setName = this.set('name'); setCode = this.set('code'); setLang = this.set('lang'); setDraft = this.set('draft'); setNewCode = this.set('newCode');
  setT = (k) => (e) => this.setState({ [k]: e.target.value, saved: false });
  setTn = this.setT('tn'); setTa = this.setT('ta'); setTl = this.setT('tl');
  saveTimers = () => { const f = (v) => String(Math.max(30, parseInt(v, 10) || 30)); const s = this.state; this.setState({ tn: f(s.tn), ta: f(s.ta), tl: f(s.tl), saved: true }); };
  saveCode = (e) => { e.preventDefault(); const c = this.state.newCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!c) return; this.go('join', { gameCode: c, code: c, newCode: '', signed: false, error: 'New code set. Re-login required.' }, -1); };
  addPlayer = () => { const s = this.state; const n = ['Iris', 'Otto', 'Pilar', 'Sami', 'Vera', 'Wim'].find((x) => !s.players.some((p) => p.name === x)); if (n) this.setState({ players: [...s.players, { id: Math.max(...s.players.map((p) => p.id)) + 1, name: n, alive: true, role: '' }] }); };

  /* ---- ready-made states for the still boards ---- */
  seed(v) {
    const roles = ['Seer', 'Hunter', 'Werewolf', 'Witch', 'Tough_Werewolf', 'Villager', 'Cupid', 'Villager']; roles[0] = this.props.you || 'Seer';
    const L = this.newLobby('Ana'); const base = { phase: 'open', view: v, name: 'Ana', side: v === 'join' ? 'R' : 'L' };
    const g = { signed: true, inGame: true, ...L, players: L.players.map((p, i) => ({ ...p, role: roles[i], alive: !(i === 0 && this.props.dead) })) };
    const died = { ...g, players: g.players.map((p) => (p.name === 'Bruno' ? { ...p, alive: false } : p)) }; const news = 'Remnants of a body were found! Bruno was killed. They were a Hunter.';
    const chat = [{ who: 'Noor', text: 'Kenji was very quiet last night.' }, { who: 'Kenji', text: 'I was asleep. Like a normal person.' }, { who: 'Theo', text: 'That is exactly what a wolf would say' }];
    const log = [{ text: 'A new phase has begun: Night.' }, { priv: true, text: 'Your vision reveals that Kenji is a Werewolf.' }, { text: news }, { text: 'A new phase has begun: Accusation.' }, { text: 'Ana accuses Kenji!' }, { text: 'Noor accuses Kenji!' }, { text: 'Kenji accuses Theo!' }, { text: 'Theo accuses Kenji!' }, { text: 'Kenji is on trial!' }];
    const m = {
      join: { name: '' }, lobby: { signed: true, ...L }, cast: { signed: true, ...L, sel: this.props.you || 'Werewolf' }, rules: { signed: true, ...L }, guide: { signed: true, ...L },
      night: { ...g, ...this.fresh('night'), left: 62, target: 2, target2: BY[roles[0]].k === 'Cupid' ? 5 : null, slot: 2, log },
      day: { ...died, ...this.fresh('day'), left: 48, news, acc: { 2: 3, 6: 1 }, target: 2, chat, log },
      trial: { ...died, ...this.fresh('trial'), left: 37, news, acc: { 2: 3, 6: 1 }, accused: 2, chat, log },
      log: { ...died, game: 'trial', left: 37, total: 60, log, chat }, 
      pass: { ...g, pnp: true, noTime: true, done: [1, 4], log: [{ text: 'A new phase has begun: Night.' }] },
      over: { ...died, players: died.players.map((p) => (WOLF.includes(p.role) || p.name === 'Yuki' ? { ...p, alive: false } : p)), game: 'over', winner: 'Villagers', chat: [{ who: 'Marco', text: 'You got lucky.' }, { who: 'Lia', text: 'I had the poison ready, just saying' }], log: [...log.filter((x) => !x.priv), { text: 'Kenji was lynched! They were a Werewolf.' }, { text: 'Remnants of a body were found! Yuki was killed. They were a Villager.' }, { text: 'Marco was lynched! They were a Tough Werewolf.' }] },
    }[v] || {};
    this.setState({ ...base, ...m, ...(this.props.side ? { side: this.props.side } : {}) });
  }

  renderVals() {
    const s = this.state, p = this.plan(), v = s.view, you = this.you(), act = this.actorP(), mr = this.roleOf(act.role ? act : { role: this.props.you || 'Seer' }), isIn = (n) => v === n;
    const onlyL = p.single && s.side === 'R', onlyR = p.single && s.side === 'L';
    const tabs = this.tabSpec().filter((t) => !p.single || (t.sd > 0) === (s.side === 'R')).map((t) => ({ label: p.single ? ({ rules: 'Rules', guide: 'How to', cast: 'Cast', day: 'Accuse', trial: 'Vote', pass: 'Pass', log: 'Log', over: 'Result' }[t.n] || LABEL[t.n]) : LABEL[t.n], current: t.out > (p.single ? 60 : 60) ? 'page' : undefined, go: () => this.go(t.n, t.n === 'pass' ? { actor: null } : undefined), icon: `background-position:${(ICON[t.n] / 7 * 100).toFixed(2)}% 0`, style: `left:${140 + p.pw + t.x}px;width:${t.w}px;top:${90 - t.out}px;height:${t.out + 4}px;--c:${t.color}` }));
    const sk = p.single ? '' : this.slipKind();
    const alive = s.players.filter((q) => q.alive); const dead = s.inGame && !act.alive; const voters = {};
    const tally = (id) => { const n = s.acc[id] || 0; return n ? Array.from({ length: n }, (_, i) => i) : null; };
    const players = s.players.map((q, i) => ({ i: i + 1, name: q.name, note: [q.id === 0 ? '(You)' : '', q.admin ? 'Admin' : ''].filter(Boolean).join(' '), other: q.id !== 0 && !q.admin, cls: q.alive ? '' : 'dead', was: !q.alive && q.role ? BY[q.role].n : q.id === 0 && s.inGame ? '(You)' : '', tally: s.game === 'trial' && v === 'trial' ? tally(q.id) : null, tallyLabel: `${s.acc[q.id] || 0} accusations`, adminLabel: `Make ${q.name} the admin`, exLabel: `Exclude ${q.name}`,
      admin: () => this.setState({ slip: { kind: 'c', title: 'Make Admin', text: `Make ${q.name} the Admin?`, yes: 'Make admin', no: 'Cancel', onYes: () => this.setState({ slip: null, players: s.players.map((z) => ({ ...z, admin: z.id === q.id })) }) } }),
      exclude: () => this.setState({ slip: { kind: 'c', title: 'Exclude', text: `Exclude ${q.name} from the lobby?`, yes: 'Exclude', no: 'Cancel', onYes: () => this.setState({ slip: null, players: s.players.filter((z) => z.id !== q.id) }) } }) }));
    const d = this.deal(), bal = s.roles.reduce((a, k) => a + BY[k].r, 0), sel = BY[s.sel], on = s.roles.includes(s.sel), canPick = s.signed && !s.inGame;
    const cast = ROLES.map((r) => { const o = s.roles.includes(r.k); return { n: r.n, sel: s.sel === r.k, on: o, cls: `who${!canPick || o ? ' in' : ''}${s.sel === r.k ? ' sel' : ''}`, thumb: thumb(r.k), tick: `tick${o ? ' on' : ''}`, pickLabel: `${r.n} in the game`, show: () => this.setState({ sel: r.k }), toggle: () => this.toggleRole(r.k) }; });
    const rating = (x) => (x > 0 ? `+${x.toFixed(1)}` : x.toFixed(1).replace('-', '−'));
    /* night */
    const two = mr.k === 'Cupid' || mr.k === 'Backlash_Werewolf', witch = mr.k === 'Witch', skip = mr.k !== 'Cupid' && mr.k !== 'Martyr'; const nameOf = (id) => (id === null ? '' : id === -1 ? 'Nobody' : (s.players.find((q) => q.id === id) || {}).name || '');
    const noSelf = ['Hunter', 'Backlash_Werewolf', 'Martyr', 'Mayor', 'Prostitute', 'Cupid'].includes(mr.k); const pool = alive.filter((q) => !(isIn('night') && noSelf && q.id === act.id));
    const pick = (id) => () => (two && isIn('night') && s.slot === 2 ? this.setState({ target2: id, actErr: '' }) : this.setState({ target: id, actErr: '', ...(two && isIn('night') && s.target2 === null ? { slot: 2 } : {}) }));
    const opts = [...pool.map((q) => ({ id: q.id, name: q.name + (q.id === act.id ? ' (You)' : ''), cap: q.name[0].toUpperCase() })), ...((isIn('day') || skip) ? [{ id: -1, name: 'Nobody', cap: '', no: true }] : [])];
    const targets = opts.map((o) => { const a = s.target === o.id, b = two && isIn('night') && s.target2 === o.id; return { ...o, on: a || b, cls: `pick${a || b ? ' sel' : ''}`, capCls: `cap${o.no ? ' no' : ''}`, mark: two && isIn('night') ? (a ? '1st' : b ? '2nd' : '') : '', tally: isIn('day') ? tally(o.id) : null, tallyLabel: `${s.acc[o.id] || 0} accusations`, pick: pick(o.id) }; });
    const slotNames = mr.k === 'Cupid' ? ['First lover', 'Second lover'] : ['Night Kill', 'Grudge Target'];
    const acc = s.players.find((q) => q.id === s.accused) || { name: 'Kenji' }; const needed = 1 + Math.floor(alive.length / 2) - s.sleepers;
    const chk = (k, f) => ({ [k]: !!s[k], [k + 'C']: `chk${s[k] ? ' on' : ''}`, [k + 'T']: f || (() => this.setState({ [k]: !s[k] })) });
    const m = { ...chk('pnp', () => this.setState({ pnp: !s.pnp, ...(s.pnp ? {} : { noTime: true }) })), ...chk('solo'), ...chk('pg'), ...chk('ghost'), ...chk('noTime'), ...chk('adminChat'), timed: !s.noTime };
    const team = (r) => TEAM[r.t] || TEAM.Neutral; const prompt = mr.p === '{prompt}' ? PROMPTS[(s.round - 1) % PROMPTS.length] : mr.p;
    const won = (q) => (s.winner === 'Villagers' && BY[q.role].t === 'Villagers') || (s.winner === 'Werewolves' && BY[q.role].t === 'Werewolves') || s.winner === q.role;
    const hubT = { night: 'Night', day: 'Accusation', trial: 'Lynch Vote' }[s.game] || 'Night'; const note = s.players.length < 4 ? 'Need at least 4 players to start.' : d.over > 0 ? d.text : '';
    return {
      root: this.root, stage: this.stage, canvas: this.canvas, live: !this.isStill() && !s.flat, look: this.look,
      rootClass: `ww${p.single ? ' single' : ''}${s.flat ? ' flat' : ''}${s.flat && s.phase === 'closed' ? ' shut' : ''}${this.isStill() ? ' stillbg' : ''}`, stageClass: `stage${s.wet ? ' wet' : ''}`, stageVars: `--pw:${p.pw}px;--ph:${p.ph}px`,
      closed: s.phase === 'closed', opened: s.phase !== 'closed', openBook: this.openBook, hoverOn: this.hoverOn, hoverOff: this.hoverOff,
      pl: `page l${onlyL ? ' off' : ''}`, pr: `page r${onlyR ? ' off' : ''}`, turnL: this.turnL, turnR: this.turnR,
      is: { join: isIn('join'), lobby: isIn('lobby'), cast: isIn('cast'), rules: isIn('rules'), guide: isIn('guide'), night: isIn('night'), day: isIn('day'), trial: isIn('trial'), log: isIn('log'), pass: isIn('pass'), over: isIn('over') },
      tabs, slipTab: sk ? { label: sk === 'qr' ? 'Join QR' : 'Admin', go: sk === 'qr' ? this.openQr : this.openAdmin, style: `left:${140 + p.pw * 2 + 4}px;top:${90 + p.ph / 2 - 90 - 150}px;width:104px;height:300px;transform:rotate(7deg)` } : null,
      t: { join: JOIN[s.lang] || JOIN.en }, name: s.name, code: s.code, lang: s.lang, error: s.error, setName: this.setName, setCode: this.setCode, setLang: this.setLang, join: this.join,
      players, count: s.players.length, aliveCount: alive.length, gameCode: s.gameCode, codeCap: s.gameCode[0], pnp: s.pnp, addPlayer: this.addPlayer, summary: d.text, summaryClass: d.over > 0 ? 'blood' : '', chat: s.chat, draft: s.draft, setDraft: this.setDraft, send: this.send,
      cantStart: !!note, startNote: note, start: this.start, openQr: this.openQr,
      cast, canPick, randomRoles: this.randomRoles, balance: rating(Math.round(bal * 10) / 10), balanceNote: Math.abs(bal) <= 0.5 ? 'Close to 0 is a fair game.' : bal > 0 ? 'This favours the village.' : 'This favours the wolves.',
      sel: { n: sel.n, s: sel.s, first: sel.l[0], rest: sel.l.slice(1), alt: `Ink portrait of the ${sel.n}`, big: pos(sel.i, 6, 4) + '', team: team(sel)[0], teamStyle: team(sel)[1], order: sel.a ? sel.o : 'Sleeps', rating: rating(sel.r), btn: on ? 'Remove from the game' : 'Add to the game', btnCls: `btn wide${on ? '' : ' solid'}`, toggle: () => this.toggleRole(sel.k) },
      m, tn: s.tn, ta: s.ta, tl: s.tl, setTn: this.setTn, setTa: this.setTa, setTl: this.setTl, saveTimers: this.saveTimers, timerNote: s.saved ? '30 seconds is the shortest.' : 'Not saved yet.', newCode: s.newCode, setNewCode: this.setNewCode, saveCode: this.saveCode,
      round: s.round > 1 ? s.round : '', clock: s.noTime ? 'No timer' : s.left > 0 ? clock(s.left) : "Time's up!", actErr: s.actErr, targets, isDead: dead, actor: s.actor !== null, backToHub: this.backToHub,
      nt: { ask: !s.acted && !dead, done: s.acted && !dead, prompt, desc: mr.k === 'Cupid' ? mr.d : '', two, slots: [1, 2].map((i) => ({ label: slotNames[i - 1], value: nameOf(i === 1 ? s.target : s.target2), cur: s.slot === i, cls: `slot${s.slot === i ? ' cur' : ''}`, use: () => this.setState({ slot: i }) })), potions: witch ? [['heal', 'Heal Potion'], ['poison', 'Poison Potion'], ['none', 'Do Nothing']].map(([k, label]) => ({ label, on: s.potion === k, tick: `tick${s.potion === k ? ' on' : ''}`, use: () => this.setState({ potion: k }) })) : null, button: mr.b, cant: s.target === null || (two && s.target2 === null), submit: this.actNight, feedback: s.feedback, vision: s.vision },
      me: { n: (mr.k === 'Random_Seer' ? BY.Seer : mr).n, l: (mr.k === 'Random_Seer' ? BY.Seer : mr).l, big: pos((mr.k === 'Random_Seer' ? BY.Seer : mr).i, 6, 4) + '', alt: `Ink portrait of the ${mr.n}`, team: team(mr)[0], teamStyle: team(mr)[1] + ';font-weight:400' },
      showAdmin: !s.pnp, openAdmin: this.openAdmin, news: s.news, dy: { ask: !s.acted && !dead, done: s.acted && !dead, cant: s.target === null, submit: this.accuse, cap: (nameOf(s.target) || 'N')[0], feedback: `You have accused ${nameOf(s.target)}.` },
      slept: s.slept || dead, sleep: this.sleep, sleepBtn: s.slept ? 'Voted to Sleep' : 'Vote to Sleep', sleepNote: needed > 0 ? `${needed} more votes needed to sleep!` : 'The village is going to sleep.', chatOn: !s.pnp, chatTitle: dead ? 'Ghost Chat' : 'Living Chat', chatOff: s.game === 'night' && s.inGame, chatHint: s.game === 'night' && s.inGame ? 'sleepy quiet time...' : 'Type a message...',
      ghostLine: s.ghost ? 'Ghost Mode is on. Your wails may still be heard.' : 'You can observe the game in silence.', tr: { name: acc.name, cap: acc.name[0], ask: !s.vote && !dead, done: !!s.vote && !dead, vote: s.vote, result: s.result, yes: () => this.castVote('YES'), no: () => this.castVote('NO') },
      log: [...s.log].reverse().map(entry), publicLog: [...s.log].reverse().filter((e) => !e.priv).map(entry),
      hub: { title: hubT, icon: `background-position:${(ICON[s.game] || 0) / 7 * 100}% 0`, list: s.players.map((q) => { const dn = s.done.includes(q.id); return { name: q.name, cap: q.name[0], off: dn || !q.alive, nm: `nm${q.alive ? '' : ' dead'}`, note: dn ? 'Done' : '', pick: () => this.askWho(q) }; }) }, askForce: this.askForce,
      over: { title: s.winner === 'Villagers' ? 'The Villagers Win!' : s.winner === 'Werewolves' ? 'The Werewolves Win!' : `${s.winner} Won!`, reason: s.winner === 'Villagers' ? 'All of the Werewolves have been eradicated.' : s.winner === 'Werewolves' ? 'The Werewolves have taken over the village.' : 'The Solo Winner has met their goals!', scene: `background-position:0 ${s.winner === 'Werewolves' ? 2 : 50}%`, list: v === 'over' ? s.players.filter((q) => q.role).map((q) => ({ name: q.name, role: BY[q.role].n, thumb: thumb(q.role), nm: `nm${q.alive ? '' : ' dead'}`, won: won(q) })) : [] },
      voted: s.voted, rematch: this.rematch, rematchBtn: s.voted ? 'Voted!' : 'Vote to Return to Lobby', rematchNote: `${s.votes} / ${s.players.length} players have voted to return.`,
      slip: s.slip, slipCls: `slip${s.side === 'L' ? ' L' : ''}`, closeSlip: this.closeSlip, nextPhase: () => { this.setState({ slip: null }); this.nextPhase(); }, togglePause: this.togglePause, pauseLabel: s.paused ? 'Resume Timers' : 'Pause Timers',
    };
  }
}
