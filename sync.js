// Groupes Foot V29 : synchro entre appareils et coachs (Supabase, sans dépendance).
// Principe : chaque groupe partagé existe en ligne (une ligne gf_folders). Chaque élément
// (joueur, niveau, règle, répartition, réglages, nom) porte une date de modification ;
// à la fusion, la modification la plus récente gagne élément par élément, et les suppressions
// sont mémorisées pour ne pas « ressusciter ». Hors ligne, les modifications attendent le réseau.
(() => {
'use strict';
const SUPABASE_URL = '__SUPABASE_URL__';
const SUPABASE_KEY = '__SUPABASE_PUBLISHABLE_KEY__';
const META_KEY = 'groupes-foot-sync';
const TOMB_TTL = 120 * 864e5;          // suppressions mémorisées 120 jours
const AUTO_INTERVAL = 30000;           // vérification périodique quand l'appli est visible
const configured = /^https:\/\//.test(SUPABASE_URL) && !SUPABASE_KEY.startsWith('__');

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const app = () => window.GFApp;

// ---------- état local de la synchro ----------
let meta = (() => { try { return JSON.parse(localStorage.getItem(META_KEY) || 'null') || {}; } catch (_) { return {}; } })();
meta.f = meta.f || {};          // par groupe local : {snap:{clé:json}, dirty:bool}
meta.offset = meta.offset || 0; // écart d'horloge avec le serveur (ms)
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (_) {} }
const now = () => Date.now() + (meta.offset || 0);

// ---------- éléments d'un groupe ----------
const CORE = new Set(['players', 'levels', 'rules', 'history', 'postes', '_sync']);
const ruleKey = r => { const a = Number(r[0]), b = Number(r[1]); return a < b ? `${a}-${b}` : `${b}-${a}`; };
function itemsOf(folder) {
  const d = folder.data || {}, m = {};
  (d.players || []).forEach(p => { m['p:' + p.id] = p; });
  (d.levels || []).forEach(l => { m['l:' + l.id] = l; });
  (d.history || []).forEach(h => { m['h:' + h.id] = h; });
  (d.rules || []).forEach(r => { m['r:' + ruleKey(r)] = [Number(r[0]), Number(r[1])]; });
  m.lo = (d.levels || []).map(l => l.id);
  m.po = d.postes || {};
  m.n = folder.name || 'Groupe';
  Object.keys(d).forEach(k => { if (!CORE.has(k)) m['x:' + k] = d[k]; });
  return m;
}
const json = v => JSON.stringify(v);
// Empreinte courte d'un élément (évite de doubler la place prise en mémoire locale)
function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}
function syncInfo(data) {
  data._sync = data._sync && typeof data._sync === 'object' ? data._sync : {};
  data._sync.s = data._sync.s || {};
  data._sync.t = data._sync.t || {};
  return data._sync;
}

// Compare au dernier état connu et date ce qui a changé. Renvoie true si quelque chose a changé.
// Première fois pour un groupe : les éléments existants reçoivent la date 0 (date inconnue).
function stamp(folder) {
  const first = !meta.f[folder.id];
  const fm = meta.f[folder.id] = meta.f[folder.id] || { snap: {}, dirty: false };
  const items = itemsOf(folder), sy = syncInfo(folder.data), t = first ? 0 : now();
  if (first) { for (const [k, v] of Object.entries(items)) { fm.snap[k] = hash(json(v)); if (!(k in sy.s)) sy.s[k] = 0; } return false; }
  let changed = false;
  for (const [k, v] of Object.entries(items)) {
    const j = hash(json(v));
    if (fm.snap[k] !== j) { fm.snap[k] = j; sy.s[k] = t; delete sy.t[k]; changed = true; }
  }
  for (const k of Object.keys(fm.snap)) {
    if (!(k in items)) { delete fm.snap[k]; delete sy.s[k]; sy.t[k] = t; changed = true; }
  }
  if (changed) fm.dirty = true;
  return changed;
}
function resetSnapshot(folder) {
  const fm = meta.f[folder.id] = meta.f[folder.id] || { snap: {}, dirty: false };
  fm.snap = {};
  for (const [k, v] of Object.entries(itemsOf(folder))) fm.snap[k] = hash(json(v));
}

