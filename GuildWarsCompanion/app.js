{
'use strict';
const SK = window.GW_SKILLS || [], MP = window.GW_MAPS || {campaigns: [], pets: {}, greens: {}};
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const store = {
  get(k, d) { try { const v = localStorage.getItem('gwc.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('gwc.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
};

/* ---------- game constants ---------- */
const PROFS = [
  null,
  {n: 'Warrior', a: 'W', c: '#e8a33d', pri: 'Strength', at: ['Axe Mastery', 'Hammer Mastery', 'Swordsmanship', 'Tactics']},
  {n: 'Ranger', a: 'R', c: '#86c544', pri: 'Expertise', at: ['Beast Mastery', 'Marksmanship', 'Wilderness Survival']},
  {n: 'Monk', a: 'Mo', c: '#72b8ee', pri: 'Divine Favor', at: ['Healing Prayers', 'Protection Prayers', 'Smiting Prayers']},
  {n: 'Necromancer', a: 'N', c: '#44ad74', pri: 'Soul Reaping', at: ['Blood Magic', 'Curses', 'Death Magic']},
  {n: 'Mesmer', a: 'Me', c: '#bf6ddb', pri: 'Fast Casting', at: ['Domination Magic', 'Illusion Magic', 'Inspiration Magic']},
  {n: 'Elementalist', a: 'E', c: '#ea5a40', pri: 'Energy Storage', at: ['Air Magic', 'Earth Magic', 'Fire Magic', 'Water Magic']},
  {n: 'Assassin', a: 'A', c: '#e0559f', pri: 'Critical Strikes', at: ['Dagger Mastery', 'Deadly Arts', 'Shadow Arts']},
  {n: 'Ritualist', a: 'Rt', c: '#3fcac4', pri: 'Spawning Power', at: ['Channeling Magic', 'Communing', 'Restoration Magic']},
  {n: 'Paragon', a: 'P', c: '#ecd54a', pri: 'Leadership', at: ['Command', 'Motivation', 'Spear Mastery']},
  {n: 'Dervish', a: 'D', c: '#9a91e2', pri: 'Mysticism', at: ['Earth Prayers', 'Scythe Mastery', 'Wind Prayers']}
];
const PROF_ID = Object.fromEntries(PROFS.map((p, i) => p && [p.n, i]).filter(Boolean));
const pcol = n => (PROFS[PROF_ID[n]] || {c: '#ab9d82'}).c;
const ATTR_ID = {'Fast Casting': 0, 'Illusion Magic': 1, 'Domination Magic': 2, 'Inspiration Magic': 3, 'Blood Magic': 4, 'Death Magic': 5, 'Soul Reaping': 6, 'Curses': 7, 'Air Magic': 8, 'Earth Magic': 9, 'Fire Magic': 10, 'Water Magic': 11, 'Energy Storage': 12, 'Healing Prayers': 13, 'Smiting Prayers': 14, 'Protection Prayers': 15, 'Divine Favor': 16, 'Strength': 17, 'Axe Mastery': 18, 'Hammer Mastery': 19, 'Swordsmanship': 20, 'Tactics': 21, 'Beast Mastery': 22, 'Expertise': 23, 'Wilderness Survival': 24, 'Marksmanship': 25, 'Dagger Mastery': 29, 'Deadly Arts': 30, 'Shadow Arts': 31, 'Communing': 32, 'Restoration Magic': 33, 'Channeling Magic': 34, 'Critical Strikes': 35, 'Spawning Power': 36, 'Spear Mastery': 37, 'Command': 38, 'Motivation': 39, 'Leadership': 40, 'Scythe Mastery': 41, 'Wind Prayers': 42, 'Earth Prayers': 43, 'Mysticism': 44};
const ATTR_NAME = Object.fromEntries(Object.entries(ATTR_ID).map(([k, v]) => [v, k]));
const COST = [0, 1, 3, 6, 10, 15, 21, 28, 37, 48, 61, 77, 97];
const MAXPTS = 200;

const byId = new Map(SK.map(s => [s.id, s]));
const byName = new Map(SK.map(s => [norm(s.name), s]));
const icon = s => s ? 'img/skills/' + s.id + '.jpg' : '';

/* ---------- state ---------- */
// Attribute bonuses: one rune per attribute (+1 minor, +2 major, +3 superior), +1 headgear on a single
// attribute, and consumables/skills (+1 to +4), so an attribute can reach 12 + 3 + 1 + 4 = 20.
const RUNE_HP = [0, 0, 35, 75];   // health lost to major and superior runes
const blank = () => ({name: 'New build', team: '', role: 'Player', pri: 1, sec: 0, attrs: {}, rune: {}, helm: '', cons: {}, skills: [0, 0, 0, 0, 0, 0, 0, 0]});
function mk(name, team, pri, sec, names, attrs, rune) {
  return {name, team, role: 'Player', pri, sec, attrs, rune: rune || {}, helm: '', cons: {}, skills: names.map(n => (byName.get(norm(n)) || {}).id || 0)};
}
// builds saved before the split had a single "bonus" number per attribute
function fixBonus(b) {
  if (!b || b.kind === 'team') { if (b && b.members) b.members.forEach(fixBonus); return b; }
  if (!b.rune) {
    b.rune = {}; b.helm = b.helm || ''; b.cons = {};
    for (const [a, v] of Object.entries(b.bonus || {})) {
      let n = +v || 0; const r = Math.min(3, n); if (r) b.rune[a] = r; n -= r;
      if (n > 0 && !b.helm) { b.helm = a; n--; }
      if (n > 0) b.cons[a] = Math.min(4, n);
    }
  }
  b.cons = b.cons || {}; if (b.helm == null) b.helm = '';
  delete b.bonus;
  return b;
}
const bonusOf = (b, a) => ((b.rune || {})[a] || 0) + (b.helm === a ? 1 : 0) + ((b.cons || {})[a] || 0);
const runeHP = b => Object.values(b.rune || {}).reduce((t, r) => t + (RUNE_HP[r] || 0), 0);
const HEROES = window.GW_HEROES || [];
const ANY_PROF = new Set(['Razah', 'Mercenary Hero']);
const heroProf = role => { const h = HEROES.find(x => x.name === role); return h && !ANY_PROF.has(h.name) ? PROF_ID[h.prof] || 0 : 0; };
const SEEDS = () => [
  mk('Axe warrior (example)', 'Examples', 1, 3, ['Eviscerate', "Executioner's Strike", 'Disrupting Chop', 'Dismember', "Bull's Strike", '"I Will Survive!"', 'Healing Signet', 'Resurrection Signet'], {'Axe Mastery': 12, 'Strength': 10, 'Tactics': 7}, {'Axe Mastery': 3}),
  mk('Energy Surge mesmer (example)', 'Examples', 5, 6, ['Energy Surge', 'Energy Burn', 'Cry of Frustration', 'Power Spike', 'Shatter Enchantment', 'Mistrust', "Wastrel's Demise", 'Resurrection Signet'], {'Domination Magic': 12, 'Fast Casting': 10, 'Inspiration Magic': 8}, {'Domination Magic': 3}),
  mk('Word of Healing monk (example)', 'Examples', 3, 5, ['Word of Healing', 'Patient Spirit', "Dwayna's Kiss", 'Orison of Healing', 'Mend Condition', 'Holy Veil', 'Infuse Health', 'Rebirth'], {'Healing Prayers': 12, 'Divine Favor': 10, 'Protection Prayers': 8}, {'Healing Prayers': 3})
];
let lib = store.get('lib', null);
if (!Array.isArray(lib)) { lib = SEEDS().map((b, i) => ({...b, id: 'seed' + i})); store.set('lib', lib); }
lib.forEach(fixBonus);
// The editor always holds a team of 1-8 members; B is the member being edited.
// A one-member team is just a build.
const memberOf = b => { const m = JSON.parse(JSON.stringify(b)); delete m.id; delete m.name; delete m.team; delete m.kind; if (!m.role) m.role = 'Player'; return fixBonus(m); };
function teamFrom(entry) {
  if (entry.kind === 'team') return {id: entry.id, name: entry.name, folder: entry.team || '', relDir: entry.relDir, prefix: entry.prefix, relKey: entry.relKey, reserved: entry.reserved, members: entry.members.map(memberOf), active: 0};
  return {id: entry.id, name: entry.name, folder: entry.team || '', members: [memberOf(entry)], active: 0};
}
let T = store.get('team', null);
if (!T || !Array.isArray(T.members) || !T.members.length) { const old = store.get('build', null); T = teamFrom(old ? {...old, id: null} : {...SEEDS()[0], id: null}); }
T.members.forEach(fixBonus);
T.active = Math.min(T.active || 0, T.members.length - 1);
let B = T.members[T.active];
let chars = store.get('chars', ['Main']);
let char = store.get('char', chars[0]);
if (!chars.includes(char)) char = chars[0];
let caps = new Set(store.get('cap.' + char, []));
let mode = store.get('mode', 'pve');
let target = -1;       // slot chosen to receive next skill
let selSkill = null;   // skill shown in skills detail
const saveB = () => store.set('team', T);
function setActive(i) { T.active = Math.max(0, Math.min(i, T.members.length - 1)); B = T.members[T.active]; target = -1; }
const saveCaps = () => store.set('cap.' + char, [...caps]);

/* ---------- helpers ---------- */
const ver = s => (mode === 'pvp' && s.pvpv) ? {...s, ...s.pvpv, id: s.id} : s;
const frac = v => { if (!v) return '0'; const w = Math.floor(v), f = Math.round((v - w) * 100); const F = {25: '¼', 50: '½', 75: '¾', 33: '⅓', 67: '⅔'}[f] || (f ? '.' + f : ''); return (w || !F ? w : '') + F; };
function costHTML(s0) {
  const s = ver(s0), o = [];
  if (s.upkeep) o.push(`<span title="Upkeep"><i class="i-u"></i>${s.upkeep}</span>`);
  if (s.energy) o.push(`<span title="Energy"><i class="i-e"></i>${s.energy}</span>`);
  if (s.adren) o.push(`<span title="Adrenaline"><i class="i-a"></i>${s.adren}</span>`);
  if (s.sac) o.push(`<span title="Health sacrifice"><i class="i-s"></i>${s.sac}%</span>`);
  if (s.cast) o.push(`<span title="Activation time (seconds)"><i class="i-c"></i>${frac(s.cast)}</span>`);
  if (s.recharge) o.push(`<span title="Recharge (seconds)"><i class="i-r"></i>${s.recharge}</span>`);
  return `<div class="cost">${o.join('')}</div>`;
}
const pbadge = p => p && p !== 'None' ? `<span class="pb" style="background:${pcol(p)}">${esc((PROFS[PROF_ID[p]] || {}).a || p)}</span>` : '';
function buildAttrs(b) {
  const L = [], p = PROFS[b.pri], s = PROFS[b.sec];
  if (p) L.push(p.pri, ...p.at);
  if (s && b.sec !== b.pri) L.push(...s.at);
  return L;
}
const rankOf = attr => B.attrs[attr] != null && buildAttrs(B).includes(attr) ? (B.attrs[attr] || 0) + bonusOf(B, attr) : null;
function descHTML(s0, rank, concise) {
  const s = ver(s0), t = concise && s.concise ? s.concise : s.desc;
  return esc(t).replace(/\u0001(gr2?):([^:]*):([^:]*):([^:]*):([^\u0002]*)\u0002/g, (m, kind, a, b, _, ex) => {
    const A = parseFloat(a), Bv = parseFloat(b), pre = ex.includes('+') ? '+' : '', suf = ex.includes('%') ? '%' : '';
    if (isNaN(A) || isNaN(Bv)) return `<b>${a}…${b}</b>`;
    const max = kind === 'gr2' ? 10 : 15;
    if (rank == null) return `<b>${pre}${A}…${Bv}${suf}</b>`;
    const r = Math.min(rank, kind === 'gr2' ? 10 : 21);
    return `<b title="${A}…${Bv} (rank 0…${max})">${pre}${Math.round(A + (Bv - A) * r / max)}${suf}</b>`;
  });
}

/* ---------- template codes ---------- */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const blen = n => n > 0 ? Math.floor(Math.log2(n)) + 1 : 1;
function encode(b) {
  const bits = [], put = (v, n) => { for (let i = 0; i < n; i++) bits.push((v >> i) & 1); };
  put(14, 4); put(0, 4);
  const pc = Math.max(b.pri, b.sec) > 15 ? 1 : 0;
  put(pc, 2); put(b.pri, pc * 2 + 4); put(b.sec, pc * 2 + 4);
  const at = buildAttrs(b).filter(a => b.attrs[a] > 0 && ATTR_ID[a] != null);
  const ab = Math.max(4, ...at.map(a => blen(ATTR_ID[a])));
  put(at.length, 4); put(ab - 4, 4);
  at.forEach(a => { put(ATTR_ID[a], ab); put(b.attrs[a], 4); });
  const sk = b.skills.map(x => x || 0), sb = Math.max(8, ...sk.map(blen));
  put(sb - 8, 4); sk.forEach(x => put(x, sb));
  put(0, 1);
  let out = '';
  for (let i = 0; i < bits.length; i += 6) { let v = 0; for (let j = 0; j < 6; j++) v |= (bits[i + j] || 0) << j; out += B64[v]; }
  return out;
}
function decode(code) {
  const str = String(code).trim().replace(/\s+/g, '');
  if (!str) throw new Error('Paste a template code first.');
  const bits = [];
  for (const ch of str) { const v = B64.indexOf(ch); if (v < 0) throw new Error('That is not a template code (bad character “' + ch + '”).'); for (let j = 0; j < 6; j++) bits.push((v >> j) & 1); }
  let p = 0;
  const get = n => { let v = 0; for (let i = 0; i < n; i++) { if (p >= bits.length) throw new Error('The code is too short.'); v |= bits[p++] << i; } return v; };
  const t = get(4);
  if (t === 14) get(4); else if (t !== 0) throw new Error('This is not a skill template (it may be an equipment template).');
  const pb = get(2) * 2 + 4, pri = get(pb), sec = get(pb);
  if (pri > 10) throw new Error('Unknown primary profession in code.');
  const n = get(4), ab = get(4) + 4, attrs = {};
  for (let i = 0; i < n; i++) { const id = get(ab), v = get(4); if (ATTR_NAME[id]) attrs[ATTR_NAME[id]] = Math.min(v, 12); }
  const sb = get(4) + 8, skills = [];
  for (let i = 0; i < 8; i++) skills.push(get(sb)); // unknown ids are kept so re-export never loses them
  const b = {name: 'Imported build', team: '', role: 'Player', pri, sec: PROFS[sec] ? sec : 0, attrs, rune: {}, helm: '', cons: {}, skills};
  b.orig = str; b.origEnc = encode(b);
  return b;
}
// the exact code a build came from, as long as it hasn't been edited since
const codeOf = b => b.orig && encode(b) === b.origEnc ? b.orig : encode(b);
const sameBuild = (code, b) => { try { return code === codeOf(b) || encode(decode(code)) === encode(b); } catch (e) { return false; } };
const usedPts = b => buildAttrs(b).reduce((t, a) => t + COST[b.attrs[a] || 0], 0);

/* ---------- build editor ---------- */
function profOptions(sel, withNone) {
  return (withNone ? '<option value="0">None</option>' : '') + PROFS.map((p, i) => p ? `<option value="${i}"${i === sel ? ' selected' : ''}>${p.n}</option>` : '').join('');
}
function barHTML(b, interactive) {
  return b.skills.map((id, i) => {
    const s = byId.get(id);
    const capd = s && s.elite ? `<span class="cap${caps.has(s.id) ? ' y' : ''}" title="${caps.has(s.id) ? 'Captured on ' + esc(char) : 'Not captured on ' + esc(char)}"></span>` : '';
    return `<div class="slot${s && s.elite ? ' el' : ''}${interactive && i === target ? ' tgt' : ''}" data-i="${i}" ${interactive ? `tabindex="0" draggable="${!!s}"` : ''} title="${s ? esc(s.name) : id ? 'Unknown skill (id ' + id + ')' : 'Empty slot ' + (i + 1)}">
      ${s ? `<img src="${icon(s)}" alt="${esc(s.name)}" loading="lazy">` : `<span class="n">${id ? '?' : i + 1}</span>`}
      ${interactive && s ? `<button class="x" data-x="${i}" aria-label="Remove ${esc(s.name)}">×</button>` : ''}${capd}</div>`;
  }).join('');
}
const roleShort = r => !r || r === 'Player' ? 'Player' : r === 'Hero' ? 'Hero' : r === 'Mercenary Hero' ? 'Mercenary' : r.replace(/^(Acolyte|General) /, '').split(' ')[0];
function roleOptions(sel) {
  const groups = {};
  HEROES.forEach(h => { const g = ANY_PROF.has(h.name) ? 'Any profession' : h.prof || 'Any profession'; (groups[g] ||= []).push(h.name); });
  const order = PROFS.filter(Boolean).map(p => p.n).concat('Any profession');
  return `<option value="Player"${sel === 'Player' ? ' selected' : ''}>Player (you)</option><option value="Hero"${sel === 'Hero' ? ' selected' : ''}>Hero (not chosen yet)</option>`
    + order.filter(g => groups[g]).map(g => `<optgroup label="${esc(g)}">${groups[g].map(n => `<option value="${esc(n)}"${n === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('');
}
function renderMembers() {
  const solo = T.members.length === 1;
  $('members').innerHTML = T.members.map((m, i) => `<button class="mem${i === T.active ? ' on' : ''}" data-m="${i}" draggable="true" title="Member ${i + 1}: ${esc(m.role || 'Player')}">
      <span class="mn">${i + 1}</span><span class="mr">${esc(roleShort(m.role))}</span><span class="mp">${pbadge(PROFS[m.pri]?.n)}${m.sec ? pbadge(PROFS[m.sec]?.n) : ''}</span></button>`).join('')
    + (T.members.length < 8 ? `<button class="mem add" id="addMember" title="Add a player or hero (up to 8)">+ ${solo ? 'Make a team' : 'Add member'}</button>` : '');
  $('mRole').innerHTML = roleOptions(B.role || 'Player');
  $('delMember').disabled = solo;
  $('nameLbl').textContent = solo ? 'Build name' : 'Team name';
}
function renderBuild() {
  $('bName').value = T.name; $('bTeam').value = T.folder || '';
  renderMembers();
  $('bPri').innerHTML = profOptions(B.pri, true).replace('>None<', '>Any / none<');
  $('bSec').innerHTML = profOptions(B.sec, true);
  $('bar').innerHTML = barHTML(B, true);
  $('minibar').innerHTML = `<div class="bar">${barHTML(B, true)}</div>`;
  // attributes
  const L = buildAttrs(B), used = usedPts(B);
  $('ptsTxt').innerHTML = `<b>${used}</b> / ${MAXPTS} points · ${MAXPTS - used} left`;
  $('ptsBar').style.width = Math.min(100, used / MAXPTS * 100) + '%';
  $('ptsBar').classList.toggle('full', used >= MAXPTS);
  const RUNES = ['None', '+1 Minor', '+2 Major', '+3 Superior'];
  $('attrs').innerHTML = (L.length ? '<div class="ahead"><span>Attribute</span><span>Base</span><span>Rune</span><span>Helm</span><span>Cons.</span></div>' : '') + L.map(a => {
    const r = B.attrs[a] || 0, ru = (B.rune || {})[a] || 0, he = B.helm === a, co = (B.cons || {})[a] || 0, bo = bonusOf(B, a);
    const canUp = r < 12 && used - COST[r] + COST[r + 1] <= MAXPTS;
    return `<div class="arow${a === (PROFS[B.pri] || {}).pri ? ' pri' : ''}"><span class="an">${esc(a)}<em>${r + bo}</em></span>
      <span class="step"><button data-a="${esc(a)}" data-d="-1" ${r ? '' : 'disabled'} aria-label="Lower ${esc(a)}">−</button><output>${r}${bo ? `<small>+${bo}</small>` : ''}</output><button data-a="${esc(a)}" data-d="1" ${canUp ? '' : 'disabled'} aria-label="Raise ${esc(a)}">+</button></span>
      <select data-rune="${esc(a)}" aria-label="${esc(a)} rune" title="Rune: only one per attribute counts">${RUNES.map((t, v) => `<option value="${v}"${v === ru ? ' selected' : ''}>${v ? '+' + v : '–'}</option>`).join('')}</select>
      <button class="helm${he ? ' on' : ''}" data-helm="${esc(a)}" aria-pressed="${he}" title="Headgear +1 (only one attribute per headpiece)">+1</button>
      <select data-cons="${esc(a)}" aria-label="${esc(a)} consumables and skills" title="Consumables and skills">${[0, 1, 2, 3, 4].map(v => `<option value="${v}"${v === co ? ' selected' : ''}>${v ? '+' + v : '–'}</option>`).join('')}</select></div>`;
  }).join('');
  const hp = runeHP(B);
  $('runeNote').textContent = hp ? `Runes cost ${hp} Health (major −35, superior −75 each).` : '';
  $('bCode').value = codeOf(B);
  // warnings
  const W = [], skills = B.skills.map(id => byId.get(id)).filter(Boolean);
  const elites = skills.filter(s => s.elite);
  if (elites.length > 1) W.push(['Only one elite skill can be equipped: ' + elites.map(s => esc(s.name)).join(', ')]);
  const profs = [PROFS[B.pri]?.n, PROFS[B.sec]?.n];
  skills.filter(s => s.prof !== 'None' && !profs.includes(s.prof)).forEach(s => W.push([`${esc(s.name)} is a ${esc(s.prof)} skill; change a profession to use it.`]));
  if (mode === 'pvp') skills.filter(s => s.pve).forEach(s => W.push([`${esc(s.name)} is PvE-only.`]));
  elites.filter(s => !caps.has(s.id)).forEach(s => W.push([`${esc(s.name)} isn’t captured on ${esc(char)} yet. <button data-where="${s.id}">Where to capture</button>`, 'info']));
  $('warn').innerHTML = W.map(([t, c]) => `<li class="${c || ''}">${t}</li>`).join('');
  saveB();
  renderTeam();
}
function removeSkill(id) {
  const i = B.skills.indexOf(id); if (i < 0) return;
  B.skills[i] = 0; target = -1;
  const s = byId.get(id); flash(`Removed ${s ? s.name : 'skill'} from slot ${i + 1}.`);
  renderBuild(); refreshMarks();
}
function addSkill(id) {
  const s = byId.get(id); if (!s) return;
  const at = B.skills.indexOf(id);
  if (at >= 0) { flash(`${s.name} is already in slot ${at + 1}.`); return; }
  let i = target >= 0 ? target : B.skills.indexOf(0);
  if (i < 0) { flash('Skill bar is full. Pick a slot first, then a skill to replace it.', true); return; }
  B.skills[i] = id; target = -1;
  // auto-pick a profession if the slot needs one
  const pn = PROF_ID[s.prof];
  if (pn && pn !== B.pri && pn !== B.sec) { if (!B.sec) { B.sec = pn; flash(`Secondary set to ${s.prof}.`); } }
  renderBuild(); refreshMarks();
}
let flashT;
function flash(t, err) { const m = $('codeMsg'); m.textContent = t; m.classList.toggle('err', !!err); clearTimeout(flashT); flashT = setTimeout(() => { m.textContent = ''; }, 4000); }

// The first click redraws the bar, so the browser never sees two clicks on the same element and fires no
// dblclick: double-clicks on the bar are detected here instead (second click on the same slot within 400 ms).
let lastSlotClick = {i: -1, t: 0}, slotNavTimer = 0;
function barClick(e) {
  const x = e.target.closest('[data-x]');
  if (x) { B.skills[+x.dataset.x] = 0; renderBuild(); refreshMarks(); e.stopPropagation(); return; }
  const sl = e.target.closest('.slot'); if (!sl) return;
  const i = +sl.dataset.i, s = byId.get(B.skills[i]), now = performance.now();
  if (s && e.type === 'click' && lastSlotClick.i === i && now - lastSlotClick.t < 400) {
    clearTimeout(slotNavTimer); lastSlotClick = {i: -1, t: 0};
    removeSkill(s.id); renderSkills(); renderDetailAgain(); return;
  }
  lastSlotClick = {i, t: now};
  // on narrow screens a click jumps to the skill's details; wait a moment so a double-click can cancel it
  if (s && target !== i) { showSkill(s); if (view === 'library' || view === 'build') { clearTimeout(slotNavTimer); slotNavTimer = setTimeout(() => go('skills'), 400); } }
  target = target === i ? -1 : i;
  renderBuild();
  if (target >= 0 && !s && innerWidth < 1100 && view !== 'skills' && view !== 'map') go('skills');
}
let dragFrom = -1;
function wireBar(el) {
  el.addEventListener('click', barClick);
  el.addEventListener('dblclick', e => { const sl = e.target.closest('.slot'); if (sl && B.skills[+sl.dataset.i]) { removeSkill(B.skills[+sl.dataset.i]); renderSkills(); renderDetailAgain(); } });
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('slot')) { e.preventDefault(); barClick(e); } if ((e.key === 'Delete' || e.key === 'Backspace') && e.target.classList.contains('slot')) { B.skills[+e.target.dataset.i] = 0; renderBuild(); } });
  el.addEventListener('dragstart', e => { const sl = e.target.closest('.slot'); if (!sl) return; dragFrom = +sl.dataset.i; e.dataTransfer.setData('text/plain', 'slot:' + dragFrom); });
  el.addEventListener('dragover', e => { const sl = e.target.closest('.slot'); if (sl) { e.preventDefault(); sl.classList.add('over'); } });
  el.addEventListener('dragleave', e => { const sl = e.target.closest('.slot'); if (sl) sl.classList.remove('over'); });
  el.addEventListener('drop', e => {
    const sl = e.target.closest('.slot'); if (!sl) return; e.preventDefault();
    const d = e.dataTransfer.getData('text/plain'), i = +sl.dataset.i;
    if (d.startsWith('slot:')) { const f = +d.slice(5); [B.skills[f], B.skills[i]] = [B.skills[i], B.skills[f]]; renderBuild(); }
    else if (d.startsWith('skill:')) { target = i; addSkill(+d.slice(6)); }
  });
}
wireBar($('bar')); wireBar($('minibar'));
$('warn').addEventListener('click', e => {
  const w = e.target.closest('[data-where]'); if (!w) return;
  const s = byId.get(+w.dataset.where); showSkill(s);
  if (focusSkill(s.id)) return;
  go('skills'); flash(`${s.name} has no boss on the map. Its capture spots are listed in the skill details.`);
});
$('attrs').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const a = b.dataset.a; B.attrs[a] = Math.max(0, Math.min(12, (B.attrs[a] || 0) + +b.dataset.d));
  if (usedPts(B) > MAXPTS) B.attrs[a]--;
  renderBuild(); renderDetailAgain();
});
$('attrs').addEventListener('change', e => {
  const r = e.target.closest('select[data-rune]'), c = e.target.closest('select[data-cons]');
  if (r) { B.rune = B.rune || {}; if (+r.value) B.rune[r.dataset.rune] = +r.value; else delete B.rune[r.dataset.rune]; }
  else if (c) { B.cons = B.cons || {}; if (+c.value) B.cons[c.dataset.cons] = +c.value; else delete B.cons[c.dataset.cons]; }
  else return;
  renderBuild(); renderDetailAgain(); renderTeam();
});
$('attrs').addEventListener('click', e => {
  const h = e.target.closest('button[data-helm]'); if (!h) return;
  B.helm = B.helm === h.dataset.helm ? '' : h.dataset.helm;   // one headpiece: picking another attribute moves it
  renderBuild(); renderDetailAgain(); renderTeam();
});
$('bName').addEventListener('input', e => { T.name = e.target.value; saveB(); });
$('bTeam').addEventListener('input', e => { T.folder = e.target.value; saveB(); });
$('bPri').addEventListener('change', e => { B.pri = +e.target.value; if (B.sec === B.pri) B.sec = 0; trimAttrs(); renderBuild(); renderSkills(); renderTeam(); });
$('bSec').addEventListener('change', e => { B.sec = +e.target.value; if (B.sec === B.pri) B.sec = 0; trimAttrs(); renderBuild(); renderSkills(); renderTeam(); });
function trimAttrs() {
  const L = buildAttrs(B);
  for (const a of Object.keys(B.attrs)) if (!L.includes(a)) delete B.attrs[a];
  for (const k of ['rune', 'cons']) for (const a of Object.keys(B[k] || {})) if (!L.includes(a)) delete B[k][a];
  if (B.helm && !L.includes(B.helm)) B.helm = '';
}

/* ---------- team members ---------- */
const afterMemberChange = () => { renderBuild(); renderSkills(); refreshMarks(); renderTeam(); renderDetailAgain(); if (view === 'library') renderLib(); };
const memberIsEmpty = m => !m.skills.some(Boolean) && !Object.values(m.attrs || {}).some(Boolean);
// a library build goes into the team: into the member being edited if it is empty, otherwise as a new member
function addToTeam(entry) {
  const m = memberOf(entry), cur = T.members[T.active];
  let msg;
  if (memberIsEmpty(cur)) { m.role = cur.role || 'Player'; T.members[T.active] = m; msg = `“${entry.name}” loaded into member ${T.active + 1}.`; }
  else if (T.members.length < 8) { m.role = T.members.some(x => x.role === 'Player') ? 'Hero' : 'Player'; T.members.push(m); T.active = T.members.length - 1; msg = `“${entry.name}” added as member ${T.active + 1}.`; }
  else { libFlash('The team already has 8 members. Pick a member, use Clear on it, then add the build again.', true); return; }
  setActive(T.active); afterMemberChange(); libFlash(msg);
}
$('members').addEventListener('click', e => {
  if (e.target.closest('#addMember')) {
    const m = memberOf(blank());
    m.role = T.members.some(x => x.role === 'Player') ? 'Hero' : 'Player';
    T.members.push(m); setActive(T.members.length - 1);
    if (T.members.length === 2 && /^new build$/i.test(T.name)) T.name = 'New team';
    afterMemberChange(); return;
  }
  const b = e.target.closest('[data-m]'); if (b) { setActive(+b.dataset.m); afterMemberChange(); }
});
let memDrag = -1;
$('members').addEventListener('dragstart', e => { const b = e.target.closest('[data-m]'); if (b) { memDrag = +b.dataset.m; e.dataTransfer.setData('text/plain', 'member:' + memDrag); } });
$('members').addEventListener('dragover', e => { if (memDrag >= 0 && e.target.closest('[data-m]')) e.preventDefault(); });
$('members').addEventListener('drop', e => {
  const b = e.target.closest('[data-m]'); if (!b || memDrag < 0) return; e.preventDefault();
  const to = +b.dataset.m, cur = B, [m] = T.members.splice(memDrag, 1);
  T.members.splice(to, 0, m); memDrag = -1; setActive(T.members.indexOf(cur)); afterMemberChange();
});
$('members').addEventListener('dragend', () => { memDrag = -1; });
$('mRole').addEventListener('change', e => {
  B.role = e.target.value;
  const p = heroProf(B.role);
  if (p && p !== B.pri) { B.pri = p; if (B.sec === B.pri) B.sec = 0; trimAttrs(); flash(`${B.role} is a ${PROFS[p].n}; primary profession set.`); }
  afterMemberChange();
});
$('clearMember').addEventListener('click', e => {
  const btn = e.currentTarget;
  if (!btn.dataset.armed) { btn.dataset.armed = 1; btn.textContent = 'Click again to clear'; setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Clear'; }, 3000); return; }
  delete btn.dataset.armed; btn.textContent = 'Clear';
  // reset this member only: keep who it is (player / hero) and its primary profession
  const keep = {role: B.role || 'Player', pri: heroProf(B.role) || B.pri || 1};
  T.members[T.active] = Object.assign(memberOf(blank()), keep); setActive(T.active);
  afterMemberChange(); flash(T.members.length > 1 ? `Member ${T.active + 1} cleared.` : 'Build cleared.');
});
$('dupMember').addEventListener('click', () => {
  if (T.members.length >= 8) { flash('A team has at most 8 members.', true); return; }
  const m = memberOf(B); delete m.rel; delete m.relKey;
  if (m.role !== 'Player') m.role = 'Hero';
  T.members.splice(T.active + 1, 0, m); setActive(T.active + 1); afterMemberChange();
});
$('delMember').addEventListener('click', e => {
  if (T.members.length < 2) return;
  const btn = e.currentTarget;
  if (!btn.dataset.armed) { btn.dataset.armed = 1; btn.textContent = 'Click again to remove'; setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Remove'; }, 3000); return; }
  delete btn.dataset.armed; btn.textContent = 'Remove';
  T.members.splice(T.active, 1); setActive(Math.min(T.active, T.members.length - 1)); afterMemberChange();
});
async function copyText(t, input) {
  try { await navigator.clipboard.writeText(t); flash('Copied. In game, paste it into the skills window template box.'); }
  catch (e) { if (input) { input.focus(); input.select(); } flash('Press Ctrl+C to copy the selected code.'); }
}
$('copyCode').addEventListener('click', () => copyText($('bCode').value, $('bCode')));
$('impForm').addEventListener('submit', e => {
  e.preventDefault();
  try {
    const nb = memberOf(decode($('impCode').value)); nb.role = B.role || 'Player';
    T.members[T.active] = nb; setActive(T.active); $('impCode').value = '';
    afterMemberChange(); flash(T.members.length > 1 ? `Code loaded into member ${T.active + 1}.` : 'Build loaded from code.');
  }
  catch (err) { flash(err.message, true); }
});
// the editor's team as a library entry: a plain build for one member, a team entry for 2-8
function entryFromT() {
  if (T.members.length === 1) return {...JSON.parse(JSON.stringify(T.members[0])), id: T.id, name: T.name, team: T.folder};
  return {kind: 'team', id: T.id, name: T.name, team: T.folder, relDir: T.relDir, prefix: T.prefix, relKey: T.relKey, reserved: T.reserved, members: JSON.parse(JSON.stringify(T.members))};
}
$('saveBuild').addEventListener('click', () => {
  const rec = entryFromT();
  let ex = T.id && lib.find(x => x.id === T.id);
  if (!ex) ex = lib.find(x => x.name === T.name && (x.team || '') === (T.folder || '') && (x.kind === 'team') === (rec.kind === 'team'));
  rec.id = ex ? ex.id : 'b' + Date.now(); T.id = rec.id;
  if (ex) lib[lib.indexOf(ex)] = rec; else lib.push(rec);
  saveLib(); saveB(); renderLib(); flash(ex ? 'Library entry updated.' : 'Saved to library.');
});
$('newBuild').addEventListener('click', () => { T = teamFrom({...blank(), id: null}); setActive(0); afterMemberChange(); });

/* ---------- skills browser ---------- */
const CAMP_ORDER = ['Core', 'Prophecies', 'Factions', 'Nightfall', 'Eye of the North'];
const types = [...new Set(SK.map(s => s.type.replace(/^Elite /, '')).filter(Boolean))].sort();
$('fProf').innerHTML = '<option value="">All professions</option>' + PROFS.map(p => p ? `<option>${p.n}</option>` : '').join('') + '<option value="None">Common / title skills</option>';
$('fCamp').innerHTML = '<option value="">All campaigns</option>' + CAMP_ORDER.map(c => `<option>${c}</option>`).join('');
$('fType').innerHTML = '<option value="">All types</option>' + types.map(t => `<option>${esc(t)}</option>`).join('');
function fillAttr() {
  const p = $('fProf').value, cur = $('fAttr').value;
  const at = [...new Set(SK.filter(s => !p || s.prof === p).map(s => s.attr))].sort();
  $('fAttr').innerHTML = '<option value="">All attributes</option>' + at.map(a => `<option value="${esc(a)}"${a === cur ? ' selected' : ''}>${esc(a === 'None' ? 'No attribute' : a)}</option>`).join('');
}
fillAttr();
const searchText = new Map(SK.map(s => [s.id, (s.name + ' ' + s.desc.replace(/\u0001gr2?:([^:]*):([^:]*)[^\u0002]*\u0002/g, '$1 $2') + ' ' + s.type + ' ' + s.capture.map(c => c.boss).join(' ')).toLowerCase()]));
function filtered() {
  const q = $('fQ').value.trim().toLowerCase(), p = $('fProf').value, a = $('fAttr').value, c = $('fCamp').value, t = $('fType').value;
  const el = $('fElite').checked, fit = $('fFit').checked, un = $('fUncap').checked;
  const profs = [PROFS[B.pri]?.n, PROFS[B.sec]?.n, 'None'];
  return SK.filter(s => (!p || s.prof === p) && (!a || s.attr === a) && (!c || s.camp === c) && (!t || s.type.replace(/^Elite /, '') === t)
    && (!el || s.elite) && (!fit || profs.includes(s.prof)) && (!un || (s.capture.length && !caps.has(s.id)))
    && (mode !== 'pvp' || !s.pve) && (!q || searchText.get(s.id).includes(q)));
}
let listCache = [];
function renderSkills() {
  listCache = filtered();
  $('sCount').textContent = `${listCache.length} of ${SK.length} skills` + (mode === 'pvp' ? ' · PvP versions shown, PvE-only hidden' : '');
  const inBar = new Set(B.skills);
  $('sList').innerHTML = listCache.slice(0, 600).map(s => `<li class="srow${selSkill && selSkill.id === s.id ? ' sel' : ''}" data-id="${s.id}" draggable="true">
    <img class="ico${s.elite ? ' el' : ''}" src="${icon(s)}" alt="" loading="lazy">
    <div><div class="sname">${esc(s.name)}${caps.has(s.id) ? ' <span class="ck" title="Captured">✓</span>' : ''}</div><div class="ssub">${pbadge(s.prof)}${esc(s.attr === 'None' ? 'No attribute' : s.attr)} · ${esc(s.type)}</div></div>
    <div class="sact">${costHTML(s)}${inBar.has(s.id) ? `<button class="add in" data-remove="${s.id}" aria-label="Remove ${esc(s.name)} from bar" title="In your bar · click to remove">✓</button>` : `<button class="add" data-add="${s.id}" aria-label="Add ${esc(s.name)} to bar" title="Add to bar">+</button>`}</div></li>`).join('')
    + (listCache.length > 600 ? `<li class="srow mute">Showing the first 600 — narrow the filters to see the rest.</li>` : '')
    + (!listCache.length ? '<li class="srow mute">No skills match these filters.</li>' : '');
}
['fQ', 'fAttr', 'fCamp', 'fType', 'fElite', 'fFit', 'fUncap'].forEach(id => $(id).addEventListener('input', renderSkills));
$('fProf').addEventListener('input', () => { fillAttr(); renderSkills(); });
$('sList').addEventListener('click', e => {
  const a = e.target.closest('[data-add]'); if (a) { addSkill(+a.dataset.add); renderSkills(); renderDetailAgain(); return; }
  const rm = e.target.closest('[data-remove]'); if (rm) { removeSkill(+rm.dataset.remove); renderSkills(); renderDetailAgain(); return; }
  const r = e.target.closest('.srow[data-id]'); if (r) { showSkill(byId.get(+r.dataset.id)); }
});
// double-click toggles: adds the skill, or removes it if it is already on the bar
$('sList').addEventListener('dblclick', e => { if (e.target.closest('[data-add],[data-remove]')) return; const r = e.target.closest('.srow[data-id]'); if (!r) return; const id = +r.dataset.id; if (B.skills.includes(id)) removeSkill(id); else addSkill(id); renderSkills(); renderDetailAgain(); });
$('sList').addEventListener('dragstart', e => { const r = e.target.closest('.srow[data-id]'); if (r) e.dataTransfer.setData('text/plain', 'skill:' + r.dataset.id); });

/* ---------- map index ---------- */
const locs = new Map(); // skill id -> [{ci, ri, b}]
MP.campaigns.forEach((c, ci) => c.regions.forEach((r, ri) => r.bosses.forEach(b => { if (b.skill) { if (!locs.has(b.skill)) locs.set(b.skill, []); locs.get(b.skill).push({ci, ri, b}); } })));

/* ---------- detail panel ---------- */
let detailRank = null, detailConcise = false, detailCtx = null;
function skillDetailHTML(s, opts = {}) {
  const v = ver(s), r0 = rankOf(s.attr);
  const rank = detailRank != null ? detailRank : (r0 != null ? r0 : (ATTR_ID[s.attr] != null ? 12 : null));
  const inBar = B.skills.includes(s.id), L = locs.get(s.id) || [];
  const capList = s.capture.map(c => {
    const hit = L.find(l => norm(l.b.boss) === norm(c.boss));
    return `<li><span>${esc(c.boss)}<small>${esc(c.where)}${c.camp ? ' · ' + esc(c.camp) : ''}</small></span>${hit ? `<button class="pin" data-pin="${s.id}" data-boss="${esc(c.boss)}">Map</button>` : ''}</li>`;
  }).join('');
  return `<div class="dhead"><img class="ico${s.elite ? ' el' : ''}" src="${icon(s)}" alt=""><div><h3>${esc(s.name)}</h3>
    <div class="tags">${pbadge(s.prof)}<span class="tag">${esc(s.attr === 'None' ? 'No attribute' : s.attr)}</span><span class="tag">${esc(s.type)}</span><span class="tag">${esc(s.camp)}</span>${s.elite ? '<span class="tag el">Elite</span>' : ''}${s.pve ? '<span class="tag pve">PvE-only</span>' : ''}${mode === 'pvp' && s.pvpv ? '<span class="tag">PvP version</span>' : ''}</div></div></div>
    ${costHTML(s)}
    <p class="desc">${descHTML(s, rank, detailConcise)}</p>
    ${/\u0001gr/.test(v.desc) ? `<label class="rank">Rank <input type="range" min="0" max="${/\u0001gr2/.test(v.desc) ? 10 : 20}" value="${rank ?? 12}" id="dRank"><output>${rank ?? '–'}</output></label>` : ''}
    <div class="dacts">${inBar ? `<button class="btn sm" data-remove="${s.id}">Remove from bar</button>` : `<button class="btn gold sm" data-add="${s.id}">Add to bar</button>`}
    <button class="btn sm" id="dConcise">${detailConcise ? 'Full text' : 'Concise text'}</button>
    ${s.capture.length || s.elite ? `<button class="btn sm" data-cap="${s.id}">${caps.has(s.id) ? '✓ Captured' : 'Mark captured'}</button>` : ''}
    ${L.length && !opts.fromMap ? `<button class="btn sm" data-showall="${s.id}">Show on map (${L.length})</button>` : ''}</div>
    ${s.capture.length ? `<div class="dsec"><h4>Capture with Signet of Capture</h4><ul class="caps">${capList}</ul></div>` : ''}
    ${s.acq.length ? `<details class="dsec"><summary>Other ways to get it</summary><p class="acq">${esc(s.acq.join('\n'))}</p></details>` : ''}
    <a href="https://wiki.guildwars.com/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}" target="_blank" rel="noopener">Open on the Guild Wars Wiki</a>`;
}
function bossHTML(b) {
  const g = (MP.greens || {})[b.boss] || [];
  return `<div class="bosscard"><h3>${esc(b.boss)}</h3><p class="mute">${esc(b.zone)}</p>${b.note ? `<p>${esc(b.note)}</p>` : ''}</div>
    ${g.length ? `<div class="dsec"><h4>Green items this boss drops</h4><ul class="greens">${g.map(x => `<li><b>${esc(x.name)}</b><br>${x.stats.map(esc).join(' · ')}</li>`).join('')}</ul></div>` : ''}`;
}
function petHTML(pt) {
  const p = MP.pets[pt.pet] || {name: 'Pet', lvl: '?'};
  return `<div class="bosscard"><img class="petimg" src="img/pets/${esc(pt.pet)}.jpg" alt=""><h3>${esc(p.name)}</h3><p class="mute">${esc(pt.zone)}</p><p>Charm at level ${esc(p.lvl)}. Rangers need Charm Animal and Comfort Animal.</p>${pt.note ? `<p>${esc(pt.note)}</p>` : ''}</div>`;
}
function setAside(el, html) {
  // the header only shows when the panel slides up from the bottom (narrow windows): grab handle + Close, pinned while scrolling
  el.innerHTML = `<div class="sheethead"><span class="grip" role="separator" aria-orientation="horizontal" aria-label="Resize details panel" tabindex="0" title="Drag to resize · double-click to switch between small and tall"></span><button class="btn ghost sm close" aria-label="Close details">Close</button></div>` + html;
  el.classList.add('open');
}
/* resizable bottom sheet: one remembered height for both the Skills and Map detail panels */
{
  const MIN = 140;
  const room = el => { const box = getComputedStyle(el).position === 'fixed' ? innerHeight : el.parentElement.closest('.view').clientHeight; return Math.max(MIN + 40, box - 60); };
  const setH = (h, el) => { const v = Math.round(Math.max(MIN, Math.min(h, room(el)))); document.documentElement.style.setProperty('--sheetH', v + 'px'); store.set('sheetH', v); return v; };
  const saved = store.get('sheetH', 0); if (saved) document.documentElement.style.setProperty('--sheetH', saved + 'px');
  let drag = null;
  ['sDetail', 'mDetail'].forEach(id => {
    const el = $(id);
    el.addEventListener('pointerdown', e => {
      const head = e.target.closest('.sheethead'); if (!head || e.target.closest('.close')) return;
      e.preventDefault(); drag = {el, y: e.clientY, h: el.getBoundingClientRect().height, id: e.pointerId};
      head.setPointerCapture(e.pointerId); el.classList.add('sizing');
    });
    el.addEventListener('pointermove', e => { if (drag && drag.el === el) setH(drag.h + (drag.y - e.clientY), el); });
    const end = () => { if (drag && drag.el === el) { drag = null; el.classList.remove('sizing'); } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('dblclick', e => {
      if (!e.target.closest('.sheethead') || e.target.closest('.close')) return;
      const h = el.getBoundingClientRect().height, big = room(el);
      setH(h > big * 0.6 ? Math.max(MIN, big * 0.35) : big * 0.9, el);
    });
    el.addEventListener('keydown', e => {
      if (!e.target.classList.contains('grip')) return;
      const h = el.getBoundingClientRect().height;
      if (e.key === 'ArrowUp') { e.preventDefault(); setH(h + 40, el); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setH(h - 40, el); }
    });
  });
}
function showSkill(s) {
  if (!s) return;
  selSkill = s; detailRank = null; detailCtx = {kind: 'skill', s};
  setAside($('sDetail'), skillDetailHTML(s));
  document.querySelectorAll('#sList .srow.sel').forEach(r => r.classList.remove('sel'));
  const row = document.querySelector(`#sList .srow[data-id="${s.id}"]`); if (row) row.classList.add('sel');
}
function renderDetailAgain() {
  if (selSkill && view !== 'map') { const r = detailRank; setAside($('sDetail'), skillDetailHTML(selSkill)); detailRank = r; }
  if (mSel) showMapSel(mSel, true);
}
function asideClick(e) {
  const t = e.target, el = e.currentTarget;
  if (t.closest('.close')) { el.classList.remove('open'); return; }
  const a = t.closest('[data-add]'); if (a) { addSkill(+a.dataset.add); renderSkills(); renderDetailAgain(); return; }
  const rm = t.closest('[data-remove]'); if (rm) { removeSkill(+rm.dataset.remove); renderSkills(); renderDetailAgain(); return; }
  const c = t.closest('[data-cap]'); if (c) { toggleCap(+c.dataset.cap); return; }
  const sa = t.closest('[data-showall]'); if (sa) { focusSkill(+sa.dataset.showall); return; }
  const pn = t.closest('[data-pin]'); if (pn) { focusSkill(+pn.dataset.pin, pn.dataset.boss); return; }
  if (t.id === 'dConcise') { detailConcise = !detailConcise; renderDetailAgain(); }
}
function asideInput(e) {
  if (e.target.id !== 'dRank') return;
  detailRank = +e.target.value; e.target.nextElementSibling.textContent = detailRank;
  const d = e.currentTarget.querySelector('.desc'), s = e.currentTarget === $('mDetail') ? mapSkill() : selSkill;
  if (d && s) d.innerHTML = descHTML(s, detailRank, detailConcise);
}
['sDetail', 'mDetail'].forEach(id => { $(id).addEventListener('click', asideClick); $(id).addEventListener('input', asideInput); });
function toggleCap(id) {
  caps.has(id) ? caps.delete(id) : caps.add(id); saveCaps();
  renderBuild(); renderSkills(); renderDetailAgain(); renderMap(false);
}
$('sDetail').innerHTML = '<p class="empty">Pick a skill to see its current description, costs and where to capture it. Double-click or press + to add it to your bar.</p>';

/* ---------- map ---------- */
// Three continuous maps, as in the game. The continent maps are tiled (img/world/<name>/<level>/<col>_<row>.jpg) and drawn on a
// canvas at the resolution the screen needs. Markers come from MappingOut's region maps, placed with the scale and position
// measured by installer/mapstitch: world_px = (x, y) + s * region_px. On Tyria the detailed region maps are also drawn on top.
const REGION_PX = {'01-01': [1030, 1651], '01-02': [1503, 1911], '01-03': [940, 632], '01-04': [1550, 1212], '01-05': [1276, 938], '01-06': [1708, 1352], '01-07': [1476, 1228], '01-08': [1458, 1226],
  '02-01': [1312, 1112], '02-02': [966, 1380], '02-03': [1248, 1139], '02-04': [1236, 766],
  '03-01': [1530, 1150], '03-02': [1618, 1466], '03-03': [1632, 1416], '03-04': [1153, 1246], '03-05': [1872, 1406],
  '04-01': [1739, 1515], '04-02': [940, 788], '04-03': [1963, 819]};
const TILE = 512;
// place: [campaign, region, scale, x, y, flags, labelY, clip]; flags: draw = paint the region map, pre = Pre-Searing, inset = own realm;
// clip splits one region image into separately placed pieces: x0/x1 = which region px belong here, d0/d1 = which part is drawn
const WORLDS = [
  {name: 'Tyria (Prophecies & Eye of the North)', tiles: 'img/world/tyria', bw: 1969, bh: 2219, levels: 4, sea: '#1c7a8e', places: [
    ['01', '01', 0.32169, 1474, 1630, 'draw'], ['01', '02', 0.32169, 1106, 1024, 'draw'], ['01', '03', 0.32169, 258, 1730, 'draw'], ['01', '04', 0.31691, 1382, 864, 'draw'],
    ['01', '05', 0.32169, 1002, 784, 'draw'], ['01', '06', 0.32169, 510, 940, 'draw'], ['01', '07', 0.32169, 56, 1000, 'draw'],
    ['01', '08', 0.22875, 1468, 978, 'draw pre'],   // Pre-Searing Ascalon, placed from towns shared with post-Searing Ascalon
    ['04', '01', 0.31377, 1078, 196, 'draw'], ['04', '02', 0.31232, 1596, 312, 'draw', 0.82], ['04', '03', 0.31379, 292, 1388, 'draw', 0.5, {x1: 1440, d1: 1435}],
    // MappingOut joined Sparkfly Swamp onto its Tarnished Coast image (seam at x 1440); in the game it lies further east, so it is placed on its own
    ['04', '03', 0.31682, 472.61, 1384, 'draw', 0.5, {x0: 1440, d0: 1450, name: 'Sparkfly Swamp'}]]},
  {name: 'Cantha (Factions)', tiles: 'img/world/cantha', bw: 6120, bh: 4584, levels: 5, sea: '#11506a', places: [
    ['02', '01', 1.38152, 2399, 574], ['02', '02', 1.38204, 3196, 2096], ['02', '03', 1.38204, 3769, 1905], ['02', '04', 1.34179, 661, 2048]]},
  {name: 'Elona (Nightfall)', tiles: 'img/world/elona', bw: 6144, bh: 4608, levels: 5, sea: '#0f3b4c', places: [
    ['03', '01', 1.33368, 648, 2680], ['03', '02', 1.34704, 2784, 1664], ['03', '03', 1.34036, 3248, 360], ['03', '04', 1.33368, 1888, 96],
    ['03', '05', 1.34, 6420, 300, 'draw inset']]}   // the Realm of Torment is its own realm: an inset beside Elona
];
WORLDS.forEach(W => {
  W.items = W.places.map(([cid, rid, s, x, y, flags, ly, clip]) => {
    const ci = MP.campaigns.findIndex(c => c.id === cid), c = MP.campaigns[ci];
    const ri = c ? c.regions.findIndex(r => r.id === rid) : -1, reg = ri >= 0 ? c.regions[ri] : null;
    const [w, h] = REGION_PX[cid + '-' + rid] || [1000, 1000], f = ' ' + (flags || '') + ' ';
    const k = clip || {}, x0 = k.x0 || 0, x1 = k.x1 || Infinity, d0 = k.d0 ?? x0, d1 = Math.min(w, k.d1 ?? (k.x1 || w));
    // x, y = where region px (0,0) lands; bx and w/h = the world bounds of the drawn part
    return reg && {ci, ri, reg, s, x, y, name: k.name || reg.name, owns: p => p.x >= x0 && p.x < x1, d0, d1, ph: h, bx: x + s * d0, w: (d1 - d0) * s, h: h * s, draw: f.includes(' draw '), pre: f.includes(' pre '), inset: f.includes(' inset '), ly: ly || 0.5};
  }).filter(Boolean);
  W.ww = Math.max(W.bw, ...W.items.map(it => it.bx + it.w)) + 20;
  W.wh = Math.max(W.bh, ...W.items.map(it => it.y + it.h)) + 20;
  W.avgS = W.items.reduce((t, it) => t + it.s, 0) / W.items.length;
  W.minS = Math.min(...W.items.map(it => it.s));
});
let wi = 0, preSearing = false, mSel = null, focus = null, builtWorld = -1;
const mv = {k: 1, x: 0, y: 0};
const world = () => WORLDS[wi];
const shown = it => it.pre ? preSearing : !(preSearing && it.ci === 0 && it.reg.id === '04');   // Pre-Searing replaces post-Searing Ascalon
const toW = (it, p) => [it.x + it.s * p.x, it.y + it.s * p.y];
$('mCamp').innerHTML = WORLDS.map((W, i) => `<option value="${i}">${esc(W.name)}</option>`).join('');
function fillMProf() {
  const cur = $('mProf').value, first = !$('mProf').options.length;
  const bp = [PROFS[B.pri]?.n, PROFS[B.sec]?.n].filter(Boolean);
  $('mProf').innerHTML = `<option value="build">My build’s professions (${bp.map(p => PROFS[PROF_ID[p]].a).join('/')})</option><option value="">All professions</option>` + PROFS.map(p => p ? `<option>${p.n}</option>` : '').join('');
  $('mProf').value = first ? 'build' : cur;   // keep the user's choice, including "All professions"
}
function markerVisible(b) {
  if (!$('mElites').checked) return false;
  const s = byId.get(b.skill); if (!s) return false;
  const pf = $('mProf').value;
  if (pf === 'build') { if (![PROFS[B.pri]?.n, PROFS[B.sec]?.n].includes(s.prof)) return false; }
  else if (pf && s.prof !== pf) return false;
  if ($('mHideCap').checked && caps.has(s.id)) return false;
  return true;
}
let activeItem = -1;
function renderRegions() {
  const W = world();
  $('mPreWrap').hidden = !W.items.some(it => it.pre);
  $('mRegions').innerHTML = W.items.map((it, i) => {
    if (!shown(it)) return '';
    const n = new Set(it.reg.bosses.filter(it.owns).filter(markerVisible).filter(b => !caps.has(b.skill)).map(b => b.skill)).size;
    return `<button data-it="${i}" class="${i === activeItem ? 'on' : ''}" title="Fly to ${esc(it.name)}">${esc(it.name)}${it.inset ? ' (own realm)' : ''}<small>${n}</small></button>`;
  }).join('');
}

/* canvas rendering: tiles at the right level for the zoom, region maps on top, all at device resolution */
const wrap = $('mWrap'), cv = $('mCanvas'), ctx = cv.getContext('2d');
const tileCache = new Map();   // url -> Image, oldest first
let regionImgs = [], overlay = {zones: [], names: [], marks: []};
function tile(W, L, c, r, load) {
  const url = `${W.tiles}/${L}/${c}_${r}.jpg`;
  let im = tileCache.get(url);
  if (im) { tileCache.delete(url); tileCache.set(url, im); return im.complete && im.naturalWidth ? im : null; }
  if (!load) return null;
  im = new Image(); im.decoding = 'async'; im.onload = requestRender; im.src = url; tileCache.set(url, im);
  while (tileCache.size > 360) tileCache.delete(tileCache.keys().next().value);
  return null;
}
function drawTiles(W, x0, y0, x1, y1, dpr) {
  const want = Math.max(0, Math.min(W.levels - 1, Math.floor(Math.log2(1 / (mv.k * dpr)))));
  // coarse levels first so there is never a hole while sharper tiles load
  for (let L = W.levels - 1; L >= want; L--) {
    const span = TILE * Math.pow(2, L), last = L === want;
    const c0 = Math.max(0, Math.floor(x0 / span)), c1 = Math.min(Math.ceil(W.bw / span) - 1, Math.floor(x1 / span));
    const r0 = Math.max(0, Math.floor(y0 / span)), r1 = Math.min(Math.ceil(W.bh / span) - 1, Math.floor(y1 / span));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const im = tile(W, L, c, r, last || L === W.levels - 1);
      if (im) ctx.drawImage(im, c * span, r * span, im.naturalWidth * Math.pow(2, L), im.naturalHeight * Math.pow(2, L));
    }
  }
}
let rafId = 0;
function requestRender() { if (!rafId) rafId = requestAnimationFrame(render); }
function render() {
  rafId = 0;
  const W = world(); if (builtWorld !== wi) return;
  const dpr = window.devicePixelRatio || 1, cw = wrap.clientWidth, ch = wrap.clientHeight;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = W.sea; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(mv.k * dpr, 0, 0, mv.k * dpr, mv.x * dpr, mv.y * dpr);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const x0 = -mv.x / mv.k, y0 = -mv.y / mv.k, x1 = (cw - mv.x) / mv.k, y1 = (ch - mv.y) / mv.k;
  drawTiles(W, x0, y0, x1, y1, dpr);
  W.items.forEach((it, i) => {
    if (!it.draw || !shown(it) || it.bx > x1 || it.y > y1 || it.bx + it.w < x0 || it.y + it.h < y0) return;
    if (it.inset) { ctx.fillStyle = '#140d0c'; ctx.fillRect(it.bx - 14, it.y - 14, it.w + 28, it.h + 28); ctx.strokeStyle = '#e2b456'; ctx.lineWidth = 8 / mv.k; ctx.strokeRect(it.bx - 14, it.y - 14, it.w + 28, it.h + 28); }
    const im = regionImgs[i];
    if (im && im.complete && im.naturalWidth) ctx.drawImage(im, it.d0, 0, it.d1 - it.d0, it.ph, it.bx, it.y, it.w, it.h);
  });
  placeOverlays();
}
// markers and labels live in screen space so they stay crisp at every zoom
function placeOverlays() {
  const W = world(), lvl = mv.k * W.avgS, far = lvl < 0.22, ms = Math.max(0.5, Math.min(1, lvl * 2.4));
  const cw = wrap.clientWidth, ch = wrap.clientHeight, pad = 120;
  $('mInner').classList.toggle('far', far);
  const put = (list, scale) => {
    for (const o of list) {
      const sx = o.x * mv.k + mv.x, sy = o.y * mv.k + mv.y, off = sx < -pad || sy < -pad || sx > cw + pad || sy > ch + pad;
      if (off !== o.off) { o.off = off; o.el.style.visibility = off ? 'hidden' : ''; }
      if (!off) o.el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-50%)${scale ? ` scale(${scale})` : ''}`;
    }
  };
  if (!far && $('mPlaces').checked) put(overlay.zones, 0);
  if (far) put(overlay.names, 0);
  put(overlay.marks, ms.toFixed(3));
  trackRegion();
}
const collect = sel => [...document.querySelectorAll(sel)].filter(el => !el.hidden).map(el => ({el, x: +el.dataset.x, y: +el.dataset.y, off: null}));
function buildWorld() {
  const W = world();
  wrap.style.background = W.sea;
  regionImgs = W.items.map(it => { if (!it.draw) return null; const im = new Image(); im.decoding = 'async'; im.onload = requestRender; im.src = it.reg.img; return im; });
  $('mRegionNames').innerHTML = W.items.map((it, i) => `<span class="rl" data-it="${i}" data-x="${it.bx + it.w / 2}" data-y="${it.y + it.h * it.ly}">${esc(it.name)}</span>`).join('');
  $('mZones').innerHTML = W.items.map((it, i) => it.reg.zones.filter(it.owns).map(z => { const [x, y] = toW(it, z); return `<span class="zl${z.type === 1 ? '' : z.type === 3 || z.type === 5 ? ' m' : ' t'}" data-it="${i}" data-x="${x}" data-y="${y}">${esc(z.name)}</span>`; }).join('')).join('');
  builtWorld = wi;
  applyShown();
}
function applyShown() {
  const W = world();
  document.querySelectorAll('#mZones [data-it], #mRegionNames [data-it]').forEach(el => { const it = W.items[+el.dataset.it]; if (it) el.hidden = !shown(it); });
  $('mInner').classList.toggle('noplaces', !$('mPlaces').checked);
  overlay.zones = collect('#mZones .zl'); overlay.names = collect('#mRegionNames .rl');
  requestRender();
}
function drawMarks() {
  const W = world(), q = norm($('mQ').value), out = [];
  W.items.forEach((it, ii) => {
    if (!shown(it)) return;
    if ($('mPets').checked) it.reg.pets.forEach((p, i) => { if (!it.owns(p)) return; const [x, y] = toW(it, p); out.push(`<button class="mk pet" data-x="${x}" data-y="${y}" data-it="${ii}" data-pet="${i}" title="${esc((MP.pets[p.pet] || {}).name)}">P</button>`); });
    it.reg.bosses.forEach((b, i) => {
      if (!it.owns(b) || !markerVisible(b)) return;
      const s = byId.get(b.skill), [x, y] = toW(it, b);
      const match = q && (norm(b.boss).includes(q) || norm(s.name).includes(q));
      const sel = mSel && mSel.kind === 'boss' && mSel.it === ii && mSel.i === i;
      const cls = ['mk', caps.has(s.id) ? 'cap' : '', focus ? (focus === s.id ? 'hl' : 'dim') : (q ? (match ? 'hl' : 'dim') : ''), sel ? 'sel' : ''].join(' ');
      out.push(`<button class="${cls}" style="--pc:${pcol(s.prof)}" data-x="${x}" data-y="${y}" data-it="${ii}" data-b="${i}" title="${esc(b.boss)} — ${esc(s.name)} (${esc(it.name)})"><img src="${icon(s)}" alt="${esc(s.name)}" loading="lazy"></button>`);
    });
  });
  $('mLayer').innerHTML = out.join('');
  overlay.marks = collect('#mLayer .mk');
  requestRender();
}
function renderMap(refit) {
  if (builtWorld !== wi) { buildWorld(); fitWorld(false); }
  else if (refit) fitWorld(false);
  renderRegions(); drawMarks();
  applyPending();
}
function refreshMarks() { if (view === 'map') { fillMProf(); renderRegions(); drawMarks(); } }

/* view transform: pan, zoom, momentum and fly-to */
const fitK = () => Math.min(wrap.clientWidth / world().ww, wrap.clientHeight / world().wh) * 0.97;
const minK = () => fitK() * 0.7, maxK = () => Math.max(1.6 / world().minS, 1.6);
function clampView(v) {
  const W = world(), Wd = wrap.clientWidth, H = wrap.clientHeight;
  v.k = Math.max(minK(), Math.min(maxK(), v.k));
  // keep at least part of the world on screen
  v.x = Math.min(Wd * 0.75, Math.max(Wd * 0.25 - W.ww * v.k, v.x));
  v.y = Math.min(H * 0.75, Math.max(H * 0.25 - W.wh * v.k, v.y));
  return v;
}
function applyT() { clampView(mv); requestRender(); }
// highlight the region button for the area in the middle of the view
function trackRegion() {
  const W = world(), cx = (wrap.clientWidth / 2 - mv.x) / mv.k, cy = (wrap.clientHeight / 2 - mv.y) / mv.k;
  let best = -1, area = Infinity;
  W.items.forEach((it, i) => { if (shown(it) && cx >= it.bx && cx <= it.bx + it.w && cy >= it.y && cy <= it.y + it.h && it.w * it.h < area) { best = i; area = it.w * it.h; } });
  if (best !== activeItem) {
    activeItem = best;
    document.querySelectorAll('#mRegions [data-it]').forEach(b => b.classList.toggle('on', +b.dataset.it === best));
    const on = document.querySelector('#mRegions .on'); if (on) on.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }
}
let anim = null, glide = null;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function stopMotion() { anim = null; glide = null; }
function animateTo(target, dur) {
  glide = null;
  const to = clampView({...target});
  if (reduceMotion || !dur) { Object.assign(mv, to); anim = null; applyT(); return; }
  anim = {from: {...mv}, to, t0: performance.now(), dur};
  const step = now => {
    if (!anim) return;
    const t = Math.min(1, (now - anim.t0) / anim.dur), e = 1 - Math.pow(1 - t, 3);
    // interpolate zoom in log space so flying in and out feels even
    const k = Math.exp(Math.log(anim.from.k) + (Math.log(anim.to.k) - Math.log(anim.from.k)) * e);
    const fcx = (wrap.clientWidth / 2 - anim.from.x) / anim.from.k, fcy = (wrap.clientHeight / 2 - anim.from.y) / anim.from.k;
    const tcx = (wrap.clientWidth / 2 - anim.to.x) / anim.to.k, tcy = (wrap.clientHeight / 2 - anim.to.y) / anim.to.k;
    const cx = fcx + (tcx - fcx) * e, cy = fcy + (tcy - fcy) * e;
    mv.k = k; mv.x = wrap.clientWidth / 2 - cx * k; mv.y = wrap.clientHeight / 2 - cy * k; applyT();
    if (t < 1) requestAnimationFrame(step); else anim = null;
  };
  requestAnimationFrame(step);
}
const viewAt = (cx, cy, k) => ({k, x: wrap.clientWidth / 2 - cx * k, y: wrap.clientHeight / 2 - cy * k});
function fitWorld(animate) { const W = world(); animateTo(viewAt(W.ww / 2, W.wh / 2, fitK()), animate ? 500 : 0); }
function flyToItem(it) { const k = Math.min(wrap.clientWidth / it.w, wrap.clientHeight / it.h) * 0.95; animateTo(viewAt(it.bx + it.w / 2, it.y + it.h / 2, k), 650); }
function zoomAround(f, sx, sy, dur) {
  const base = anim ? anim.to : mv, k = Math.max(minK(), Math.min(maxK(), base.k * f));
  const wx = (sx - base.x) / base.k, wy = (sy - base.y) / base.k;   // keep the point under the cursor fixed
  animateTo({k, x: sx - wx * k, y: sy - wy * k}, dur);
}
const ptrs = new Map();
let moved = 0, pinch = null, trail = [];
wrap.addEventListener('wheel', e => {
  e.preventDefault();
  const r = wrap.getBoundingClientRect(), d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
  zoomAround(Math.exp(-d * 0.0016), e.clientX - r.left, e.clientY - r.top, 180);
}, {passive: false});
wrap.addEventListener('dblclick', e => { if (e.target.closest('.mk,.mapbtns,.focus')) return; const r = wrap.getBoundingClientRect(); zoomAround(2, e.clientX - r.left, e.clientY - r.top, 350); });
wrap.addEventListener('pointerdown', e => {
  if (e.target.closest('.mapbtns,.focus')) return;
  stopMotion();
  ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY}); moved = 0; trail = [{x: e.clientX, y: e.clientY, t: performance.now()}];
  wrap.classList.add('drag');
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = {d: Math.hypot(a.x - b.x, a.y - b.y)}; }
});
wrap.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 1) {
    mv.x += dx; mv.y += dy; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6 && !wrap.hasPointerCapture(e.pointerId)) { try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } }
    const now = performance.now(); trail.push({x: e.clientX, y: e.clientY, t: now}); while (trail.length > 2 && now - trail[0].t > 90) trail.shift();
    applyT();
  } else if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = wrap.getBoundingClientRect();
    const sx = (a.x + b.x) / 2 - r.left, sy = (a.y + b.y) / 2 - r.top, k = Math.max(minK(), Math.min(maxK(), mv.k * d / pinch.d)), q = k / mv.k;
    mv.x = sx - (sx - mv.x) * q; mv.y = sy - (sy - mv.y) * q; mv.k = k; applyT(); pinch.d = d; moved = 99; trail = [];
  }
});
const up = e => {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (ptrs.size) return;
  wrap.classList.remove('drag');
  // momentum: keep gliding with the release speed, slowing down smoothly
  const now = performance.now(), a = trail[0], b = trail[trail.length - 1];
  if (!reduceMotion && a && b && b.t > a.t && now - b.t < 60) {
    const vx = (b.x - a.x) / (b.t - a.t), vy = (b.y - a.y) / (b.t - a.t);
    if (Math.hypot(vx, vy) > 0.25) {
      glide = {vx, vy, t: now};
      const step = t => {
        if (!glide) return;
        const dt = Math.min(40, t - glide.t); glide.t = t;
        mv.x += glide.vx * dt; mv.y += glide.vy * dt; applyT();
        const f = Math.pow(0.9955, dt); glide.vx *= f; glide.vy *= f;
        if (Math.hypot(glide.vx, glide.vy) > 0.02) requestAnimationFrame(step); else glide = null;
      };
      requestAnimationFrame(step);
    }
  }
  trail = [];
};
wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
$('zIn').addEventListener('click', () => zoomAround(1.6, wrap.clientWidth / 2, wrap.clientHeight / 2, 300));
$('zOut').addEventListener('click', () => zoomAround(1 / 1.6, wrap.clientWidth / 2, wrap.clientHeight / 2, 300));
$('zFit').addEventListener('click', () => fitWorld(true));
wrap.addEventListener('keydown', e => {
  const step = 120, m = {ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step]}[e.key];
  if (m) { e.preventDefault(); animateTo({k: mv.k, x: mv.x + m[0], y: mv.y + m[1]}, 200); }
  else if (e.key === '+' || e.key === '=') zoomAround(1.6, wrap.clientWidth / 2, wrap.clientHeight / 2, 250);
  else if (e.key === '-') zoomAround(1 / 1.6, wrap.clientWidth / 2, wrap.clientHeight / 2, 250);
});

/* selection, skill focus and controls */
const selItem = () => mSel ? world().items[mSel.it] : null;
const mapSkill = () => mSel && mSel.kind === 'boss' ? byId.get(selItem().reg.bosses[mSel.i].skill) : null;
function showMapSel(sel, keepRank) {
  mSel = sel; const it = selItem(); if (!it) return;
  if (!keepRank) detailRank = null;
  if (sel.kind === 'boss') { const b = it.reg.bosses[sel.i], s = byId.get(b.skill); setAside($('mDetail'), bossHTML(b) + skillDetailHTML(s, {fromMap: true})); }
  else setAside($('mDetail'), petHTML(it.reg.pets[sel.i]));
}
$('mLayer').addEventListener('click', e => {
  if (moved > 6) return;
  const b = e.target.closest('[data-b]'), p = e.target.closest('[data-pet]');
  if (b) { showMapSel({kind: 'boss', it: +b.dataset.it, i: +b.dataset.b}); drawMarks(); }
  else if (p) showMapSel({kind: 'pet', it: +p.dataset.it, i: +p.dataset.pet});
});
let pending = null;
function applyPending() {
  if (!pending || !wrap.clientWidth || builtWorld !== wi) return;
  const {ii, i} = pending; pending = null;
  const it = world().items[ii], [x, y] = toW(it, it.reg.bosses[i]);
  animateTo(viewAt(x, y, Math.max(mv.k, 0.9 / it.s)), 700);
  showMapSel({kind: 'boss', it: ii, i}); drawMarks();
}
function findPlace(ci, ri, p) {
  for (let w = 0; w < WORLDS.length; w++) { const ii = WORLDS[w].items.findIndex(it => it.ci === ci && it.ri === ri && (!p || it.owns(p))); if (ii >= 0) return {w, ii}; }
  return null;
}
function focusSkill(id, boss) {
  const L = (locs.get(id) || []).filter(l => findPlace(l.ci, l.ri, l.b)); if (!L.length) return false;
  const here = L.filter(l => findPlace(l.ci, l.ri, l.b).w === wi);
  const pick = (boss && L.find(l => norm(l.b.boss) === norm(boss))) || here[0] || L[0];
  focus = id; $('mHideCap').checked = false; $('mElites').checked = true;
  const s = byId.get(id);
  if (!markerVisible(pick.b)) $('mProf').value = '';
  const pl = findPlace(pick.ci, pick.ri, pick.b), it = WORLDS[pl.w].items[pl.ii];
  if (it.pre !== preSearing && (it.pre || (it.ci === 0 && it.reg.id === '04'))) { preSearing = it.pre; $('mPre').checked = preSearing; }
  if (wi !== pl.w) { wi = pl.w; $('mCamp').value = wi; mSel = null; }
  const regionsWith = [...new Set(L.map(l => MP.campaigns[l.ci].regions[l.ri].name))];
  $('mFocus').hidden = false;
  $('mFocus').innerHTML = `<span>Showing <b>${esc(s.name)}</b> · ${L.length} spot${L.length > 1 ? 's' : ''} in ${regionsWith.map(esc).join(', ')}</span><button class="pin" id="mClear">Show all</button>`;
  pending = {ii: pl.ii, i: it.reg.bosses.indexOf(pick.b)};
  if (view === 'map') renderMap(false); else go('map');
  return true;
}
$('mFocus').addEventListener('click', e => { if (e.target.id === 'mClear') { focus = null; $('mFocus').hidden = true; drawMarks(); } });
$('mRegions').addEventListener('click', e => { const b = e.target.closest('[data-it]'); if (b) flyToItem(world().items[+b.dataset.it]); });
$('mCamp').addEventListener('change', e => { wi = +e.target.value; mSel = null; activeItem = -1; tileCache.clear(); resetMapAside(); renderMap(true); });
$('mPre').addEventListener('change', e => {
  preSearing = e.target.checked; mSel = null; resetMapAside(); applyShown(); renderRegions(); drawMarks();
  const it = world().items.find(x => x.pre ? preSearing : x.ci === 0 && x.reg.id === '04'); if (it) flyToItem(it);
});
['mProf', 'mElites', 'mPets', 'mHideCap'].forEach(id => $(id).addEventListener('change', () => { renderRegions(); drawMarks(); }));
$('mPlaces').addEventListener('change', applyShown);
$('mQ').addEventListener('input', () => { drawMarks(); });
function resetMapAside() { $('mDetail').classList.remove('open'); $('mDetail').innerHTML = '<p class="empty">Drag the map to move around, scroll or double-click to zoom, and use the region buttons to fly to an area. Click a boss icon to see the elite it carries, its notes and its green items. Grey icons with a tick are already captured on this character.</p>'; }
resetMapAside();
let lastSize = '';
const roMap = new ResizeObserver(() => {
  const sz = wrap.clientWidth + 'x' + wrap.clientHeight; if (sz === lastSize || view !== 'map' || builtWorld !== wi) return;
  // keep the same spot in the middle when the window or panel changes size
  const [pw, ph] = lastSize ? lastSize.split('x').map(Number) : [wrap.clientWidth, wrap.clientHeight];
  const cx = (pw / 2 - mv.x) / mv.k, cy = (ph / 2 - mv.y) / mv.k; lastSize = sz;
  Object.assign(mv, viewAt(cx, cy, mv.k)); applyT();
});
roMap.observe(wrap);
addEventListener('resize', requestRender);   // device pixel ratio can change when moving between screens

/* ---------- library ---------- */
const NOFOLDER = 'No folder';
lib.forEach(b => { if (b.team === 'No team') b.team = ''; });
store.set('lib', lib);   // keep the converted (rune / helm / consumable) form
const openTeams = new Set(store.get('openTeams', ['Examples']));
let libMsgT;
function libFlash(t, err) { const m = $('libMsg'); m.textContent = t; m.classList.toggle('err', !!err); clearTimeout(libMsgT); libMsgT = setTimeout(() => { m.textContent = ''; }, 8000); flash(t, err); }
function saveLib() {
  try { localStorage.setItem('gwc.lib', JSON.stringify(lib)); return true; }
  catch (e) { libFlash('Could not save the library in this browser (storage full or blocked).', true); return false; }
}
function libGroups() {
  const q = $('libQ').value.trim().toLowerCase(), teams = {};
  lib.forEach(b => {
    const t = b.team || NOFOLDER;
    const hay = b.name + ' ' + t + (b.kind === 'team' ? ' team ' + b.members.map(m => m.role || '').join(' ') : '');
    if (q && !hay.toLowerCase().includes(q)) return;
    (teams[t] ||= []).push(b);
  });
  return {q, teams, names: Object.keys(teams).sort((a, b) => a === NOFOLDER ? 1 : b === NOFOLDER ? -1 : a.localeCompare(b))};
}
// codes of a library entry, one per member for a team, labelled the way team builds are shared
const entryCodes = e => e.kind === 'team'
  ? e.members.map((m, i) => ({label: `${e.name} - ${i + 1}` + (m.role && m.role !== 'Hero' ? ` (${m.role})` : ''), code: codeOf(m)}))
  : [{label: e.name, code: codeOf(e)}];
const lrowHTML = b => b.kind === 'team'
  ? `<div class="lrow lteam"><div><div class="lname"><span class="tcount">Team of ${b.members.length}</span>${esc(b.name)}</div></div>
      <div class="tbars">${b.members.map((m, i) => `<div class="tbar"><span class="trole"><b>${i + 1}</b> ${esc(roleShort(m.role))} ${pbadge(PROFS[m.pri]?.n)}${m.sec ? pbadge(PROFS[m.sec]?.n) : ''}</span><div class="bar">${barHTML(m, false)}</div></div>`).join('')}</div>
      <div class="lacts"><button class="btn sm gold" data-load="${esc(b.id)}">Load</button><button class="btn sm" data-copy="${esc(b.id)}">Copy ${b.members.length} codes</button><button class="btn sm ghost" data-del="${esc(b.id)}">Delete</button></div></div>`
  : `<div class="lrow"><div><div class="lname">${pbadge(PROFS[b.pri]?.n)}${b.sec ? pbadge(PROFS[b.sec]?.n) : ''}${esc(b.name)}</div><div class="lcode">${esc(codeOf(b))}</div></div>
      <div class="bar">${barHTML(b, false)}</div>
      <div class="lacts">${T.members.length > 1
        ? `<button class="btn sm gold" data-addteam="${esc(b.id)}" title="Put this build in your team (the member you are on if it is empty, otherwise a new member)">Add to team</button><button class="btn sm" data-load="${esc(b.id)}" title="Replace the whole team with just this build">Open on its own</button>`
        : `<button class="btn sm gold" data-load="${esc(b.id)}">Load</button>`}<button class="btn sm" data-copy="${esc(b.id)}">Copy code</button><button class="btn sm ghost" data-del="${esc(b.id)}">Delete</button></div></div>`;
function renderLib() {
  const {q, teams, names} = libGroups();
  // team bodies are only built when a team is open, so thousands of templates stay fast
  const autoOpen = q && names.length <= 8;
  $('lib').innerHTML = names.length ? names.map(t => {
    const open = autoOpen || openTeams.has(t), n = teams[t].length, nt = teams[t].filter(x => x.kind === 'team').length;
    const what = [n - nt ? `${n - nt} build${n - nt === 1 ? '' : 's'}` : '', nt ? `${nt} team${nt === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ');
    const codes = teams[t].reduce((s, x) => s + (x.kind === 'team' ? x.members.length : 1), 0);
    return `<details class="team" data-team="${esc(t)}"${open ? ' open' : ''}><summary><h3>${esc(t)}</h3><span class="mute">${what}</span>
      <button class="btn sm" data-copyteam="${esc(t)}">${codes > 1 ? `Copy all ${codes} codes` : 'Copy code'}</button></summary>
      <div class="teambody">${open ? teams[t].map(lrowHTML).join('') : ''}</div></details>`;
  }).join('')
    : `<p class="empty">${q ? 'No builds match that search.' : 'No saved builds yet. Use “Save to library” in the build editor, import from Guild Wars, or paste codes above.'}</p>`;
}
$('lib').addEventListener('toggle', e => {
  const d = e.target; if (!d.matches || !d.matches('details.team')) return;
  const t = d.dataset.team;
  if (d.open) { openTeams.add(t); const g = libGroups().teams[t] || []; d.querySelector('.teambody').innerHTML = g.map(lrowHTML).join(''); }
  else { openTeams.delete(t); d.querySelector('.teambody').innerHTML = ''; }
  store.set('openTeams', [...openTeams]);
}, true);
$('libQ').addEventListener('input', renderLib);
$('lib').addEventListener('click', e => {
  if (e.target.closest('summary [data-copyteam]')) e.preventDefault();
  const t = e.target, find = id => lib.find(b => b.id === id);
  const AT = t.closest('[data-addteam]'); if (AT) { addToTeam(find(AT.dataset.addteam)); return; }
  const L = t.closest('[data-load]');
  if (L) { const en = find(L.dataset.load); T = teamFrom(en); setActive(0); afterMemberChange(); go(en.kind === 'team' ? 'team' : 'build'); flash('Loaded “' + T.name + '”.'); return; }
  const C = t.closest('[data-copy]');
  if (C) { const cs = entryCodes(find(C.dataset.copy)); copyText(cs.length > 1 ? cs.map(x => x.label + ': ' + x.code).join('\n') : cs[0].code); return; }
  const G = t.closest('[data-copyteam]');
  if (G) { copyText(lib.filter(b => (b.team || NOFOLDER) === G.dataset.copyteam).flatMap(entryCodes).map(x => x.label + ': ' + x.code).join('\n')); return; }
  const D = t.closest('[data-del]');
  if (D) {
    if (D.dataset.armed) { lib = lib.filter(b => b.id !== D.dataset.del); saveLib(); renderLib(); }
    else { D.dataset.armed = 1; D.textContent = 'Click again to delete'; setTimeout(() => { if (D.isConnected) { delete D.dataset.armed; D.textContent = 'Delete'; } }, 3000); }
  }
});
$('libImp').addEventListener('submit', e => {
  e.preventDefault();
  // "Name - 1 (Role): code" lines with the same name are read as one team
  const lines = $('libCodes').value.split(/\n+/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) { libFlash('Paste one or more template codes first.', true); return; }
  const stamp = new Date().toLocaleString();
  mergeTemplates(lines.map((l, i) => {
    const m = l.match(/^(.*?)[:\t]\s*([A-Za-z0-9+/]{8,})$/);
    let name = m ? m[1].trim() : `Pasted build ${i + 1} (${stamp})`;
    const role = name.match(/ \(([^)]*)\)$/);
    let r = '';
    if (m && role && (role[1] === 'Player' || role[1] === 'Hero' || HEROES.some(h => h.name === role[1]))) { name = name.slice(0, role.index); r = role[1]; }
    return {name, team: 'Imported', label: 'line ' + (i + 1), text: m ? m[2] : l, role: r};
  }), 'pasted codes');
  $('libCodes').value = '';
});

/* ---------- Guild Wars templates folder (Documents\Guild Wars\Templates\Skills) ---------- */
// Each template is a .txt file holding just the code; the file name is the build name and
// subfolders are groups in the game's Load dialog. Subfolders map to library teams.
const HAS_FS = typeof window.showDirectoryPicker === 'function';
// inside the standalone app (WebView2 host) the folder is handled natively
const native = (() => {
  const wv = window.chrome && window.chrome.webview; if (!wv) return null;
  let n = 0; const wait = new Map();
  wv.addEventListener('message', e => {
    const m = e.data || {}, p = wait.get(m.id); if (!p) return; wait.delete(m.id);
    if (m.ok) p.res(m.result); else { const err = new Error(m.error || 'Failed'); if (m.cancel) err.name = 'AbortError'; p.rej(err); }
  });
  return {call: (cmd, args) => new Promise((res, rej) => { const id = ++n; wait.set(id, {res, rej}); wv.postMessage({id, cmd, args: args || {}}); })};
})();
const ROOT_TEAM = 'Guild Wars';
const kv = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open('gwc', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async get(k) { const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
};
let gwDir = null;
function gwStatus() {
  const s = $('gwStatus');
  if (native) { if (!gwDir) { s.innerHTML = 'Not linked yet. Choose your <b>Documents\\Guild Wars\\Templates\\Skills</b> folder.'; return; } s.innerHTML = `Linked to <b>${esc(gwDir.path)}</b>. Guild Wars will see exported builds in its skill template Load list.`; $('gwPick').textContent = 'Change folder'; return; }
  if (!HAS_FS) { s.innerHTML = 'This browser can’t open folders directly. Import reads a folder you pick; export downloads a .zip to unpack into <b>Documents\\Guild Wars\\Templates\\Skills</b>.'; $('gwPick').hidden = true; return; }
  if (!gwDir) { s.innerHTML = 'Not linked yet. Choose <b>Documents\\Guild Wars\\Templates\\Skills</b> (picking “Guild Wars” or “Templates” also works).'; return; }
  s.innerHTML = `Linked to <b>${esc(gwDir.name)}</b>` + (gwDir.name.toLowerCase() === 'skills' ? '. Guild Wars will see exported builds in its skill template Load list.' : ' — Guild Wars looks in Templates\\Skills, so check this is the right folder.');
  $('gwPick').textContent = 'Change folder';
}
async function pickDir() {
  if (native) { gwDir = await native.call('pickDir'); gwStatus(); return gwDir; }
  let d = await window.showDirectoryPicker({id: 'gw-templates', mode: 'readwrite', startIn: 'documents'});
  // accept the Guild Wars or Templates folder and step down to Skills
  const step = async (h, name) => { try { return await h.getDirectoryHandle(name); } catch (e) { return null; } };
  if (d.name.toLowerCase() === 'guild wars') d = (await step(d, 'Templates')) || d;
  if (d.name.toLowerCase() === 'templates') d = (await step(d, 'Skills')) || d;
  gwDir = d;
  try { await kv.set('gwDir', d); } catch (e) { /* remembered for this session only */ }
  gwStatus();
  return d;
}
async function ensureDir() {
  if (native) { if (!gwDir) await pickDir(); return gwDir; }
  if (!gwDir) await pickDir();
  let p = await gwDir.queryPermission({mode: 'readwrite'});
  if (p !== 'granted') p = await gwDir.requestPermission({mode: 'readwrite'});
  if (p !== 'granted') throw new Error('Access to the templates folder was not allowed.');
  return gwDir;
}
const codeIn = txt => (String(txt).match(/[A-Za-z0-9+/]{8,}/) || [''])[0];
const safeName = s => (String(s).replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/[. ]+$/, '').trim() || 'Build').slice(0, 120);
const key = (folder, name) => (folder || '') + '\u0000' + name;
const keepBonus = (to, from) => { if (from) { to.rune = from.rune || {}; to.helm = from.helm || ''; to.cons = from.cons || {}; } };
function mergeTemplates(items, source) {
  const st = {added: 0, updated: 0, same: 0, tNew: 0, tUpd: 0, tSame: 0}, bad = [], badItems = [], ok = [];
  items.forEach(it => {
    try { const b = decode(codeIn(it.text)); b.name = it.name; b.team = it.team; b.rel = it.rel; b.relKey = key(b.team, b.name); if (it.role) b.role = it.role; ok.push(b); }
    catch (e) { bad.push(it.label); badItems.push(it); }
  });
  // team builds: in one folder, files named "<team> - 1" ... "<team> - 8" (at least two of them)
  const groups = new Map();
  ok.forEach(b => {
    const m = b.name.match(/^(.*\S) - ([1-8])$/); if (!m) return;
    const k = key(b.team, m[1]);
    if (!groups.has(k)) groups.set(k, {prefix: m[1], folder: b.team, list: []});
    groups.get(k).list.push({n: +m[2], b});
  });
  const teams = [], inTeam = new Set();
  for (const g of groups.values()) {
    if (g.list.length < 2 || new Set(g.list.map(x => x.n)).size !== g.list.length) continue;
    g.list.sort((a, b) => a.n - b.n);
    const segs = !g.folder || g.folder === ROOT_TEAM ? [] : g.folder.split(' / ');
    const parent = segs.length && segs[segs.length - 1] === g.prefix ? segs.slice(0, -1) : segs;   // "Team X\Team X - 1.txt" lives in Team X's parent
    const folder = parent.length ? parent.join(' / ') : ROOT_TEAM;
    const relDir = g.list[0].b.rel != null ? g.list[0].b.rel.split('/').slice(0, -1).join('/') : undefined;
    const anyRole = g.list.some(x => x.b.role && x.b.role !== 'Player');
    const members = g.list.map((x, i) => { const m = memberOf(x.b); if (!anyRole) m.role = i === 0 ? 'Player' : 'Hero'; delete m.rel; delete m.relKey; return m; });
    // numbered files in the team folder that are not templates (placeholders) keep their numbers reserved,
    // so exporting never writes a member over them
    const nums = new Set(g.list.map(x => x.n));
    const reserved = badItems.map(it => (it.team === g.folder ? (String(it.name).match(/^(.*\S) - (\d+)$/) || []) : [])).filter(m => m[1] === g.prefix && !nums.has(+m[2])).map(m => +m[2]).sort((a, b) => a - b);
    teams.push({kind: 'team', name: g.prefix, team: folder, prefix: g.prefix, relDir, relKey: key(folder, g.prefix), reserved, members, loose: g.list.map(x => key(x.b.team, x.b.name))});
    g.list.forEach(x => inTeam.add(x.b));
  }
  // templates imported earlier as loose builds are folded into their team
  const loose = new Set(teams.flatMap(t => t.loose));
  if (loose.size) lib = lib.filter(e => e.kind === 'team' || !loose.has(key(e.team, e.name)));
  const tIndex = new Map(lib.filter(e => e.kind === 'team').map(e => [key(e.team, e.name), e]));
  teams.forEach((t, i) => {
    delete t.loose;
    const ex = tIndex.get(key(t.team, t.name));
    if (!ex) { t.id = 'gt' + Date.now().toString(36) + '_' + i; lib.push(t); st.tNew++; return; }
    const sameCodes = ex.members.length === t.members.length && ex.members.every((m, j) => encode(m) === encode(t.members[j]));
    if (sameCodes) { if (ex.relDir == null) { ex.relDir = t.relDir; ex.prefix = t.prefix; ex.relKey = t.relKey; } ex.reserved = t.reserved; st.tSame++; return; }
    t.members.forEach((m, j) => { const o = ex.members[j]; if (o) { m.role = o.role || m.role; keepBonus(m, o); } });
    t.id = ex.id; lib[lib.indexOf(ex)] = t; st.tUpd++;
  });
  const index = new Map(lib.filter(e => e.kind !== 'team').map(b => [key(b.team, b.name), b]));
  ok.filter(b => !inTeam.has(b)).forEach((b, i) => {
    const ex = index.get(key(b.team, b.name));
    if (ex) {
      if (encode(ex) === encode(b)) { if (!ex.orig) { ex.orig = b.orig; ex.origEnc = b.origEnc; } if (!ex.rel) { ex.rel = b.rel; ex.relKey = b.relKey; } st.same++; return; }
      b.id = ex.id; keepBonus(b, ex); lib[lib.indexOf(ex)] = b; index.set(key(b.team, b.name), b); st.updated++;
    } else { b.id = 'gw' + Date.now().toString(36) + '_' + i; lib.push(b); index.set(key(b.team, b.name), b); st.added++; }
  });
  saveLib(); renderLib();
  const parts = [`${st.added} new build${st.added === 1 ? '' : 's'}`, `${st.updated} updated`, `${st.same} unchanged`];
  if (st.tNew + st.tUpd + st.tSame) parts.push(`teams: ${st.tNew} new, ${st.tUpd} updated, ${st.tSame} unchanged`);
  libFlash(`Imported from ${source || 'Guild Wars'}: ${parts.join(', ')}` + (bad.length ? `. ${bad.length} skipped (not a skill template${bad.length <= 3 ? ': ' + bad.join(', ') : ''}).` : '.'), false);
}
async function readDirTemplates(dir) {
  const out = [];
  async function walk(h, path) {
    for await (const [name, child] of h.entries()) {
      if (child.kind === 'directory') await walk(child, [...path, name]);
      else if (/\.txt$/i.test(name)) out.push({name: name.replace(/\.txt$/i, ''), team: path.length ? path.join(' / ') : ROOT_TEAM, label: [...path, name].join('\\'), rel: [...path, name].join('/'), text: await (await child.getFile()).text()});
    }
  }
  await walk(dir, []);
  return out;
}
// library entries -> template files. A team becomes "<team> - 1.txt" ... in its own subfolder.
// Anything imported from the folder goes back to its exact original place unless it was renamed or moved.
function exportEntries(entries) {
  const used = new Set(), out = [];
  const folderDirs = t => t && t !== ROOT_TEAM && t !== NOFOLDER ? t.split(' / ').map(safeName) : [];
  const add = (dirs, file, b) => {
    const base = file.replace(/\.txt$/i, ''); let n = 2;
    while (used.has([...dirs, file].join('/').toLowerCase())) file = `${base} (${n++}).txt`;
    used.add([...dirs, file].join('/').toLowerCase());
    out.push({dirs, file, code: codeOf(b), b});
  };
  for (const e of entries) {
    if (e.kind === 'team') {
      const keep = e.relDir != null && e.relKey === key(e.team, e.name);
      const dirs = keep ? (e.relDir ? e.relDir.split('/') : []) : [...folderDirs(e.team), safeName(e.name)];
      const base = keep ? e.prefix : safeName(e.name);
      const reserved = keep ? (e.reserved || []) : [];
      let num = 1;
      e.members.forEach(m => { while (reserved.includes(num)) num++; add(dirs, `${base} - ${num}.txt`, m); num++; });
    } else {
      let dirs = folderDirs(e.team), file = safeName(e.name) + '.txt';
      if (e.rel && e.relKey === key(e.team, e.name)) { const segs = e.rel.split('/'); file = segs.pop(); dirs = segs; }
      add(dirs, file, e);
    }
  }
  return out;
}
async function writeTemplates(builds) {
  if (native) {
    await ensureDir();
    const es = exportEntries(builds), rels = es.map(e => [...e.dirs, e.file].join('/'));
    const old = await native.call('readFiles', {rels});
    const todo = es.map((e, i) => ({e, rel: rels[i], old: old[i]})).filter(x => x.old == null || !sameBuild(codeIn(x.old), x.e.b));
    if (todo.length) await native.call('writeFiles', {files: todo.map(x => ({rel: x.rel, text: x.e.code}))});
    return {written: todo.length, same: es.length - todo.length};
  }
  const root = await ensureDir();
  let written = 0, same = 0;
  for (const e of exportEntries(builds)) {
    let d = root;
    for (const s of e.dirs) d = await d.getDirectoryHandle(s, {create: true});
    try { const old = await (await (await d.getFileHandle(e.file)).getFile()).text(); if (sameBuild(codeIn(old), e.b)) { same++; continue; } } catch (err) { /* new file */ }
    const fh = await d.getFileHandle(e.file, {create: true}), w = await fh.createWritable();
    await w.write(e.code); await w.close(); written++;
  }
  return {written, same};
}
// fallback for browsers without folder access: a .zip of the same layout
function zipBlob(files) {
  const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = d => { let c = ~0; for (const x of d) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const te = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = te.encode(f.name), d = te.encode(f.text), c = crc(d);
    const h = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [12, 0x21, 2], [14, c, 4], [18, d.length, 4], [22, d.length, 4], [26, nm.length, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
    parts.push(new Uint8Array(h.buffer), nm, d);
    const ch = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [14, 0x21, 2], [16, c, 4], [20, d.length, 4], [24, d.length, 4], [28, nm.length, 2], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true));
    cen.push(new Uint8Array(ch.buffer), nm);
    off += 30 + nm.length + d.length;
  }
  const size = cen.reduce((t, a) => t + a.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], {type: 'application/zip'});
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
async function exportBuilds(builds, label) {
  if (!builds.length) { libFlash('There are no builds to export.', true); return; }
  if (!HAS_FS && !native) {
    const es = exportEntries(builds);
    if (es.length === 1) download(new Blob([es[0].code], {type: 'text/plain'}), es[0].file);
    else download(zipBlob(es.map(e => ({name: [...e.dirs, e.file].join('/'), text: e.code}))), 'Guild Wars skill templates.zip');
    libFlash('Downloaded. Move it into Documents\\Guild Wars\\Templates\\Skills (unzip it there if it is a .zip).');
    return;
  }
  const r = await writeTemplates(builds);
  libFlash(`${label}: ${r.written} template${r.written === 1 ? '' : 's'} written to “${gwDir.name}”` + (r.same ? `, ${r.same} already up to date` : '') + '. Existing files are never deleted.');
}
const gwErr = err => { if (err && err.name === 'AbortError') return; libFlash(err && err.message ? err.message : String(err), true); };
$('gwPick').addEventListener('click', () => pickDir().catch(gwErr));
$('gwImport').addEventListener('click', async () => {
  if (!HAS_FS && !native) { $('gwDirInput').click(); return; }
  if (native) {
    try {
      await ensureDir(); libFlash('Reading templates…');
      mergeTemplates((await native.call('readAll')).map(f => { const segs = f.rel.split('/'), file = segs.pop(); return {name: file.replace(/\.txt$/i, ''), team: segs.length ? segs.join(' / ') : ROOT_TEAM, label: f.rel.replace(/\//g, '\\'), rel: f.rel, text: f.text}; }));
    } catch (err) { gwErr(err); }
    return;
  }
  try { const d = await ensureDir(); libFlash('Reading templates…'); mergeTemplates(await readDirTemplates(d)); } catch (err) { gwErr(err); }
});
$('gwDirInput').addEventListener('change', async e => {
  const files = [...e.target.files].filter(f => /\.txt$/i.test(f.name)), items = [];
  for (const f of files) {
    const segs = (f.webkitRelativePath || f.name).split('/').slice(1, -1);
    items.push({name: f.name.replace(/\.txt$/i, ''), team: segs.length ? segs.join(' / ') : ROOT_TEAM, label: f.webkitRelativePath || f.name, rel: (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name, text: await f.text()});
  }
  e.target.value = '';
  mergeTemplates(items);
});
$('gwExport').addEventListener('click', () => exportBuilds(lib, 'Library exported').catch(gwErr));
$('saveGw').addEventListener('click', () => exportBuilds([entryFromT()], `“${T.name}” saved`).catch(gwErr));
(async () => { if (native) { try { gwDir = await native.call('getDir'); } catch (e) { gwDir = null; } } else if (HAS_FS) { try { gwDir = (await kv.get('gwDir')) || null; } catch (e) { gwDir = null; } } gwStatus(); })();

/* ---------- characters + mode ---------- */
function renderChars() { $('charSel').innerHTML = chars.map(c => `<option${c === char ? ' selected' : ''}>${esc(c)}</option>`).join('') + '<option value="__new">+ New character…</option>'; }
$('charSel').addEventListener('change', e => {
  if (e.target.value === '__new') { $('charNew').hidden = false; $('charName').focus(); e.target.value = char; return; }
  char = e.target.value; store.set('char', char); caps = new Set(store.get('cap.' + char, []));
  renderBuild(); renderSkills(); renderDetailAgain(); if (view === 'map') { renderRegions(); drawMarks(); }
});
$('charNew').addEventListener('submit', e => { e.preventDefault(); const n = $('charName').value.trim(); if (n && !chars.includes(n)) { chars.push(n); store.set('chars', chars); char = n; store.set('char', n); caps = new Set(); } $('charNew').hidden = true; $('charName').value = ''; renderChars(); renderBuild(); renderSkills(); });
$('charCancel').addEventListener('click', () => { $('charNew').hidden = true; });
function setMode(m) { mode = m; store.set('mode', m); $('modePve').classList.toggle('on', m === 'pve'); $('modePvp').classList.toggle('on', m === 'pvp'); renderBuild(); renderSkills(); renderDetailAgain(); }
$('modePve').addEventListener('click', () => setMode('pve'));
$('modePvp').addEventListener('click', () => setMode('pvp'));

/* ---------- team overview ---------- */
// ranges written as 15-90 (not 15...90) so the one-sentence matches below are not cut at the dots
const plainDesc = s => ver(s).desc.replace(/\u0001gr2?:([^:]*):([^:]*)[^\u0002]*\u0002/g, '$1-$2').toLowerCase();
const RES = /resurrect|returned to life|back to life/;
const COVERAGE = [
  ['Resurrection', d => RES.test(d), true],
  // healing = the word heal (not "Health"), gaining Health, or Health regeneration, for allies; resurrection skills only count under Resurrection
  ['Party healing', d => (/\bheal(s|ed|ing)?\b/.test(d) || /\bgains?\b[^.]*?\bhealth\b/.test(d) || /\bhealth regeneration\b/.test(d)) && /\b(ally|allies|party|other)\b/.test(d) && !RES.test(d)],
  ['Condition removal', d => /\b(remove|removes|lose|loses)\b[^.]*\bconditions?\b/.test(d)],
  ['Hex removal', d => /\b(remove|removes|lose|loses)\b[^.]*\bhex(es)?\b/.test(d)],
  ['Enchantment removal', d => /\b(remove|removes|lose|loses)\b[^.]*\benchantments?\b/.test(d) && /\b(foe|target)\b/.test(d)],
  ['Interrupts', d => /\binterrupt/.test(d) && !/cannot be interrupted/.test(d)]
];
function memberProblems(m) {
  const P = [], skills = m.skills.map(id => byId.get(id)).filter(Boolean);
  const elites = skills.filter(s => s.elite);
  if (elites.length > 1) P.push(`two elites (${elites.map(s => esc(s.name)).join(', ')})`);
  const profs = [PROFS[m.pri]?.n, PROFS[m.sec]?.n];
  skills.filter(s => s.prof !== 'None' && !profs.includes(s.prof)).forEach(s => P.push(`${esc(s.name)} needs ${esc(s.prof)}`));
  if (mode === 'pvp') skills.filter(s => s.pve).forEach(s => P.push(`${esc(s.name)} is PvE-only`));
  const hp = heroProf(m.role);
  if (hp && hp !== m.pri) P.push(`${esc(m.role)} is a ${PROFS[hp].n}, not a ${esc(PROFS[m.pri]?.n || 'no profession')}`);
  if (!skills.length) P.push('no skills yet');
  return P;
}
function renderTeam() {
  if (view !== 'team') return;
  const n = T.members.length;
  $('tvName').textContent = T.name || 'Untitled';
  $('tvSub').textContent = n === 1 ? 'A single build. Use “Make a team” in the build editor to add players or heroes (up to 8).' : `Team of ${n} · click a member to edit it`;
  $('tvRows').innerHTML = T.members.map((m, i) => {
    const P = memberProblems(m);
    const at = buildAttrs(m).filter(a => (m.attrs[a] || 0) + bonusOf(m, a) > 0).map(a => `${esc(a)} ${m.attrs[a] || 0}${bonusOf(m, a) ? '+' + bonusOf(m, a) : ''}`).join(' · ');
    return `<div class="trow${i === T.active ? ' on' : ''}" data-tm="${i}" tabindex="0" role="button" aria-label="Edit member ${i + 1}">
      <div class="tinfo"><span class="tnum">${i + 1}</span><div><div class="tname">${esc(m.role === 'Hero' ? 'Hero (not chosen)' : m.role || 'Player')}</div><div>${pbadge(PROFS[m.pri]?.n)}${m.sec ? pbadge(PROFS[m.sec]?.n) : ''}</div></div></div>
      <div class="bar">${barHTML(m, false)}</div>
      <div class="tattr">${at || '<span class="mute">No attributes set</span>'}${P.length ? `<div class="tprob">${P.join(' · ')}</div>` : ''}</div></div>`;
  }).join('');
  // team-wide checks
  const problems = [];
  const heroes = T.members.map(m => m.role).filter(r => r && r !== 'Player' && r !== 'Hero' && r !== 'Mercenary Hero');
  [...new Set(heroes.filter((r, i) => heroes.indexOf(r) !== i))].forEach(r => problems.push(`${esc(r)} is in the team more than once.`));
  T.members.forEach((m, i) => { const P = memberProblems(m); if (P.length && !(P.length === 1 && P[0] === 'no skills yet')) problems.push(`Member ${i + 1}: ${P.join(', ')}.`); });
  const unchosen = T.members.filter(m => m.role === 'Hero').length;
  const uses = new Map();
  T.members.forEach((m, i) => m.skills.forEach(id => { const s = byId.get(id); if (!s) return; if (!uses.has(id)) uses.set(id, []); if (!uses.get(id).includes(i)) uses.get(id).push(i); }));
  const shared = [...uses].filter(([, l]) => l.length > 1).map(([id, l]) => `${esc(byId.get(id).name)} (${l.map(i => i + 1).join(', ')})`);
  const cover = COVERAGE.map(([label, test, vital]) => {
    const who = [];
    T.members.forEach((m, i) => m.skills.forEach(id => { const s = byId.get(id); if (s && test(plainDesc(s))) who.push({i, s}); }));
    const members = [...new Set(who.map(w => w.i))];
    return `<tr class="${!members.length && vital ? 'miss' : ''}"><th>${label}</th><td>${members.length
      ? members.map(i => `<span class="tchip" title="${esc(who.filter(w => w.i === i).map(w => w.s.name).join(', '))}">${i + 1}</span>`).join('')
      : `<span class="mute">${vital ? 'none in the team' : 'none'}</span>`}</td></tr>`;
  }).join('');
  const mix = {};
  T.members.forEach(m => { const p = PROFS[m.pri]?.n || 'Any'; mix[p] = (mix[p] || 0) + 1; });
  $('tvChecks').innerHTML = `<h3>Checks</h3>
    <ul class="tlist">${problems.length ? problems.map(p => `<li class="bad">${p}</li>`).join('') : '<li class="good">No problems found.</li>'}${unchosen ? `<li>${unchosen} hero slot${unchosen === 1 ? '' : 's'} not assigned to a hero yet.</li>` : ''}</ul>
    <h3>What the team can do</h3><table class="tcover">${cover}</table>
    <p class="mute small">Numbers are team members; hover one to see the skills. Worked out from skill descriptions, so treat it as a guide.</p>
    <h3>Professions</h3><p>${Object.entries(mix).map(([p, c]) => `${pbadge(p)}${c > 1 ? '×' + c : ''}`).join(' ')}</p>
    ${shared.length ? `<h3>Skills on more than one bar</h3><p class="small">${shared.join(' · ')}</p>` : ''}`;
}
$('tvRows').addEventListener('click', e => { const r = e.target.closest('[data-tm]'); if (r) { setActive(+r.dataset.tm); afterMemberChange(); if (innerWidth < 1100) go('build'); } });
$('tvRows').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-tm]')) { e.preventDefault(); e.target.click(); } });
$('tvCopy').addEventListener('click', () => { const cs = entryCodes(entryFromT()); copyText(cs.length > 1 ? cs.map(x => x.label + ': ' + x.code).join('\n') : cs[0].code); });
$('tvSave').addEventListener('click', () => $('saveBuild').click());
$('tvGw').addEventListener('click', () => $('saveGw').click());

/* ---------- resizable build panel ---------- */
{
  const shell = document.querySelector('.shell'), g = $('gutter'), DEF = 420;
  const clampW = w => Math.round(Math.max(340, Math.min(w, shell.clientWidth - 380)));
  const setW = (w, save) => { const v = clampW(w); shell.style.setProperty('--bw', v + 'px'); g.setAttribute('aria-valuenow', v); if (save) store.set('bw', v); };
  setW(store.get('bw', DEF), false);
  let startX = 0, startW = 0;
  g.addEventListener('pointerdown', e => { startX = e.clientX; startW = $('build').getBoundingClientRect().width; g.setPointerCapture(e.pointerId); g.classList.add('drag'); document.body.classList.add('resizing'); });
  g.addEventListener('pointermove', e => { if (g.classList.contains('drag')) setW(startW + e.clientX - startX, false); });
  const end = () => { if (!g.classList.contains('drag')) return; g.classList.remove('drag'); document.body.classList.remove('resizing'); setW($('build').getBoundingClientRect().width, true); };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  g.addEventListener('dblclick', () => setW(DEF, true));
  g.addEventListener('keydown', e => {
    const w = $('build').getBoundingClientRect().width;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setW(w + (e.key === 'ArrowRight' ? 40 : -40), true); }
    else if (e.key === 'Home') setW(DEF, true);
  });
  addEventListener('resize', () => setW(store.get('bw', DEF), false));
}

/* ---------- views ---------- */
let view = 'skills';
function go(v) { if (location.hash !== '#' + v) location.hash = v; else route(); }
function route() {
  const h = location.hash.slice(1);
  view = ['build', 'skills', 'map', 'team', 'library'].includes(h) ? h : 'skills';
  if (view === 'build' && innerWidth >= 1100) view = 'skills';
  ['build', 'skills', 'map', 'team', 'library'].forEach(id => $(id).classList.toggle('on', id === view));
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === view || (a.dataset.v === 'build' && h === 'build' && innerWidth < 1100)));
  $('minibar').hidden = view === 'build';
  if (view === 'map') { fillMProf(); requestAnimationFrame(() => renderMap(false)); }
  if (view === 'team') renderTeam();
  if (view === 'library') renderLib();
}
addEventListener('hashchange', route);

/* ---------- boot ---------- */
const nCap = SK.filter(s => s.elite).length;
$('dataNote').textContent = SK.length ? `${SK.length} skills (${nCap} elite) from the Guild Wars Wiki · ${MP.campaigns.reduce((t, c) => t + c.regions.reduce((u, r) => u + r.bosses.length, 0), 0)} boss spots across Tyria, Cantha and Elona` : 'Skill data failed to load (data/skills.js).';
renderChars(); setMode(mode); renderLib(); route();
}
