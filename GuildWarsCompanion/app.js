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
const blank = () => ({name: 'New build', team: '', pri: 1, sec: 0, attrs: {}, bonus: {}, skills: [0, 0, 0, 0, 0, 0, 0, 0]});
function mk(name, team, pri, sec, names, attrs, bonus) {
  return {name, team, pri, sec, attrs, bonus: bonus || {}, skills: names.map(n => (byName.get(norm(n)) || {}).id || 0)};
}
const SEEDS = () => [
  mk('Axe warrior (example)', 'Examples', 1, 3, ['Eviscerate', "Executioner's Strike", 'Disrupting Chop', 'Dismember', "Bull's Strike", '"I Will Survive!"', 'Healing Signet', 'Resurrection Signet'], {'Axe Mastery': 12, 'Strength': 10, 'Tactics': 7}, {'Axe Mastery': 3}),
  mk('Energy Surge mesmer (example)', 'Examples', 5, 6, ['Energy Surge', 'Energy Burn', 'Cry of Frustration', 'Power Spike', 'Shatter Enchantment', 'Mistrust', "Wastrel's Demise", 'Resurrection Signet'], {'Domination Magic': 12, 'Fast Casting': 10, 'Inspiration Magic': 8}, {'Domination Magic': 3}),
  mk('Word of Healing monk (example)', 'Examples', 3, 5, ['Word of Healing', 'Patient Spirit', "Dwayna's Kiss", 'Orison of Healing', 'Mend Condition', 'Holy Veil', 'Infuse Health', 'Rebirth'], {'Healing Prayers': 12, 'Divine Favor': 10, 'Protection Prayers': 8}, {'Healing Prayers': 3})
];
let lib = store.get('lib', null);
if (!Array.isArray(lib)) { lib = SEEDS().map((b, i) => ({...b, id: 'seed' + i})); store.set('lib', lib); }
let B = store.get('build', null) || {...SEEDS()[0]};
let chars = store.get('chars', ['Main']);
let char = store.get('char', chars[0]);
if (!chars.includes(char)) char = chars[0];
let caps = new Set(store.get('cap.' + char, []));
let mode = store.get('mode', 'pve');
let target = -1;       // slot chosen to receive next skill
let selSkill = null;   // skill shown in skills detail
const saveB = () => store.set('build', B);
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
const rankOf = attr => B.attrs[attr] != null && buildAttrs(B).includes(attr) ? (B.attrs[attr] || 0) + (B.bonus[attr] || 0) : null;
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
  const b = {name: 'Imported build', team: '', pri, sec: PROFS[sec] ? sec : 0, attrs, bonus: {}, skills};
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
function renderBuild() {
  $('bName').value = B.name; $('bTeam').value = B.team || '';
  $('bPri').innerHTML = profOptions(B.pri, true).replace('>None<', '>Any / none<');
  $('bSec').innerHTML = profOptions(B.sec, true);
  $('bar').innerHTML = barHTML(B, true);
  $('minibar').innerHTML = `<div class="bar">${barHTML(B, true)}</div>`;
  // attributes
  const L = buildAttrs(B), used = usedPts(B);
  $('ptsTxt').innerHTML = `<b>${used}</b> / ${MAXPTS} points · ${MAXPTS - used} left`;
  $('ptsBar').style.width = Math.min(100, used / MAXPTS * 100) + '%';
  $('ptsBar').classList.toggle('full', used >= MAXPTS);
  $('attrs').innerHTML = L.map(a => {
    const r = B.attrs[a] || 0, bo = B.bonus[a] || 0;
    const canUp = r < 12 && used - COST[r] + COST[r + 1] <= MAXPTS;
    return `<div class="arow${a === (PROFS[B.pri] || {}).pri ? ' pri' : ''}"><span class="an">${esc(a)}</span>
      <span class="step"><button data-a="${esc(a)}" data-d="-1" ${r ? '' : 'disabled'} aria-label="Lower ${esc(a)}">−</button><output>${r}${bo ? `<small>+${bo}</small>` : ''}</output><button data-a="${esc(a)}" data-d="1" ${canUp ? '' : 'disabled'} aria-label="Raise ${esc(a)}">+</button></span>
      <select data-b="${esc(a)}" aria-label="${esc(a)} bonus">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(v => `<option value="${v}"${v === bo ? ' selected' : ''}>${v ? '+' + v : 'Bonus'}</option>`).join('')}</select></div>`;
  }).join('');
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

function barClick(e) {
  const x = e.target.closest('[data-x]');
  if (x) { B.skills[+x.dataset.x] = 0; renderBuild(); refreshMarks(); e.stopPropagation(); return; }
  const sl = e.target.closest('.slot'); if (!sl) return;
  const i = +sl.dataset.i, s = byId.get(B.skills[i]);
  if (s && target !== i) { showSkill(s); if (view === 'library' || view === 'build') go('skills'); }
  target = target === i ? -1 : i;
  renderBuild();
  if (target >= 0 && !s && innerWidth < 1100 && view !== 'skills' && view !== 'map') go('skills');
}
let dragFrom = -1;
function wireBar(el) {
  el.addEventListener('click', barClick);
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
$('warn').addEventListener('click', e => { const w = e.target.closest('[data-where]'); if (w) { showSkill(byId.get(+w.dataset.where)); go(innerWidth < 1100 ? 'skills' : view === 'map' ? 'map' : 'skills'); } });
$('attrs').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const a = b.dataset.a; B.attrs[a] = Math.max(0, Math.min(12, (B.attrs[a] || 0) + +b.dataset.d));
  if (usedPts(B) > MAXPTS) B.attrs[a]--;
  renderBuild(); renderDetailAgain();
});
$('attrs').addEventListener('change', e => { const s = e.target.closest('select[data-b]'); if (s) { B.bonus[s.dataset.b] = +s.value; renderBuild(); renderDetailAgain(); } });
$('bName').addEventListener('input', e => { B.name = e.target.value; saveB(); });
$('bTeam').addEventListener('input', e => { B.team = e.target.value; saveB(); });
$('bPri').addEventListener('change', e => { B.pri = +e.target.value; if (B.sec === B.pri) B.sec = 0; trimAttrs(); renderBuild(); renderSkills(); });
$('bSec').addEventListener('change', e => { B.sec = +e.target.value; if (B.sec === B.pri) B.sec = 0; trimAttrs(); renderBuild(); renderSkills(); });
function trimAttrs() { const L = buildAttrs(B); for (const a of Object.keys(B.attrs)) if (!L.includes(a)) delete B.attrs[a]; }
async function copyText(t, input) {
  try { await navigator.clipboard.writeText(t); flash('Copied. In game, paste it into the skills window template box.'); }
  catch (e) { if (input) { input.focus(); input.select(); } flash('Press Ctrl+C to copy the selected code.'); }
}
$('copyCode').addEventListener('click', () => copyText($('bCode').value, $('bCode')));
$('impForm').addEventListener('submit', e => {
  e.preventDefault();
  try { const nb = decode($('impCode').value); B = nb; target = -1; $('impCode').value = ''; renderBuild(); renderSkills(); refreshMarks(); flash('Build loaded from code.'); }
  catch (err) { flash(err.message, true); }
});
$('saveBuild').addEventListener('click', () => {
  const ex = lib.find(x => x.name === B.name && (x.team || '') === (B.team || ''));
  const rec = JSON.parse(JSON.stringify({...B, id: ex ? ex.id : 'b' + Date.now()}));
  if (ex) lib[lib.indexOf(ex)] = rec; else lib.push(rec);
  store.set('lib', lib); renderLib(); flash(ex ? 'Library entry updated.' : 'Saved to library.');
});
$('newBuild').addEventListener('click', () => { B = blank(); B.pri = 1; target = -1; renderBuild(); renderSkills(); refreshMarks(); });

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
    <div class="sact">${costHTML(s)}<button class="add" data-add="${s.id}" aria-label="Add ${esc(s.name)} to bar" ${inBar.has(s.id) ? 'disabled title="In bar"' : ''}>${inBar.has(s.id) ? '✓' : '+'}</button></div></li>`).join('')
    + (listCache.length > 600 ? `<li class="srow mute">Showing the first 600 — narrow the filters to see the rest.</li>` : '')
    + (!listCache.length ? '<li class="srow mute">No skills match these filters.</li>' : '');
}
['fQ', 'fAttr', 'fCamp', 'fType', 'fElite', 'fFit', 'fUncap'].forEach(id => $(id).addEventListener('input', renderSkills));
$('fProf').addEventListener('input', () => { fillAttr(); renderSkills(); });
$('sList').addEventListener('click', e => {
  const a = e.target.closest('[data-add]'); if (a) { addSkill(+a.dataset.add); renderSkills(); return; }
  const r = e.target.closest('.srow[data-id]'); if (r) { showSkill(byId.get(+r.dataset.id)); }
});
$('sList').addEventListener('dblclick', e => { const r = e.target.closest('.srow[data-id]'); if (r) { addSkill(+r.dataset.id); renderSkills(); } });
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
    <div class="dacts"><button class="btn gold sm" data-add="${s.id}" ${inBar ? 'disabled' : ''}>${inBar ? 'In your bar' : 'Add to bar'}</button>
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
  el.innerHTML = `<button class="btn ghost sm close" aria-label="Close details">Close</button>` + html;
  el.classList.add('open');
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
let ci = 0, ri = 0, mSel = null, focus = null;
const mv = {k: 1, x: 0, y: 0, iw: 0, ih: 0};
$('mCamp').innerHTML = MP.campaigns.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join('');
function fillMProf() {
  const cur = $('mProf').value;
  const bp = [PROFS[B.pri]?.n, PROFS[B.sec]?.n].filter(Boolean);
  $('mProf').innerHTML = `<option value="build">My build’s professions (${bp.map(p => PROFS[PROF_ID[p]].a).join('/')})</option><option value="">All professions</option>` + PROFS.map(p => p ? `<option>${p.n}</option>` : '').join('');
  $('mProf').value = cur || 'build';
}
const region = () => MP.campaigns[ci]?.regions[ri];
function markerVisible(b) {
  if (!$('mElites').checked) return false;
  const s = byId.get(b.skill); if (!s) return false;
  const pf = $('mProf').value;
  if (pf === 'build') { if (![PROFS[B.pri]?.n, PROFS[B.sec]?.n].includes(s.prof)) return false; }
  else if (pf && s.prof !== pf) return false;
  if ($('mHideCap').checked && caps.has(s.id)) return false;
  return true;
}
function renderRegions() {
  const c = MP.campaigns[ci]; if (!c) return;
  $('mRegions').innerHTML = c.regions.map((r, i) => {
    const n = new Set(r.bosses.filter(markerVisible).filter(b => !caps.has(b.skill)).map(b => b.skill)).size;
    return `<button data-r="${i}" class="${i === ri ? 'on' : ''}">${esc(r.name)}<small>${n}</small></button>`;
  }).join('');
}
function renderMap(refit) {
  const r = region(); if (!r) return;
  renderRegions();
  const img = $('mImg');
  if (img.dataset.src !== r.img) {
    img.dataset.src = r.img; mv.iw = 0;
    img.onload = () => { mv.iw = img.naturalWidth; mv.ih = img.naturalHeight; fit(); applyPending(); };
    img.src = r.img;
  } else { if (refit) fit(); applyPending(); }
  drawMarks();
}
let pending = null;
function applyPending() {
  if (!pending || !mv.iw || !wrap.clientWidth) return;
  const b = pending; pending = null;
  centerOn(b.x, b.y, 0.9); showMapSel({kind: 'boss', i: region().bosses.indexOf(b)}); drawMarks();
}
function drawMarks() {
  const r = region(); if (!r) return;
  const q = norm($('mQ').value);
  const out = [];
  if ($('mPlaces').checked) r.zones.forEach(z => out.push(`<span class="zl${z.type === 1 ? '' : z.type === 3 || z.type === 5 ? ' m' : ' t'}" style="left:${z.x}px;top:${z.y}px">${esc(z.name)}</span>`));
  if ($('mPets').checked) r.pets.forEach((p, i) => out.push(`<button class="mk pet" style="left:${p.x}px;top:${p.y}px" data-pet="${i}" title="${esc((MP.pets[p.pet] || {}).name)}">P</button>`));
  r.bosses.forEach((b, i) => {
    if (!markerVisible(b)) return;
    const s = byId.get(b.skill);
    const match = q && (norm(b.boss).includes(q) || norm(s.name).includes(q));
    const cls = ['mk', caps.has(s.id) ? 'cap' : '', focus ? (focus === s.id ? 'hl' : 'dim') : (q ? (match ? 'hl' : 'dim') : ''), mSel && mSel.kind === 'boss' && mSel.i === i ? 'sel' : ''].join(' ');
    out.push(`<button class="${cls}" style="left:${b.x}px;top:${b.y}px;--pc:${pcol(s.prof)}" data-b="${i}" title="${esc(b.boss)} — ${esc(s.name)}"><img src="${icon(s)}" alt="${esc(s.name)}" loading="lazy"></button>`);
  });
  $('mLayer').innerHTML = out.join('');
}
function refreshMarks() { if (view === 'map') { fillMProf(); renderRegions(); drawMarks(); } }
function applyT(user) { if (user !== false) mv.touched = true; const el = $('mInner'); el.style.transform = `translate(${mv.x}px,${mv.y}px) scale(${mv.k})`; el.style.setProperty('--k', mv.k); }
function fit() { const w = $('mWrap'), W = w.clientWidth, H = w.clientHeight; if (!mv.iw || !W) return; mv.k = Math.min(W / mv.iw, H / mv.ih); mv.x = (W - mv.iw * mv.k) / 2; mv.y = (H - mv.ih * mv.k) / 2; mv.touched = false; applyT(false); }
const minK = () => { const w = $('mWrap'); return Math.min(w.clientWidth / (mv.iw || 1), w.clientHeight / (mv.ih || 1)) * 0.6; };
function zoomAt(f, cx, cy) { const k = Math.max(minK(), Math.min(3, mv.k * f)), q = k / mv.k; mv.x = cx - (cx - mv.x) * q; mv.y = cy - (cy - mv.y) * q; mv.k = k; applyT(); }
function centerOn(x, y, k) { const w = $('mWrap'); mv.k = Math.max(mv.k, k || 1); mv.x = w.clientWidth / 2 - x * mv.k; mv.y = w.clientHeight / 2 - y * mv.k; applyT(); }
const wrap = $('mWrap'), ptrs = new Map();
let moved = 0, pinch = null;
wrap.addEventListener('wheel', e => { e.preventDefault(); const b = wrap.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - b.left, e.clientY - b.top); }, {passive: false});
wrap.addEventListener('pointerdown', e => { if (e.target.closest('.mapbtns,.focus')) return; ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY}); moved = 0; wrap.classList.add('drag'); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = {d: Math.hypot(a.x - b.x, a.y - b.y)}; } });
wrap.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 1) { mv.x += dx; mv.y += dy; moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) wrap.setPointerCapture(e.pointerId); applyT(); }
  else if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = wrap.getBoundingClientRect(); zoomAt(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); pinch.d = d; moved = 99; }
});
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) wrap.classList.remove('drag'); };
wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
$('zIn').addEventListener('click', () => zoomAt(1.4, wrap.clientWidth / 2, wrap.clientHeight / 2));
$('zOut').addEventListener('click', () => zoomAt(1 / 1.4, wrap.clientWidth / 2, wrap.clientHeight / 2));
$('zFit').addEventListener('click', fit);
const mapSkill = () => mSel && mSel.kind === 'boss' ? byId.get(region().bosses[mSel.i].skill) : null;
function showMapSel(sel, keepRank) {
  mSel = sel; const r = region();
  if (!keepRank) detailRank = null;
  if (sel.kind === 'boss') { const b = r.bosses[sel.i], s = byId.get(b.skill); setAside($('mDetail'), bossHTML(b) + skillDetailHTML(s, {fromMap: true})); }
  else setAside($('mDetail'), petHTML(r.pets[sel.i]));
}
$('mLayer').addEventListener('click', e => {
  if (moved > 6) return;
  const b = e.target.closest('[data-b]'), p = e.target.closest('[data-pet]');
  if (b) { showMapSel({kind: 'boss', i: +b.dataset.b}); drawMarks(); }
  else if (p) showMapSel({kind: 'pet', i: +p.dataset.pet});
});
function focusSkill(id, boss) {
  const L = locs.get(id) || []; if (!L.length) return;
  const pick = (boss && L.find(l => norm(l.b.boss) === norm(boss))) || L.find(l => l.ci === ci && l.ri === ri) || L[0];
  focus = id; $('mHideCap').checked = false; $('mElites').checked = true;
  const s = byId.get(id);
  if (!markerVisible(pick.b)) $('mProf').value = '';
  ci = pick.ci; ri = pick.ri; $('mCamp').value = ci;
  const regionsWith = [...new Set(L.map(l => MP.campaigns[l.ci].regions[l.ri].name + ' (' + MP.campaigns[l.ci].name + ')'))];
  $('mFocus').hidden = false;
  $('mFocus').innerHTML = `<span>Showing <b>${esc(s.name)}</b> · ${L.length} spot${L.length > 1 ? 's' : ''} in ${regionsWith.map(esc).join(', ')}</span><button class="pin" id="mClear">Show all</button>`;
  pending = pick.b;
  go('map');
}
$('mFocus').addEventListener('click', e => { if (e.target.id === 'mClear') { focus = null; $('mFocus').hidden = true; drawMarks(); } });
$('mRegions').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { ri = +b.dataset.r; mSel = null; resetMapAside(); renderMap(true); } });
$('mCamp').addEventListener('change', e => { ci = +e.target.value; ri = 0; mSel = null; resetMapAside(); renderMap(true); });
['mProf', 'mElites', 'mPets', 'mPlaces', 'mHideCap'].forEach(id => $(id).addEventListener('change', () => { renderRegions(); drawMarks(); }));
$('mQ').addEventListener('input', () => { drawMarks(); });
function resetMapAside() { $('mDetail').classList.remove('open'); $('mDetail').innerHTML = '<p class="empty">Click a boss icon to see the elite it carries, its notes and its green items. Grey icons with a tick are already captured on this character.</p>'; }
resetMapAside();
const roMap = new ResizeObserver(() => { if (view === 'map' && mv.iw && !mv.touched) fit(); });
roMap.observe(wrap);

/* ---------- library ---------- */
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
    const t = b.team || 'No team';
    if (q && !(b.name + ' ' + t).toLowerCase().includes(q)) return;
    (teams[t] ||= []).push(b);
  });
  return {q, teams, names: Object.keys(teams).sort((a, b) => a === 'No team' ? 1 : b === 'No team' ? -1 : a.localeCompare(b))};
}
const lrowHTML = b => `<div class="lrow"><div><div class="lname">${pbadge(PROFS[b.pri]?.n)}${b.sec ? pbadge(PROFS[b.sec]?.n) : ''}${esc(b.name)}</div><div class="lcode">${esc(codeOf(b))}</div></div>
  <div class="bar">${barHTML(b, false)}</div>
  <div class="lacts"><button class="btn sm gold" data-load="${esc(b.id)}">Load</button><button class="btn sm" data-copy="${esc(b.id)}">Copy code</button><button class="btn sm ghost" data-del="${esc(b.id)}">Delete</button></div></div>`;
function renderLib() {
  const {q, teams, names} = libGroups();
  // team bodies are only built when a team is open, so thousands of templates stay fast
  const autoOpen = q && names.length <= 8;
  $('lib').innerHTML = names.length ? names.map(t => {
    const open = autoOpen || openTeams.has(t), n = teams[t].length;
    return `<details class="team" data-team="${esc(t)}"${open ? ' open' : ''}><summary><h3>${esc(t)}</h3><span class="mute">${n} build${n === 1 ? '' : 's'}</span>
      <button class="btn sm" data-copyteam="${esc(t)}">${n > 1 ? `Copy all ${n} codes` : 'Copy code'}</button></summary>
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
  const L = t.closest('[data-load]'); if (L) { B = JSON.parse(JSON.stringify(find(L.dataset.load))); delete B.id; target = -1; renderBuild(); renderSkills(); go('build'); flash('Loaded “' + B.name + '”.'); return; }
  const C = t.closest('[data-copy]'); if (C) { copyText(codeOf(find(C.dataset.copy))); return; }
  const T = t.closest('[data-copyteam]'); if (T) { copyText(lib.filter(b => (b.team || 'No team') === T.dataset.copyteam).map(b => b.name + ': ' + codeOf(b)).join('\n')); return; }
  const D = t.closest('[data-del]');
  if (D) {
    if (D.dataset.armed) { lib = lib.filter(b => b.id !== D.dataset.del); saveLib(); renderLib(); }
    else { D.dataset.armed = 1; D.textContent = 'Click again to delete'; setTimeout(() => { if (D.isConnected) { delete D.dataset.armed; D.textContent = 'Delete'; } }, 3000); }
  }
});
$('libImp').addEventListener('submit', e => {
  e.preventDefault();
  let ok = 0; const bad = [];
  $('libCodes').value.split(/\n+/).map(l => l.trim()).filter(Boolean).forEach((l, i) => {
    const m = l.match(/^(.*?)[:\t]\s*([A-Za-z0-9+/]{8,})$/), code = m ? m[2] : l, name = m ? m[1].trim() : 'Imported build ' + (lib.length + 1);
    try { const b = decode(code); b.name = name; b.team = 'Imported'; b.id = 'b' + Date.now() + i; lib.push(b); ok++; } catch (err) { bad.push(i + 1); }
  });
  saveLib(); renderLib(); $('libCodes').value = '';
  libFlash(`${ok} build${ok === 1 ? '' : 's'} imported` + (bad.length ? `; line ${bad.join(', ')} could not be read.` : '.'), !!bad.length);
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
function mergeTemplates(items) {
  let added = 0, updated = 0, same = 0; const bad = [];
  const index = new Map(lib.map(b => [(b.team || '') + '\u0000' + b.name, b]));
  items.forEach((it, i) => {
    let b;
    try { b = decode(codeIn(it.text)); } catch (e) { bad.push(it.label); return; }
    b.name = it.name; b.team = it.team; b.rel = it.rel; b.relKey = b.team + '\u0000' + b.name;
    const ex = index.get(b.team + '\u0000' + b.name);
    if (ex) {
      if (encode(ex) === encode(b)) { if (!ex.orig) { ex.orig = b.orig; ex.origEnc = b.origEnc; } if (!ex.rel) { ex.rel = b.rel; ex.relKey = b.relKey; } same++; return; }
      b.id = ex.id; b.bonus = ex.bonus || {}; lib[lib.indexOf(ex)] = b; index.set(b.team + '\u0000' + b.name, b); updated++;
    } else { b.id = 'gw' + Date.now().toString(36) + '_' + i; lib.push(b); index.set(b.team + '\u0000' + b.name, b); added++; }
  });
  saveLib(); renderLib();
  const parts = [`${added} new`, `${updated} updated`, `${same} already in library`];
  libFlash(`Imported from Guild Wars: ${parts.join(', ')}` + (bad.length ? `. ${bad.length} file${bad.length === 1 ? '' : 's'} skipped (not a skill template${bad.length <= 3 ? ': ' + bad.join(', ') : ''}).` : '.'), false);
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
function exportEntries(builds) {
  const used = new Set();
  return builds.map(b => {
    let dirs = b.team && b.team !== ROOT_TEAM && b.team !== 'No team' ? b.team.split(' / ').map(safeName) : [];
    let base = safeName(b.name), file = base + '.txt', n = 2;
    // a template imported from the folder goes back to its exact original file, unless it was renamed or moved
    if (b.rel && b.relKey === (b.team || '') + '\u0000' + b.name) { const segs = b.rel.split('/'); file = segs.pop(); dirs = segs; base = file.replace(/\.txt$/i, ''); }
    while (used.has([...dirs, file].join('/').toLowerCase())) file = `${base} (${n++}).txt`;
    used.add([...dirs, file].join('/').toLowerCase());
    return {dirs, file, code: codeOf(b), b};
  });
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
    if (builds.length === 1) { const e = exportEntries(builds)[0]; download(new Blob([e.code], {type: 'text/plain'}), e.file); }
    else download(zipBlob(exportEntries(builds).map(e => ({name: [...e.dirs, e.file].join('/'), text: e.code}))), 'Guild Wars skill templates.zip');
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
$('saveGw').addEventListener('click', () => exportBuilds([B], `“${B.name}” saved`).catch(gwErr));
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
  view = ['build', 'skills', 'map', 'library'].includes(h) ? h : 'skills';
  if (view === 'build' && innerWidth >= 1100) view = 'skills';
  ['build', 'skills', 'map', 'library'].forEach(id => $(id).classList.toggle('on', id === view));
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === view || (a.dataset.v === 'build' && h === 'build' && innerWidth < 1100)));
  $('minibar').hidden = view === 'build';
  if (view === 'map') { fillMProf(); requestAnimationFrame(() => renderMap(true)); }
}
addEventListener('hashchange', route);

/* ---------- boot ---------- */
const nCap = SK.filter(s => s.elite).length;
$('dataNote').textContent = SK.length ? `${SK.length} skills (${nCap} elite) from the Guild Wars Wiki · ${MP.campaigns.reduce((t, c) => t + c.regions.reduce((u, r) => u + r.bosses.length, 0), 0)} boss spots on ${MP.campaigns.reduce((t, c) => t + c.regions.length, 0)} maps` : 'Skill data failed to load (data/skills.js).';
renderChars(); setMode(mode); renderLib(); route();
}