// Fusion élément par élément : la date la plus récente gagne ; à égalité, la suppression gagne,
// puis la version en ligne (pour que tous les appareils arrivent au même résultat).
function merge(local, remote) {
  const L = itemsOf(local), R = itemsOf(remote);
  const sl = syncInfo(local.data), sr = syncInfo(remote.data);
  const keys = new Set([...Object.keys(L), ...Object.keys(R), ...Object.keys(sl.t), ...Object.keys(sr.t)]);
  const out = {}, s = {}, t = {}, limit = now() - TOMB_TTL;
  for (const k of keys) {
    let val, ts = -1;
    if (k in R) { val = R[k]; ts = sr.s[k] || 0; }
    if (k in L) { const tl = sl.s[k] || 0; if (tl > ts) { val = L[k]; ts = tl; } }
    const tomb = Math.max(sl.t[k] || 0, sr.t[k] || 0);
    if (tomb && tomb >= ts) { if (tomb > limit) t[k] = tomb; continue; }
    if (ts >= 0) { out[k] = val; s[k] = ts; }
  }
  return build(out, s, t, local, remote);
}
function build(items, s, t, local, remote) {
  const pick = (prefix) => Object.keys(items).filter(k => k.startsWith(prefix));
  const order = (prefix, arrays) => {
    const seen = new Set(), res = [];
    for (const arr of arrays) for (const x of arr || []) { const k = prefix + x.id; if (k in items && !seen.has(k)) { seen.add(k); res.push(items[k]); } }
    for (const k of pick(prefix)) if (!seen.has(k)) { seen.add(k); res.push(items[k]); }
    return res.map(x => JSON.parse(json(x)));
  };
  const data = {};
  for (const k of pick('x:')) data[k.slice(2)] = JSON.parse(json(items[k]));
  data.players = order('p:', [remote.data.players, local.data.players]);
  const lo = (items.lo || []).map(id => ({ id }));
  data.levels = order('l:', [lo, remote.data.levels, local.data.levels]);
  const pids = new Set(data.players.map(p => p.id));
  data.rules = pick('r:').map(k => items[k].slice()).filter(r => pids.has(r[0]) && pids.has(r[1]));
  data.history = order('h:', [remote.data.history, local.data.history])
    .sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')) || (Number(b.id) - Number(a.id)));
  data.postes = JSON.parse(json(items.po || { enabled: false, defender: false, attacker: false, winger: false }));
  data._sync = { s, t };
  return { name: items.n || local.name || remote.name || 'Groupe', data };
}

// ---------- accès Supabase (fetch direct) ----------
class SyncError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function http(path, body, token) {
  let res;
  try {
    res = await fetch(SUPABASE_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + (token || SUPABASE_KEY) },
      body: JSON.stringify(body || {}), cache: 'no-store'
    });
  } catch (e) { throw new SyncError('hors ligne', 0); }
  const date = Date.parse(res.headers.get('date') || '');
  if (date) { meta.offset = Math.round((meta.offset * 3 + (date - Date.now())) / 4); }
  const txt = await res.text(); let out = null; try { out = txt ? JSON.parse(txt) : null; } catch (_) {}
  if (!res.ok) throw new SyncError((out && (out.message || out.msg || out.error_description || out.error)) || ('erreur ' + res.status), res.status);
  return out;
}
async function signIn() {
  const r = await http('/auth/v1/signup', { data: { display_name: meta.name || 'Coach' } });
  if (!r || !r.access_token) throw new SyncError('connexion impossible (connexions anonymes désactivées ?)', 400);
  meta.session = { access: r.access_token, refresh: r.refresh_token, exp: Date.now() + (r.expires_in || 3600) * 1000, user: r.user && r.user.id };
  saveMeta();
}
async function refresh() {
  if (!meta.session) return signIn();
  try {
    const r = await http('/auth/v1/token?grant_type=refresh_token', { refresh_token: meta.session.refresh });
    meta.session = { access: r.access_token, refresh: r.refresh_token, exp: Date.now() + (r.expires_in || 3600) * 1000, user: r.user ? r.user.id : meta.session.user };
    saveMeta();
  } catch (e) {
    if (e.status === 0) throw e;
    // Session perdue : l'accès aux groupes partagés est perdu sur cet appareil.
    meta.lost = true; meta.session = null; saveMeta();
    throw new SyncError('session expirée : rejoins à nouveau tes groupes avec un code', 401);
  }
}
async function rpc(name, args, retried) {
  if (!meta.session) await signIn();
  if (meta.session.exp - Date.now() < 60000) await refresh();
  try { return await http('/rest/v1/rpc/' + name, args || {}, meta.session.access); }
  catch (e) { if (e.status === 401 && !retried) { await refresh(); return rpc(name, args, true); } throw e; }
}

