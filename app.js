(() => {
'use strict';
const KEY='groupes-foot-v18';
const DEFAULT_LEVELS=[
{id:4,name:'Confirmés',emoji:'🟢',weight:4},
{id:3,name:'Intermédiaire +',emoji:'🔵',weight:3},
{id:2,name:'Intermédiaire −',emoji:'🟡',weight:2},
{id:1,name:'Débutants',emoji:'🔴',weight:1}
];
const LEVEL_COLORS=['#22c55e','#3b82f6','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#ec4899','#84cc16','#f97316','#64748b'];
const GROUP_COLORS=['#2563eb','#16a34a','#f59e0b','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d','#ea580c','#4f46e5'];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
function freshState(){return {players:[],levels:DEFAULT_LEVELS.map(x=>({...x})),rules:[],history:[],postes:{enabled:false,defender:false,attacker:false,winger:false}}}
let root;
let state;
let currentFolderId=null;
function normalizeFolderData(data){
  data=data&&typeof data==='object'?data:freshState();
  data.players=Array.isArray(data.players)?data.players:[];
  data.levels=Array.isArray(data.levels)&&data.levels.length?data.levels:DEFAULT_LEVELS.map(x=>({...x}));
  const usedColors=new Set(); data.levels.forEach((l,i)=>{if(!LEVEL_COLORS.includes(l.color)||usedColors.has(l.color)){const free=LEVEL_COLORS.find(c=>!usedColors.has(c));l.color=free||LEVEL_COLORS[i%LEVEL_COLORS.length];} usedColors.add(l.color);});
  data.rules=Array.isArray(data.rules)?data.rules:[];
  data.history=Array.isArray(data.history)?data.history:[];
  data.players.forEach(p=>{
    if(!data.levels.some(l=>l.id===p.level))p.level=data.levels[0].id;
    if(typeof p.goalkeeper!=='boolean')p.goalkeeper=false;
    if(typeof p.defender!=='boolean')p.defender=false;
    if(typeof p.attacker!=='boolean')p.attacker=false;
    if(typeof p.winger!=='boolean')p.winger=false;
    if(typeof p.locked!=='boolean')p.locked=false;
  });
  return data;
}
function loadRoot(){
  let raw=null; try{raw=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
  if(raw&&Array.isArray(raw.folders)){
    root=raw; root.folders=root.folders.map(f=>({id:f.id,name:f.name||'Groupe',data:normalizeFolderData(f.data),...(f.remote?{remote:f.remote}:{})}));
  }else{
    const legacy=normalizeFolderData(raw&&Array.isArray(raw.players)?raw:freshState());
    root={folders:[{id:Date.now(),name:'U9',data:legacy}],currentFolderId:null};
  }
  if(!root.folders.length){root.folders=[{id:Date.now(),name:'U9',data:freshState()}];}
  currentFolderId=root.currentFolderId&&root.folders.some(f=>f.id===root.currentFolderId)?root.currentFolderId:null;
  state=currentFolderId?root.folders.find(f=>f.id===currentFolderId).data:null;
  localStorage.setItem(KEY,JSON.stringify(root));
}
let storageWarned=false;
function persistRoot(){try{localStorage.setItem(KEY,JSON.stringify(root))}catch(e){}}
function saveRoot(){root.currentFolderId=currentFolderId;try{localStorage.setItem(KEY,JSON.stringify(root));window.GFSync?.changed()}catch(e){if(!storageWarned){storageWarned=true;alert('Impossible d’enregistrer : stockage plein ou indisponible. Exporte une sauvegarde (page « Mes groupes »).')}}}
function save(){if(!currentFolderId)return;const f=root.folders.find(x=>x.id===currentFolderId);if(f)f.data=state;saveRoot()}
loadRoot();
let editingId=null, currentGroups=null, manualPool=[], currentPool=[], applyRestrictions=true, historyEditingId=null, manualSort='name', absentIds=new Set();
const els={
 pages:$$('.page'), nav:$$('.nav-btn'), btnHome:$('#btnHome'), btnAddFolder:$('#btnAddFolder'), folderList:$('#folderList'), playerCount:$('#playerCount'), playerSearch:$('#playerSearch'), playerList:$('#playerList'),
 btnAddPlayer:$('#btnAddPlayer'),btnImportPlayers:$('#btnImportPlayers'),btnExportPlayers:$('#btnExportPlayers'),playerImportFile:$('#playerImportFile'), dialog:$('#playerDialog'), form:$('#playerForm'), dialogTitle:$('#dialogTitle'), playerName:$('#playerName'), playerLevel:$('#playerLevel'), playerGoalkeeper:$('#playerGoalkeeper'), btnCancelDialog:$('#btnCancelDialog'),
 distName:$('#distName'),distType:$('#distType'),groupCount:$('#groupCount'),attendance:$('#attendance'),attendanceCount:$('#attendanceCount'),btnAll:$('#btnAll'),btnNone:$('#btnNone'),btnGenerate:$('#btnGenerate'),result:$('#result'),
 levelsSettings:$('#levelsSettings'),newLevelName:$('#newLevelName'),newLevelEmoji:$('#newLevelEmoji'),postesEnabled:$('#postesEnabled'),postesOptions:$('#postesOptions'),postesDefender:$('#postesDefender'),postesAttacker:$('#postesAttacker'),postesWinger:$('#postesWinger'),playerDefender:$('#playerDefender'),playerAttacker:$('#playerAttacker'),playerWinger:$('#playerWinger'),playerPostesBox:$('#playerPostesBox'),btnAddLevel:$('#btnAddLevel'),ruleA:$('#ruleA'),ruleB:$('#ruleB'),btnAddRule:$('#btnAddRule'),rulesList:$('#rulesList'),applyRestrictions:$('#applyRestrictions'),manualSort:$('#manualSort'),manualTargetGroup:$('#manualTargetGroup'),historyList:$('#historyList')
};
function level(id){return state.levels.find(l=>l.id===Number(id))||state.levels[0]}
function levelLabel(id){const l=level(id);return `${l?.emoji||'⚪'} ${esc(l?.name||'Niveau')}`}
function showPage(page){els.pages.forEach(x=>x.classList.toggle('active',x.id===`page-${page}`));els.nav.forEach(x=>x.classList.toggle('active',x.dataset.page===page));if(page==='home')renderHome();if(page==='create'&&state)renderCreate();if(page==='settings'&&state)renderSettings();if(page==='history'&&state)renderHistory();if(page!=='home'&&!state){page='home';els.pages.forEach(x=>x.classList.toggle('active',x.id==='page-home'));renderHome()}}
function renderHome(){
  if(!els.folderList)return;
  els.folderList.innerHTML=root.folders.map(f=>{
    const d=normalizeFolderData(f.data);
    return `<div class="folder-card" data-open-folder="${f.id}">
      <div class="folder-head"><h2>⚽ ${esc(f.name)}</h2><div class="folder-btns">${window.GFSync?GFSync.folderBadge(f):''}<button type="button" class="danger small-btn" data-delete-folder="${f.id}" title="Supprimer ce groupe">🗑️</button></div></div>
      <div class="muted">${d.players.length} joueur${d.players.length>1?'s':''} • ${d.history.length} répartition${d.history.length>1?'s':''}</div>
      <div class="folder-open">Ouvrir →</div>
    </div>`;
  }).join('')||'<div class="folder-empty">Aucun groupe. Clique sur ＋ Nouveau groupe pour commencer.</div>';
}
async function deleteFolder(id){
  const f=root.folders.find(x=>x.id===Number(id)); if(!f)return;
  if(f.remote){if(!window.GFSync||!(await GFSync.beforeDelete(f)))return;}
  else if(!confirm(`Supprimer le groupe « ${f.name} » ?\n\nSes joueurs, paramètres et historiques seront supprimés de cet appareil.`))return;
  root.folders=root.folders.filter(x=>x.id!==f.id);window.GFSync?.onDeleted(f.id);
  if(currentFolderId===f.id){currentFolderId=null;state=null;root.currentFolderId=null;}
  if(!root.folders.length){const id2=Date.now();root.folders.push({id:id2,name:'U9',data:freshState()});}
  saveRoot(); renderHome();
  if(!currentFolderId) showPage('home');
}
function openFolder(id){
  const f=root.folders.find(x=>x.id===Number(id)); if(!f)return;
  currentFolderId=f.id; state=normalizeFolderData(f.data); root.currentFolderId=currentFolderId; saveRoot();
  currentGroups=null; manualPool=[]; currentPool=[]; manualSelectedIds.clear(); historyEditingId=null; absentIds.clear(); playerLv=null; attLv=null; attCat=null; {const pr=$('#pasteReport');if(pr)pr.hidden=true;} if(els.playerSearch)els.playerSearch.value=''; {const as=$('#attendanceSearch');if(as)as.value='';}
  els.result.innerHTML=''; restoreDraft(); showPage('players'); renderPlayers(); renderCreate(); renderSettings(); renderHistory(); if(currentGroups)renderResult();
}
function addFolder(){
  const name=prompt('Nom du groupe (ex. U9, U7...)','U9'); if(name===null)return; const clean=name.trim(); if(!clean){alert('Indique un nom.');return}
  const id=Date.now()+Math.floor(Math.random()*1000); root.folders.push({id,name:clean,data:freshState()}); saveRoot(); renderHome(); openFolder(id);
}
function renderPlayers(){
  els.playerCount.textContent=`(${state.players.length})`;
  playerLv=validLv(playerLv);renderChips($('#playerLevels'),playerLv);const players=filterPlayers(els.playerSearch?.value||'',playerLv);
  const counts=state.levels.map(l=>({l,n:state.players.filter(p=>p.level===l.id).length}));
  const summary=`<div class="level-summary"><b>Effectif par niveau</b><div class="level-summary-list">${counts.map(x=>`<span class="level-summary-item"><i style="background:${x.l.color}"></i>${esc(x.l.name)} <strong>${x.n}</strong></span>`).join('')}<span class="level-summary-total">Total <strong>${state.players.length}</strong></span></div></div>`;
  els.playerList.innerHTML=summary+players.map(p=>`<div class="player"><div class="left"><span class="level-dot" style="background:${level(p.level)?.color||LEVEL_COLORS[0]}" title="${esc(level(p.level)?.name||'Niveau')}"></span><b>${esc(p.name)}</b>${p.category?`<span class="cat-tag">${esc(p.category)}</span>`:''}<span class="muted">${esc(level(p.level)?.name||'Niveau')}</span></div><button type="button" data-edit="${p.id}">Modifier</button></div>`).join('')||summary+'<div class="empty">Aucun joueur correspondant.</div>';
}

function normalizeImportName(v){return String(v??'').trim().replace(/\s+/g,' ')}
function findLevelByName(name){
  const q=normalizeImportName(name).toLocaleLowerCase('fr-FR');
  return state.levels.find(l=>normalizeImportName(l.name).toLocaleLowerCase('fr-FR')===q);
}
function parseCSVLine(line, sep){
  const out=[];let cur='';let quoted=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='"'){ if(quoted && line[i+1]==='"'){cur+='"';i++;} else quoted=!quoted; }
    else if(c===sep && !quoted){out.push(cur.trim());cur='';}
    else cur+=c;
  }
  out.push(cur.trim()); return out;
}
function normalizeHeader(v){
  return normalizeImportName(v).toLocaleLowerCase('fr-FR')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[?']/g,'').trim();
}
function parseImportText(text){
  text=String(text||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
  if(!text)return [];
  const lines=text.split('\n').filter(x=>x.trim());
  const first=lines[0];
  const sep=first.includes(';')?';':first.includes('\t')?'\t':',';
  const rawHeaders=parseCSVLine(first,sep);
  const normalized=rawHeaders.map(normalizeHeader);
  const headerAliases={
    name:['nom prenom','nom','prenom','joueur','joueurs','name'],
    level:['niveau','level'],
    keeper:['gardien','peut jouer gardien','goalkeeper','keeper'],
    defender:['defenseur','peut jouer defenseur','defender'],
    attacker:['attaquant','peut jouer attaquant','attacker'],
    winger:['joueur de cote','peut jouer de cote','cote','ailier','winger'],
    category:['categorie','category','cat']
  };
  const hasHeader=Object.values(headerAliases).some(list=>normalized.some(h=>list.includes(h)));
  const headers=hasHeader?normalized:null;
  const start=hasHeader?1:0;
  const idxOf=(aliases)=>headers?headers.findIndex(h=>aliases.includes(h)):-1;
  const get=(cells,aliases,fallback='')=>{const i=idxOf(aliases);return i>=0?cells[i]??fallback:fallback};
  return lines.slice(start).map(line=>{
    const c=parseCSVLine(line,sep);
    if(!headers){
      // Minimal files: one column = name; two columns = name + level; extra columns follow the standard order.
      return {name:normalizeImportName(c[0]),levelName:normalizeImportName(c[1]||''),keeper:c[2]||'',defender:c[3]||'',attacker:c[4]||'',winger:c[5]||''};
    }
    return {
      name:normalizeImportName(get(c,headerAliases.name,c[0]||'')),
      levelName:normalizeImportName(get(c,headerAliases.level,'')),
      keeper:get(c,headerAliases.keeper,''),
      defender:get(c,headerAliases.defender,''),
      attacker:get(c,headerAliases.attacker,''),
      winger:get(c,headerAliases.winger,''),
      category:normalizeImportName(get(c,headerAliases.category,''))
    };
  }).filter(x=>x.name);
}
function keeperValue(v){return /^(oui|o|yes|y|1|true|x|✓|🧤)$/i.test(normalizeImportName(v));}
function importPlayersText(text){
  const rows=parseImportText(text); if(!rows.length){alert('Aucun joueur reconnu dans le fichier.');return;}
  let added=0,updated=0,unknownLevels=new Set(),defaultedLevels=0;
  const byName=new Map(state.players.map(p=>[normalizeImportName(p.name).toLocaleLowerCase('fr-FR'),p]));
  rows.forEach(r=>{
    const key=r.name.toLocaleLowerCase('fr-FR');
    let p=byName.get(key);
    if(p){updated++;}else{
      p={id:Date.now()*1000+Math.floor(Math.random()*1000000)%1000+added,name:r.name,level:state.levels[0]?.id||1,goalkeeper:false,defender:false,attacker:false,winger:false};
      state.players.push(p);byName.set(key,p);added++;
    }
    if(r.levelName){
      const l=findLevelByName(r.levelName);
      if(l)p.level=l.id;else unknownLevels.add(r.levelName);
    }else{
      defaultedLevels++;
    }
    if(String(r.keeper||'').trim()!=='')p.goalkeeper=keeperValue(r.keeper);
    if(String(r.defender||'').trim()!=='')p.defender=keeperValue(r.defender);
    if(String(r.attacker||'').trim()!=='')p.attacker=keeperValue(r.attacker);
    if(String(r.winger||'').trim()!=='')p.winger=keeperValue(r.winger);
    if(String(r.category||'').trim()!=='')p.category=normCat(r.category);
  });
  save();renderPlayers();renderCreate();renderSettings();
  let msg=`Import terminé : ${added} nouveau${added>1?'x':''} joueur${added>1?'s':''}, ${updated} joueur${updated>1?'s':''} déjà présent${updated>1?'s':''} mis à jour.`;
  if(defaultedLevels)msg+=`\n\n${defaultedLevels} joueur${defaultedLevels>1?'s':''} sans niveau : niveau « ${state.levels[0]?.name||'par défaut'} » utilisé.`;
  if(unknownLevels.size)msg+=`\n\nNiveau${unknownLevels.size>1?'x':''} non reconnu${unknownLevels.size>1?'s':''} : ${[...unknownLevels].join(', ')}. Ces joueurs gardent leur niveau actuel.`;
  alert(msg);
}
function importPlayersFile(file){const reader=new FileReader();reader.onload=()=>importPlayersText(reader.result);reader.onerror=()=>alert('Impossible de lire ce fichier.');reader.readAsText(file,'UTF-8');}
function exportPlayersCSV(){
  const rows=[['Nom Prénom','Niveau','Gardien','Défenseur','Attaquant','Joueur de côté','Catégorie'],
    ...[...state.players].sort((a,b)=>a.name.localeCompare(b.name,'fr',{sensitivity:'base'}))
      .map(p=>[p.name,level(p.level)?.name||'',p.goalkeeper?'Oui':'Non',p.defender?'Oui':'Non',p.attacker?'Oui':'Non',p.winger?'Oui':'Non',p.category||''])];
  const csv='\uFEFF'+rows.map(row=>row.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(';')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='groupes-foot-joueurs.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function renderLevelSelect(select,selected){select.innerHTML=state.levels.map(l=>`<option value="${l.id}" style="color:${l.color}">● ${l.emoji} ${esc(l.name)}</option>`).join('');if(selected!=null)select.value=String(selected)}
let playerLv=null, attLv=null, attCat=null;
const normCat=c=>String(c||'').trim().replace(/^u\s*(\d+)$/i,'U$1');
const catKey=c=>normTxt(normCat(c));
function inCat(p,cat){return cat==null||(cat==='__none__'?!catKey(p.category):catKey(p.category)===catKey(cat))}
function categoryList(){const m=new Map();state.players.forEach(p=>{const c=normCat(p.category);if(c&&!m.has(catKey(c)))m.set(catKey(c),c)});return [...m.values()].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true,sensitivity:'base'}))}
function validCat(v){if(v==null)return null;if(v==='__none__')return categoryList().length&&state.players.some(p=>!catKey(p.category))?v:null;return categoryList().some(c=>catKey(c)===catKey(v))?v:null}
function renderCatChips(el,cur){if(!el)return;const cats=categoryList();if(!cats.length){el.innerHTML='';el.hidden=true;return}el.hidden=false;
  const is=c=>cur!=null&&(c==='__none__'?cur==='__none__':cur!=='__none__'&&catKey(cur)===catKey(c));
  const cnt=c=>state.players.filter(p=>inCat(p,c)).length;
  el.innerHTML=`<button type="button" class="chip ${cur==null?'active':''}" data-cat="">Toutes <b>${state.players.length}</b></button>`+cats.map(c=>`<button type="button" class="chip ${is(c)?'active':''}" data-cat="${esc(c)}">${esc(c)} <b>${cnt(c)}</b></button>`).join('')+(state.players.some(p=>!catKey(p.category))?`<button type="button" class="chip ${is('__none__')?'active':''}" data-cat="__none__">Sans catégorie <b>${cnt('__none__')}</b></button>`:'')}
function attendanceLabel(){const c=validCat(attCat),pool=state.players.filter(p=>inCat(p,c));const n=pool.filter(p=>!absentIds.has(p.id)).length;return `(${n}/${pool.length}${c!=null?' · '+(c==='__none__'?'sans catégorie':c):''})`}
function fillCategoryOptions(){const d=$('#categoryOptions');if(!d)return;const all=[...new Set(['U6','U7','U8','U9','U10','U11','U12','U13',...categoryList()])];d.innerHTML=all.map(c=>`<option value="${esc(c)}"></option>`).join('')}
const normTxt=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function nameMatches(name,q){q=normTxt(q);if(!q)return true;const n=normTxt(name);return n.startsWith(q)||n.split(/[\s\-'’]+/).some(w=>w.startsWith(q))}
function validLv(v){return v!=null&&state.levels.some(l=>l.id===v)?v:null}
function filterPlayers(q,lv,cat){return state.players.filter(p=>(lv==null||Number(p.level)===lv)&&inCat(p,cat)&&nameMatches(p.name,q)).sort((a,b)=>a.name.localeCompare(b.name,'fr',{sensitivity:'base'}))}
function renderChips(el,cur){if(!el)return;el.innerHTML=`<button type="button" class="chip ${cur==null?'active':''}" data-lv="">Tous <b>${state.players.length}</b></button>`+state.levels.map(l=>`<button type="button" class="chip ${cur===l.id?'active':''}" data-lv="${l.id}"><i style="background:${l.color}"></i>${esc(l.name)} <b>${state.players.filter(p=>Number(p.level)===l.id).length}</b></button>`).join('')}
function visibleAttendance(){return filterPlayers($('#attendanceSearch')?.value||'',validLv(attLv),validCat(attCat))}
function renderAttendance(){attLv=validLv(attLv);attCat=validCat(attCat);{const none=!state.players.length;['.bulk','.level-filter','#attendanceSearch'].forEach(q=>{const e=$(q);if(e)e.hidden=none})}const ce=$('#attendanceCats');renderCatChips(ce,attCat);const cr=$('#catRow');if(cr&&ce)cr.hidden=ce.hidden;renderChips($('#attendanceLevels'),attLv);const showCat=$('#attendanceCats')&&!$('#attendanceCats').hidden&&attCat!=null;els.attendance.innerHTML=visibleAttendance().map(p=>`<label class="check"><input type="checkbox" data-id="${p.id}" ${absentIds.has(p.id)?'':'checked'}><span class="level-dot" style="background:${level(p.level)?.color||LEVEL_COLORS[0]}" title="${esc(level(p.level)?.name||'')}"></span><b>${esc(p.name)}</b>${p.category&&!showCat?`<span class="cat-tag">${esc(p.category)}</span>`:''}<span class="muted lvl-name">${esc(level(p.level)?.name||'')}</span></label>`).join('')||(state.players.length?'<div class="empty">Aucun joueur correspondant.</div>':'<div class="empty">Aucun joueur dans ce groupe pour l’instant. <button type="button" class="primary" data-goto-players>＋ Ajouter des joueurs</button></div>');updateAttendanceCount()}
function updateAttendanceCount(){els.attendanceCount.textContent=attendanceLabel();const c=validCat(attCat),note=$('#catNote');if(note){note.hidden=c==null;note.textContent=c==null?'':`Seuls les joueurs ${c==='__none__'?'sans catégorie':c} cochés seront répartis. Choisis « Toutes » pour répartir tout le monde.`}const lb=$('#btnLastSession');if(lb)lb.hidden=!state.history.length||!!currentGroups&&!attendanceOpen;updateGenerateLabel();saveDraft()}
function fillGroupCount(){const old=Number(els.groupCount.value)||4;els.groupCount.innerHTML='';for(let i=2;i<=Math.min(10,Math.max(2,state.players.length));i++)els.groupCount.insertAdjacentHTML('beforeend',`<option value="${i}">${i} groupes</option>`);els.groupCount.value=String(Math.min(old,Math.min(10,state.players.length)))}
function renderCreate(){fillGroupCount();renderSetup();renderAttendance();updateCollapse()}
function autoWeightLevels(){
 const ordered=[...state.levels]; ordered.forEach((l,i)=>{l.weight=ordered.length-i;});
 const used=new Set(); ordered.forEach((l,i)=>{if(!LEVEL_COLORS.includes(l.color)||used.has(l.color)){const free=LEVEL_COLORS.find(c=>!used.has(c)); if(free) l.color=free;} used.add(l.color);});
}
function renderSettings(){
 autoWeightLevels();
 els.levelsSettings.innerHTML=state.levels.map((l,i)=>`<div class="setting-row"><span class="level-dot" style="background:${l.color||LEVEL_COLORS[0]}" title="${esc(l.name)}"></span><input data-level-name="${l.id}" value="${esc(l.name)}"><span class="weight-auto" title="Calculé automatiquement">${l.weight}</span><button type="button" data-level-up="${l.id}" ${i===0?'disabled':''}>↑</button><button type="button" data-level-down="${l.id}" ${i===state.levels.length-1?'disabled':''}>↓</button><button type="button" data-delete-level="${l.id}">Supprimer</button></div>`).join('');
 els.newLevelWeight?.remove();
 const opts=state.players.slice().sort((a,b)=>a.name.localeCompare(b.name,'fr',{sensitivity:'base'})).map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');els.ruleA.innerHTML=opts;els.ruleB.innerHTML=opts;
 if(els.postesEnabled){els.postesEnabled.checked=!!state.postes.enabled;els.postesOptions.hidden=!state.postes.enabled;els.postesDefender.checked=!!state.postes.defender;els.postesAttacker.checked=!!state.postes.attacker;els.postesWinger.checked=!!state.postes.winger;}
 els.rulesList.innerHTML=state.rules.length?state.rules.map((r,i)=>{const a=state.players.find(p=>p.id===Number(r[0])),b=state.players.find(p=>p.id===Number(r[1]));return a&&b?`<div class="rule">🚫 <b>${esc(a.name)}</b> + <b>${esc(b.name)}</b><button type="button" data-delete-rule="${i}">Supprimer</button></div>`:''}).join(''):'<div class="empty">Aucune règle de séparation.</div>';
}
function selectedPlayers(){const c=validCat(attCat);return state.players.filter(p=>!absentIds.has(p.id)&&inCat(p,c))}
function violates(group,p){if(!applyRestrictions)return false;return group.some(x=>state.rules.some(r=>(Number(r[0])===x.id&&Number(r[1])===p.id)||(Number(r[1])===x.id&&Number(r[0])===p.id)))}
function scoreGroup(g){return g.reduce((s,p)=>s+(Number(level(p.level)?.weight)||0),0)}
function groupKeyPair(a,b){return a<b?`${a}-${b}`:`${b}-${a}`}
function restrictionPenalty(groups){if(!applyRestrictions)return 0;let bad=0;for(const g of groups){for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)if(state.rules.some(r=>groupKeyPair(Number(r[0]),Number(r[1]))===groupKeyPair(g[i].id,g[j].id)))bad++;}return bad}
function levelMixPenalty(g){if(!g.length)return 0;const weights=g.map(p=>Number(level(p.level)?.weight)||0);const counts={};g.forEach(p=>{counts[p.level]=(counts[p.level]||0)+1});const distinct=Object.keys(counts).length;return (distinct-1)*10 + weights.reduce((s,w)=>s+Math.abs(w-(weights.reduce((a,b)=>a+b,0)/weights.length)),0)}
function goalkeeperPenalty(groups){
  const keeperGroups=groups.map(g=>g.filter(p=>p.goalkeeper));
  const total=keeperGroups.reduce((s,g)=>s+g.length,0);
  if(total===0)return 0;
  const counts=keeperGroups.map(g=>g.length);
  const strengths=keeperGroups.map(g=>g.reduce((s,p)=>s+(Number(level(p.level)?.weight)||0),0));
  const avgCount=total/groups.length;
  const avgStrength=strengths.reduce((a,b)=>a+b,0)/groups.length;
  let penalty=counts.reduce((s,c)=>s+Math.abs(c-avgCount),0)*18;
  penalty+=strengths.reduce((s,x)=>s+Math.abs(x-avgStrength),0)*14;
  if(total>=groups.length) penalty+=counts.filter(c=>c===0).length*10000;
  return penalty;
}
function levelCountPenalty(groups){
  const ids=state.levels.map(l=>l.id);
  let pen=0;
  for(const id of ids){
    const counts=groups.map(g=>g.filter(p=>p.level===id).length);
    const total=counts.reduce((a,b)=>a+b,0);
    if(!total)continue;
    const avg=total/groups.length;
    pen+=counts.reduce((s,c)=>s+Math.abs(c-avg),0)*55;
  }
  return pen;
}
function positionPenalty(groups){
  if(!state.postes?.enabled)return 0;
  const defs=state.postes.defender?groups.map(g=>g.filter(p=>p.defender).length):[];
  const atts=state.postes.attacker?groups.map(g=>g.filter(p=>p.attacker).length):[];
  const wings=state.postes.winger?groups.map(g=>g.filter(p=>p.winger).length):[];
  let pen=0;
  for(const counts of [defs,atts,wings]){
    if(!counts.length)continue;
    const total=counts.reduce((a,b)=>a+b,0);
    const avg=total/groups.length;
    pen+=counts.reduce((s,c)=>s+Math.abs(c-avg),0)*80;
    if(total>=groups.length)pen+=counts.filter(c=>c===0).length*10000;
  }
  return pen;
}
function balancedPenalty(groups){
  const scores=groups.map(scoreGroup);
  const avg=scores.reduce((a,b)=>a+b,0)/groups.length;
  return scores.reduce((s,x)=>s+(x-avg)**2,0)*18
    +levelCountPenalty(groups)*1
    +goalkeeperPenalty(groups)*1
    +positionPenalty(groups);
}
function buildStratifiedCandidate(players,n,seed=0){
  const gs=Array.from({length:n},()=>[]);
  const byLevel=new Map();
  for(const p of players){if(!byLevel.has(p.level))byLevel.set(p.level,[]);byLevel.get(p.level).push(p)}
  const levels=[...byLevel.keys()].sort((a,b)=>(Number(level(b)?.weight)||0)-(Number(level(a)?.weight)||0));
  let cursor=seed%n;
  for(const lid of levels){
    const bucket=[...byLevel.get(lid)].sort((a,b)=>a.name.localeCompare(b.name,'fr',{sensitivity:'base'}));
    // Rotate the bucket between groups so equal-level players are spread as evenly as possible.
    for(let i=0;i<bucket.length;i++){
      let best=[]; let minCount=Infinity;
      for(let k=0;k<n;k++){
        const gi=(cursor+i+k)%n;
        const c=gs[gi].filter(p=>p.level===lid).length;
        if(c<minCount){minCount=c;best=[gi]}else if(c===minCount)best.push(gi);
      }
      const gi=best[(seed+i)%best.length];
      gs[gi].push(bucket[i]);
    }
    cursor=(cursor+bucket.length)%n;
  }
  return gs;
}
function levelOrder(){
  return [...state.levels].sort((a,b)=>Number(b.weight||0)-Number(a.weight||0) || a.name.localeCompare(b.name,'fr',{sensitivity:'base'}));
}
function generateLevelGroups(players,n){
  const ordered=[...players].sort((a,b)=>{
    const wa=Number(level(a.level)?.weight)||0, wb=Number(level(b.level)?.weight)||0;
    return wb-wa || a.name.localeCompare(b.name,'fr',{sensitivity:'base'});
  });
  const targets=targetGroupSizes(ordered.length,n);
  const groups=[];let cursor=0;
  for(const size of targets){groups.push(ordered.slice(cursor,cursor+size));cursor+=size;}
  // En mode niveau, le classement séquentiel est la règle principale.
  // Les restrictions ne peuvent influer sur le résultat que si l'option est activée.
  if(applyRestrictions){
    for(let pass=0;pass<groups.length*4;pass++){
      let found=false;
      for(let gi=0;gi<groups.length;gi++){
        for(let i=0;i<groups[gi].length;i++)for(let j=i+1;j<groups[gi].length;j++){
          const a=groups[gi][i],b=groups[gi][j];
          if(!state.rules.some(r=>groupKeyPair(Number(r[0]),Number(r[1]))===groupKeyPair(a.id,b.id)))continue;
          let best=null;
          for(let gj=0;gj<groups.length;gj++)if(gj!==gi){
            for(let k=0;k<groups[gj].length;k++){
              const q=groups[gj][k];
              const ngi=groups[gi].map((x,ix)=>ix===i?q:ix===j?b:x);
              const ngj=groups[gj].map((x,ix)=>ix===k?a:x);
              if(restrictionPenalty([ngi,ngj])===0){
                const cost=Math.abs((Number(level(a.level)?.weight)||0)-(Number(level(q.level)?.weight)||0))*100+Math.abs(gi-gj);
                if(!best||cost<best.cost)best={gj,k,cost};
              }
            }
          }
          if(best){const q=groups[best.gj][best.k];groups[gi][i]=q;groups[best.gj][best.k]=a;found=true;break;}
        }
        if(found)break;
      }
      if(!found)break;
    }
  }
  return !applyRestrictions||restrictionPenalty(groups)===0?groups:null;
}
function levelGoalkeeperWarnings(groups){
  const total=groups.reduce((s,g)=>s+g.filter(p=>p.goalkeeper).length,0);
  if(!total)return '';
  const counts=groups.map(g=>g.filter(p=>p.goalkeeper).length);
  const labels=counts.map((c,i)=>`Groupe ${i+1}: ${c}`).join(' • ');
  if(Math.max(...counts)-Math.min(...counts)>1){
    return `<div class="warning">🧤 <b>Gardiens déséquilibrés</b> — ${labels}<br><span class="small">En groupes de niveau, cela ne modifie pas le classement des joueurs.</span></div>`;
  }
  return `<div class="info">🧤 Gardiens — ${labels}</div>`;
}
function targetGroupSizes(total,n){
  const base=Math.floor(total/n), extra=total%n;
  return Array.from({length:n},(_,i)=>base+(i<extra?1:0));
}
function repairCoverage(groups,n,frozen){
  if(!groups.length)return groups;
  const cats=[];
  if(state.postes?.enabled&&state.postes.defender)cats.push(p=>p.defender);
  if(state.postes?.enabled&&state.postes.attacker)cats.push(p=>p.attacker);
  if(state.postes?.enabled&&state.postes.winger)cats.push(p=>p.winger);
  cats.push(p=>p.goalkeeper);
  for(const qualifies of cats){
    const total=groups.reduce((s,g)=>s+g.filter(qualifies).length,0);
    if(total<groups.length)continue;
    for(let pass=0;pass<groups.length*2;pass++){
      const deficit=groups.findIndex(g=>g.filter(qualifies).length===0);
      if(deficit<0)break;
      let best=null;
      for(let src=0;src<groups.length;src++){
        if(src===deficit||groups[src].filter(qualifies).length<2)continue;
        for(let si=0;si<groups[src].length;si++){
          const mover=groups[src][si]; if(!qualifies(mover)||(frozen&&frozen.has(mover.id)))continue;
          for(let di=0;di<groups[deficit].length;di++){
            const swap=groups[deficit][di]; if(qualifies(swap)||(frozen&&frozen.has(swap.id)))continue;
            const ngs=groups.map(g=>[...g]);
            ngs[src][si]=swap; ngs[deficit][di]=mover;
            if(restrictionPenalty(ngs)>0)continue;
            const cost=balancedPenalty(ngs);
            if(!best||cost<best.cost)best={ngs,cost};
          }
        }
      }
      if(!best)break;
      groups.splice(0,groups.length,...best.ngs);
    }
  }
  return groups;
}
function generateBalancedGroups(players,n,opts=null){
  // In homogeneous mode, numerical balance is a hard constraint.
  // First determine the only acceptable group sizes (difference max 1), then
  // optimize levels, goalkeeper distribution and restrictions inside those sizes.
  const base=opts?.base||null;
  const frozen=base?new Set(base.flat().map(p=>p.id)):null;
  const targets=base?base.map((g,i)=>g.length+opts.reserved[i]):(opts?.reserved?opts.reserved:targetGroupSizes(players.length,n));
  let best=null,bestPenalty=Infinity;
  const attempts=Math.min(4000,Math.max(800,n*260));
  const baseOrder=[...players].sort((a,b)=>{
    const wa=Number(level(a.level)?.weight)||0, wb=Number(level(b.level)?.weight)||0;
    return wb-wa || a.name.localeCompare(b.name,'fr',{sensitivity:'base'});
  });

  for(let a=0;a<attempts;a++){
    const gs=base?base.map(g=>[...g]):Array.from({length:n},()=>[]);
    const remaining=base?[...opts.reserved]:[...targets];
    // Keep stronger players and keepers distributed, while randomising ties so
    // repeated generations can explore different valid solutions.
    const order=[...baseOrder].sort((x,y)=>{
      const wx=Number(level(x.level)?.weight)||0, wy=Number(level(y.level)?.weight)||0;
      const gx=x.goalkeeper?1:0, gy=y.goalkeeper?1:0;
      return (wy-wx)*20+(gy-gx)*3+(Math.random()-.5)*8;
    });

    for(const p of order){
      const candidates=[];
      for(let gi=0;gi<n;gi++){
        if(remaining[gi]<=0)continue;
        const g=gs[gi];
        if(violates(g,p))continue;
        const score=scoreGroup(g);
        const keeperCount=g.filter(x=>x.goalkeeper).length;
        const sameLevel=g.filter(x=>x.level===p.level).length;
        const postCount=(state.postes?.defender&&p.defender?g.filter(x=>x.defender).length:0)
          +(state.postes?.attacker&&p.attacker?g.filter(x=>x.attacker).length:0)
          +(state.postes?.winger&&p.winger?g.filter(x=>x.winger).length:0);
        candidates.push({gi,
          cost: score*18 + keeperCount*(p.goalkeeper?120:8) + sameLevel*10 + postCount*25 + (targets[gi]-remaining[gi])*0.2
        });
      }
      if(!candidates.length){
        // Allow a temporary restriction conflict; the final penalty will reject
        // it unless no conflict-free solution exists.
        for(let gi=0;gi<n;gi++)if(remaining[gi]>0)candidates.push({gi,cost:scoreGroup(gs[gi])*18});
      }
      candidates.sort((x,y)=>x.cost-y.cost);
      const pick=candidates[Math.floor(Math.random()*Math.min(3,candidates.length))];
      gs[pick.gi].push(p); remaining[pick.gi]--;
    }

    if(gs.some((g,i)=>g.length!==targets[i]))continue;
    if(restrictionPenalty(gs)>0)continue;
    repairCoverage(gs,n,frozen);
    if(gs.some((g,i)=>g.length!==targets[i])||restrictionPenalty(gs)>0)continue;
    const pen=balancedPenalty(gs);
    if(pen<bestPenalty){best=gs.map(g=>[...g]);bestPenalty=pen}
  }
  return best;
}
function generateGroups(players,n,type){
  if(type==='manual'){manualPool=[...players]; return Array.from({length:n},()=>[])}
  if(type==='level')return generateLevelGroups(players,n);
  return generateBalancedGroups(players,n);
}
function levelIndex(id){const i=state.levels.findIndex(l=>l.id===Number(id));return i<0?0:i}
function sortPlayersForDisplay(g){return [...g].sort((a,b)=>{const wa=Number(level(a.level)?.weight)||0,wb=Number(level(b.level)?.weight)||0;return wb-wa||a.name.localeCompare(b.name,'fr',{sensitivity:'base'})})}
function balanceLine(){
  if(els.distType.value!=='balanced'||!currentGroups||currentGroups.length<2)return '';
  const avg=currentGroups.filter(g=>g.length).map(g=>scoreGroup(g)/g.length);if(avg.length<2)return '';
  const lo=Math.min(...avg),hi=Math.max(...avg),f=x=>x.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
  const gap=hi-lo,word=gap<=.25?'très équilibrés':gap<=.6?'équilibrés':'un peu déséquilibrés';
  return `<p class="balance-line"><span class="balance-scale" aria-hidden="true">⚖️</span> Groupes ${word} : niveau moyen de ${f(lo)} à ${f(hi)}${gap>.6?' — verrouille ou déplace un joueur, puis régénère.':'.'}</p>`;
}
function inkOn(hex){const n=parseInt(hex.slice(1),16),c=[n>>16,(n>>8)&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});const L=.2126*c[0]+.7152*c[1]+.0722*c[2];return (1.05)/(L+.05)>=4.5?'#fff':'#111827'}
function groupMarkup(groups,editable){return groups.map((g,i)=>{const gc=GROUP_COLORS[i%GROUP_COLORS.length];return `<div class="group bold-group" style="--group-color:${gc};--group-ink:${inkOn(gc)};--i:${i}"><h3 class="group-band"><span class="group-num" aria-hidden="true">${i+1}</span><span class="group-label">Groupe<span class="sr-only"> ${i+1}</span></span><span class="group-count">${g.length} joueur${g.length>1?'s':''}</span></h3><ul>${sortPlayersForDisplay(g).map((p,j)=>{const l=level(p.level);const icons=`${p.goalkeeper?' <span class="keeper" title="Peut jouer gardien">🧤</span>':''}${state.postes?.enabled?`${p.defender?' <span title="Défenseur">🛡️</span>':''}${p.attacker?' <span title="Attaquant">⚽</span>':''}${p.winger?' <span title="Côté">↔️</span>':''}`:''}${p.locked?' <span class="lock-mark" title="Joueur verrouillé">🔒</span>':''}`;const inner=`<span class="level-dot" style="background:${l?.color||LEVEL_COLORS[0]}" title="${esc(l?.name||'Niveau')}"></span><span class="player-text">${esc(p.name)}</span><span class="player-icons">${icons}</span>`;return `<li class="${p.locked?'locked-player':''}" style="--j:${j}">${editable?`<button type="button" class="player-row" data-player-sheet="${p.id}" aria-label="${esc(p.name)}${p.locked?' (verrouillé)':''} : déplacer, verrouiller ou retirer">${inner}</button>`:`<span class="player-row static">${inner}</span>`}</li>`}).join('')}</ul></div>`}).join('')}
function playerSymbols(p){return `${p.goalkeeper?' 🧤':''}${state.postes?.enabled?`${p.defender?' 🛡️':''}${p.attacker?' ⚽':''}${p.winger?' ↔️':''}`:''}${p.locked?' 🔒':''}`}
function noEmoji(t){return String(t).replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\u20E3]/gu,'').replace(/\s{2,}/g,' ').trim()}
function exportText(groups){return groups.map((g,i)=>`Groupe ${i+1} : ${sortPlayersForDisplay(g).map(p=>noEmoji(p.name)).filter(Boolean).join(', ')}`).join('\n')}
function exportGroupsPNG(){if(!currentGroups)return;const groups=currentGroups;const cardW=360, pad=28, titleH=70, lineH=34, gap=20, cols=Math.min(2,groups.length), rows=Math.ceil(groups.length/cols);const heights=groups.map(g=>titleH+Math.max(1,g.length)*lineH+pad);const rowHeights=[];for(let r=0;r<rows;r++)rowHeights.push(Math.max(...groups.slice(r*cols,(r+1)*cols).map(g=>titleH+Math.max(1,g.length)*lineH+pad)));const canvas=document.createElement('canvas');canvas.width=cols*cardW+(cols+1)*gap;canvas.height=70+rowHeights.reduce((a,b)=>a+b,0)+(rows+1)*gap;const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#111827';ctx.font='bold 28px Arial';ctx.fillText(els.distName.value.trim()||'Répartition',gap,44);let y=70+gap;groups.forEach((g,i)=>{const col=i%cols,row=Math.floor(i/cols);let yy=70+gap+rowHeights.slice(0,row).reduce((a,b)=>a+b,0)+row*gap;let x=gap+col*(cardW+gap);ctx.fillStyle='#f8fafc';ctx.strokeStyle=['#2563eb','#16a34a','#f59e0b','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d','#ea580c','#4f46e5'][i%10];ctx.lineWidth=4;ctx.roundRect(x,yy,cardW,rowHeights[row],14,14);ctx.fill();ctx.stroke();ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 21px Arial';ctx.fillText(`Groupe ${i+1} (${g.length})`,x+18,yy+34);ctx.fillStyle='#111827';ctx.font='18px Arial';sortPlayersForDisplay(g).forEach((p,j)=>{const l=level(p.level),c=['#16a34a','#2563eb','#f59e0b','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d','#ea580c','#4f46e5'][levelIndex(p.level)%10];ctx.fillStyle=c;ctx.beginPath();ctx.arc(x+24,yy+58+j*lineH,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#111827';ctx.fillText(`${p.name}${p.goalkeeper?' 🧤':''}`,x+42,yy+64+j*lineH)})});canvas.toBlob(blob=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(els.distName.value.trim()||'repartition').replace(/[^a-z0-9_-]+/gi,'_')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)})}
function printGroups(){if(!currentGroups)return;const title=els.distName.value.trim()||'Répartition';const w=window.open('','_blank');if(!w){alert('Autorise les fenêtres pop-up pour imprimer.');return}w.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:24px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.g{border:3px solid #2563eb;border-radius:12px;padding:12px}.g h2{margin:0 0 10px;font-size:18px}.p{padding:4px 0}.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:7px} @media print{body{padding:10px}.grid{gap:10px}}</style></head><body><h1>${esc(title)}</h1><div class="grid">${groups.map((g,i)=>`<div class="g" style="border-color:${['#2563eb','#16a34a','#f59e0b','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d','#ea580c','#4f46e5'][i%10]}"><h2>Groupe ${i+1} (${g.length})</h2>${sortPlayersForDisplay(g).map(p=>`<div class="p"><span class="dot" style="background:${['#16a34a','#2563eb','#f59e0b','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d','#ea580c','#4f46e5'][levelIndex(p.level)%10]}"></span>${esc(p.name)}${p.goalkeeper?' 🧤':''}</div>`).join('')}</div>`).join('')}</div><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close()}
function shareGroups(){if(!currentGroups)return;const title=els.distName.value.trim()||'Répartition';const text=`${noEmoji(title)}
${exportText(currentGroups)}`;if(navigator.share){navigator.share({title,text}).catch(()=>{})}else{navigator.clipboard?.writeText(text);toast('Répartition copiée : colle-la dans WhatsApp ou tes notes.')}}
function playerLine(p,clickAttr=''){const l=level(p.level);return `<button type="button" class="manual-player ${manualSelectedIds.has(p.id)?'selected':''}" ${clickAttr} draggable="true" data-drag-player="${p.id}"><span class="level-dot" style="background:${l?.color||LEVEL_COLORS[0]}" title="${esc(l?.name||'Niveau')}"></span><span>${esc(p.name)}</span>${p.goalkeeper?' <span class="keeper" title="Peut jouer gardien">🧤</span>':''}${state.postes?.enabled?`${p.defender?' 🛡️':''}${p.attacker?' ⚽':''}${p.winger?' ↔️':''}`:''}</button>`}
function manualWarnings(){const bad=[];for(const g of currentGroups||[])for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)if(state.rules.some(r=>groupKeyPair(Number(r[0]),Number(r[1]))===groupKeyPair(g[i].id,g[j].id)))bad.push(`${g[i].name} + ${g[j].name}`);return bad}
function renderManual(){const allAssigned=new Set(currentGroups.flat().map(p=>p.id));let remaining=manualPool.filter(p=>!allAssigned.has(p.id));const bad=applyRestrictions?manualWarnings():[];remaining=[...remaining].sort((a,b)=>manualSort==='level'?((Number(level(b.level)?.weight)||0)-(Number(level(a.level)?.weight)||0)||a.name.localeCompare(b.name,'fr',{sensitivity:'base'})):a.name.localeCompare(b.name,'fr',{sensitivity:'base'}));const sel=manualSelectedIds.size;els.result.innerHTML=`<div class="card manual-editor"><div class="subhead"><h2 id="resultTitle" tabindex="-1">Répartition manuelle <span class="count">${allAssigned.size}/${allAssigned.size+remaining.length} placés</span></h2></div>${takeProblem()}${bad.length?`<div class="warning">🚫 Joueurs à séparer dans le même groupe : ${bad.map(esc).join(' • ')}</div>`:''}${restrictionsToggle()}<div class="group-targets"><p class="small"><b>${sel?`${sel} sélectionné${sel>1?'s':''}`:'Touche des joueurs à placer'}</b>${sel?' : touche le groupe où les mettre.':', puis le groupe où les mettre.'}</p><div class="target-row">${currentGroups.map((g,i)=>`<button type="button" class="target-btn" style="--group-color:${GROUP_COLORS[i%GROUP_COLORS.length]}" data-add-to="${i}" ${sel?'':'disabled'}>Groupe ${i+1} <b>${g.length}</b></button>`).join('')}</div></div><div class="manual-layout"><div class="manual-groups">${currentGroups.map((g,i)=>`<div class="manual-group" style="--group-color:${GROUP_COLORS[i%GROUP_COLORS.length]}" data-drop-group="${i}"><h3><span class="group-dot"></span>Groupe ${i+1} <span class="muted">(${g.length})</span></h3><div class="manual-list">${g.map(p=>playerLine(p,`data-manual-remove="${p.id}" aria-label="${esc(p.name)} : remettre dans les joueurs à placer"`)).join('')||'<div class="small muted">Aucun joueur.</div>'}</div></div>`).join('')}</div><div class="manual-pool"><div class="pool-head"><h3>Joueurs à placer <span class="count">(${remaining.length})</span></h3><label class="sort-label">Trier <select id="manualSort"><option value="name" ${manualSort==='name'?'selected':''}>par nom</option><option value="level" ${manualSort==='level'?'selected':''}>par niveau</option></select></label></div><div class="manual-list">${remaining.map(p=>playerLine(p,`data-manual-player="${p.id}" aria-pressed="${manualSelectedIds.has(p.id)}"`)).join('')||'<div class="small muted">Tous les joueurs sont placés.</div>'}</div></div></div><div class="actions"><button type="button" id="btnSaveCurrent" class="primary" ${remaining.length?'disabled':''}>${remaining.length?`💾 Enregistrer (encore ${remaining.length} à placer)`:'💾 Enregistrer'}</button>${remaining.length?'<button type="button" id="btnAutoComplete">➡️ Compléter le reste…</button>':'<button type="button" id="btnCleanResult">📺 Affichage match</button><button type="button" id="btnOpenShare">📤 Partager…</button>'}<button type="button" id="btnResetManual">↺ Tout vider</button></div></div>`;bindManualEvents();saveDraft()}
let manualSelectedIds=new Set();
function bindManualEvents(){
  $('#manualSort')?.addEventListener('change',e=>{manualSort=e.target.value;renderManual()});
  $$('#result [data-add-to]').forEach(b=>b.addEventListener('click',()=>{
    if(!manualSelectedIds.size)return;
    const gi=Number(b.dataset.addTo), ids=new Set(manualSelectedIds), selected=manualPool.filter(p=>ids.has(p.id));
    currentGroups.forEach(g=>{for(let i=g.length-1;i>=0;i--)if(ids.has(g[i].id))g.splice(i,1)});
    currentGroups[gi].push(...selected); manualSelectedIds.clear(); renderManual();
  }));
  $$('#result [data-manual-player]').forEach(b=>b.addEventListener('click',()=>{

    const id=Number(b.dataset.manualPlayer);
    if(manualSelectedIds.has(id)) manualSelectedIds.delete(id); else manualSelectedIds.add(id);
    renderManual();
  }));
  let draggedPlayerId=null;
  $$('#result [data-drag-player]').forEach(el=>{
    el.addEventListener('dragstart',e=>{draggedPlayerId=Number(el.dataset.dragPlayer);try{e.dataTransfer.setData('text/plain',String(draggedPlayerId));e.dataTransfer.effectAllowed='move'}catch(_){}});
    el.addEventListener('dragend',()=>{draggedPlayerId=null;$$('#result [data-drop-group]').forEach(g=>g.classList.remove('drop-target'))});
  });
  $$('#result [data-drop-group]').forEach(el=>{
    el.addEventListener('dragover',e=>{e.preventDefault();el.classList.add('drop-target')});
    el.addEventListener('dragleave',()=>el.classList.remove('drop-target'));
    el.addEventListener('drop',e=>{e.preventDefault();el.classList.remove('drop-target');const id=Number(e.dataTransfer?.getData('text/plain')||draggedPlayerId);if(!id)return;const target=Number(el.dataset.dropGroup);let p=null;currentGroups.forEach(g=>{const i=g.findIndex(x=>x.id===id);if(i>=0)p=g.splice(i,1)[0]});if(!p)p=manualPool.find(x=>x.id===id);if(!p)return;currentGroups[target].push(p);manualSelectedIds.delete(id);renderManual()});
  });
  $$('#result [data-manual-remove]').forEach(b=>b.addEventListener('click',()=>{const id=Number(b.dataset.manualRemove);const before=snapshot();let name='';currentGroups.forEach(g=>{const ix=g.findIndex(x=>x.id===id);if(ix>=0)name=g.splice(ix,1)[0].name});manualSelectedIds.delete(id);renderManual();offerUndo(before,`${name} remis dans les joueurs à placer.`)}));
  const reset=$('#btnResetManual');if(reset)reset.addEventListener('click',()=>{const before=snapshot();currentGroups=Array.from({length:currentGroups.length},()=>[]);manualPool.forEach(p=>p.locked=false);manualSelectedIds.clear();renderManual();offerUndo(before,'Groupes vidés.')});const ac=$('#btnAutoComplete');if(ac)ac.addEventListener('click',autoCompleteCurrent);
  bindResultCommon();
}
function movePlayerTo(id,gi){
 const p=currentGroups.flat().find(x=>x.id===Number(id)); if(!p)return;
 const current=currentGroups.findIndex(g=>g.some(x=>x.id===p.id));
 if(gi===current||gi<0||gi>=currentGroups.length)return;
 const before=snapshot();
 currentGroups.forEach(g=>{const i=g.findIndex(x=>x.id===p.id);if(i>=0)g.splice(i,1)});
 currentGroups[gi].push(p); renderResult(); offerUndo(before,`${p.name} → Groupe ${gi+1}.`);
}


function openAutoCompleteChoice(){
  const d=$('#autoCompleteDialog');
  if(d){d.showModal();return;}
  const choice=prompt('Compléter automatiquement :\n1 = Groupes de niveau\n2 = Groupes homogènes','2');
  if(choice==='1')completeManual('level'); else if(choice==='2')completeManual('balanced');
}
function smartTargets(groups,total,n){const base=Math.floor(total/n);let extra=total%n;const t=groups.map(()=>base);[...groups.keys()].sort((a,b)=>groups[b].length-groups[a].length).forEach(i=>{if(extra>0&&groups[i].length>base){t[i]=base+1;extra--}});[...groups.keys()].forEach(i=>{if(extra>0&&t[i]===base){t[i]++;extra--}});return t}
function fillByLevel(groups,targets,remaining){
  const ordered=[...remaining].sort((a,b)=>{const wa=Number(level(a.level)?.weight)||0,wb=Number(level(b.level)?.weight)||0;return wb-wa||a.name.localeCompare(b.name,'fr',{sensitivity:'base'})});
  for(let gi=0;gi<groups.length;gi++){
    while(groups[gi].length<targets[gi]&&ordered.length){
      const idx=ordered.findIndex(p=>!violates(groups[gi],p));
      if(idx<0)return false;
      groups[gi].push(ordered.splice(idx,1)[0]);
    }
  }
  return true;
}
function unplacedPlayers(){
  const pool=(els.distType.value==='manual'&&manualPool.length)?manualPool:currentPool;
  const placed=new Set((currentGroups||[]).flat().map(p=>p.id));
  return pool.filter(p=>!placed.has(p.id));
}
function resultAlerts(){
  let h='';
  const miss=unplacedPlayers();
  if(miss.length)h+=`<div class="warning">⚠️ <b>${miss.length} joueur${miss.length>1?'s':''} non placé${miss.length>1?'s':''}</b> : ${miss.map(p=>esc(p.name)).join(', ')}<div class="actions"><button type="button" id="btnPlaceMissing">➡️ Placer ${miss.length>1?'les joueurs':'le joueur'}</button></div></div>`;
  const bad=applyRestrictions?manualWarnings():[];
  if(bad.length)h+=`<div class="warning">🚫 Règle de séparation non respectée : ${bad.map(esc).join(' • ')}</div>`;
  return h;
}
function completeManual(mode){
 const n=currentGroups.length;
 const pool=(els.distType.value==='manual'&&manualPool.length)?manualPool:currentPool;
 const assignedIds=new Set(currentGroups.flat().map(x=>x.id));
 const remaining=pool.filter(p=>!assignedIds.has(p.id));
 if(!remaining.length){renderResult();return;}
 const before=snapshot();
 const targets=smartTargets(currentGroups,pool.length,n);
 lastRetry=()=>completeManual(mode);
 if(currentGroups.some((g,i)=>g.length>targets[i])){showProblem('Un groupe a déjà plus de joueurs que les autres ne pourront en recevoir. Retire un joueur de ce groupe ou ajoute un groupe.',pool);return;}
 if(mode==='level'){
   const next=currentGroups.map(g=>[...g]);
   if(!fillByLevel(next,targets,remaining)){showProblem('Impossible de compléter sans mettre ensemble deux joueurs à séparer.',pool);return;}
   currentGroups=next;
 }else{
   const temp=generateBalancedGroups(remaining,n,{reserved:targets.map((t,i)=>t-currentGroups[i].length),base:currentGroups});
   if(!temp){showProblem('Impossible de compléter sans mettre ensemble deux joueurs à séparer (vérifie aussi les joueurs déjà placés).',pool);return;}
   currentGroups=temp;
 }
 manualSelectedIds.clear();
 renderResult();
 offerUndo(before,'Joueurs placés automatiquement.');
}
function autoCompleteCurrent(){
 if(els.distType.value==='manual'){openAutoCompleteChoice();return;}
 const n=currentGroups.length, pool=currentPool.length?currentPool:manualPool, assignedIds=new Set(currentGroups.flat().map(x=>x.id)), all=[...currentGroups.flat(),...pool.filter(p=>!assignedIds.has(p.id))];
 const targets=targetGroupSizes(all.length,n);
 const lockedGroups=currentGroups.map(g=>g.filter(p=>p.locked));
 if(lockedGroups.some((g,i)=>g.length>targets[i])){showProblem('Un groupe contient trop de joueurs verrouillés 🔒.',all);return}
 const remaining=all.filter(p=>!currentGroups.some(g=>g.some(x=>x.id===p.id&&x.locked)));
 const result=lockedGroups.map(g=>[...g]);
 for(const p of remaining){
   const candidates=[];
   for(let gi=0;gi<n;gi++){
     if(result[gi].length>=targets[gi]||violates(result[gi],p))continue;
     const g=result[gi];
     const score=scoreGroup(g), same=g.filter(x=>x.level===p.level).length;
     const k=g.filter(x=>x.goalkeeper).length;
     const pos=(state.postes?.defender&&p.defender?g.filter(x=>x.defender).length:0)+(state.postes?.attacker&&p.attacker?g.filter(x=>x.attacker).length:0)+(state.postes?.winger&&p.winger?g.filter(x=>x.winger).length:0);
     candidates.push({gi,cost:score*18+same*10+k*(p.goalkeeper?100:5)+pos*25+Math.random()*3});
   }
   if(!candidates.length){showProblem('Impossible de compléter sans mettre ensemble deux joueurs à séparer.',all);return}
   candidates.sort((a,b)=>a.cost-b.cost); result[candidates[0].gi].push(p);
 }
 result.forEach(g=>g.forEach(p=>{if(!p.locked)p.locked=false}));
 currentGroups=result; renderResult();
}
function toggleLock(id){const p=currentGroups?.flat().find(x=>x.id===Number(id));if(!p)return;p.locked=!p.locked;renderResult();toast(p.locked?`${p.name} verrouillé 🔒 : il reste dans son groupe si tu régénères.`:`${p.name} déverrouillé.`)}
function removePlayerFromCurrent(id){const pid=Number(id);const before=snapshot();let removed=null;currentGroups.forEach(g=>{const i=g.findIndex(x=>x.id===pid);if(i>=0)removed=g.splice(i,1)[0]});if(!removed)return;removed.locked=false;renderResult();offerUndo(before,`${removed.name} retiré des groupes.`)}
function renderCleanResult(){
  if(!currentGroups)return;
  const title=els.distName.value.trim()||'Répartition';
  els.result.innerHTML=`<div class="card clean-result"><div class="clean-head"><div><h2 id="resultTitle" tabindex="-1">📺 ${esc(title)}</h2><div class="small muted">Affichage match</div></div><button type="button" id="btnExitClean">✏️ Modifier</button></div><div class="group-grid">${groupMarkup(currentGroups,false)}</div><div class="actions"><button type="button" id="btnOpenShare">📤 Partager…</button></div></div>`;
  $('#btnExitClean').addEventListener('click',renderResult);
  $('#btnOpenShare').addEventListener('click',()=>$('#shareSheet').showModal());
}

async function copyGroupsText(){if(!currentGroups)return;const title=els.distName.value.trim()||'Répartition';const text=`${noEmoji(title)}\n${exportText(currentGroups)}`;try{await navigator.clipboard.writeText(text);toast('Répartition copiée : colle-la dans WhatsApp ou tes notes.')}catch(e){alert(text)}}
function renderResult(){if(!currentGroups)return;if(els.distType.value==='manual'){renderManual();return}
const warning=els.distType.value==='level'?levelGoalkeeperWarnings(currentGroups):'';
const total=currentGroups.reduce((s,g)=>s+g.length,0);
els.result.innerHTML=`<div class="card result-card"><div class="subhead"><h2 id="resultTitle" tabindex="-1">Les groupes <span class="count">${total} joueur${total>1?'s':''}</span></h2></div>${takeProblem()}${warning}${resultAlerts()}${restrictionsToggle()}${balanceLine()}<p class="small muted hint">Touche un joueur pour le déplacer, le verrouiller 🔒 ou le retirer.</p><div class="group-grid${dealNext?' deal':''}">${groupMarkup(currentGroups,true)}</div><div class="actions result-actions"><button type="button" id="btnSaveCurrent" class="primary">💾 Enregistrer</button><button type="button" id="btnCleanResult">📺 Affichage match</button><button type="button" id="btnOpenShare">📤 Partager…</button><button type="button" id="btnRegenerate">🔄 Régénérer</button></div></div>`;
dealNext=false;
bindResultCommon();
$('#btnRegenerate').addEventListener('click',generate);$('#btnPlaceMissing')?.addEventListener('click',()=>completeManual(els.distType.value==='level'?'level':'balanced'));
$$('#result [data-player-sheet]').forEach(b=>b.addEventListener('click',()=>openPlayerSheet(b.dataset.playerSheet)));
saveDraft();
}

function generate(){
 const players=selectedPlayers(),n=Number(els.groupCount.value),type=els.distType.value; manualSelectedIds.clear();
 lastRetry=generate;
 if(!players.length){currentGroups=null;updateCollapse();els.result.innerHTML='<div class="empty error" role="alert">Coche au moins un joueur présent.</div>';return}
 if(n>players.length){currentGroups=null;updateCollapse();els.result.innerHTML=`<div class="empty error" role="alert">Il y a ${players.length} présent${players.length>1?'s':''} pour ${n} groupes : il faut au moins un joueur par groupe. Baisse le nombre de groupes.</div>`;return}
 const before=snapshot();
 currentPool=[...players];
 const canRegenerate=type!=='manual'&&Array.isArray(currentGroups)&&currentGroups.length===n&&currentGroups.flat().some(p=>players.some(x=>x.id===p.id&&p.locked));
 if(canRegenerate){const prev=currentGroups;regenerateKeepingLocks(players,n,type);if(currentGroups!==prev)offerUndo(before,'Nouvelle répartition (joueurs 🔒 gardés).');return;}
 players.forEach(p=>{p.locked=false});
 const next=generateGroups(players,n,type);
 if(!next){showProblem('Impossible de respecter toutes les règles « jamais ensemble » avec ce nombre de groupes.',players);return}
 currentGroups=next;
 dealNext=true;
 renderResult();
 if(before.groups&&type!=='manual')offerUndo(before,'Nouvelle répartition.');
}

function regenerateKeepingLocks(players,n,type){
 if(type==='manual'){renderManual();return;}
 const lockedByGroup=currentGroups.map(g=>g.filter(p=>p.locked&&players.some(x=>x.id===p.id)));
 const lockedIds=new Set(lockedByGroup.flat().map(p=>p.id));
 const unlocked=players.filter(p=>!lockedIds.has(p.id));
 const targets=smartTargets(lockedByGroup,players.length,n);
 if(lockedByGroup.some((g,i)=>g.length>targets[i])){showProblem('Un groupe contient trop de joueurs verrouillés 🔒 pour garder des groupes de même taille. Déverrouille un joueur ou ajoute un groupe.',players);return;}
 let result=null;
 if(type==='level'){const next=lockedByGroup.map(g=>[...g]);if(fillByLevel(next,targets,unlocked))result=next;}
 else result=generateBalancedGroups(unlocked,n,{reserved:targets.map((t,i)=>t-lockedByGroup[i].length),base:lockedByGroup});
 if(!result){showProblem('Impossible de régénérer sans mettre ensemble deux joueurs à séparer (en tenant compte des joueurs verrouillés 🔒).',players);return;}
 currentGroups=result; dealNext=true; renderResult();
}
function saveCurrent(){
 const miss=unplacedPlayers(),d=$('#saveDialog');
 const box=$('#saveMissing');box.hidden=!miss.length;box.textContent=miss.length?`⚠️ ${miss.length} joueur${miss.length>1?'s':''} non placé${miss.length>1?'s':''} : ${miss.map(p=>p.name).join(', ')}. Ils ne seront pas dans la répartition.`:'';
 els.distName.placeholder=`Répartition du ${new Date().toLocaleDateString('fr-FR')}`;
 const old=historyEditingId!=null?state.history.find(h=>h.id===historyEditingId):null;
 $('#btnSaveCopy').hidden=!old;$('#saveReplaceNote').hidden=!old;
 $('#saveReplaceNote').textContent=old?`Cette répartition vient de « ${old.name} ». Tu peux la remplacer ou en garder une copie.`:'';
 $('#btnSaveConfirm').textContent=old?'Remplacer l’original':'Enregistrer';
 d.showModal();
}
function doSave(replace){
 const name=els.distName.value.trim()||`Répartition du ${new Date().toLocaleDateString('fr-FR')}`;
 const entry={name,type:els.distType.value,groups:currentGroups.map(g=>g.map(p=>({...p})))};
 const old=replace&&historyEditingId!=null?state.history.find(h=>h.id===historyEditingId):null;
 if(old)Object.assign(old,entry,{updated:new Date().toISOString()});
 else{const id=Date.now()*1000+Math.floor(Math.random()*1000);state.history.unshift({id,created:new Date().toISOString(),...entry});historyEditingId=id}
 draftSaved=true; save();renderHistory();saveDraft();$('#saveDialog').close();
 toast(`« ${name} » enregistrée ✓ (Historique)`);
}

function renderHistory(){els.historyList.innerHTML=state.history.length?state.history.map(h=>`<div class="history"><b>${esc(h.name)}</b><div class="small muted">${new Date(h.created).toLocaleString('fr-FR')} • ${h.groups.length} groupes • ${h.type==='level'?'Niveau':h.type==='balanced'?'Homogènes':'Manuelle'}</div><div class="history-actions"><button type="button" data-view-history="${h.id}">Voir</button><button type="button" data-edit-history="${h.id}">✏️ Reprendre</button><button type="button" data-delete-history="${h.id}">Supprimer</button></div></div>`).join(''):'<div class="empty">Aucune répartition enregistrée.</div>'}
function viewHistory(id,clean){const h=state.history.find(x=>x.id===Number(id));if(!h)return;historyEditingId=h.id;const byId=new Map(state.players.map(p=>[p.id,p]));currentGroups=h.groups.map(g=>g.map(x=>({...byId.get(x.id)||x,locked:!!x.locked})));currentPool=currentGroups.flat().map(p=>byId.get(p.id)||p);els.distType.value=h.type;els.groupCount.value=String(h.groups.length);els.distName.value=h.name;showPage('create');renderCreate();setTimeout(()=>{currentGroups=h.groups.map(g=>g.map(x=>({...byId.get(x.id)||x,locked:!!x.locked})));currentPool=currentGroups.flat();const ids=new Set(currentPool.map(p=>p.id));$$('#attendance input[type=checkbox]').forEach(c=>c.checked=ids.has(Number(c.dataset.id)));absentIds=new Set(state.players.filter(p=>!ids.has(p.id)).map(p=>p.id));manualPool=[...currentPool];attCat=null;attendanceOpen=false;draftSaved=true;renderCreate();clean?renderCleanResult():renderResult();},0)}
function addPlayer(){editingId=null;els.dialogTitle.textContent='Ajouter un joueur';$('#btnDeletePlayer').hidden=true;els.playerName.value='';$('#playerCategory').value='';fillCategoryOptions();els.playerGoalkeeper.checked=false;els.playerDefender.checked=false;els.playerAttacker.checked=false;els.playerWinger.checked=false;renderLevelSelect(els.playerLevel,state.levels[0]?.id);els.playerPostesBox.hidden=!state.postes.enabled;els.dialog.showModal();setTimeout(()=>els.playerName.focus(),50)}
function editPlayer(id){const p=state.players.find(x=>x.id===Number(id));if(!p)return;editingId=p.id;els.dialogTitle.textContent='Modifier le joueur';$('#btnDeletePlayer').hidden=false;els.playerName.value=p.name;$('#playerCategory').value=p.category||'';fillCategoryOptions();els.playerGoalkeeper.checked=!!p.goalkeeper;els.playerDefender.checked=!!p.defender;els.playerAttacker.checked=!!p.attacker;els.playerWinger.checked=!!p.winger;renderLevelSelect(els.playerLevel,p.level);els.playerPostesBox.hidden=!state.postes.enabled;els.dialog.showModal()}
function bind(){
 els.nav.forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='home'){showPage('home')}else if(state){showPage(b.dataset.page)}}));
 if(els.btnHome)els.btnHome.addEventListener('click',()=>showPage('home'));
 if(els.btnAddFolder)els.btnAddFolder.addEventListener('click',addFolder);
 if(els.folderList)els.folderList.addEventListener('click',e=>{if(window.GFSync?.folderClick(e))return;const d=e.target.closest('[data-delete-folder]');if(d){e.stopPropagation();deleteFolder(d.dataset.deleteFolder);return}const c=e.target.closest('[data-open-folder]');if(c)openFolder(c.dataset.openFolder)});
 els.applyRestrictions?.addEventListener('change',e=>{applyRestrictions=e.target.checked;});
 els.btnAddPlayer.addEventListener('click',addPlayer);els.postesEnabled?.addEventListener('change',()=>{state.postes.enabled=els.postesEnabled.checked;save();renderSettings();});els.postesDefender?.addEventListener('change',()=>{state.postes.defender=els.postesDefender.checked;save();});els.postesAttacker?.addEventListener('change',()=>{state.postes.attacker=els.postesAttacker.checked;save();});els.postesWinger?.addEventListener('change',()=>{state.postes.winger=els.postesWinger.checked;save();});els.btnImportPlayers?.addEventListener('click',()=>els.playerImportFile?.click());els.playerImportFile?.addEventListener('change',e=>{const f=e.target.files?.[0];if(f)importPlayersFile(f);e.target.value=''});els.btnExportPlayers?.addEventListener('click',exportPlayersCSV);els.btnCancelDialog.addEventListener('click',()=>els.dialog.close());
 els.form.addEventListener('submit',e=>{e.preventDefault();const name=els.playerName.value.trim();if(!name)return;if(editingId!=null){const p=state.players.find(x=>x.id===editingId);if(!p){els.dialog.close();alert('Ce joueur a été supprimé par un autre coach.');renderPlayers();return}p.name=name;p.category=normCat($('#playerCategory').value);p.level=Number(els.playerLevel.value);p.goalkeeper=els.playerGoalkeeper.checked;p.defender=els.playerDefender.checked;p.attacker=els.playerAttacker.checked;p.winger=els.playerWinger.checked}else state.players.push({id:Date.now()*1000+Math.floor(Math.random()*1000),name,category:normCat($('#playerCategory').value),level:Number(els.playerLevel.value),goalkeeper:els.playerGoalkeeper.checked,defender:els.playerDefender.checked,attacker:els.playerAttacker.checked,winger:els.playerWinger.checked});save();renderPlayers();renderCreate();renderSettings();els.dialog.close()});
 els.playerList.addEventListener('click',e=>{const b=e.target.closest('[data-edit]');if(b)editPlayer(b.dataset.edit)}); els.playerSearch?.addEventListener('input',renderPlayers);
 els.attendance.addEventListener('change',e=>{const c=e.target.closest('input[data-id]');if(c){const id=Number(c.dataset.id);c.checked?absentIds.delete(id):absentIds.add(id)}updateAttendanceCount()});els.btnAll.addEventListener('click',()=>{visibleAttendance().forEach(p=>absentIds.delete(p.id));renderAttendance()});els.btnNone.addEventListener('click',()=>{visibleAttendance().forEach(p=>absentIds.add(p.id));renderAttendance()});els.btnGenerate.addEventListener('click',()=>{historyEditingId=null;draftSaved=false;generate();if(currentGroups){attendanceOpen=false;updateCollapse();revealResult()}else els.result.scrollIntoView({behavior:'smooth',block:'start'})});
 els.btnAddLevel.addEventListener('click',()=>{const name=els.newLevelName.value.trim();if(!name){alert('Indique un nom de niveau.');return}const id=Date.now(); const used=new Set(state.levels.map(l=>l.color)); const color=LEVEL_COLORS.find(c=>!used.has(c)); if(!color){alert('La palette des niveaux est limitée à 10 couleurs. Supprime ou réutilise un niveau avant d’en ajouter un autre.');return;} state.levels.push({id,name,emoji:els.newLevelEmoji.value.trim()||'⚪',color,weight:1});autoWeightLevels();save();els.newLevelName.value='';els.newLevelEmoji.value='';renderSettings();renderPlayers();renderCreate()});
 els.levelsSettings.addEventListener('change',e=>{const id=Number(e.target.dataset.levelName);const l=state.levels.find(x=>x.id===id);if(!l)return;l.name=e.target.value.trim()||l.name;autoWeightLevels();save();renderPlayers();renderCreate();renderSettings()});
 els.levelsSettings.addEventListener('click',e=>{const up=e.target.closest('[data-level-up]'),down=e.target.closest('[data-level-down]');if(up||down){const id=Number((up||down).dataset[up?'levelUp':'levelDown']);const i=state.levels.findIndex(x=>x.id===id),j=i+(up?-1:1);if(i>=0&&j>=0&&j<state.levels.length){[state.levels[i],state.levels[j]]=[state.levels[j],state.levels[i]];autoWeightLevels();save();renderSettings();renderPlayers();renderCreate();}return}const b=e.target.closest('[data-delete-level]');if(!b)return;const id=Number(b.dataset.deleteLevel);if(state.levels.length<=1){alert('Il faut conserver au moins un niveau.');return}if(state.players.some(p=>p.level===id)){alert('Ce niveau est encore utilisé par un joueur. Change d’abord leur niveau.');return}state.levels=state.levels.filter(l=>l.id!==id);save();renderSettings();renderCreate();renderPlayers()});
 els.btnAddRule.addEventListener('click',()=>{const a=Number(els.ruleA.value),b=Number(els.ruleB.value);if(!a||!b||a===b){alert('Choisis deux joueurs différents.');return}if(state.rules.some(r=>(Number(r[0])===a&&Number(r[1])===b)||(Number(r[0])===b&&Number(r[1])===a))){alert('Cette règle existe déjà.');return}state.rules.push([a,b]);save();renderSettings()});
 els.rulesList.addEventListener('click',e=>{const b=e.target.closest('[data-delete-rule]');if(!b)return;state.rules.splice(Number(b.dataset.deleteRule),1);save();renderSettings()});
 const acModeLevel=$('#btnAutoCompleteLevel'),acModeBalanced=$('#btnAutoCompleteBalanced'),acModeCancel=$('#btnAutoCompleteCancel'); if(acModeLevel)acModeLevel.addEventListener('click',()=>{$('#autoCompleteDialog').close();completeManual('level')}); if(acModeBalanced)acModeBalanced.addEventListener('click',()=>{$('#autoCompleteDialog').close();completeManual('balanced')}); if(acModeCancel)acModeCancel.addEventListener('click',()=>$('#autoCompleteDialog').close());
 els.historyList.addEventListener('click',e=>{const v=e.target.closest('[data-view-history]'),m=e.target.closest('[data-edit-history]'),d=e.target.closest('[data-delete-history]');if(v)viewHistory(v.dataset.viewHistory,true);if(m)viewHistory(m.dataset.editHistory,false);if(d&&confirm('Supprimer cette répartition ?')){state.history=state.history.filter(h=>h.id!==Number(d.dataset.deleteHistory));save();renderHistory()}});
}
function parsePastedNames(text){
  return String(text||'').split(/[\n\r;,]+/).map(x=>x
    .replace(/\(.*?\)/g,' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200d]/gu,' ')
    .replace(/^\s*\d+\s*[.)\-:]?\s*/,'')
    .replace(/^[\s\-–—•*·▪►>]+/,'')
    .trim()).filter(Boolean);
}
function matchPasted(tokens){
  const matched=new Set(),unknown=[],ambiguous=[];
  const key=t=>' '+normTxt(t).replace(/[^a-z0-9]+/g,' ').trim()+' ';
  tokens.forEach(tok=>{
    const nt=normTxt(tok),kt=key(tok);
    let c=state.players.filter(p=>normTxt(p.name)===nt);
    if(!c.length){
      const inc=state.players.filter(p=>kt.includes(key(p.name)));
      const max=Math.max(0,...inc.map(p=>key(p.name).length));
      c=inc.filter(p=>max>2&&key(p.name).length===max);
    }
    if(!c.length)c=state.players.filter(p=>nameMatches(p.name,tok));
    if(c.length===1)matched.add(c[0].id);
    else if(c.length>1)ambiguous.push({tok,names:c.map(p=>p.name),players:c});
    else if(!isHeaderLine(tok))unknown.push(tok);
  });
  return {matched,unknown,ambiguous};
}
function applyPaste(text){
  const r=matchPasted(parsePastedNames(text)),box=$('#pasteReport');
  let html='';
  if(r.matched.size){
    state.players.forEach(p=>r.matched.has(p.id)?absentIds.delete(p.id):absentIds.add(p.id));
    attLv=null;attCat=null;const as=$('#attendanceSearch');if(as)as.value='';renderAttendance();
    html+=`✅ <b>${r.matched.size} joueur${r.matched.size>1?'s':''} sélectionné${r.matched.size>1?'s':''}</b> sur ${state.players.length}.`;
  }else html+='⚠️ <b>Aucun joueur reconnu</b> : la sélection n’a pas changé.';
  if(r.unknown.length)html+=`<br>❓ Non reconnus : ${r.unknown.map(esc).join(', ')}`;
  r.ambiguous.forEach(a=>html+=`<br>⚠️ « ${esc(a.tok)} » : lequel ? ${a.players.map(p=>`<button type="button" class="pick" data-pick="${p.id}">${esc(p.name)}</button>`).join(' ')}`);
  if(r.unknown.length)html+='<br><span class="muted">Ajoute les non reconnus dans « Mes joueurs » ou précise le nom, puis recolle la liste.</span>';
  box.innerHTML=html+' <button type="button" data-close>OK</button>';box.hidden=false;
}
function bindV24(){
 $('#attendanceCats')?.addEventListener('click',e=>{const b=e.target.closest('[data-cat]');if(!b)return;attCat=b.dataset.cat===''?null:b.dataset.cat;renderAttendance()});
 const pd=$('#pasteDialog');
 $('#btnPasteList')?.addEventListener('click',()=>{$('#pasteText').value='';pd.showModal()});
 $('#btnPasteCancel')?.addEventListener('click',()=>pd.close());
 $('#btnPasteClipboard')?.addEventListener('click',async()=>{try{$('#pasteText').value=await navigator.clipboard.readText()}catch(_){alert('Collage automatique indisponible : colle le texte à la main dans la zone.')}});
 $('#pasteForm')?.addEventListener('submit',e=>{e.preventDefault();const t=$('#pasteText').value;pd.close();applyPaste(t)});
 $('#pasteReport')?.addEventListener('click',e=>{if(e.target.closest('[data-close]'))e.currentTarget.hidden=true;const pk=e.target.closest('[data-pick]');if(pk){absentIds.delete(Number(pk.dataset.pick));pk.disabled=true;pk.textContent='✓ '+pk.textContent;renderAttendance()}});
 $('#playerLevels')?.addEventListener('click',e=>{const b=e.target.closest('[data-lv]');if(!b)return;playerLv=b.dataset.lv===''?null:Number(b.dataset.lv);renderPlayers()});
 $('#attendanceLevels')?.addEventListener('click',e=>{const b=e.target.closest('[data-lv]');if(!b)return;attLv=b.dataset.lv===''?null:Number(b.dataset.lv);renderAttendance()});
 $('#attendanceSearch')?.addEventListener('input',renderAttendance);
 $('#btnDeletePlayer')?.addEventListener('click',()=>{
   const p=state.players.find(x=>x.id===editingId);if(!p)return;
   const nb=state.rules.filter(r=>Number(r[0])===p.id||Number(r[1])===p.id).length;
   if(!confirm(`Supprimer « ${p.name} » ?`+(nb?`\n\n${nb} règle(s) « jamais ensemble » liée(s) à ce joueur seront supprimée(s).`:'')+'\n\nLes répartitions déjà enregistrées ne sont pas modifiées.'))return;
   state.players=state.players.filter(x=>x.id!==p.id);
   state.rules=state.rules.filter(r=>Number(r[0])!==p.id&&Number(r[1])!==p.id);
   absentIds.delete(p.id);
   save();renderPlayers();renderCreate();renderSettings();els.dialog.close();
 });
 $('#btnBackup')?.addEventListener('click',()=>{
   const data={app:'groupes-foot',schema:1,exported:new Date().toISOString(),root:{folders:root.folders}};
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
   a.download=`groupes-foot-sauvegarde-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 });
 $('#btnRestore')?.addEventListener('click',()=>$('#backupFile').click());
 $('#btnSendDevice')?.addEventListener('click',()=>window.GFSync?.sendFile());
 $('#btnMergeFile')?.addEventListener('click',()=>$('#mergeFile').click());
 $('#mergeFile')?.addEventListener('change',e=>{
   const f=e.target.files?.[0];e.target.value='';if(!f)return;
   const r=new FileReader();
   r.onload=()=>{let lines;try{lines=window.GFSync.mergeFile(JSON.parse(r.result))}catch(err){alert('Fichier invalide : choisis un fichier exporté par Groupes Foot.');return}
     if(currentFolderId&&!root.folders.some(x=>x.id===currentFolderId)){currentFolderId=null;state=null}
     renderHome();alert('Fusion terminée :\n\n'+(lines.join('\n')||'rien à fusionner'))};
   r.onerror=()=>alert('Impossible de lire ce fichier.');r.readAsText(f,'UTF-8');
 });
 $('#backupFile')?.addEventListener('change',e=>{
   const f=e.target.files?.[0];e.target.value='';if(!f)return;
   const r=new FileReader();
   r.onload=()=>{
     try{
       const obj=JSON.parse(r.result),folders=obj?.root?.folders;
       if(obj?.app!=='groupes-foot'||!Array.isArray(folders)||!folders.length)throw new Error('format');
       if(!confirm(`Restaurer ${folders.length} groupe${folders.length>1?'s':''} ? Les données actuelles de cet appareil seront remplacées.`))return;
       root={folders:folders.map(x=>({id:Number(x.id)||Date.now(),name:x.name||'Groupe',data:normalizeFolderData(x.data),...(x.remote?{remote:x.remote}:{})})),currentFolderId:null};
       currentFolderId=null;state=null;currentGroups=null;persistRoot();window.GFSync?.onRestore();renderHome();showPage('home');alert('Sauvegarde restaurée.');
     }catch(err){alert('Fichier de sauvegarde invalide.')}
   };
   r.onerror=()=>alert('Impossible de lire ce fichier.');r.readAsText(f,'UTF-8');
 });
 try{navigator.storage?.persist?.()}catch(_){}
}
function applyCurrentFromRoot(fid){
  if(fid!==currentFolderId)return;
  const f=root.folders.find(x=>x.id===fid); if(!f){currentFolderId=null;state=null;showPage('home');return}
  state=f.data;
  const busy=[...document.querySelectorAll('dialog')].some(d=>d.open);
  if(busy){pendingRefresh=true;return}
  const active=document.querySelector('.page.active')?.id;
  renderPlayers();renderSettings();renderHistory();if(active!=='page-create')renderCreate();else renderAttendance();
}
let pendingRefresh=false;
document.addEventListener('close',()=>{if(pendingRefresh&&state){pendingRefresh=false;applyCurrentFromRoot(currentFolderId)}},true);
window.GFApp={
  get root(){return root}, get currentFolderId(){return currentFolderId},
  normalize:normalizeFolderData, persist:persistRoot,
  replaced(fid){applyCurrentFromRoot(fid);window.GFApp.renderHomeIfVisible()},
  renderHomeIfVisible(){if(document.getElementById('page-home')?.classList.contains('active'))renderHome()},
  addFolder(name,data,remote,forcedId){const id=forcedId||Date.now()*1000+Math.floor(Math.random()*1000);root.folders.push({id,name,data,...(remote?{remote}:{})});persistRoot();return id}
};

/* ===== V30 : page Créer pensée pour le terrain ===== */
let dealNext=false, attendanceOpen=true, lastRetry=null, problemMsg=null, draftSaved=false, sheetPlayerId=null;
const DRAFT_KEY='groupes-foot-draft-v1';
const TYPE_HELP={level:'Les plus forts ensemble : groupe 1 = meilleur niveau, puis décroissant.',balanced:'Chaque groupe a le même niveau moyen, gardiens répartis.',manual:'Tu places toi-même les joueurs ; l’appli peut compléter le reste.'};
function renderSetup(){
  const t=els.distType.value;
  $$('#typeSeg [data-type]').forEach(b=>{const on=b.dataset.type===t;b.classList.toggle('active',on);b.setAttribute('aria-checked',String(on))});
  const h=$('#typeHelp');if(h)h.textContent=TYPE_HELP[t]||'';
  const max=els.groupCount.options.length?Number(els.groupCount.options[els.groupCount.options.length-1].value):2;
  const n=Number(els.groupCount.value)||2;const o=$('#groupCountOut');if(o)o.textContent=String(n);
  const mi=$('#btnCountMinus'),pl=$('#btnCountPlus');if(mi)mi.disabled=n<=2;if(pl)pl.disabled=n>=max;
  updateGenerateLabel();
}
function updateGenerateLabel(){
  const b=els.btnGenerate;if(!b||!state)return;
  const n=selectedPlayers().length,k=Number(els.groupCount.value)||Number(els.groupCount.options[0]?.value)||2,c=validCat(attCat);
  const scope=c==null?'':` (${c==='__none__'?'sans catégorie':c})`;
  b.disabled=!n;
  if(!state.players.length){b.textContent='Ajoute d’abord des joueurs';return}
  if(!n){b.textContent='Coche les présents pour générer';return}
  b.innerHTML=`${currentGroups?'Régénérer':'Générer'} <span class="gen-meta">· ${n} présent${n>1?'s':''}${esc(scope)} · ${k} groupes</span>`;
}
function updateCollapse(){
  const card=$('#attendanceCard');if(!card)return;
  const collapsed=!!currentGroups&&!attendanceOpen;
  card.classList.toggle('collapsed',collapsed);
  $('#attendanceBody').hidden=collapsed;card.querySelector('.generate-bar').hidden=collapsed;
  $('#btnEditAttendance').hidden=!collapsed;$('#btnPasteList').hidden=collapsed;
  const lb=$('#btnLastSession');if(lb)lb.hidden=collapsed||!state?.history.length;
  updateGenerateLabel();
}
function revealResult(){requestAnimationFrame(()=>{const t=$('#resultTitle')||els.result;t.scrollIntoView({behavior:'smooth',block:'start'});try{t.focus({preventScroll:true})}catch(_){}})}
/* --- annuler --- */
function snapshot(){return {groups:currentGroups?currentGroups.map(g=>g.map(p=>({p,locked:!!p.locked}))):null,manualPool:[...manualPool],currentPool:[...currentPool]}}
function restoreSnapshot(s){currentGroups=s.groups?s.groups.map(g=>g.map(x=>{x.p.locked=x.locked;return x.p})):null;manualPool=s.manualPool;currentPool=s.currentPool;manualSelectedIds.clear();if(currentGroups)renderResult();else{els.result.innerHTML='';attendanceOpen=true;renderCreate()}saveDraft()}
let toastTimer=null;
function toast(text,undo){const t=$('#toast');if(!t)return;$('#toastText').textContent=text;const u=$('#toastUndo');u.hidden=!undo;u.onclick=()=>{t.hidden=true;undo&&undo()};t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},undo?7000:3500)}
function offerUndo(before,text){toast(text,()=>{restoreSnapshot(before);toast('Annulé.')})}
/* --- problèmes de règles --- */
function rulesAmong(players){const ids=new Set(players.map(p=>p.id));return state.rules.filter(r=>ids.has(Number(r[0]))&&ids.has(Number(r[1]))).map(r=>[state.players.find(p=>p.id===Number(r[0])),state.players.find(p=>p.id===Number(r[1]))]).filter(x=>x[0]&&x[1])}
function showProblem(msg,pool){
  const pairs=applyRestrictions?rulesAmong(pool||[]):[];const n=Number(els.groupCount.value)||0;
  problemMsg=`<div class="warning problem" role="alert"><b>${esc(msg)}</b>${pairs.length?`<br><span class="small">Joueurs à séparer parmi les présents : ${pairs.map(([a,b])=>`${esc(a.name)} + ${esc(b.name)}`).join(' • ')}</span>`:''}<div class="actions">${pairs.length?'<button type="button" data-fix="norules">Ignorer les règles cette fois</button>':''}${n<10&&n<(pool||[]).length?'<button type="button" data-fix="addgroup">Ajouter un groupe</button>':''}</div></div>`;
  if(currentGroups)renderResult();else{els.result.innerHTML=`<div class="card">${takeProblem()}</div>`}
  revealResult();
}
function takeProblem(){const h=problemMsg||'';problemMsg=null;return h}
function presentRuleCount(){const pool=(els.distType.value==='manual'&&manualPool.length)?manualPool:currentPool;return rulesAmong(pool).length}
function restrictionsToggle(){const n=presentRuleCount();if(!n)return '';return `<label class="inline-check restriction-toggle"><input id="applyRestrictionsResult" type="checkbox" ${applyRestrictions?'checked':''}> <span>Séparer les joueurs incompatibles <span class="muted">(${n} règle${n>1?'s':''})</span></span></label>`}
function bindResultCommon(){
  $('#applyRestrictionsResult')?.addEventListener('change',e=>{applyRestrictions=e.target.checked;renderResult();toast(applyRestrictions?'Règles de séparation appliquées : régénère pour en tenir compte.':'Règles ignorées : régénère pour en tenir compte.')});
  $('#btnSaveCurrent')?.addEventListener('click',saveCurrent);
  $('#btnCleanResult')?.addEventListener('click',()=>{renderCleanResult();revealResult()});
  $('#btnOpenShare')?.addEventListener('click',()=>$('#shareSheet').showModal());
}
/* --- fiche joueur (déplacer / verrouiller / retirer) --- */
function openPlayerSheet(id){
  const p=currentGroups?.flat().find(x=>x.id===Number(id));if(!p)return;sheetPlayerId=p.id;
  const cur=currentGroups.findIndex(g=>g.some(x=>x.id===p.id));
  $('#sheetTitle').textContent=p.name;
  $('#sheetGroups').innerHTML=currentGroups.map((g,i)=>`<button type="button" class="target-btn" style="--group-color:${GROUP_COLORS[i%GROUP_COLORS.length]}" data-sheet-to="${i}" ${i===cur?'disabled aria-current="true"':''}>Groupe ${i+1} <b>${g.length}</b>${i===cur?' <span class="small">(actuel)</span>':''}</button>`).join('');
  $('#sheetLock').textContent=p.locked?'🔓 Déverrouiller':'🔒 Verrouiller dans ce groupe';
  $('#playerSheet').showModal();
}
/* --- brouillon (rien ne se perd si l'appli se ferme) --- */
function readDrafts(){try{return JSON.parse(localStorage.getItem(DRAFT_KEY)||'{}')||{}}catch(_){return {}}}
function saveDraft(){
  if(!currentFolderId||!state)return;
  const all=readDrafts();
  all[currentFolderId]={absent:[...absentIds],type:els.distType.value,count:Number(els.groupCount.value)||null,attCat,
    groups:currentGroups?currentGroups.map(g=>g.map(p=>({id:p.id,locked:!!p.locked}))):null,
    manualPool:manualPool.map(p=>p.id),pool:currentPool.map(p=>p.id),historyEditingId,name:els.distName.value,saved:draftSaved,updated:Date.now()};
  try{localStorage.setItem(DRAFT_KEY,JSON.stringify(all))}catch(_){}
}
function clearDraftGroups(){currentGroups=null;manualPool=[];currentPool=[];historyEditingId=null;draftSaved=false;els.result.innerHTML='';attendanceOpen=true;renderCreate();saveDraft()}
function restoreDraft(){
  const d=readDrafts()[currentFolderId];const note=$('#draftNote');if(note)note.hidden=true;
  if(!d||!state)return;
  const byId=new Map(state.players.map(p=>[p.id,p]));
  absentIds=new Set((d.absent||[]).filter(id=>byId.has(id)));
  if(d.type&&['level','balanced','manual'].includes(d.type))els.distType.value=d.type;
  if(d.attCat!==undefined)attCat=d.attCat;
  fillGroupCount();if(d.count&&[...els.groupCount.options].some(o=>Number(o.value)===d.count))els.groupCount.value=String(d.count);
  els.distName.value=d.name||'';draftSaved=!!d.saved;
  historyEditingId=d.historyEditingId!=null&&state.history.some(h=>h.id===d.historyEditingId)?d.historyEditingId:null;
  if(Array.isArray(d.groups)&&d.groups.length){
    currentGroups=d.groups.map(g=>g.map(x=>{const p=byId.get(x.id);if(p)p.locked=!!x.locked;return p}).filter(Boolean));
    currentPool=(d.pool||[]).map(id=>byId.get(id)).filter(Boolean);
    manualPool=(d.manualPool||[]).map(id=>byId.get(id)).filter(Boolean);
    attendanceOpen=false;
    if(note&&!draftSaved){const when=new Date(d.updated||Date.now());note.innerHTML=`📝 Répartition non enregistrée retrouvée (${when.toLocaleDateString('fr-FR')} ${when.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}). <button type="button" id="btnDropDraft">Effacer</button>`;note.hidden=false}
  }
}
function bindV30(){
  $('#typeSeg')?.addEventListener('click',e=>{const b=e.target.closest('[data-type]');if(!b)return;els.distType.value=b.dataset.type;renderSetup();saveDraft()});
  const step=d=>{const opts=[...els.groupCount.options].map(o=>Number(o.value));const n=(Number(els.groupCount.value)||2)+d;if(opts.includes(n)){els.groupCount.value=String(n);renderSetup();saveDraft()}};
  $('#btnCountMinus')?.addEventListener('click',()=>step(-1));$('#btnCountPlus')?.addEventListener('click',()=>step(1));
  els.attendance.addEventListener('click',e=>{if(e.target.closest('[data-goto-players]'))showPage('players')});
  $('#btnEditAttendance')?.addEventListener('click',()=>{attendanceOpen=true;updateCollapse();updateAttendanceCount();$('#attendanceCard').scrollIntoView({behavior:'smooth',block:'start'})});
  $('#btnLastSession')?.addEventListener('click',()=>{const h=state.history[0];if(!h)return;const ids=new Set(h.groups.flat().map(x=>x.id));absentIds=new Set(state.players.filter(p=>!ids.has(p.id)).map(p=>p.id));attCat=null;renderAttendance();toast(`Présents repris de « ${h.name} ».`)});
  $('#draftNote')?.addEventListener('click',e=>{if(e.target.closest('#btnDropDraft')){$('#draftNote').hidden=true;const before=snapshot();clearDraftGroups();offerUndo(before,'Répartition effacée.')}});
  els.result.addEventListener('click',e=>{const f=e.target.closest('[data-fix]');if(!f)return;if(f.dataset.fix==='norules'){applyRestrictions=false;toast('Règles de séparation ignorées pour cette répartition.')}else{const opts=[...els.groupCount.options].map(o=>Number(o.value));const n=Number(els.groupCount.value)+1;if(opts.includes(n))els.groupCount.value=String(n);renderSetup()}(lastRetry||generate)();});
  $('#sheetGroups')?.addEventListener('click',e=>{const b=e.target.closest('[data-sheet-to]');if(!b||b.disabled)return;$('#playerSheet').close();movePlayerTo(sheetPlayerId,Number(b.dataset.sheetTo))});
  $('#sheetLock')?.addEventListener('click',()=>{$('#playerSheet').close();toggleLock(sheetPlayerId)});
  $('#sheetRemove')?.addEventListener('click',()=>{$('#playerSheet').close();removePlayerFromCurrent(sheetPlayerId)});
  const sh=$('#shareSheet'),close=fn=>()=>{sh.close();fn()};
  $('#btnShareGroups')?.addEventListener('click',close(shareGroups));$('#btnCopyGroups')?.addEventListener('click',close(copyGroupsText));$('#btnExportPNG')?.addEventListener('click',close(exportGroupsPNG));$('#btnPrintGroups')?.addEventListener('click',close(printGroups));
  $('#saveForm')?.addEventListener('submit',e=>{e.preventDefault();doSave(true)});
  $('#btnSaveCopy')?.addEventListener('click',()=>doSave(false));$('#btnSaveCancel')?.addEventListener('click',()=>$('#saveDialog').close());
  document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));
  window.addEventListener('pagehide',saveDraft);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveDraft()});
}
function isHeaderLine(tok){const t=normTxt(tok);return /:\s*$/.test(tok)||/\b(presents?|presence|liste|entrainement|entrainements|seance|match|convoques?|convocation|absents?|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|aujourd'?hui|equipe|groupe)\b/.test(t)}
function init(){bind();bindV24();bindV30();if(currentFolderId&&state)restoreDraft();window.GFSync?.init();if(currentFolderId&&state){renderPlayers();renderCreate();renderSettings();renderHistory();if(currentGroups){renderResult();showPage('create')}else showPage('players')}else{showPage('home')}}
init();
})();