// ---------- cycle de synchro ----------
let running = null, again = false, lastOk = 0, lastErr = '', timer = null;
const shared = () => app().root.folders.filter(f => f.remote && f.remote.id);
const hasPending = () => shared().some(f => (meta.f[f.id] || {}).dirty);

function applyMerged(folder, merged, remoteRev) {
  folder.name = merged.name;
  folder.data = app().normalize(merged.data);
  folder.remote.rev = remoteRev;
  resetSnapshot(folder);
  app().replaced(folder.id);
}
async function pushFolder(folder, baseRev) {
  for (let i = 0; i < 4; i++) {
    const r = (await rpc('gf_push', { p_id: folder.remote.id, p_name: folder.name, p_data: folder.data, p_base_rev: baseRev }))[0];
    if (r.ok) { folder.remote.rev = r.rev; meta.f[folder.id].dirty = false; return; }
    applyMerged(folder, merge(folder, { name: r.name, data: r.data || {} }), r.rev);
    baseRev = r.rev;
    meta.f[folder.id].dirty = true;
  }
  throw new SyncError('trop de modifications simultanées, nouvel essai bientôt');
}
async function syncFolder(folder, info) {
  stamp(folder);
  const fm = meta.f[folder.id];
  folder.remote.role = info.role; folder.remote.members = info.members;
  if (info.rev !== folder.remote.rev) {
    const r = (await rpc('gf_pull', { p_ids: [folder.remote.id] }))[0];
    if (!r) return;
    const merged = merge(folder, { name: r.name, data: r.data || {} });
    const differs = json(itemsOf({ name: merged.name, data: app().normalize(JSON.parse(json(merged.data))) })) !== json(itemsOf({ name: r.name, data: r.data || {} }));
    applyMerged(folder, merged, r.rev);
    fm.dirty = differs;
  }
  if (fm.dirty) await pushFolder(folder, folder.remote.rev);
}
async function cycle() {
  const root = app().root;
  shared().forEach(stamp);
  saveMeta(); app().persist();
  if (!meta.session && !shared().length) return;
  const list = await rpc('gf_list', {});
  const byId = new Map(list.map(x => [x.id, x]));
  for (const f of shared()) {
    const info = byId.get(f.remote.id);
    if (!info) {                                   // retiré du groupe ou groupe supprimé
      const name = f.name; f.remote = null; delete meta.f[f.id];
      app().replaced(f.id);
      toast(`Le groupe « ${name} » n'est plus partagé avec toi. Une copie reste sur cet appareil.`);
      continue;
    }
    await syncFolder(f, info);
  }
  // Groupes rejoints depuis un autre appareil ou ajoutés ailleurs : on les récupère.
  const known = new Set(shared().map(f => f.remote.id));
  const missing = list.filter(x => !known.has(x.id)).map(x => x.id);
  if (missing.length) {
    for (const r of await rpc('gf_pull', { p_ids: missing })) addLocal(r);
  }
  meta.lost = false;
  app().persist(); saveMeta();
}
function addLocal(r) {
  const data = app().normalize(r.data && typeof r.data === 'object' ? r.data : {});
  const id = app().addFolder(r.name || 'Groupe', data, { id: r.id, rev: r.rev, role: r.role });
  const folder = app().root.folders.find(f => f.id === id);
  resetSnapshot(folder); meta.f[id].dirty = false;
  return id;
}
function syncNow() {
  if (!configured) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    try { await cycle(); lastOk = Date.now(); lastErr = ''; }
    catch (e) { lastErr = e.status === 0 ? 'hors ligne' : e.message; }
    finally { running = null; render(); app().renderHomeIfVisible(); }
    if (again) { again = false; return syncNow(); }
  })();
  render();
  return running;
}
function changed() {
  if (!app()) return;
  app().root.folders.forEach(stamp); saveMeta();
  if (!configured || !shared().length) return;
  clearTimeout(timer); timer = setTimeout(syncNow, 1500);
  render();
}

// ---------- actions ----------
function askName() {
  if (meta.name) return meta.name;
  const n = prompt('Ton nom de coach (visible par les autres coachs) :', '');
  if (n === null || !n.trim()) return null;
  meta.name = n.trim().slice(0, 40); saveMeta(); return meta.name;
}
async function share(localId) {
  const f = app().root.folders.find(x => x.id === Number(localId)); if (!f || f.remote) return;
  if (!configured) return alert('La synchro n\'est pas encore configurée dans cette version.');
  if (!navigator.onLine) return alert('Connecte-toi à Internet pour partager ce groupe.');
  if (!askName()) return;
  if (!confirm(`Partager « ${f.name} » ?\n\nSes joueurs, niveaux, règles et répartitions seront copiés en ligne pour que d'autres coachs puissent les voir et les modifier.`)) return;
  try {
    meta.f[f.id] = { snap: {}, dirty: false }; stamp(f);
    const r = (await rpc('gf_create_folder', { p_name: f.name, p_data: f.data, p_display_name: meta.name }))[0];
    f.remote = { id: r.id, rev: r.rev, role: 'admin', members: 1 };
    meta.f[f.id].dirty = false; saveMeta(); app().persist(); app().renderHomeIfVisible();
    openManage(f.id);
  } catch (e) { alert('Partage impossible : ' + e.message); }
}
async function join() {
  if (!configured) return alert('La synchro n\'est pas encore configurée dans cette version.');
  const code = prompt('Code d\'invitation reçu d\'un coach :', ''); if (!code || !code.trim()) return;
  if (!askName()) return;
  try {
    const r = (await rpc('gf_join', { p_code: code, p_display_name: meta.name }))[0];
    const existing = shared().find(f => f.remote.id === r.id);
    if (existing) { existing.remote.role = r.role; app().persist(); alert(`Tu fais déjà partie de « ${existing.name} ».`); }
    else { addLocal(r); app().persist(); saveMeta(); alert(`Groupe « ${r.name} » ajouté. Les modifications de chacun seront synchronisées.`); }
    app().renderHomeIfVisible(); syncNow();
  } catch (e) { alert('Impossible de rejoindre : ' + e.message); }
}
// Appelé par l'appli avant de supprimer un groupe partagé. Renvoie true si la suppression locale peut continuer.
async function beforeDelete(f) {
  if (!f.remote) return true;
  if (!meta.session) { delete meta.f[f.id]; saveMeta(); return true; }
  const admin = f.remote.role === 'admin';
  const choice = prompt(
    `« ${f.name} » est partagé.\n\n1 : le retirer de cet appareil seulement (tu quittes le groupe, les autres coachs le gardent)` +
    (admin ? `\n2 : le supprimer pour TOUS les coachs` : '') + `\n\nTape ${admin ? '1 ou 2' : '1'} :`, '1');
  if (choice === null) return false;
  try {
    if (choice.trim() === '2' && admin) {
      if (!confirm(`Supprimer définitivement « ${f.name} » pour tous les coachs ?`)) return false;
      await rpc('gf_delete_folder', { p_folder: f.remote.id });
    } else if (choice.trim() === '1') {
      await rpc('gf_remove_member', { p_folder: f.remote.id, p_user: meta.session.user });
    } else return false;
  } catch (e) { alert('Impossible : ' + e.message + (e.status === 0 ? '\nRéessaie avec du réseau.' : '')); return false; }
  delete meta.f[f.id]; saveMeta();
  return true;
}

// ---------- interface ----------
function toast(msg) {
  const d = document.createElement('div'); d.className = 'sync-toast'; d.textContent = msg;
  document.body.appendChild(d); setTimeout(() => d.remove(), 6000);
}
function ago(ts) { const s = Math.round((Date.now() - ts) / 1000); return s < 60 ? 'à l\'instant' : s < 3600 ? `il y a ${Math.round(s / 60)} min` : `il y a ${Math.round(s / 3600)} h`; }
function statusText() {
  if (!configured) return '';
  if (!shared().length) return meta.lost ? '⚠️ Accès aux groupes partagés perdu sur cet appareil : rejoins-les à nouveau avec un code.' : '';
  if (running) return '🔄 Synchronisation…';
  if (lastErr === 'hors ligne' || !navigator.onLine) return hasPending() ? '📴 Hors ligne : modifications en attente, envoi au retour du réseau' : '📴 Hors ligne';
  if (lastErr) return '⚠️ Synchro : ' + lastErr;
  if (hasPending()) return '⏳ Modifications en attente d\'envoi';
  return lastOk ? '✅ Synchronisé ' + ago(lastOk) : '';
}
function render() {
  const st = $('#syncStatus'); if (st) st.textContent = statusText();
  const fs = $('#syncFooter'); if (fs) fs.textContent = shared().length ? statusText() : '';
  const who = $('#syncWho'); if (who) who.textContent = meta.name ? `Coach : ${meta.name}` : '';
  const card = $('#syncCard'); if (card) card.hidden = !configured;
}
function folderBadge(f) {
  if (!configured) return '';
  if (f.remote) {
    const n = f.remote.members || 1;
    return `<button type="button" class="small-btn share-btn shared" data-manage-folder="${f.id}" title="Coachs du groupe">👥 ${n} coach${n > 1 ? 's' : ''}</button>`;
  }
  return `<button type="button" class="small-btn share-btn" data-share-folder="${f.id}" title="Partager avec d'autres coachs">🔗 Partager</button>`;
}
function folderClick(e) {
  const s = e.target.closest('[data-share-folder]'); if (s) { e.stopPropagation(); share(s.dataset.shareFolder); return true; }
  const m = e.target.closest('[data-manage-folder]'); if (m) { e.stopPropagation(); openManage(m.dataset.manageFolder); return true; }
  return false;
}

let dlg = null;
async function openManage(localId) {
  const f = app().root.folders.find(x => x.id === Number(localId)); if (!f || !f.remote) return;
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'shareDialog';
    dlg.innerHTML = '<form method="dialog"><h2 id="shareTitle"></h2><div id="shareBody" class="share-body"></div><div class="actions"><button type="submit">Fermer</button></div></form>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', onManageClick);
  }
  dlg.dataset.folder = f.id;
  $('#shareTitle').textContent = `👥 Coachs de « ${f.name} »`;
  $('#shareBody').innerHTML = '<p class="muted">Chargement…</p>';
  if (!dlg.open) dlg.showModal();
  try {
    const members = await rpc('gf_members_of', { p_folder: f.remote.id });
    const me = members.find(m => m.is_me), admin = me && me.role === 'admin';
    f.remote.role = me ? me.role : f.remote.role; f.remote.members = members.length; app().persist();
    const admins = members.filter(m => m.role === 'admin').length;
    $('#shareBody').innerHTML =
      `<div class="member-list">${members.map(m => `<div class="member"><div><b>${esc(m.display_name)}</b>${m.is_me ? ' <span class="muted">(toi)</span>' : ''}<div class="small muted">${m.role === 'admin' ? '⭐ Responsable' : 'Coach'}${m.last_seen ? ' · vu ' + new Date(m.last_seen).toLocaleDateString('fr-FR') : ''}</div></div>` +
        (admin && !m.is_me ? `<div class="member-actions"><button type="button" class="small-btn" data-role="${m.role === 'admin' ? 'coach' : 'admin'}" data-user="${m.user_id}">${m.role === 'admin' ? 'Rendre coach' : 'Rendre responsable'}</button><button type="button" class="small-btn danger" data-remove="${m.user_id}">Retirer</button></div>` : '') + `</div>`).join('')}</div>` +
      (admin ? `<h3 class="share-h">Inviter</h3><p class="muted small">Le code est valable 14 jours. Un coach modifie les joueurs et les répartitions ; un responsable peut en plus inviter et retirer des coachs.</p><div class="actions share-actions"><button type="button" data-invite="coach" class="primary">＋ Inviter un coach</button><button type="button" data-invite="admin">＋ Inviter un responsable</button></div><div id="inviteBox"></div>`
             : '<p class="muted small">Seuls les responsables peuvent inviter d\'autres coachs.</p>') +
      (admin && admins === 1 ? '<p class="warning small share-note">💡 Tu es le seul responsable. Ton accès est lié à cet appareil : invite-toi comme responsable sur un 2e appareil, ou nomme un autre responsable, pour ne pas perdre la main sur le groupe.</p>' : '') +
      `<p class="small muted share-note">Ton nom : <b>${esc(meta.name || 'Coach')}</b> <button type="button" class="small-btn" data-rename="1">Modifier</button></p>`;
  } catch (e) { $('#shareBody').innerHTML = `<p class="error">Impossible de charger les coachs : ${esc(e.message)}</p>`; }
}
async function onManageClick(e) {
  const f = app().root.folders.find(x => x.id === Number(dlg.dataset.folder)); if (!f || !f.remote) return;
  const inv = e.target.closest('[data-invite]'), rm = e.target.closest('[data-remove]'), ro = e.target.closest('[data-role]'), rn = e.target.closest('[data-rename]');
  try {
    if (inv) {
      const code = await rpc('gf_create_invite', { p_folder: f.remote.id, p_role: inv.dataset.invite });
      const url = location.origin + location.pathname;
      const text = `Rejoins le groupe « ${f.name} » sur Groupes Foot : ouvre ${url} puis « Rejoindre avec un code » et saisis ${code} (valable 14 jours).`;
      $('#inviteBox').innerHTML = `<div class="invite-code">${code.slice(0, 4)}-${code.slice(4)}</div><p class="small muted">${inv.dataset.invite === 'admin' ? 'Code responsable' : 'Code coach'}, valable 14 jours.</p><div class="actions"><button type="button" id="btnShareCode" class="primary">📤 Envoyer</button></div>`;
      $('#btnShareCode').onclick = async () => {
        try { if (navigator.share) { await navigator.share({ text }); return; } } catch (_) { return; }
        try { await navigator.clipboard.writeText(text); alert('Invitation copiée.'); } catch (_) { alert(text); }
      };
    } else if (rm) {
      if (!confirm('Retirer ce coach du groupe ? Il gardera seulement une copie sur son appareil.')) return;
      await rpc('gf_remove_member', { p_folder: f.remote.id, p_user: rm.dataset.remove }); openManage(f.id);
    } else if (ro) {
      await rpc('gf_set_role', { p_folder: f.remote.id, p_user: ro.dataset.user, p_role: ro.dataset.role }); openManage(f.id);
    } else if (rn) {
      const n = prompt('Ton nom de coach :', meta.name || ''); if (!n || !n.trim()) return;
      meta.name = n.trim().slice(0, 40); saveMeta(); await rpc('gf_set_display_name', { p_name: meta.name }); openManage(f.id); render();
    }
  } catch (err) { alert('Impossible : ' + err.message); }
}

// ---------- synchro entre appareils par fichier (sans serveur) ----------
function backupObject() { return { app: 'groupes-foot', schema: 2, exported: new Date().toISOString(), root: { folders: app().root.folders } }; }
async function sendFile() {
  app().root.folders.forEach(stamp); saveMeta(); app().persist();
  const name = `groupes-foot-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`;
  const file = new File([JSON.stringify(backupObject())], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Groupes Foot' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function countDiff(before, after) {
  const B = itemsOf(before), A = itemsOf(after); const r = { added: 0, changed: 0, removed: 0 };
  for (const k of Object.keys(A)) { if (!(k in B)) r.added++; else if (json(A[k]) !== json(B[k])) r.changed++; }
  for (const k of Object.keys(B)) if (!(k in A)) r.removed++;
  return r;
}
// Fusionne un fichier exporté depuis un autre appareil. Rien n'est écrasé en bloc.
function mergeFile(obj) {
  const folders = obj && obj.app === 'groupes-foot' && obj.root && Array.isArray(obj.root.folders) ? obj.root.folders : null;
  if (!folders || !folders.length) throw new Error('format');
  const root = app().root; root.folders.forEach(stamp);
  meta.deleted = meta.deleted || {};
  const lines = [];
  for (const ff of folders) {
    const id = Number(ff.id); if (!id) continue;
    const incoming = { id, name: ff.name || 'Groupe', data: app().normalize(ff.data && typeof ff.data === 'object' ? JSON.parse(json(ff.data)) : {}) };
    syncInfo(incoming.data);
    const local = root.folders.find(f => f.id === id);
    if (!local) {
      if (meta.deleted[id]) { lines.push(`• ${incoming.name} : ignoré (supprimé sur cet appareil)`); continue; }
      app().addFolder(incoming.name, incoming.data, ff.remote || undefined, id);
      resetSnapshot(root.folders.find(f => f.id === id));
      lines.push(`• ${incoming.name} : nouveau groupe ajouté`); continue;
    }
    const before = { name: local.name, data: JSON.parse(json(local.data)) };
    const merged = merge(local, incoming);
    local.name = merged.name; local.data = app().normalize(merged.data);
    resetSnapshot(local);
    if (local.remote) meta.f[local.id].dirty = true;
    const d = countDiff(before, local);
    lines.push(`• ${local.name} : ` + (d.added + d.changed + d.removed ? [d.added && `${d.added} ajout(s)`, d.changed && `${d.changed} mise(s) à jour`, d.removed && `${d.removed} suppression(s)`].filter(Boolean).join(', ') : 'déjà à jour'));
    app().replaced(local.id);
  }
  saveMeta(); app().persist(); app().renderHomeIfVisible();
  if (configured && shared().length) syncNow();
  return lines;
}
function onDeleted(id) { meta.deleted = meta.deleted || {}; meta.deleted[id] = Date.now(); delete meta.f[id]; saveMeta(); }

function init() {
  app().root.folders.forEach(stamp); saveMeta();
  render();
  if (!configured) return;
  $('#btnJoin')?.addEventListener('click', join);
  window.addEventListener('online', () => syncNow());
  window.addEventListener('offline', render);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  setInterval(() => { if (document.visibilityState === 'visible' && (shared().length || meta.session)) syncNow(); else render(); }, AUTO_INTERVAL);
  if (shared().length || meta.session) syncNow();
}

window.GFSync = { changed, syncNow, folderBadge, folderClick, beforeDelete, init, render, sendFile, mergeFile, onDeleted,
  onRestore: () => { app().root.folders.forEach(f => { syncInfo(f.data); resetSnapshot(f); }); saveMeta(); syncNow(); },
  _test: { itemsOf, merge, stamp, resetSnapshot, meta: () => meta } };
})();
