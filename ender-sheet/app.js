(function(){
"use strict";
var G = GOB, KEY = "ender-sheet-v1", PKEY = "ender-palette-1", VKEY = "ender-view", CKEY = "ender-calm";
var ABN = {}; G.AB.forEach(function(a){ ABN[a[0]] = a; });
var SKN = {}; G.SK.forEach(function(s){ SKN[s[0]] = s; });

/* ---------------- helpers ---------------- */
function $(s){ return document.querySelector(s); }
function esc(v){ return String(v==null?"":v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
function num(v){ v = parseFloat(String(v).replace(",",".").replace("−","-")); return isFinite(v) ? v : 0; }
function sg(n){ return n>=0 ? "+"+n : "−"+(-n); }
function rnd(n){ return 1 + Math.floor(Math.random()*n); }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function getPath(o,p){ return p.split(".").reduce(function(a,k){ return a==null?undefined:a[k]; }, o); }
function setPath(o,p,v){ var ks=p.split("."), last=ks.pop(); var t=ks.reduce(function(a,k){ if(a[k]==null) a[k]={}; return a[k]; }, o); t[last]=v; }
function nl(t){ return esc(t).replace(/\n/g,"<br>"); }

/* ---------------- state ---------------- */
var S;
function load(){
  var raw = null; try { raw = localStorage.getItem(KEY); } catch(e){}
  if (raw){ try { S = normalize(JSON.parse(raw)); return; } catch(e){} }
  S = clone(G.SEED); addLv4(S);
}
function normalize(o){
  var b = clone(G.SEED);
  Object.keys(b).forEach(function(k){ if (o[k] === undefined) o[k] = b[k]; });
  ["abil","coins","look","prof","death","turn","secret","fac","wand","owl"].forEach(function(k){ if (!o[k] || typeof o[k]!=="object") o[k]={}; Object.keys(b[k]).forEach(function(j){ if (o[k][j] === undefined) o[k][j] = b[k][j]; }); });
  if (!Array.isArray(o.slotsUsed)) o.slotsUsed = [0,0,0,0,0,0,0,0,0];
  while (o.slotsUsed.length < 9) o.slotsUsed.push(0);
  if (!Array.isArray(o.favors)) o.favors = [];
  if (!Array.isArray(o.fac.items)) o.fac.items = [];
  if (!Array.isArray(o.res)) o.res = [];
  if ((o.v||1) < 2 && num(o.wiz) <= 3){ /* переход на 4-й уровень: +600 мастерского опыта */
    o.level = 4; o.wiz = 4; o.xp = Math.max(num(o.xp), 2700);
    if (!/Телекинетик/.test(o.feat||"")) o.feat = (o.feat ? o.feat+", " : "")+"Телекинетик";
    o.abil.int = Math.max(num(o.abil.int), 18);
    o.hpMax = num(o.hpMax) + 6; o.hp = Math.min(num(o.hp) + 6, o.hpMax);
    addLv4(o);
  }
  if ((o.v||1) < 3 && !num(o.coins.gp)) o.coins.gp = 772; /* золото на 27.12.2026 */
  o.v = b.v;
  return o;
}
function addLv4(o){
  var have = (o.spells||[]).map(function(x){ return x.name; });
  G.LV4.spells.forEach(function(x){ if (have.indexOf(x.name) < 0) o.spells.push(clone(x)); });
  if (!Array.isArray(o.feats)) o.feats = [];
  if (!o.feats.some(function(f){ return f.name===G.LV4.feat.name; })) o.feats.push(clone(G.LV4.feat));
}
var saveT = null;
function save(){
  clearTimeout(saveT);
  saveT = setTimeout(function(){
    try { localStorage.setItem(KEY, JSON.stringify(S)); status("Сохранено"); } catch(e){ status("Не сохраняется!"); }
  }, 250);
}
function status(t){ var el=$("#status"); if(!el) return; el.textContent=t; el.classList.add("on"); clearTimeout(status.t); status.t=setTimeout(function(){ el.classList.remove("on"); }, 1400); }

/* ---------------- rules ---------------- */
function wizL(){ return Math.max(1, Math.min(20, num(S.wiz) || num(S.level) || 1)); }
function lvl(){ return wizL(); }
function PB(){ return Math.ceil(lvl()/4) + 1; }
function abilVal(k){ return num(S.abil[k]); }
function M(k){ return Math.floor((abilVal(k) - 10)/2); }
function hpMax(){ return Math.max(1, num(S.hpMax)); }
function jat(){ return 0; }
function saveB(k){ return M(k) + (S.saveProf[k] ? PB() : 0); }
function skP(k){ return num(S.skills[k]); }
function skillB(k){ return M(SKN[k][2]) + skP(k)*PB(); }
function checkB(k){ return M(k); }
function passive(){ return 10 + skillB("prc"); }
function initB(){ return M("dex") + num(S.initBonus); }
function acBase(){ return S.mageArmor ? 13 + M("dex") : num(S.ac); }
function acVal(){ return acBase() + (S.shieldOn ? 5 : 0); }
function acNoteNow(){ return (S.mageArmor ? "Доспехи мага: 13 + Лов" : S.acNote) + (S.shieldOn ? " · Щит +5" : ""); }
/* чары */
function spAb(s){ return (s && s.abil) || S.castAbil; }
function sDC(s){ return 8 + PB() + M(spAb(s)); }
function sAtk(s){ return PB() + M(spAb(s)); }
function slotArr(){ return G.SLOTS[wizL()] || []; }
function slotMax(L){ return slotArr()[L-1] || 0; }
function slotLeft(L){ return Math.max(0, slotMax(L) - num(S.slotsUsed[L-1])); }
function slotsAny(){ var n=0; for (var L=1; L<=slotArr().length; L++) n+=slotLeft(L); return n; }
function isBook(s){ return s && s.lvl>0 && !s.feat && !s.scroll; }
function canCast(s){ return !s.lvl || s.feat || s.scroll || s.prep; }
function prepMax(){ return Math.max(1, M("int") + wizL()); }
function prepCount(){ return S.spells.filter(function(s){ return isBook(s) && s.prep; }).length; }
function bookCount(){ return S.spells.filter(isBook).length; }
function bookMax(){ return 6 + 2*(wizL()-1); }
function cantripMax(){ return G.CANTRIPS[wizL()] || 0; }
function cantripCount(){ return S.spells.filter(function(s){ return !s.lvl && !s.feat && !s.bonus; }).length; }
function cantripMul(){ var l=lvl(); return l>=17?4:l>=11?3:l>=5?2:1; }
function arecMax(){ return Math.ceil(wizL()/2); }
function freeLeft(s){ return s && s.feat && !s.freeUsed ? 1 : 0; }
/* Пробуждённая книга: виды урона заклинаний того же круга */
function typesOf(s){ return s.types && s.types.length ? s.types : (s.type && s.dice && /attack|save|auto/.test(s.kind||"") && !s.pool ? [s.type] : []); }
function paletteAt(L){
  var out=[]; S.spells.forEach(function(s){ if (isBook(s) && s.lvl===L) typesOf(s).forEach(function(t){ if (out.indexOf(t)<0) out.push(t); }); });
  return out;
}
function resOn(r){ return !r.minLvl || lvl()>=num(r.minLvl); }
function resLabel(r){ return r.name; }
function resDtype(r){ return r.dtype; }
function healDice(r){ var h=String(r.heal||""); return /^pb:/.test(h) ? PB()+"d"+h.split(":")[1] : h; }

function resMax(r){ var m=String(r.max).trim(); return m==="lvl"?lvl():m==="pb"?PB():Math.max(0,num(m)); }
function resLeft(r){ return Math.max(0, resMax(r) - num(r.used)); }
function resVal(x){ return x==="lvl"?lvl():x==="pb"?PB():num(x); }
function resByKey(k){ return S.res.filter(function(r){ return r.key===k; })[0]; }
function hdTotal(){ return lvl(); }
function atkHit(a){ return M(a.abil) + (a.prof?PB():0) + num(a.bonus); }
function atkDmgMod(a){ return a.addMod ? M(a.abil) : 0; }
function dmgStr(dice, m){ return dice + (m ? (m>0?"+":"−")+Math.abs(m) : ""); }
var RESETN = {turn:"за ход", short:"кор. отдых", long:"долг. отдых", none:"не восстанавливается"};
/* палочка волшебных стрел */
function wandLeft(){ return S.wand.gone ? 0 : Math.max(0, Math.min(7, num(S.wand.left))); }

/* ---------------- dice ---------------- */
function parseDice(s){
  s = String(s||"").replace(/\s/g,"").replace(/[кk]/gi,"d").replace(/−/g,"-");
  var re = /([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/gi, m, terms=[], flat=0;
  while ((m = re.exec(s))){
    if (m[3]) terms.push({n:(+m[2]||1), d:+m[3], neg:m[1]==="-"});
    else if (m[5]) flat += (m[4]==="-"?-1:1) * (+m[5]);
  }
  return {terms:terms, flat:flat};
}
function rollTerms(terms, crit){
  return terms.map(function(t){ var n=t.n*(crit?2:1), r=[]; for (var i=0;i<n;i++) r.push(rnd(t.d)); return {d:t.d, r:r, neg:t.neg, sum:r.reduce(function(a,b){return a+b;},0)*(t.neg?-1:1)}; });
}
function diceRu(s){ return String(s).replace(/d/g,"к"); }

/* ---------------- shell ---------------- */
var TABS = [["fight","Бой"],["sheet","Лист"],["magic","Чары"],["bag","Дела"],["faction","Фракция"],["soul","Душа"],["owl","Флафи"]];
var view = "fight"; try { view = localStorage.getItem(VKEY) || "fight"; } catch(e){}
if (!TABS.some(function(t){ return t[0]===view; })) view = "fight";
var EDIT = false;
var EDIT_ONLY = ["coin","qty","del","add","fame","pf","dt","fitem","var-add","var-del"];

document.getElementById("shell").innerHTML =
  '<header class="top"><div class="top-in">'+
    '<button type="button" class="ava" data-act="mirror" aria-label="Портрет"><img src="img/face.webp" alt=""></button>'+
    '<div class="who"><b id="h-name"></b><small id="h-sub"></small></div>'+
    '<div class="vitals" id="vitals"></div>'+
    '<div class="tools"><span id="status" class="status" role="status" aria-live="polite"></span>'+
      '<button type="button" class="btn edit-btn" data-act="edit" id="b-edit" aria-pressed="false">✎ Правка</button>'+
      '<button type="button" class="btn icon" data-act="menu" aria-label="Меню">☰</button></div>'+
  '</div>'+
  '<nav class="tabs" role="tablist">'+TABS.map(function(t){ return '<button type="button" role="tab" data-tab="'+t[0]+'">'+t[1]+'</button>'; }).join("")+'</nav></header>'+
  '<main id="view" class="wrap"></main>'+
  '<div id="rs" class="rs" hidden><div class="rs-back" data-act="rs-close"></div><div class="rs-card" role="dialog" aria-modal="true" aria-label="Бросок"><button type="button" class="x" data-act="rs-close" aria-label="Закрыть">×</button><div id="rs-body"></div></div></div>'+
  '<div id="modal" class="modal" hidden><div class="m-back" data-act="m-close"></div><div class="m-card" role="dialog" aria-modal="true"><button type="button" class="x" data-act="m-close" aria-label="Закрыть">×</button><div id="m-body"></div></div></div>'+
  '<div id="mirror" class="mirror" hidden data-act="mirror-close"></div>'+
  '<div id="cast" class="cast" hidden data-act="cast-close" role="dialog" aria-modal="true" aria-label="Заклинание"></div>'+
  '<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>'+
  '<input type="file" id="imp" accept=".json,application/json" hidden>';

(function embers(){ var h='<div class="spores" aria-hidden="true">'; for (var i=0;i<18;i++) h+='<i style="left:'+(Math.random()*100).toFixed(1)+'%;top:'+(Math.random()*100).toFixed(1)+'%;animation-delay:'+(Math.random()*9).toFixed(1)+'s;animation-duration:'+(9+Math.random()*9).toFixed(1)+'s"></i>'; document.body.insertAdjacentHTML("afterbegin", h+'</div>'); })();

/* ---------------- themes ---------------- */
var PALS = [
  {k:"ink", n:"Тушь", d:"Чёрная тушь, тил и лавандовое свечение", c:["#141219","#1f2a30","#b9a6e6","#5fb3b8"]},
  {k:"parchment", n:"Пергамент", d:"Светлый лист и чернила — для яркого стола", c:["#eee6d6","#fbf6ec","#5b3f8f","#23525a"]},
  {k:"plum", n:"Слива", d:"Слива, серебро и тил — как на портрете", c:["#17111c","#261a2c","#d9cdf2","#4fa3a8"]}
];
var pal = "ink"; try { pal = localStorage.getItem(PKEY) || "ink"; } catch(e){}
function applyPal(k){
  if (!PALS.some(function(p){return p.k===k;})) k="ink";
  pal = k; if (k==="ink") document.documentElement.removeAttribute("data-pal"); else document.documentElement.setAttribute("data-pal",k);
  var p = PALS.filter(function(x){return x.k===k;})[0]; var m=document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", p.c[0]);
  try { localStorage.setItem(PKEY,k); } catch(e){}
}

/* ---------------- small builders ---------------- */
function gear(on){ /* чернильница — ячейка заклинаний */
  return '<svg class="gear ink'+(on?' on':'')+'" viewBox="0 0 48 52" aria-hidden="true">'+
    '<path class="quill" d="M33 2.5c-4.2 2.4-7.4 6.8-9 12.6l-1 3.6 1.9.6 1-3.4c1.6-5.4 4.6-9.4 8.4-11.6z"/>'+
    '<rect class="cork" x="17" y="14" width="14" height="6" rx="1.6"/>'+
    '<path class="glass" d="M18.5 20h11v4.2c5.8 1.6 9.5 6.4 9.5 12.3C39 43.8 32.3 49 24 49S9 43.8 9 36.5c0-5.9 3.7-10.7 9.5-12.3z"/>'+
    '<path class="lvl" d="M11.2 35.5c3.6-1.8 7.6 1.4 12.8 0s9.4-1.8 12.8 0c.4 6.4-5.4 11.2-12.8 11.2s-13.2-4.8-12.8-11.2z"/>'+
    '<path class="shine" d="M14.5 31.5c.8-2.4 2.4-4.2 4.6-5.2"/></svg>';
}
function hands(on){ /* перо — «раз в день» */
  return '<svg class="hands quillmark'+(on?' on':'')+'" viewBox="0 0 24 24" aria-hidden="true"><path class="hl" d="M20.5 2.5C14 4 9.4 8.6 7.4 15.2l-.9 3 1.6.5.9-2.9c.4-1.2.9-2.3 1.5-3.3 2.8.2 5.3-.8 7-3-1.1-.1-2.1-.4-3-.9 2.6-.6 4.6-2.4 6-6.1z"/><path class="ray" d="M5.5 21.5c1.2-.3 2.4-.3 3.6.2M3 18.6l2 .9"/></svg>';
}
function miLeft(){ return num(S.miUsed) ? 0 : 1; }
function berry(state, skill){ /* золотая монета — владение, красный кристалл — экспертиза, медная — мастер на все руки */
  state = +state||0;
  var m = state>1 ? '<i class="pm gem-r" title="Экспертиза"></i>' : state ? '<i class="pm coin-g" title="Владение"></i>' : (skill && jat() ? '<i class="pm coin-c" title="Мастер на все руки"></i>' : '<i class="pm coin-e"></i>');
  return '<span class="gems" aria-hidden="true">'+m+'</span>';
}
function pips(n, used, act, attrs){
  var h=''; for (var i=0;i<n;i++) h+='<button type="button" class="pip'+(i<n-used?' on':'')+'" data-act="'+act+'" data-n="'+i+'" '+(attrs||'')+' aria-label="'+(i<n-used?'доступно':'потрачено')+'"></button>';
  return '<span class="pips">'+h+'</span>';
}
function inp(path, o){
  o = o||{}; var v = getPath(S, path); if (v==null) v="";
  var cls = 'in'+(o.cls?' '+o.cls:'')+(EDIT?'':' locked');
  var ro = EDIT ? '' : ' readonly tabindex="-1"', dis = EDIT ? '' : ' disabled';
  if (o.area) return '<textarea class="'+cls+'" data-p="'+path+'"'+ro+' rows="'+(o.rows||3)+'" placeholder="'+esc(o.ph||"")+'">'+esc(v)+'</textarea>';
  if (o.sel) return '<select class="'+cls+'" data-p="'+path+'"'+dis+'>'+o.sel.map(function(x){ return '<option value="'+esc(x[0])+'"'+(String(v)===String(x[0])?' selected':'')+'>'+esc(x[1])+'</option>'; }).join("")+'</select>';
  if (o.chk) return '<input type="checkbox" class="chk" data-p="'+path+'"'+(v?' checked':'')+dis+'>';
  if (o.num) return '<input class="'+cls+' num" data-p="'+path+'"'+ro+' data-t="num" inputmode="numeric" value="'+esc(v)+'" aria-label="'+esc(o.label||"")+'">';
  return '<input class="'+cls+'" data-p="'+path+'"'+ro+' value="'+esc(v)+'" placeholder="'+esc(o.ph||"")+'" aria-label="'+esc(o.label||o.ph||"")+'">';
}
function txt(path, o){ /* поле: в правке — инпут, в игре — текст */
  if (EDIT) return inp(path, o);
  var v = getPath(S, path); return v===""||v==null ? '<span class="dim">'+esc((o&&o.empty)||"—")+'</span>' : (o&&o.area ? nl(v) : esc(v));
}
function card(cls, title, body, extra){ return '<section class="card '+(cls||'')+'">'+(title?'<h2>'+title+(extra||'')+'</h2>':'')+body+'</section>'; }
function C(key){ return '<span data-c="'+key+'">'+calc(key)+'</span>'; }
function calc(key){
  var p = key.split(":"), a = p[1];
  switch (p[0]){
    case "mod": return sg(M(a));
    case "save": return sg(saveB(a));
    case "skill": return sg(skillB(a));
    case "pb": return sg(PB());
    case "dc": return String(sDC());
    case "satk": return sg(sAtk());
    case "pp": return String(passive());
    case "init": return sg(initB());
    case "ac": return String(acVal());
    case "hpmax": return String(hpMax());
    case "hit": return sg(atkHit(S.attacks[+a]));
    case "dmg": var at=S.attacks[+a]; return diceRu(dmgStr(at.dice, atkDmgMod(at)));
    case "resmax": return String(resMax(S.res[+a]));
    case "slots": return slotArr().map(function(n,i){ return n+"×"+(i+1); }).join(" · ")||"—";
    case "hd": return (hdTotal()-num(S.hdUsed))+"/"+hdTotal()+" к"+S.hdDie;
    case "prep": return prepCount()+" / "+prepMax();
    case "cantr": return cantripCount()+" / "+cantripMax();
    case "book": return bookCount()+" / "+bookMax();
    case "wand": return wandLeft()+"/7";
  }
  return "";
}
function refreshCalc(){ document.querySelectorAll("[data-c]").forEach(function(el){ el.textContent = calc(el.getAttribute("data-c")); }); }

/* ---------------- header ---------------- */
function gearsTop(){
  return slotArr().map(function(n,i){ var L=i+1, left=slotLeft(L), h=''; for (var j=0;j<n;j++) h+=gear(j<left); return '<span class="sg" title="'+L+' круг"><i>'+L+'</i>'+h+'</span>'; }).join("");
}
function renderTop(){
  $("#h-name").textContent = S.name || "Безымянный";
  $("#h-sub").textContent = ["Волшебник "+wizL()+(S.sub?" · "+S.sub:""), S.race].filter(Boolean).join(" · ");
  var mx = hpMax(), hpCls = S.hp<=0 ? " down" : S.hp <= mx/2 ? " low" : "";
  $("#vitals").innerHTML =
    '<button type="button" class="vit hp'+hpCls+'" data-act="hp"><small>Хиты</small><b>'+S.hp+'</b><em>/'+mx+'</em>'+(S.temp>0?'<span class="tmp">+'+S.temp+'</span>':'')+'</button>'+
    '<div class="vit'+(S.shieldOn?' shielded':'')+'"><small>КД</small><b>'+acVal()+'</b></div>'+
    '<button type="button" class="vit bi wandv" data-act="wand-open" aria-label="Палочка волшебных стрел"><small>Палочка</small><b>'+wandLeft()+'</b><em>/7</em></button>'+
    '<button type="button" class="vit ini" data-act="roll-init"><small>Иниц.</small><b>'+sg(initB())+'</b></button>'+
    '<button type="button" class="vit slots" data-act="slot-spend" aria-label="Ячейки заклинаний"><small>Ячейки</small><span>'+gearsTop()+'</span></button>'+
    (S.conc ? '<button type="button" class="vit conc" data-act="conc-drop"><small>Концентрация</small><b>'+esc(S.conc)+'</b></button>' : '');
  document.querySelectorAll(".tabs [data-tab]").forEach(function(b){ var on=b.getAttribute("data-tab")===view; b.classList.toggle("on",on); b.setAttribute("aria-selected",on); });
  var eb=$("#b-edit"); eb.classList.toggle("on",EDIT); eb.setAttribute("aria-pressed",EDIT); eb.textContent = EDIT ? "✓ Готово" : "✎ Правка";
  document.body.classList.toggle("editing", EDIT);
}

/* ---------------- views ---------------- */
function render(){
  if (S.hp > hpMax()) S.hp = hpMax();
  renderTop();
  var h = ({fight:vFight, sheet:vSheet, magic:vMagic, bag:vBag, faction:vFaction, soul:vSoul, owl:vOwl})[view]();
  var v = $("#view"); v.innerHTML = h; v.setAttribute("data-view", view);
  autosize();
}

/* ===== Бой ===== */
function vFight(){
  var hp = S.hp, mx = hpMax(), down = hp<=0;
  var hpCard = card("hpcard", "Хиты",
    '<div class="hpbig'+(down?' down':'')+'"><b>'+hp+'</b><span>/ '+mx+'</span>'+(S.temp>0?'<em>+'+S.temp+' врем.</em>':'')+'</div>'+
    '<div class="hpbar"><i style="width:'+Math.max(0,Math.min(100,hp/mx*100))+'%"></i>'+(S.temp>0?'<u style="width:'+Math.min(100,S.temp/mx*100)+'%"></u>':'')+'</div>'+
    '<div class="row3"><button type="button" class="btn bad" data-act="hp" data-mode="dmg">− Урон</button><button type="button" class="btn good" data-act="hp" data-mode="heal">+ Лечение</button><button type="button" class="btn" data-act="hp" data-mode="temp">Врем.</button></div>'+
    (down ? '<div class="death"><div><span class="lab">Успехи</span>'+deathPips("s")+'</div><div><span class="lab">Провалы</span>'+deathPips("f")+'</div><button type="button" class="btn gold" data-act="roll-death">Спасбросок от смерти</button></div>' : '')+
    '<div class="hd"><span>Кости хитов</span><b>'+C("hd")+'</b><button type="button" class="btn small" data-act="hd-roll"'+(num(S.hdUsed)>=hdTotal()?' disabled':'')+'>Потратить</button></div>');

  var stats = '<div class="statline">'+
    stat("КД", C("ac"), acNoteNow(), S.shieldOn?"shielded":"")+
    '<button type="button" class="st tap" data-act="roll-init"><small>Инициатива</small><b>'+C("init")+'</b></button>'+
    stat("Скорость", S.speed+'<i> фт</i>')+
    stat("Мастерство", C("pb"))+
    stat("Пасс. вним.", C("pp"))+'</div>';

  var turn = card("turn", "Мой ход",
    '<div class="econ">'+[["a","Действие"],["b","Бонусное"],["r","Реакция"],["m","Движение"]].map(function(x){ return '<button type="button" class="eco'+(S.turn[x[0]]?' used':'')+'" data-act="eco" data-k="'+x[0]+'">'+x[1]+'</button>'; }).join("")+'</div>'+
    '<button type="button" class="btn gold wide" data-act="new-turn">↻ Новый ход</button>'+
    '<p class="hint">Новый ход снимает отметки действий и «Щит».</p>');

  var book = card("book-c", "Книга и палочка", bookBody());

  var weap = S.attacks.length ? card("atk", "Оружие", S.attacks.map(function(a,i){
    return '<div class="arow"><div class="an"><b>'+esc(a.name)+'</b><small>'+esc(a.range||"")+'</small></div>'+
      '<button type="button" class="pill hit" data-act="atk" data-i="'+i+'"><small>Атака</small>'+C("hit:"+i)+'</button>'+
      '<button type="button" class="pill dmg" data-act="dmg" data-i="'+i+'"><small>'+esc(a.type||"урон")+'</small>'+C("dmg:"+i)+'</button></div>';
  }).join("")) : "";

  var sp = card("quick-sp", "Чары", spellHead() + S.spells.map(function(s,i){ return (canCast(s)||s.ritual) ? quickSpell(s,i) : ""; }).join(""), '<button type="button" class="lnk" data-tab="magic">вся книга →</button>');

  var resRows = S.res.map(function(r,i){
    if (!resOn(r) || r.key==="arec" || r.key==="awrit") return "";
    return '<div class="resrow'+(r.heal?' has-heal':'')+'"><div><b>'+esc(r.name)+'</b><small>'+esc(RESETN[r.reset]||"")+(r.note?' · '+esc(r.note):'')+'</small></div>'+pips(resMax(r), num(r.used), "res", 'data-i="'+i+'"')+
      (r.heal?'<button type="button" class="btn small good" data-act="res-heal" data-i="'+i+'"'+(resLeft(r)?'':' disabled')+'>'+esc(r.healLbl||"Намазать")+' · '+diceRu(healDice(r))+'</button>':'')+'</div>';
  }).join("");
  var state = card("res", "Состояние",
    '<div class="resrow"><div><b>Доспехи мага</b><small>'+(S.mageArmor?'КД '+(13+M("dex"))+' · 8 часов, до долгого отдыха':'без доспехов КД '+num(S.ac))+'</small></div><button type="button" class="tgl'+(S.mageArmor?' on':'')+'" data-act="ma-tog" aria-pressed="'+!!S.mageArmor+'">'+(S.mageArmor?'надеты':'нет')+'</button></div>'+
    '<div class="resrow"><div><b>Щит</b><small>реакция · +5 КД до начала твоего хода</small></div><button type="button" class="tgl'+(S.shieldOn?' on':'')+'" data-act="sh-tog" aria-pressed="'+!!S.shieldOn+'">'+(S.shieldOn?'поднят':'нет')+'</button></div>'+
    resRows+
    '<p class="hint resist">✦ Человек · тёмного зрения нет — свет, фамильяр или «Малая иллюзия»</p>'+
    '<div class="resrow"><div><b>Вдохновение</b><small>от Мастера</small></div><button type="button" class="insp'+(S.insp?' on':'')+'" data-act="insp" aria-pressed="'+S.insp+'">★</button></div>'+
    (S.conc ? '<div class="hexon">Концентрация: <b>'+esc(S.conc)+'</b>. <button type="button" class="lnk" data-act="conc-drop">прервать</button></div>' : ''));

  var owl = card("owl-c", esc(S.owl.name||"Сова")+" · фамильяр", owlBody(), '<button type="button" class="lnk" data-tab="owl">страница →</button>');

  var saves = card("saves-q", "Спасброски", '<div class="sgrid">'+G.AB.map(function(a){
    return '<button type="button" class="sv'+(S.saveProf[a[0]]?' prof':'')+'" data-act="save" data-k="'+a[0]+'"><small>'+a[1]+'</small><b>'+C("save:"+a[0])+'</b></button>';
  }).join("")+'</div>');

  var fav = G.SK.filter(function(s){ return skP(s[0])>0; });
  var skills = card("skills-q", "Ходовые навыки", '<div class="qsk">'+fav.map(function(s){
    return '<button type="button" class="qs" data-act="skill" data-k="'+s[0]+'">'+berry(skP(s[0]),1)+'<span>'+s[1]+'</span><b>'+C("skill:"+s[0])+'</b></button>';
  }).join("")+'</div>');

  var tray = card("tray", "Кубы", '<div class="dice">'+[4,6,8,10,12,20,100].map(function(d){ return '<button type="button" class="die" data-act="free" data-d="'+d+'">к'+d+'</button>'; }).join("")+'</div>'+
    '<div class="row2"><button type="button" class="btn" data-act="rest" data-k="short">Короткий отдых</button><button type="button" class="btn" data-act="rest" data-k="long">Долгий отдых</button></div>'+
    '<button type="button" class="lnk" data-act="log">журнал бросков →</button>');

  return stats + '<div class="grid g-fight"><div class="col">'+hpCard+turn+saves+'</div><div class="col">'+book+sp+weap+'</div><div class="col">'+state+owl+skills+tray+'</div></div>';
}
function bookBody(){
  var ar = resByKey("arec"), aw = resByKey("awrit"), arI = S.res.indexOf(ar), awI = S.res.indexOf(aw);
  var w = wandLeft();
  var wpips = ''; for (var j=0;j<7;j++) wpips += '<button type="button" class="pip'+(j<w?' on':'')+'" data-act="wand-pip" data-n="'+j+'" aria-label="'+(j<w?'заряд есть':'заряд потрачен')+'"'+(S.wand.gone?' disabled':'')+'></button>';
  return '<div class="wandtop"><div class="bidie wandie"><b>'+w+'</b><small>зарядов</small></div><div class="wandtx"><b>Палочка волшебных стрел</b><small>'+(S.wand.gone?'рассыпалась в пыль':'7 зарядов · на рассвете +1к6+1')+'</small><span class="pips">'+wpips+'</span></div></div>'+
    '<div class="row3">'+[1,2,3].map(function(n){ return '<button type="button" class="btn'+(n===1?' gold':'')+'" data-act="wand-use" data-n="'+n+'"'+(w>=n?'':' disabled')+'>'+n+' зар. · '+(n+2)+' стр.</button>'; }).join("")+'</div>'+
    '<p class="hint">Действием, 120 фт. Каждый дротик попадает сам: 1к4+1 урона силовым полем, цели — по выбору. Палочка — не заклинание волшебника, Пробуждённая книга её урон не меняет.</p>'+
    (ar ? '<div class="resrow"><div><b>Магическое восстановление</b><small>раз в день · после короткого отдыха · до '+arecMax()+' кр. ячеек</small></div>'+pips(resMax(ar), num(ar.used), "res", 'data-i="'+arI+'"')+'<button type="button" class="btn small gold" data-act="arec"'+(resLeft(ar)?'':' disabled')+'>Вернуть</button></div>' : '')+
    (aw ? '<div class="resrow"><div><b>Ритуал за обычное время</b><small>Пробуждённая книга · долгий отдых</small></div>'+pips(resMax(aw), num(aw.used), "res", 'data-i="'+awI+'"')+'</div>' : '')+
    '<p class="hint">Пробуждённая книга: накладывая заклинание за ячейку, можно сменить вид урона на вид из заклинания того же круга в книге — выбор в окне урона. Палитра 1 круга: '+esc(paletteAt(1).join(", ")||"—")+'.</p>';
}
function owlBody(){
  var O = G.OWL, out = !!S.owl.out, hp = Math.max(0, num(S.owl.hp));
  return '<div class="crowtop"><span class="crow-ic">'+sigil("owl")+'</span><div class="crowhp'+(out&&!hp?' down':'')+'"><b>'+(out?hp:'—')+'</b><span>/ '+O.hp+'</span></div>'+
    '<div class="crowbtn">'+(out ? '<button type="button" class="btn small" data-act="owl-hit">− 1</button><button type="button" class="btn small" data-act="owl-away">На кожу</button>' : '<button type="button" class="btn small gold" data-act="owl-call">Позвать</button>')+'</div></div>'+
    '<p class="hint">'+(out ? 'КД '+O.ac+' · '+esc(O.speed)+' · '+esc(O.senses)+'. '+esc(O.skills)+'.' : esc(S.owl.name||'Сова')+' лежит у Эндера на плече татуировкой. «Позвать» — действием в 30 фт, если она уже призвана ритуалом. Если хиты упали до 0 — нужен новый ритуал «Поиск фамильяра».')+'</p>'+
    (out ? '<details class="sp-d"><summary>что умеет</summary><p>'+esc(O.abil)+'<br>'+O.traits.map(esc).join('<br>')+'<br>Телепатия до 100 фт. Действием — смотреть её глазами и слышать её ушами (сам при этом слеп и глух). Не атакует, но может помогать (действие «Помощь»). Передаёт заклинания с дистанцией «касание» — реакцией, в 100 фт от тебя.</p></details>' : '');
}
function stat(l, v, n, cls){ return '<div class="st'+(cls?' '+cls:'')+'"><small>'+l+'</small><b>'+v+'</b>'+(n?'<em>'+esc(n)+'</em>':'')+'</div>'; }
function deathPips(k){ var h=''; for (var i=0;i<3;i++) h+='<button type="button" class="ds '+k+(i<S.death[k]?' on':'')+'" data-act="death" data-k="'+k+'" data-n="'+i+'" aria-label="'+(k==="s"?"успех":"провал")+'"></button>'; return '<span class="dsr">'+h+'</span>'; }

/* чары */
function spellHead(){
  return '<div class="sphead"><div><small>Сл спасброска</small><b>'+C("dc")+'</b></div><div><small>Атака чарами</small><b>'+C("satk")+'</b></div><div class="lamps"><small>Ячейки</small>'+slotRows()+'</div></div>';
}
function slotRows(){
  return '<div class="slotrows">'+slotArr().map(function(n,i){
    var L=i+1, left=slotLeft(L), h='';
    for (var j=0;j<n;j++) h+='<button type="button" class="lampb" data-act="slot-toggle" data-l="'+L+'" data-n="'+j+'" aria-label="'+L+' круг: '+(j<left?'ячейка доступна':'ячейка потрачена')+'">'+gear(j<left)+'</button>';
    return '<div class="slotrow"><i>'+L+'</i>'+h+'</div>';
  }).join("")+'</div>';
}
function spTags(s){
  var t=[];
  if (s.feat) t.push('<i class="wtag">черта</i>');
  if (s.ritual) t.push('<i class="wtag rit">ритуал</i>');
  if (s.lvl>0 && !s.feat && !s.prep) t.push('<i class="wtag off">не подготовлено</i>');
  return t.join(" ");
}
function quickSpell(s,i){
  var btn, freeB = s.feat ? '<button type="button" class="handsb" data-act="free-tog" data-i="'+i+'" aria-label="раз в день без ячейки: '+(freeLeft(s)?'доступно':'потрачено')+'">'+hands(freeLeft(s))+'</button>' : '';
  var off = s.lvl>0 && !canCast(s) && s.ritual;
  if (off) btn = '<button type="button" class="pill ghost" data-act="sp-cast" data-i="'+i+'"><small>ритуал · +10 мин</small>Ритуал</button>';
  else if (s.kind==="attack") btn = '<button type="button" class="pill hit" data-act="'+(s.lvl>0?'sp-cast':'sp-atk')+'" data-i="'+i+'"><small>Атака</small>'+sg(sAtk(s))+'</button>';
  else if (s.kind==="save") btn = '<button type="button" class="pill dmg" data-act="sp-cast" data-i="'+i+'"><small>Сл '+String(sDC(s))+' · '+(ABN[s.save]?ABN[s.save][1]:"")+'</small>'+(s.dice?diceRu(upDice(s)):'спас')+'</button>';
  else if (s.kind==="auto") btn = '<button type="button" class="pill dmg'+(s.pool?' pool':'')+'" data-act="sp-cast" data-i="'+i+'"><small>'+(s.pool?'запас хитов':esc(s.type||"урон"))+'</small>'+diceRu(upDice(s))+'</button>';
  else if (s.kind==="heal") btn = '<button type="button" class="pill good" data-act="sp-cast" data-i="'+i+'"><small>лечение</small>'+diceRu(dmgStr(upDice(s), s.addMod?M(spAb(s)):0))+'</button>';
  else if (s.lvl>0) btn = '<button type="button" class="pill" data-act="sp-cast" data-i="'+i+'"><small>'+esc(s.time)+'</small>Наложить</button>';
  else btn = '<button type="button" class="pill ghost" data-act="sp-cast" data-i="'+i+'"><small>'+esc(s.time)+'</small>заговор</button>';
  return '<div class="arow sp'+(freeB?' daily':'')+'"><button type="button" class="an an-b" data-act="cast-show" data-i="'+i+'"><b>'+sigil(s.fx)+esc(s.name)+(s.conc?' <i class="kc" title="Концентрация">К</i>':'')+'</b><small>'+(s.scroll?'свиток · одноразово · ':'')+spTags(s)+' '+(s.lvl?s.lvl+' круг':'заговор')+' · '+esc(s.range)+'</small></button>'+freeB+btn+'</div>';
}
function upDice(s, L){ /* урон с учётом круга ячейки */
  if (!s.dice) return "";
  if (!s.lvl && s.cantrip){ var c=parseDice(s.dice).terms[0]; if (c) return (c.n*cantripMul())+"d"+c.d; }
  L = L || s.lvl;
  if (s.lvl>0 && s.upcast){ var extra = L - s.lvl; if (extra>0){ var u=parseDice(s.upcast).terms[0], b=parseDice(s.dice).terms[0]; if (u && b && u.d===b.d) return (b.n+u.n*extra)+"d"+b.d; return s.dice+"+"+(u.n*extra)+"d"+u.d; } }
  return s.dice;
}
function beamsOf(s, L){ var n = num(s.beams)||1; if (s.beamsUp && s.lvl>0) n += Math.max(0,(L||s.lvl)-s.lvl)*num(s.beamsUp); return n; }

/* ===== Лист ===== */
function vSheet(){
  var hero = '<section class="card hero">'+
    '<button type="button" class="portrait" data-act="mirror" aria-label="Портрет"><img class="pimg" src="img/portrait.webp" alt="Портрет Эндера">'+'<span class="scrawl">в Глоссарий →</span></button>'+
    '<div class="hero-tx">'+
      '<div class="nm">'+(EDIT? inp("name",{cls:"big",label:"Имя"}) : '<h1>'+esc(S.name)+'</h1>')+'</div>'+
      '<div class="idgrid">'+
        idf("Раса","race")+idf("Размер","size")+clsF()+idf("Подкласс","sub")+
        idf("Предыстория","bg")+idf("Мировоззрение","align")+idf("Божество","deity")+idf("Опыт","xp",{num:1})+
      '</div>'+
      (EDIT ? inp("quote",{area:1,rows:2,ph:"Фраза-девиз"}) : (S.quote?'<blockquote class="quote">«'+esc(S.quote)+'»</blockquote>':''))+
      (S.appearance && !EDIT ? '<details class="looks"><summary>как он выглядит</summary><p>'+nl(S.appearance)+'</p>'+(S.mirrorLook?'<p class="mirror-l"><b>Когда никто не смотрит.</b> '+nl(S.mirrorLook)+'</p>':'')+'</details>' : '')+
    '</div></section>';

  var abil = '<div class="abil">'+G.AB.map(function(a){
    return '<div class="ab"><small>'+a[2]+'</small>'+
      '<button type="button" class="abm" data-act="check" data-k="'+a[0]+'" aria-label="Проверка: '+a[2]+'">'+C("mod:"+a[0])+'</button>'+
      '<span class="abs">'+(EDIT? inp("abil."+a[0],{num:1,label:a[2]}) : esc(abilVal(a[0])))+'</span></div>';
  }).join("")+'</div>';

  var saves = card("saves", "Спасброски", G.AB.map(function(a){
    return '<div class="lrow"><button type="button" class="mark" data-act="tog-save" data-k="'+a[0]+'"'+(EDIT?'':' tabindex="-1"')+' aria-label="Владение">'+berry(S.saveProf[a[0]]?1:0)+'</button>'+
      '<button type="button" class="lr" data-act="save" data-k="'+a[0]+'"><span>'+a[2]+'</span><b>'+C("save:"+a[0])+'</b></button></div>';
  }).join(""));
  var skills = card("skills", "Навыки", G.SK.map(function(s){
    return '<div class="lrow"><button type="button" class="mark" data-act="tog-skill" data-k="'+s[0]+'"'+(EDIT?'':' tabindex="-1"')+' aria-label="Владение">'+berry(skP(s[0]),1)+'</button>'+
      '<button type="button" class="lr" data-act="skill" data-k="'+s[0]+'"><span>'+s[1]+' <i>'+ABN[s[2]][1]+'</i></span><b>'+C("skill:"+s[0])+'</b></button></div>';
  }).join("") + '<p class="hint">'+(EDIT?'Тапни по монете: пусто → владение → экспертиза.':'Монета — владение, кристалл — экспертиза. Тапни навык — бросок.')+'</p>');

  var core = card("core", "Тело", '<div class="coregrid">'+
    cf("КД без бонусов","ac",{num:1})+cf("Скорость","speed",{num:1})+cf("Макс. хиты","hpMax",{num:1,show:hpMax()})+cf("Кость хитов","hdDie",{num:1,pre:"к"})+cf("Бонус инициативы","initBonus",{num:1})+
    '<div class="cf"><small>Основа колдовства</small>'+(EDIT?inp("castAbil",{sel:G.AB.map(function(a){return [a[0],a[2]];})}):'<b>'+ABN[S.castAbil][2]+'</b>')+'</div>'+
    '</div>'+(EDIT? '<label class="sub">Откуда КД</label>'+inp("acNote")+'<p class="hint">На новом уровне поменяй уровень волшебника (в шапке листа) и «Макс. хиты» (+1к6+2, в среднем +6) — бонус мастерства, ячейки, число подготовленных, заговоров и Магическое восстановление пересчитаются сами.</p>' : '<p class="hint">КД без брони: '+esc(S.acNote)+'. Сейчас — '+acVal()+(S.mageArmor?' (Доспехи мага)':'')+(S.shieldOn?' (Щит)':'')+'.</p>'));

  var feats = card("feats", "Умения и способности", S.feats.map(function(f,i){
    if (EDIT) return '<div class="edrow">'+inp("feats."+i+".name",{ph:"Название"})+inp("feats."+i+".src",{ph:"Источник"})+inp("feats."+i+".desc",{area:1,rows:3,ph:"Описание"})+delBtn("feats",i)+'</div>';
    return '<details class="feat"><summary><b>'+esc(f.name)+'</b><small>'+esc(f.src)+'</small></summary><p>'+nl(f.desc)+'</p></details>';
  }).join("")+(EDIT?addBtn("feats","умение"):''));

  var res = EDIT ? card("res-ed", "Ресурсы", (S.res.length?'':'<p class="hint">Пока пусто.</p>')+S.res.map(function(r,i){
    return '<div class="edrow">'+inp("res."+i+".name",{ph:"Название"})+
      '<div class="ed3"><label>Максимум<br><small>число, lvl или pb</small>'+inp("res."+i+".max",{ph:"1"})+'</label>'+
      '<label>Восстанавливается'+inp("res."+i+".reset",{sel:[["turn","каждый ход"],["short","короткий отдых"],["long","долгий отдых"],["none","не восстанавливается"]]})+'</label>'+
      '<label>С уровня<br><small>пусто — сразу</small>'+inp("res."+i+".minLvl",{num:1,label:"с уровня"})+'</label></div>'+
      inp("res."+i+".note",{ph:"Подсказка"})+delBtn("res",i)+'</div>';
  }).join("")+addBtn("res","ресурс")) : "";

  var profs = card("profs", "Владения и языки", [["armor","Доспехи"],["weapons","Оружие"],["tools","Инструменты"],["langs","Языки"]].map(function(x){
    return '<div class="pf"><small>'+x[1]+'</small><div>'+txt("prof."+x[0],{area:EDIT})+'</div></div>';
  }).join(""));

  var atkEd = EDIT ? card("atk-ed", "Оружие", S.attacks.map(function(a,i){
    return '<div class="edrow">'+inp("attacks."+i+".name",{ph:"Название"})+
      '<div class="ed3"><label>Хар-ка'+inp("attacks."+i+".abil",{sel:G.AB.map(function(x){return [x[0],x[1]];})})+'</label>'+
      '<label>Урон'+inp("attacks."+i+".dice",{ph:"1d6"})+'</label><label>Вид урона'+inp("attacks."+i+".type",{ph:"рубящий"})+'</label></div>'+
      '<div class="ed3"><label>Доп. к атаке'+inp("attacks."+i+".bonus",{num:1})+'</label><label>Дистанция'+inp("attacks."+i+".range",{ph:"5 фт"})+'</label>'+
      '<span class="chks"><label>'+inp("attacks."+i+".prof",{chk:1})+' владение</label><label>'+inp("attacks."+i+".addMod",{chk:1})+' мод. к урону</label></span></div>'+
      '<p class="hint">Итог: атака '+C("hit:"+i)+', урон '+C("dmg:"+i)+'</p>'+delBtn("attacks",i)+'</div>';
  }).join("")+addBtn("attacks","оружие")) : "";

  return hero + abil + '<div class="grid g-sheet"><div class="col">'+saves+core+'</div><div class="col">'+skills+'</div><div class="col">'+feats+profs+'</div></div>'+
    (EDIT ? '<div class="grid g-two">'+'<div class="col">'+atkEd+'</div><div class="col">'+res+'</div></div>' : '');
}
function clsF(){
  if (EDIT) return '<div class="idf"><small>Уровень волшебника</small><div class="lvl2">'+inp("wiz",{num:1,label:"уровень волшебника"})+'</div></div>';
  return '<div class="idf"><small>Класс · уровень '+lvl()+'</small><div>Волшебник '+wizL()+'</div></div>';
}
function idf(l, path, o){ return '<div class="idf"><small>'+l+'</small><div>'+txt(path,o)+'</div></div>'; }
function cf(l, path, o){ return '<div class="cf"><small>'+l+'</small>'+(EDIT?inp(path,o):'<b>'+((o&&o.pre)||"")+esc(o&&o.show!=null?o.show:getPath(S,path))+'</b>')+'</div>'; }
function delBtn(list,i){ return '<button type="button" class="del" data-act="del" data-l="'+list+'" data-i="'+i+'">удалить</button>'; }
function addBtn(list,w){ return '<button type="button" class="btn small add" data-act="add" data-l="'+list+'">+ '+w+'</button>'; }

/* ===== Чары ===== */
function vMagic(){
  var pNeed = prepMax()-prepCount(), cNeed = Math.max(0, cantripMax()-cantripCount()), bNeed = Math.max(0, bookMax()-bookCount());
  var head = card("mag-head", "Магия",
    '<div class="maghead m3"><div><small>Основа</small><b>'+ABN[S.castAbil][2]+'</b></div><div><small>Сл спасброска</small><b>'+C("dc")+'</b></div><div><small>Атака чарами</small><b>'+C("satk")+'</b></div></div>'+
    '<div class="maghead m4"><div class="w"><small>Подготовлено</small><b>'+C("prep")+'</b></div><div><small>Заговоры</small><b>'+C("cantr")+'</b></div><div><small>В книге</small><b>'+C("book")+'</b></div><div><small>Восстановление</small><b>до '+arecMax()+' кр.</b></div></div>'+
    (pNeed>0||cNeed||bNeed ? '<p class="todo">'+[pNeed>0?'Можно подготовить ещё: '+pNeed:'', cNeed?'Не выбрано заговоров: '+cNeed:'', bNeed?'В книгу положено ещё заклинаний за уровни: '+bNeed+' (добавь в «✎ Правке»)':''].filter(Boolean).join(' · ')+'.</p>' : '')+
    (pNeed<0 ? '<p class="warn">Подготовлено больше, чем можно: снимите '+(-pNeed)+'.</p>' : '')+
    '<div class="slotbig">'+slotRows()+'</div>'+
    '<p class="hint">Чернильницы — ячейки волшебника, возвращаются после долгого отдыха; две ячейки 1 круга или одну 2-го можно вернуть Магическим восстановлением после короткого. Подготовка — переключатель «готово» на карточке. Ритуалы из книги накладываются без подготовки и без ячейки (+10 минут). Заклинания черты — раз в день без ячейки (перо), потом за ячейки.</p>'+
    (S.conc?'<div class="hexon">Концентрация: <b>'+esc(S.conc)+'</b> <button type="button" class="lnk" data-act="conc-drop">прервать</button></div>':''));
  var groups = {};
  S.spells.forEach(function(s,i){ var g = s.feat ? "f" : s.lvl; (groups[g]=groups[g]||[]).push(i); });
  var order = Object.keys(groups).filter(function(k){ return k!=="f"; }).sort(function(a,b){return a-b;}); if (groups.f) order.push("f");
  var body = order.map(function(l){
    return '<h3 class="lvlh">'+(l==="f"?'Черта «Подарок фей»':+l===0?'Заговоры':l+' круг')+'</h3><div class="spgrid">'+groups[l].map(function(i){ return spellCard(S.spells[i], i); }).join("")+'</div>';
  }).join("");
  return head + body + (EDIT?addBtn("spells","заклинание"):'');
}
function spellCard(s,i){
  if (EDIT){
    var P="spells."+i+".";
    return '<section class="card spell ed"><div class="edrow">'+inp(P+"name",{ph:"Название"})+inp(P+"en",{ph:"English"})+
      '<div class="ed3"><label>Круг'+inp(P+"lvl",{num:1})+'</label><label>Школа'+inp(P+"school")+'</label><label>Время'+inp(P+"time")+'</label></div>'+
      '<div class="ed3"><label>Дистанция'+inp(P+"range")+'</label><label>Длительность'+inp(P+"dur")+'</label><label>Компоненты'+inp(P+"comp")+'</label></div>'+
      '<div class="ed3"><label>Тип'+inp(P+"kind",{sel:[["util","без броска"],["attack","атака заклинанием"],["save","спасбросок"],["auto","урон без броска"],["heal","лечение"]]})+'</label>'+
      '<label>Спасбросок'+inp(P+"save",{sel:[["",""]].concat(G.AB.map(function(a){return [a[0],a[2]];}))})+'</label>'+
      '<label>Урон / вид'+inp(P+"dice",{ph:"2d8"})+inp(P+"type",{ph:"психической энергией"})+'</label></div>'+
      '<div class="ed3"><label>Усиление за круг'+inp(P+"upcast",{ph:"1d8"})+'</label><label>Лучей / +за круг'+inp(P+"beams",{num:1,label:"лучей"})+inp(P+"beamsUp",{num:1,label:"лучей за круг"})+'</label>'+
      '<span class="chks"><label>'+inp(P+"conc",{chk:1})+' концентрация</label><label>'+inp(P+"half",{chk:1})+' половина при успехе</label><label>'+inp(P+"addMod",{chk:1})+' + мод. ИНТ</label><label>'+inp(P+"cantrip",{chk:1})+' заговор растёт с уровнем</label><label>'+inp(P+"pool",{chk:1})+' это запас хитов, не урон</label></span></div>'+
      '<div class="ed3"><label>Слова-формула'+inp(P+"incant",{ph:"Жги."})+'</label><label>Подпись под словами'+inp(P+"incantRu",{ph:"необязательно"})+'</label></div>'+
      '<div class="ed3"><label>Эффект'+inp(P+"fx",{sel:FXL})+'</label><span class="chks"><label>'+inp(P+"prep",{chk:1})+' подготовлено</label><label>'+inp(P+"ritual",{chk:1})+' ритуал</label><label>'+inp(P+"feat",{chk:1})+' из черты (раз в день без ячейки)</label></span></div>'+
      (s.variants&&s.variants.length ? s.variants.map(function(v,k){ return '<div class="varrow"><label class="sub">Вариант '+(k+1)+'</label>'+inp(P+"variants."+k+".n",{ph:"Название варианта"})+inp(P+"variants."+k+".t",{area:1,rows:4,ph:"Как это выглядит"})+'<button type="button" class="del" data-act="var-del" data-i="'+i+'" data-k="'+k+'">удалить вариант</button></div>'; }).join("")
        : '<label class="sub">Как это выглядит у Эндера</label>'+inp(P+"flavor",{area:1,rows:4,ph:"Что видят все вокруг"}))+
      '<button type="button" class="btn small add" data-act="var-add" data-i="'+i+'">+ вариант описания</button>'+
      '<label class="sub">Правила</label>'+inp(P+"desc",{area:1,rows:5,ph:"Описание"})+delBtn("spells",i)+'</div></section>';
  }
  var act;
  if (s.lvl>0 && !canCast(s)) act = s.ritual ? '<button type="button" class="btn" data-act="sp-cast" data-i="'+i+'">Ритуал · +10 минут</button>' : '<button type="button" class="btn ghost" disabled>Не подготовлено</button>';
  else if (s.kind==="attack" && !s.lvl) act = '<button type="button" class="btn gold" data-act="sp-atk" data-i="'+i+'">Атака '+sg(sAtk(s))+'</button>';
  else act = '<button type="button" class="btn'+(s.lvl>0?' gold':'')+'" data-act="sp-cast" data-i="'+i+'">Наложить'+(s.kind==="save"?' · Сл '+String(sDC(s)):s.kind==="attack"?' · атака '+sg(sAtk(s)):'')+'</button>';
  var prepB = isBook(s) ? '<button type="button" class="tgl prepb'+(s.prep?' on':'')+'" data-act="prep-tog" data-i="'+i+'" aria-pressed="'+!!s.prep+'">'+(s.prep?'✓ готово':'подготовить')+'</button>' : '';
  var dmg = s.dice ? '<span class="chip warm">'+diceRu(s.kind==="heal"?dmgStr(upDice(s), s.addMod?M(spAb(s)):0):upDice(s))+(beamsOf(s)>1?' × '+beamsOf(s):'')+' '+esc(s.kind==="heal"?"хитов":s.types&&s.types.length>1?"на выбор":s.type||"")+'</span>' : '';
  return '<section class="card spell fx-'+(s.fx||"sparks")+(s.lvl>0&&!canCast(s)?' unprep':'')+'"><div class="sp-t"><h4>'+esc(s.name)+(s.feat?' <button type="button" class="handsb" data-act="free-tog" data-i="'+i+'" aria-label="раз в день без ячейки">'+hands(freeLeft(s))+'</button>':'')+'</h4><small>'+esc(s.en||"")+(s.school?' · '+esc(s.school):'')+(s.ritual?' · ритуал':'')+(s.feat?' · черта':'')+'</small>'+prepB+'</div>'+
    '<div class="chips"><span class="chip">'+esc(s.time)+'</span><span class="chip">'+esc(s.range)+'</span><span class="chip">'+esc(s.dur)+'</span><span class="chip">'+esc(s.comp)+'</span>'+(s.conc && !/концентр/i.test(s.dur||"")?'<span class="chip kc">Концентрация</span>':'')+dmg+'</div>'+
    incantBtn(s,i)+
    '<details class="sp-d"><summary>правила</summary><p>'+nl(s.desc)+'</p></details>'+(act?'<div class="sp-a">'+act+'</div>':'')+'</section>';
}

/* ===== экран чар ===== */
var FXL = [["ink","Тушь"],["quill","Перо"],["whisper","Игла в разум"],["flame","Огонь"],["burst","Цветная капля"],["shield","Глиф-щит"],["web","Паутина линий"],["snake","Застывший контур"],["sleep","Дымка"],["mask","Набросок"],["laugh","Карикатура"],["owl","Сова"],["heal","Бальзам"],["light","Свет"],["sparks","Искры"]];
function sigil(fx){
  var P = {
    bell:'<path d="M12 3c-3.3 0-5.5 2.6-5.5 6v4L4.5 16h15l-2-3V9c0-3.4-2.2-6-5.5-6z"/><path d="M10 19a2 2 0 0 0 4 0" opacity=".8"/><path d="M2.5 8c.6-1.6 1.4-2.8 2.5-3.8M21.5 8c-.6-1.6-1.4-2.8-2.5-3.8" opacity=".5"/>',
    light:'<path d="M12 2v4M12 18v4M2 12h4M18 12h4" opacity=".7"/><circle cx="12" cy="12" r="3.5"/><path d="M5 5l2.5 2.5M19 19l-2.5-2.5M19 5l-2.5 2.5M5 19l2.5-2.5" opacity=".45"/>',
    pray:'<path d="M11.4 3.2c-.8-.3-1.6.2-1.8 1l-1.4 6.4-2.6 3.1c-.7.8-.8 2-.2 2.9l2.2 3.4h3.8V4.4c0-.5-.3-1-.8-1.2zM12.6 3.2c.8-.3 1.6.2 1.8 1l1.4 6.4 2.6 3.1c.7.8.8 2 .2 2.9l-2.2 3.4h-3.8V4.4c0-.5.3-1 .8-1.2z"/>',
    mock:'<path d="M4 6h16v9H11l-5 4v-4H4z"/><path d="M9 10.5h6" opacity=".7"/>',
    whisper:'<path d="M5 12c0-4 3-7 7-7"/><path d="M8.5 12c0-2 1.6-3.5 3.5-3.5" opacity=".75"/><path d="M12 12h0.01M15 9l5-3M15 15l5 3M16 12h5" opacity=".6"/>',
    heal:'<path d="M5 19 17 7"/><circle cx="18.5" cy="5.5" r="1.6"/><path d="M5 19c-2-3 1-5 3-3s5 0 3-3 2-5 4-3" opacity=".7"/>',
    sleep:'<path d="M9 3h6l-1 4c3 1 4 3 4 6v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7c0-3 1-5 4-6z"/><path d="M8 14h8" opacity=".6"/>',
    mask:'<path d="M3 8c3-2 15-2 18 0 0 6-3 10-9 10S3 14 3 8z"/><path d="M7 10.5c1-1 3-1 4 0M13 10.5c1-1 3-1 4 0" opacity=".8"/>',
    laugh:'<circle cx="12" cy="12" r="9"/><path d="M7.5 13c1 3 8 3 9 0z"/><path d="M8 9.5l2 1-2 1M16 9.5l-2 1 2 1" opacity=".8"/>',
    snake:'<path d="M5 19c4 0 4-5 8-5s3 5 6 5"/><path d="M13 14c-3 0-5-2-5-4.5S10 5 13 5c2 0 3 1 3 2"/><circle cx="15.5" cy="6.5" r=".9"/><path d="M8 9 3 6M8 10 3 11" opacity=".6"/>',
    gold:'<path d="M8 3h5v4l3 3v1H5v-1l3-3z"/><path d="M10 12c0 3 1 4 1 6M14 12c0 2 1 3 1 5" opacity=".75"/><ellipse cx="12" cy="20" rx="6" ry="1.6"/>',
    sparks:'<path d="M12 3v5M12 16v5M3 12h5M16 12h5"/><path d="M6.5 6.5l2 2M15.5 15.5l2 2M17.5 6.5l-2 2M8.5 15.5l-2 2" opacity=".6"/>',
    ink:'<path d="M12 3c2.6 4 5.5 7.2 5.5 10.7a5.5 5.5 0 0 1-11 0C6.5 10.2 9.4 7 12 3z"/><path d="M9.6 14.4a2.6 2.6 0 0 0 2.4 2.4" opacity=".7"/>',
    quill:'<path d="M20.5 2.5C14 4 9.4 8.6 7.4 15.2L5.5 21"/><path d="M10.5 12c2.8.2 5.3-.8 7-3-1.1-.1-2.1-.4-3-.9 2.6-.6 4.6-2.4 6-6.1" opacity=".75"/>',
    flame:'<path d="M12 21c-4 0-6.5-2.8-6.5-6.3 0-3.7 3-5.7 3.6-9.7 2.3 1.6 3.4 3.7 3.4 5.6 1-.8 1.6-2 1.7-3.3 2.4 2.1 4.3 4.7 4.3 7.4C18.5 18.2 16 21 12 21z"/><path d="M12 21c-1.7 0-2.8-1.2-2.8-2.8 0-1.8 1.6-2.6 2.2-4.2 1.9 1.1 3.4 2.4 3.4 4.2 0 1.6-1.1 2.8-2.8 2.8z" opacity=".7"/>',
    burst:'<circle cx="12" cy="12" r="5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" opacity=".6"/>',
    shield:'<path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6z"/><path d="M12 7.5v9M8.5 11h7" opacity=".7"/>',
    web:'<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" opacity=".6"/><path d="M12 7.5l3.2 1.3 1.3 3.2-1.3 3.2-3.2 1.3-3.2-1.3L7.5 12l1.3-3.2z"/>',
    owl:'<path d="M6 5.5c1.5 1 2.5 1.5 6 1.5s4.5-.5 6-1.5c.9 2 1.5 4 1.5 6.5 0 5-3.3 8.5-7.5 8.5S4.5 17 4.5 12c0-2.5.6-4.5 1.5-6.5z"/><circle cx="9.2" cy="11" r="2.1"/><circle cx="14.8" cy="11" r="2.1"/><path d="M11.3 11h1.4M12 13.2l-.8 1.3h1.6z" opacity=".8"/>'
  }[fx] || '<path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>';
  return '<svg class="sig" viewBox="0 0 24 24" aria-hidden="true">'+P+'</svg>';
}
function incantBtn(s,i,src){
  if (!s.incant && !s.flavor) return "";
  return '<button type="button" class="inc-btn" data-act="cast-show" data-i="'+i+'"'+(src?' data-src="'+src+'"':'')+'>'+sigil(s.fx)+'<span class="inc-q">«'+esc(s.incant||s.name)+'»'+(s.incantTr?' <i>'+esc(s.incantTr)+'</i>':'')+'</span><b>показать ✦</b></button>';
}
function fxHtml(fx){
  var h = '', i;
  if (fx==="snake" || fx==="mock" || fx==="light"){
    h = fx==="snake"
      ? '<svg class="bolt" viewBox="0 0 400 300" preserveAspectRatio="none"><path class="b1" d="M30 250 L370 50"/><path class="b2" d="M30 250 L370 50"/></svg><i class="orb"></i>'
      : '<svg class="bolt" viewBox="0 0 400 300" preserveAspectRatio="none"><path class="b1" d="M40 270 L120 190 L100 175 L190 120 L170 105 L300 40 L285 70 L370 30"/><path class="b2" d="M40 270 L110 210 L95 198 L200 140 L185 125 L330 60"/></svg><i class="orb"></i>';
    for (i=0;i<14;i++) h += '<i class="smoke" style="--x:'+(Math.random()*100).toFixed(0)+'%;--d:'+(Math.random()*2).toFixed(2)+'s"></i>';
  } else if (fx==="whisper" || fx==="laugh" || fx==="mask" || fx==="bell" || fx==="ink" || fx==="quill" || fx==="web" || fx==="shield" || fx==="owl"){
    for (i=0;i<4;i++) h += '<i class="ring" style="animation-delay:'+(i*0.45)+'s"></i>';
    for (i=0;i<16;i++) h += '<i class="leaf" style="--a:'+(i*22.5)+'deg;--d:'+(Math.random()*0.6).toFixed(2)+'s"></i>';
  } else {
    for (i=0;i<26;i++) h += '<i class="spark" style="--x:'+(Math.random()*100).toFixed(0)+'%;--y:'+(30+Math.random()*70).toFixed(0)+'%;--d:'+(Math.random()*3).toFixed(2)+'s;--s:'+(0.5+Math.random()).toFixed(2)+'"></i>';
    h += '<i class="smoke-ring"></i><i class="smoke-ring r2"></i>';
  }
  return h;
}
function srcList(src){ return S.spells; }
function showCast(i, src){
  var s = srcList(src)[i]; if (!s) return;
  var fx = s.fx || "sparks", el = $("#cast"), act, mech;
  var words = String(s.incant||"").split(/\s+/).filter(Boolean);
  {
    mech = [esc(s.time), esc(s.range), esc(s.dur)];
    if (s.kind==="attack") mech.push("атака "+sg(sAtk(s)));
    if (s.kind==="save") mech.push("Сл "+sDC(s)+" · "+(ABN[s.save]?ABN[s.save][2]:""));
    if (s.ritual) mech.push("ритуал");
    if (s.dice) mech.push(diceRu(s.kind==="heal"?dmgStr(upDice(s), s.addMod?M(spAb(s)):0):upDice(s))+(beamsOf(s)>1?" × "+beamsOf(s):"")+" "+esc(s.kind==="heal"?"хитов":s.types&&s.types.length>1?"на выбор":s.type||""));
    if (s.conc && !/концентр/i.test(s.dur||"")) mech.push("концентрация");
    act = s.kind==="attack" && !s.lvl ? '<button type="button" class="btn gold big" data-act="sp-atk" data-i="'+i+'">Атака '+sg(sAtk(s))+'</button>'
        : (s.lvl>0 && !canCast(s) ? (s.ritual ? '<button type="button" class="btn gold big" data-act="sp-cast" data-i="'+i+'">Ритуал · +10 минут</button>' : '<button type="button" class="btn ghost big" disabled>Не подготовлено</button>')
        : '<button type="button" class="btn gold big" data-act="sp-cast" data-i="'+i+'">Наложить'+(s.scroll?' · свиток':s.feat?(freeLeft(s)?' · без ячейки':' · ячейка'):s.lvl>0?' · ячейка':'')+'</button>');
  }
  el.className = "cast fx-"+fx;
  el.innerHTML = '<div class="cast-fx" aria-hidden="true">'+fxHtml(fx)+'</div>'+
    '<div class="cast-in"><span class="cast-eye">'+(s.lvl?s.lvl+' круг':'заговор')+(s.school?' · '+esc(s.school):'')+'</span>'+
    '<h2>'+sigil(fx)+esc(s.name)+'</h2>'+
    (words.length?'<p class="cast-words">'+words.map(function(w,k){ return '<span style="animation-delay:'+(0.45+k*0.32).toFixed(2)+'s">'+esc(w)+'</span>'; }).join(" ")+'</p>':'')+
    (s.incantTr?'<p class="cast-tr" style="animation-delay:'+(0.5+words.length*0.32).toFixed(2)+'s">'+esc(s.incantTr)+'</p>':'')+
    (s.incantRu?'<p class="cast-ru" style="animation-delay:'+(0.8+words.length*0.32).toFixed(2)+'s">'+esc(s.incantRu)+'</p>':'')+
    flavorHtml(s, i, src)+
    '<div class="cast-mech">'+mech.filter(Boolean).map(function(m){ return '<span class="chip">'+m+'</span>'; }).join("")+'</div>'+
    (act?'<div class="cast-act">'+act+'</div>':'')+
    '<span class="cast-hint">тап в любом месте — закрыть · Эндер проговаривает формулу вполголоса, как мастер у кресла</span></div>';
  el.hidden = false; document.body.classList.add("cast-open");
  requestAnimationFrame(function(){ el.classList.add("open"); });
}
function flavorHtml(s, i, src){
  var V = s.variants||[];
  if (V.length){
    var k = Math.min(num(s.vsel), V.length-1);
    return '<div class="cast-vars" role="group" aria-label="Как это выглядит">'+V.map(function(v,j){ return '<button type="button" class="'+(j===k?'on':'')+'" data-act="cast-var" data-i="'+i+'"'+(src?' data-src="'+src+'"':'')+' data-k="'+j+'">'+esc(v.n||("Вариант "+(j+1)))+'</button>'; }).join("")+'</div><p class="cast-flavor" id="cast-fl">'+nl(V[k].t)+'</p>';
  }
  return s.flavor?'<p class="cast-flavor">'+nl(s.flavor)+'</p>':'<p class="cast-flavor dim">Как это выглядит — допиши в «Правке».</p>';
}
function hideCast(){ var el=$("#cast"); if (el.hidden) return; el.classList.remove("open"); document.body.classList.remove("cast-open"); setTimeout(function(){ el.hidden=true; el.innerHTML=""; }, 250); }

/* ===== Дела ===== */
function vBag(){
  var coins = [["cp","мм","медные"],["sp","см","серебряные"],["ep","эм","электрумовые"],["gp","зм","золотые"],["pp","пм","платиновые"]];
  var c = card("coins", "Касса", '<div class="coinrow">'+coins.map(function(x){
    return '<div class="coin c-'+x[0]+'"><span class="cface">'+x[1]+'</span>'+inp("coins."+x[0],{num:1,label:x[2]+" монеты"})+
      '<div class="cbtn"><button type="button" data-act="coin" data-k="'+x[0]+'" data-d="-1" aria-label="минус">−</button><button type="button" data-act="coin" data-k="'+x[0]+'" data-d="1" aria-label="плюс">+</button></div></div>';
  }).join("")+'</div><p class="hint">В пересчёте: <b data-c-gold>'+goldTotal()+'</b> зм. Переписать заклинание в книгу — 50 зм за круг.</p>');

  var items = card("items", "Снаряжение", '<div class="itemlist">'+S.items.map(function(it,i){
    return '<div class="item"><div class="qty"><button type="button" data-act="qty" data-i="'+i+'" data-d="-1" aria-label="меньше">−</button>'+inp("items."+i+".qty",{num:1,label:"количество"})+'<button type="button" data-act="qty" data-i="'+i+'" data-d="1" aria-label="больше">+</button></div>'+
      '<div class="itx">'+inp("items."+i+".name",{ph:"Предмет",cls:"bare b"})+inp("items."+i+".note",{ph:"заметка",cls:"bare s"})+'</div>'+
      '<button type="button" class="del x2" data-act="del" data-l="items" data-i="'+i+'" aria-label="Выбросить">✕</button></div>';
  }).join("")+'</div>'+addBtn("items","предмет"));

  var fv = card("trinkets", "Долги и услуги", '<p class="scrawl-note">кто кому должен. и кто держит мои бумаги.</p><div class="trs">'+
    (S.favors.length? S.favors.map(function(t,i){
      return '<div class="tr"><span class="shine" aria-hidden="true"></span>'+inp("favors."+i+".name",{ph:"Кто",cls:"bare b"})+inp("favors."+i+".note",{ph:"что должен и с какого дня",cls:"bare s"})+
        '<button type="button" class="del x2" data-act="del" data-l="favors" data-i="'+i+'" aria-label="Закрыть долг">✕</button></div>';
    }).join("") : '<p class="empty">Пока никто никому не должен. В Мулмастере это ненадолго.</p>')+'</div>'+addBtn("favors","долг"));

  var sec = card("alias", "Двойная жизнь", '<p class="scrawl-note">стереть пером после прочтения.</p>'+
    [["cover","Легенда по бумагам",3],["truth","Правда",2],["knows","Кто знает",2],["tells","Что может выдать",3],["stakes","Что будет, если узнают",3]].map(function(x){
      return '<label class="al-f"><small>'+x[1]+'</small>'+inp("secret."+x[0], {area:1,rows:x[2],cls:"paper"})+'</label>';
    }).join(""));

  return '<div class="grid g-two g-bag"><div class="col">'+c+items+'</div><div class="col">'+sec+fv+'</div></div>';
}
/* ===== Фракция ===== */
var Z = G.ZH;
function fRank(){ return Math.max(0, Math.min(5, num(S.fac.rank))); }
function fDoom(){ return S.fac.sub==="doom"; }
function sendMax(){ var r=fRank(); return r>=5?3:r>=2?1:0; }
function itemPicks(){ var r=fRank(); return fDoom() ? 0 : Math.max(0, r-1); }
function rankReady(R){ return num(S.fac.fame)>=R.fame && num(S.fac.pf)>=R.pf && lvl()>=R.lvl; }
function consAvail(){ var out=[]; Z.ranks.forEach(function(R){ if (R.n<=fRank()) R.cons.forEach(function(k){ out.push(k); }); }); return out; }
function vFaction(){
  var r = fRank(), next = Z.ranks[r] || null, cur = Z.ranks[r-1] || null;
  var head = card("fac-head", "Жентарим · Чёрная Сеть",
    '<div class="fachead"><div class="facrank"><small>ранг</small><b>'+(cur?cur.n+' · '+esc(cur.name):'—')+'</b>'+(fDoom()?'<em>Рейдеры Рока</em>':'')+'</div>'+
    '<div class="faccnt"><small>Очки славы</small><div class="cbtn"><button type="button" data-act="fame" data-d="-1" aria-label="минус">−</button><b>'+num(S.fac.fame)+'</b><button type="button" data-act="fame" data-d="1" aria-label="плюс">+</button></div></div>'+
    '<div class="faccnt"><small>Поручения</small><div class="cbtn"><button type="button" data-act="pf" data-d="-1" aria-label="минус">−</button><b>'+num(S.fac.pf)+'</b><button type="button" data-act="pf" data-d="1" aria-label="плюс">+</button></div></div>'+
    '<div class="faccnt"><small>Дни простоя</small><div class="cbtn"><button type="button" data-act="dt" data-d="-1" aria-label="минус">−</button><b>'+num(S.downtime)+'</b><button type="button" data-act="dt" data-d="1" aria-label="плюс">+</button></div></div></div>'+
    (next ? '<div class="facnext'+(rankReady(next)?' ready':'')+'"><span>Следующий — <b>'+next.n+' · '+esc(next.name)+'</b>: слава '+num(S.fac.fame)+'/'+next.fame+(next.pf?' · поручения '+num(S.fac.pf)+'/'+next.pf:'')+' · уровень '+lvl()+'/'+next.lvl+'</span>'+
      '<button type="button" class="btn '+(rankReady(next)?'gold':'ghost')+'" data-act="rank-up"'+(rankReady(next)?'':' disabled')+'>Принять ранг «'+esc(next.name)+'»</button></div>' : '<p class="hint">Выше в Сети только легенды.</p>')+
    '<div class="row2"><button type="button" class="btn" data-act="fac-work"'+(r&&num(S.downtime)>=Z.work[r]?'':' disabled')+'>Фракционная работа · '+(Z.work[r]||30)+' дн. → +1 слава</button>'+
    '<button type="button" class="btn" data-act="fac-sub">'+(fDoom()?'Основная Сеть':'Перейти к Рейдерам Рока')+'</button></div>'+
    '<p class="hint">Слава за дни простоя тоже считается выполненным поручением. Ранг принимается кнопкой, когда хватает славы, поручений и уровня.'+(EDIT?' <button type="button" class="lnk" data-act="rank-down">понизить ранг (правка)</button>':'')+'</p>');

  var snake = card("fac-snake", "Знак Сети",
    '<button type="button" class="btn gold wide" data-act="snake"'+(r?'':' disabled')+'>Показать змею · Запугивание '+sg(skillB("itm"))+' +1к4</button>'+
    (sendMax() ? '<div class="resrow"><div><b>«Послание» через татуировку</b><small>Жентам, которых видел · долгий отдых</small></div>'+pips(sendMax(), num(S.fac.sendUsed), "send")+'</div>' : '<p class="hint">Со 2-го ранга — «Послание» другим Жентам раз до долгого отдыха.</p>')+
    '<p class="hint">Крылатая змея спрятана среди узоров на левом запястье — Эндер набил её себе сам.</p>');

  var ca = consAvail(), cs = Z.cons[S.fac.cons];
  var cons = card("fac-cons", "Расходник на приключение",
    (ca.length ? '<div class="conspick">'+ca.map(function(k){ var c=Z.cons[k]; return '<button type="button" class="tgl'+(S.fac.cons===k?' on':'')+'" data-act="cons-pick" data-k="'+k+'">'+esc(c.name)+'</button>'; }).join("")+'</div>' : '<p class="hint">Расходники — с 1-го ранга.</p>')+
    (cs ? '<div class="consbox'+(S.fac.consUsed?' used':'')+'"><b>'+esc(cs.name)+'</b><small>'+esc(cs.kind)+'</small><p>'+esc(cs.eff)+'</p>'+
      '<div class="row2"><button type="button" class="btn gold" data-act="cons-use"'+(S.fac.consUsed?' disabled':'')+'>'+(S.fac.consUsed?'Использован':(cs.dice?'Применить · '+diceRu(cs.dice):'Применить'))+'</button><button type="button" class="btn" data-act="cons-new">Новое приключение</button></div></div>' : '')+
    '<p class="hint">В начале приключения выбираешь один расходник своего ранга или ниже. Держать можно только один. Достаётся из фракционной сумки.</p>');

  var picks = itemPicks();
  var items = card("fac-items", fDoom() ? "Предмет из Приложения Б" : "Предметы Сети",
    (fDoom() ? (r>=2 ? '<label class="al-f"><small>Один раз — любой предмет из Приложения Б</small>'+inp("fac.bookItem",{ph:"что выбрал"})+'</label>' : '<p class="hint">Со 2-го ранга.</p>')
     : '<p class="hint">'+(picks ? 'Выбрано '+S.fac.items.length+' из '+picks+'. Со 2-го ранга — один предмет (или «Поиск фамильяра» раз в день), и ещё по одному за каждый новый ранг.' : 'Со 2-го ранга — один предмет на выбор, потом по одному за каждый новый ранг.')+'</p>'+
       Z.items.map(function(it){ var on=S.fac.items.indexOf(it.name)>=0, lock=!on && S.fac.items.length>=picks;
         return '<div class="facitem'+(on?' on':'')+'"><button type="button" class="inftog" data-act="fitem" data-k="'+esc(it.name)+'"'+(lock?' disabled':'')+' aria-pressed="'+on+'" aria-label="взять предмет">'+gear(on)+'</button><div class="inftx"><b>'+esc(it.name)+'</b><small>'+esc(it.tag)+'</small><details class="sp-d"><summary>что делает</summary><p>'+esc(it.desc)+'</p></details></div></div>';
       }).join("")+
       (r>=4 ? '<div class="facitem on"><span class="inftog">'+gear(true)+'</span><div class="inftx"><b>Бокалы убийцы × 2</b><small>необычный · ранг 4</small><p class="hint">Бонусным действием меняешь содержимое своего бокала с другим бокалом в пределах 60 фт.</p></div></div>' : '')));

  var helper = r>=3 ? card("fac-help", fDoom() ? "Наёмники" : "Помощник",
    fDoom() ? '<p>До трёх головорезов или ветеранов за подённую плату ходят с тобой в приключение (ставки — в файле фракций).</p>'
            : '<div class="netgrid"><label><small>Имя</small>'+inp("fac.helper",{cls:"bare b",ph:"Как зовут"})+'</label><label><small>Кто</small>'+inp("fac.helperKind",{sel:[["",""],["acolyte","послушник"],["apprentice","ученик волшебника"],["scout","разведчик"],["thug","головорез"]]})+'</label></div><p class="hint">Уровень помощника — как у Эндера. Ходит с тобой или выполняет мелкие поручения.'+(r>=4?' Ранг 4: +1 оружие, щит +1 или +2 к характеристике.':'')+'</p>') : '';

  var ranks = '<h3 class="lvlh">Ранги</h3><div class="rankgrid">'+Z.ranks.map(function(R){
    var st = R.n<=r ? 'on' : R.n===r+1 && rankReady(R) ? 'ready' : 'off';
    return '<section class="card rank '+st+'"><div class="rk-t"><span class="rk-n">'+R.n+'</span><div><h4>'+esc(R.name)+'</h4><small>'+(R.n===1?'при вступлении':'слава '+R.fame+(R.pf?' · '+R.pf+' поручений':'')+' · '+R.lvl+' уровень')+'</small></div>'+
      (st==="on"?'<span class="chip warm">активен</span>':st==="ready"?'<span class="chip">можно принять</span>':'')+'</div>'+
      '<blockquote class="quote">«'+esc(R.quote)+'»</blockquote>'+
      '<ul class="perks">'+R.perks.map(function(p){ return '<li>'+esc(p)+'</li>'; }).join("")+(fDoom()?R.doom.map(function(p){ return '<li class="doom">'+esc(p)+'</li>'; }).join(""):'')+'</ul>'+
      '<details class="sp-d"><summary>догмы ранга</summary><ol>'+R.dogma.map(function(d){ return '<li>'+esc(d)+'</li>'; }).join("")+'</ol></details></section>';
  }).join("")+'</div>';

  var about = card("fac-about", "О Сети", '<p>'+esc(Z.about)+'</p>'+
    '<label class="sub">Цели</label><p>'+Z.goals.map(esc).join(" · ")+'</p>'+
    '<label class="sub">Основные догмы</label><ol class="dog">'+Z.dogmas.map(function(d){ return '<li>'+esc(d)+'</li>'; }).join("")+'</ol>'+
    (fDoom()?'<label class="sub">Рейдеры Рока</label><p>'+esc(Z.doomAbout)+'</p>':'')+
    '<details class="sp-d"><summary>клятва при вступлении</summary><p class="oath">«'+esc(Z.oath.replace("{name}", String(S.name||"").replace(/\s*«.*»\s*/,"")||"имярек"))+'»</p></details>'+
    '<details class="sp-d"><summary>сумка и правила предметов</summary><p>'+esc(Z.bag)+'</p><p>'+esc(Z.rules)+'</p></details>'+
    '<details class="sp-d"><summary>за что отнимают славу и изгоняют</summary><p><b>Минус слава:</b></p><ul>'+Z.loss.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join("")+'</ul><p><b>Изгнание навсегда:</b></p><ul>'+Z.exile.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join("")+'</ul></details>');

  return '<div class="grid g-two"><div class="col">'+head+snake+cons+helper+'</div><div class="col">'+about+items+'</div></div>'+ranks;
}
function useScroll(nm){
  var j = S.spells.findIndex(function(x){ return x.name===nm && x.scroll; }); if (j>=0) S.spells.splice(j,1);
  var base = nm.replace(/\s*\(свиток\)\s*$/,""), it = S.items.filter(function(x){ return x.name==="Свиток: "+base; })[0];
  if (it){ it.qty = Math.max(0, num(it.qty)-1); if (!it.qty) S.items.splice(S.items.indexOf(it),1); }
  addLog("Свиток прочитан", "", base); save(); render();
}
function goldTotal(){ var k=S.coins; var g = num(k.cp)/100 + num(k.sp)/10 + num(k.ep)/2 + num(k.gp) + num(k.pp)*10; return (Math.round(g*100)/100).toString().replace(".",","); }

/* ===== Душа ===== */
function vSoul(){
  var look = card("look", "Наружность", '<div class="lookgrid">'+[["age","Возраст"],["height","Рост"],["weight","Вес"],["eyes","Глаза"],["skin","Кожа"],["hair","Волосы"]].map(function(x){
    return '<label><small>'+x[1]+'</small>'+inp("look."+x[0],{cls:"bare"})+'</label>';
  }).join("")+'</div>');
  function ta(k, t, ph, rows){ return card("ta", t, inp(k,{area:1,rows:rows||3,ph:ph,cls:"paper"})); }
  var appear = card("appear", "Как он выглядит", inp("appearance",{area:1,rows:6,cls:"paper"})+'<label class="sub">Когда никто не смотрит</label>'+inp("mirrorLook",{area:1,rows:4,cls:"paper mirror-ta"})+
    '<button type="button" class="lnk" data-act="mirror">посмотреть портрет →</button>');
  return '<div class="soul-top">'+appear+'</div><div class="grid g-two"><div class="col">'+look+
    ta("traits","Черты характера","Ещё не придумано")+ta("ideals","Идеалы","Ещё не придумано")+ta("bonds","Привязанности","Ещё не придумано")+ta("flaws","Слабости","Ещё не придумано")+
    '</div><div class="col">'+ta("allies","Союзники и организации","",4)+ta("backstory","Предыстория","Детство, как открылся дар, кто знает секрет…",6)+ta("goals","Цели и задачи","",3)+ta("notes","Заметки с сессий","Имена, долги, обиды, кому что обещано…",8)+'</div></div>';
}

/* ---------------- Флафи ---------------- */
function vOwl(){
  var O = G.OWL, nm = S.owl.name||"Сова";
  var ab = [["Сил",3],["Лов",13],["Тел",8],["Инт",2],["Мдр",12],["Хар",7]].map(function(a){ var m=Math.floor((a[1]-10)/2); return '<div class="owl-ab"><small>'+a[0]+'</small><b>'+sg(m)+'</b><i>'+a[1]+'</i></div>'; }).join("");
  var hero = '<section class="card owl-hero"><img class="owl-img" src="img/owl.webp" alt="'+esc(nm)+', сова в очках"><div class="owl-who">'+
    '<h1 class="owl-nm">'+(EDIT?inp("owl.name",{cls:"bare",label:"Имя совы"}):esc(nm))+'</h1>'+
    '<p class="owl-sub">Фамильяр Эндера · крошечный дух в облике совы · '+(EDIT?inp("owl.kind",{sel:[["Фея","фея"],["Небожитель","небожитель"],["Исчадие","исчадие"]]}):esc((S.owl.kind||"Фея").toLowerCase()))+'</p>'+
    owlBody()+'</div></section>';
  var stats = card("owl-st", "Статблок", '<div class="owl-top">'+stat("КД", O.ac)+stat("Хиты", O.hp)+stat("Скорость", "5", "полёт 60 фт")+stat("Пас. внимат.", 13)+'</div>'+
    '<div class="owl-abs">'+ab+'</div>'+
    '<p class="hint"><b>Навыки:</b> '+esc(O.skills)+'.<br><b>Чувства:</b> '+esc(O.senses)+'.</p>'+
    O.traits.map(function(t){ var k=t.split(":"); return '<p class="owl-tr"><b>'+esc(k[0])+'.</b> '+esc((function(x){ x=x.trim(); return x.charAt(0).toUpperCase()+x.slice(1); })(k.slice(1).join(":")))+'</p>'; }).join("")+
    '<p class="owl-tr"><b>Когти.</b> В статблоке есть (+3, 1 рубящего), но фамильяр не атакует.</p>');
  var rules = card("owl-ru", "Что умеет фамильяр", '<ul class="owl-ul">'+[
    ["Телепатия","Пока Флафи в 100 фт, вы говорите мысленно."],
    ["Глаза и уши","Действием смотришь её глазами и слышишь её ушами до начала следующего хода. Сам в это время слеп и глух к своему окружению. Тёмное зрение на 120 фт — твоё."],
    ["Помощь","Своим действием даёт преимущество на атаку по врагу рядом. С Пролётом улетает без провоцированной атаки."],
    ["Касание","Заклинание с дистанцией «касание» Эндер накладывает как обычно, а доставляет его Флафи своей реакцией. Она должна быть в 100 фт."],
    ["Инициатива","Ходит отдельно, по своей инициативе, и слушается команд. Сама не атакует."],
    ["Карман","Действием отпускаешь её в карманное измерение и действием же зовёшь обратно в 30 фт."],
    ["0 хитов","Исчезает без тела. Новый ритуал «Поиск фамильяра» — час и 10 зм."]
  ].map(function(r){ return '<li><b>'+r[0]+'.</b> '+r[1]+'</li>'; }).join("")+'</ul>');
  var lore = card("ta", "Характер и привычки", inp("owl.notes",{area:1,rows:5,cls:"paper",ph:"Что любит, кого не терпит, как ворчит…"}));
  return '<div class="owl-page">'+hero+'<div class="grid g-two"><div class="col">'+stats+lore+'</div><div class="col">'+rules+'</div></div></div>';
}

/* ---------------- autosize ---------------- */
function autosize(){ document.querySelectorAll("textarea").forEach(fit); }
function fit(t){ t.style.height="auto"; t.style.height=(t.scrollHeight+2)+"px"; }

/* ---------------- roll sheet ---------------- */
var R = null;
function d20(){ return [rnd(20), rnd(20)]; }
function openRoll(o){
  R = o; R.mode = R.mode || 0;
  if (R.k==="d20"){ R.rows = []; for (var i=0;i<(R.n||1);i++) R.rows.push(d20()); logD20(); }
  showRS(); renderRS(true);
}
function kept(row){ return R.mode>0 ? Math.max(row[0],row[1]) : R.mode<0 ? Math.min(row[0],row[1]) : row[0]; }
function logD20(){ R.rows.forEach(function(r,i){ var k=kept(r); addLog(R.title+(R.rows.length>1?" #"+(i+1):""), k+R.bonus, "к20 "+(R.mode?("["+r[0]+","+r[1]+"] → "+k):k)+" "+sg(R.bonus)+(k===20?" · НАТ 20":k===1?" · НАТ 1":"")); }); }
function showRS(){ var el=$("#rs"); el.hidden=false; requestAnimationFrame(function(){ el.classList.add("open"); }); }
function closeRS(){ var el=$("#rs"); el.classList.remove("open"); setTimeout(function(){ el.hidden=true; }, 200); R=null; }
function hexD(n, cls, dim){ return '<span class="d20 '+(cls||"")+(dim?' dim':'')+'"><b>'+n+'</b></span>'; }
function renderRS(anim){
  var h = '<div class="rs-h"><h3>'+esc(R.title)+'</h3>'+(R.sub?'<small>'+R.sub+'</small>':'')+'</div>';
  if (R.k==="d20"){
    h += '<div class="advt" role="group" aria-label="Режим броска">'+[[-1,"Помеха"],[0,"Обычный"],[1,"Преимущество"]].map(function(m){ return '<button type="button" class="'+(R.mode===m[0]?'on':'')+'" data-act="rs-mode" data-m="'+m[0]+'">'+m[1]+'</button>'; }).join("")+'</div>';
    h += R.rows.map(function(r,i){
      var k = kept(r), tot = k + R.bonus, cls = k===20?"crit":k===1?"fumble":"";
      var dice = R.mode ? hexD(r[0], r[0]===k?cls:"", r[0]!==k) + hexD(r[1], r[1]===k&&r[0]!==k?cls:"", r[1]!==k || r[0]===k) : hexD(r[0], cls);
      var msg = k===20 ? pick(G.NAT20) : k===1 ? pick(G.NAT1) : "";
      if (R.dc) msg = (tot>=R.dc?"Успех":"Провал")+" против Сл "+R.dc+(msg?" · "+msg:"");
      return '<div class="rrow '+cls+'">'+dice+'<span class="op">'+sg(R.bonus)+'</span><span class="eq">=</span><b class="tot'+(anim?' spin':'')+'" data-v="'+tot+'">'+tot+'</b>'+
        (R.atk ? '<button type="button" class="btn '+(k===20?'gold':'')+'" data-act="rs-dmg" data-row="'+i+'">Урон'+(k===20?' ×2':'')+'</button>' : '')+
        (msg?'<p class="rmsg">'+esc(msg)+'</p>':'')+'</div>';
    }).join("");
    h += '<div class="rs-f"><button type="button" class="btn" data-act="rs-reroll">Перебросить</button></div>';
  }
  if (R.k==="dmg"){
    var o = R.opt;
    if (R.atk.types && R.atk.types.length>1) h += '<div class="dtpick"><small>'+(R.atk.awoken?'Вид урона · Пробуждённая книга':'Вид урона')+'</small><div>'+R.atk.types.map(function(t){ return '<button type="button" class="tgl'+(o.dt===t?' on':'')+'" data-act="rs-dt" data-k="'+esc(t)+'" aria-pressed="'+(o.dt===t)+'">'+esc(t)+'</button>'; }).join("")+'</div></div>';
    h += '<div class="addons">'+
      (R.noCrit ? '' : tg("crit","Крит — кости ×2", o.crit))+
      (R.atk && R.atk.alt ? tg("alt","Цель уже ранена — "+diceRu(R.atk.alt), o.alt) : '')+
      S.res.map(function(r,i){ if(!r.dmg || !resOn(r)) return ""; var left=resLeft(r); return tg("r"+i, resLabel(r)+" +"+(/d/i.test(r.dmg)?diceRu(r.dmg):resVal(r.dmg))+(left?"":" (потрачено)"), o["r"+i], !left && !o["r"+i]); }).join("")+
    '</div>';
    if (R.out){
      h += '<div class="dmgout"><b class="tot big'+(anim?' spin':'')+'" data-v="'+R.out.total+'">'+R.out.total+'</b>'+(R.out.dt?'<span class="half">урон '+esc(R.out.dt)+'</span>':'')+(R.half?'<span class="half">при успехе спасброска: <b>'+Math.floor(R.out.total/2)+'</b></span>':'')+(R.saveNote?'<span class="half">'+esc(R.saveNote)+'</span>':'')+(R.pool?'<span class="half">засыпают по возрастанию текущих хитов, пока хватает запаса</span>':'')+
        '<ul class="brk">'+R.out.parts.map(function(p){ return '<li><span>'+esc(p.l)+'</span><i>'+esc(p.d)+'</i><b>'+p.v+'</b></li>'; }).join("")+'</ul></div>';
      h += '<div class="rs-f">'+backB()+(R.heal?'<button type="button" class="btn good" data-act="heal-self">Это мне</button>':'')+'<button type="button" class="btn" data-act="rs-dmgroll">Бросить ещё</button></div>';
    } else h += '<div class="rs-f">'+backB()+'<button type="button" class="btn gold big" data-act="rs-dmgroll">'+(R.heal?'Бросить лечение':R.pool?'Бросить запас':'Бросить урон')+'</button></div>';
  }
  if (R.k==="free"){
    h += '<div class="freebar"><button type="button" class="btn" data-act="free-n" data-d="-1">−</button><b>'+R.n+'к'+R.d+'</b><button type="button" class="btn" data-act="free-n" data-d="1">+</button></div>';
    h += '<div class="dmgout"><b class="tot big'+(anim?' spin':'')+'" data-v="'+R.sum+'">'+R.sum+'</b><p class="fr">'+R.r.join(" · ")+'</p></div>';
    h += '<div class="rs-f"><button type="button" class="btn gold" data-act="free-again">Бросить снова</button></div>';
  }
  if (R.k==="note"){ h += R.html; }
  $("#rs-body").innerHTML = h;
  if (anim) spinNums();
}
function backB(){ return R.back ? '<button type="button" class="btn ghost" data-act="rs-back">← к броскам</button>' : ''; }
function tg(k,l,on,dis){ return '<button type="button" class="tgl'+(on?' on':'')+'" data-act="rs-opt" data-k="'+k+'"'+(dis?' disabled':'')+' aria-pressed="'+!!on+'">'+esc(l)+'</button>'; }
function spinNums(){
  if (document.documentElement.classList.contains("calm")) return;
  document.querySelectorAll("#rs .spin").forEach(function(el){
    var v=+el.getAttribute("data-v"), t=0, mx=Math.max(20,Math.abs(v)+6);
    var iv=setInterval(function(){ t++; el.textContent = t<9 ? rnd(mx) : v; if (t>=9){ clearInterval(iv); el.classList.add("land"); } }, 38);
  });
}

/* атаки */
function rollAttack(a){
  openRoll({k:"d20", title:a.name, sub:"атака "+sg(atkHit(a)), bonus:atkHit(a), n:1, atk:{name:a.name, dice:a.dice, mod:atkDmgMod(a), type:a.type}});
}
function dmgDialog(atk, crit, half, title, extra){
  var opt = {crit:!!crit};
  S.res.forEach(function(r,i){ if (r.dmg && resOn(r) && r.reset==="turn" && resLeft(r) && !half) opt["r"+i]=true; });
  if (atk.types && atk.types.length>1 && !opt.dt) opt.dt = atk.type && atk.types.indexOf(atk.type)>=0 ? atk.type : atk.types[0];
  R = {k:"dmg", title:title||("Урон: "+atk.name), sub:diceRu(dmgStr(atk.dice, atk.mod))+" "+(atk.type||""), atk:atk, opt:opt, half:half, out:null};
  if (extra) Object.keys(extra).forEach(function(k){ R[k]=extra[k]; });
  showRS(); renderRS(false);
}
function rollDamage(){
  var a = R.atk, o = R.opt, parts = [], total = 0;
  var p = parseDice(o.alt && a.alt ? a.alt : a.dice), rr = rollTerms(p.terms, o.crit);
  var dt = o.dt || a.type;
  rr.forEach(function(t){ parts.push({l:a.name+(R.heal?"":" ("+(dt||"урон")+")"), d:t.r.join("+"), v:t.sum}); total+=t.sum; });
  var flat = p.flat + (a.mod||0); if (flat){ parts.push({l:"модификатор", d:"", v:flat}); total+=flat; }
  S.res.forEach(function(r,i){
    if (!o["r"+i] || !r.dmg || !resOn(r)) return;
    if (!resLeft(r)) return;
    var v, d="";
    if (/d/i.test(r.dmg)){ var t=rollTerms(parseDice(r.dmg).terms, o.crit); v=t.reduce(function(s,x){return s+x.sum;},0); d=t.map(function(x){return x.r.join("+");}).join("+"); }
    else v = resVal(r.dmg);
    parts.push({l:resLabel(r)+(resDtype(r)?" ("+resDtype(r)+")":""), d:d, v:v}); total+=v;
    r.used = num(r.used)+1; o["r"+i]=false;
  });
  total = Math.max(0,total);
  R.out = {total:total, parts:parts};
  R.out.dt = R.heal||R.pool ? "" : dt;
  addLog((R.heal?"Лечение: ":R.pool?"Запас хитов: ":"Урон: ")+a.name, total, parts.map(function(x){return x.l+" "+x.v;}).join(", ")+(o.crit?" · крит":""));
  save(); render(); renderRS(true);
}

/* заклинания */
function castSpell(i){
  var s = S.spells[i];
  if (!s.lvl){ doCast(i, 0); return; }
  if (s.scroll){ doCast(i, 0); useScroll(s.name); return; }
  var opts = [], aw = resByKey("awrit");
  if (s.feat && freeLeft(s)) opts.push({m:"free", L:s.lvl});
  if (s.ritual){ opts.push({m:"rit", L:s.lvl}); if (aw && resLeft(aw)) opts.push({m:"ritfast", L:s.lvl}); }
  if (canCast(s)) for (var L=s.lvl; L<=slotArr().length; L++) if (slotLeft(L)>0) opts.push({m:"slot", L:L});
  if (!opts.length){ toast(canCast(s) ? "Ячеек "+s.lvl+"+ круга не осталось. Магическое восстановление — после короткого отдыха, всё — после долгого." : "«"+s.name+"» не подготовлено. Подготовить можно после долгого отдыха."); return; }
  if (opts.length===1){ doCast(i, opts[0].L, opts[0].m); return; }
  var upcastable = s.upcast || s.beamsUp || /На больших кругах/.test(s.desc||"");
  if (!upcastable && opts.every(function(o){ return o.m==="slot"; })){ doCast(i, opts[0].L, "slot"); return; }
  openModal('<h2>'+esc(s.name)+'</h2><p>Как наложить?</p><div class="slotpick">'+opts.map(function(o){
    var L=o.L, note = s.dice && s.upcast ? diceRu(s.kind==="heal"?dmgStr(upDice(s,L), s.addMod?M(spAb(s)):0):upDice(s,L)) : s.beamsUp ? beamsOf(s,L)+" луча" : "";
    if (o.m==="free") return '<button type="button" class="btn gold" data-act="cast-at" data-i="'+i+'" data-l="'+L+'" data-m="free"><b>Без ячейки · раз в день</b><small>«Подарок фей» · вернётся после долгого отдыха</small></button>';
    if (o.m==="rit") return '<button type="button" class="btn" data-act="cast-at" data-i="'+i+'" data-l="'+L+'" data-m="rit"><b>Ритуал</b><small>на 10 минут дольше · без ячейки'+(canCast(s)?'':' · не нужно готовить')+'</small></button>';
    if (o.m==="ritfast") return '<button type="button" class="btn" data-act="cast-at" data-i="'+i+'" data-l="'+L+'" data-m="ritfast"><b>Ритуал за обычное время</b><small>Пробуждённая книга · раз в долгий отдых · без ячейки</small></button>';
    return '<button type="button" class="btn'+(L===s.lvl&&!opts.some(function(x){return x.m!=="slot";})?' gold':'')+'" data-act="cast-at" data-i="'+i+'" data-l="'+L+'" data-m="slot"><b>Ячейка · '+L+' круг</b><small>осталось '+slotLeft(L)+(note?' · '+note:'')+(function(){ var own=typesOf(s); if (!own.length) return ''; var ex=paletteAt(L).filter(function(t){ return own.indexOf(t)<0; }); return ex.length?' · книга: ещё '+ex.join(", "):''; })()+'</small></button>';
  }).join("")+'</div>', "pick-m");
}
function doCast(i, L, mode){
  var s = S.spells[i], msg = [];
  mode = mode || (L>0 ? "slot" : "");
  if (mode==="slot" && L>0) S.slotsUsed[L-1] = num(S.slotsUsed[L-1])+1;
  if (mode==="free") s.freeUsed = true;
  if (mode==="ritfast"){ var aw=resByKey("awrit"); if (aw) aw.used = num(aw.used)+1; }
  if (s.conc){
    if (S.conc && S.conc!==s.name) msg.push("Концентрация на «"+S.conc+"» прервана.");
    S.conc = s.name; S.concL = L || 0;
  }
  if (mode!=="rit"){ if (/Бонусное/.test(s.time||"")) S.turn.b = 1; else if (s.time==="Действие") S.turn.a = 1; else if (s.time==="Реакция") S.turn.r = 1; }
  if (s.key==="mageArmor"){ S.mageArmor = true; msg.push("Доспехи мага: КД "+acVal()+" на 8 часов (если на себя)."); }
  if (s.key==="shield"){ S.shieldOn = true; msg.push("Щит: КД "+acVal()+" до начала твоего хода."); }
  if (s.key==="absorb") msg.push("Сопротивление этой стихии до начала твоего хода; первое рукопашное попадание в твой ход — +"+(L>1?L:1)+"к6 того же вида.");
  if (s.key==="familiar"){ S.owl.out = true; S.owl.hp = G.OWL.hp; msg.push("Сова слезает с плеча и смотрит поверх очков."); }
  addLog("Наложено: "+s.name, "", mode==="slot"?"ячейка "+L+" круга":mode==="free"?"без ячейки (черта)":mode==="rit"?"ритуал":mode==="ritfast"?"ритуал за обычное время":s.scroll?"свиток":"заговор");
  save(); render(); closeModal();
  var Lc = L || s.lvl, pal = mode==="slot" ? paletteAt(L) : [], own = typesOf(s);
  var types = own.length ? own.concat(pal.filter(function(t){ return own.indexOf(t)<0; })) : [];
  var awoken = types.length > own.length;
  if (s.kind==="attack"){
    var n = beamsOf(s, Lc);
    openRoll({k:"d20", title:s.name, sub:"атака заклинанием "+sg(sAtk(s))+(n>1?" · "+n+" луча":""), bonus:sAtk(s), n:n, atk:{name:s.name, dice:upDice(s, L)||"1d6", mod:s.addMod?M(spAb(s)):0, type:s.type, types:types, awoken:awoken}});
  } else if (s.kind==="save" && s.dice){
    dmgDialog({name:s.name, dice:upDice(s, L), alt:s.alt?upDice({dice:s.alt, cantrip:s.cantrip, lvl:s.lvl}, L):"", mod:0, type:s.type, types:types, awoken:awoken}, false, !!s.half, s.name+" · Сл "+sDC(s)+" "+(ABN[s.save]?ABN[s.save][2]:""), {noCrit:true, saveNote: s.half ? "" : "при успехе спасброска — ничего"});
  } else if (s.kind==="auto"){
    dmgDialog({name:s.name, dice:upDice(s, L), mod:0, type:s.type, types:s.pool?[]:types, awoken:awoken}, false, false, s.name+(L>s.lvl?" · "+L+" круг":""), {noCrit:true, pool:!!s.pool, sub: s.pool ? diceRu(upDice(s, L))+" — запас хитов" : ""});
  } else if (s.kind==="heal"){
    dmgDialog({name:s.name, dice:upDice(s, L), mod:s.addMod?M(spAb(s)):0, type:""}, false, false, s.name+(L>s.lvl?" · "+L+" круг":""), {noCrit:true, heal:true});
  } else if (s.kind==="save"){
    msg.unshift("«"+s.name+"»: спасбросок "+(ABN[s.save]?ABN[s.save][2]:"")+", Сл "+sDC(s)+(L>s.lvl&&s.lvl>0?" · целей больше на "+(L-s.lvl):"")+".");
  } else if (!s.key) msg.unshift("«"+s.name+"» наложено"+(mode==="slot"?", ячейка "+L+" круга":mode==="rit"?" ритуалом":"")+".");
  if (msg.length) toast(msg.join(" "));
}
/* палочка волшебных стрел */
function useWand(n){
  if (S.wand.gone || wandLeft()<n){ toast("Зарядов не хватает."); return; }
  S.wand.left = wandLeft()-n; S.turn.a = 1;
  addLog("Палочка волшебных стрел", "−"+n, "дротиков: "+(n+2));
  save(); render();
  dmgDialog({name:"Волшебная стрела", dice:(n+2)+"d4+"+(n+2), mod:0, type:"силовым полем"}, false, false, "Палочка · "+(n+2)+" дротика", {noCrit:true, sub:(n+2)+" дротика по 1к4+1 · каждый попадает сам · цели на выбор"});
  if (!wandLeft()) setTimeout(function(){ toastAct("Последний заряд. Брось к20: на 1 палочка рассыпается в пыль.", "Бросить к20", "wand-break", 0); }, 400);
}
/* магическое восстановление */
var AR = null;
function arecModal(){
  var r = resByKey("arec"); if (!r || !resLeft(r)){ toast("Магическое восстановление уже было сегодня."); return; }
  AR = AR || {add:[0,0,0,0,0,0,0,0,0]};
  var budget = arecMax() - AR.add.reduce(function(a,v,i){ return a+v*(i+1); },0);
  var rows = slotArr().map(function(n,i){ var L=i+1, spent=num(S.slotsUsed[i]); if (L>=6) return ''; 
    return '<div class="resrow"><div><b>'+L+' круг</b><small>потрачено '+spent+' · вернуть '+AR.add[i]+'</small></div><div class="cbtn"><button type="button" class="btn small" data-act="arec-add" data-l="'+L+'" data-d="-1"'+(AR.add[i]?'':' disabled')+'>−</button><button type="button" class="btn small gold" data-act="arec-add" data-l="'+L+'" data-d="1"'+(AR.add[i]<spent && budget>=L?'':' disabled')+'>+</button></div></div>'; }).join("");
  openModal('<h2>Магическое восстановление</h2><p>После короткого отдыха, раз в день. Суммарный круг — до <b>'+arecMax()+'</b>, осталось <b>'+budget+'</b>.</p>'+rows+
    '<button type="button" class="btn gold wide" data-act="arec-do"'+(AR.add.some(function(v){return v;})?'':' disabled')+'>Вернуть ячейки</button>', "pick-m");
}

/* ---------------- log ---------------- */
function addLog(t, v, d){ S.log.unshift({t:Date.now(), n:t, v:v, d:d}); if (S.log.length>40) S.log.length=40; save(); }
function logHtml(){
  return '<h2>Журнал бросков</h2>'+(S.log.length? '<ul class="log">'+S.log.map(function(l){ var dt=new Date(l.t); return '<li><time>'+String(dt.getHours()).padStart(2,"0")+":"+String(dt.getMinutes()).padStart(2,"0")+'</time><span>'+esc(l.n)+'<small>'+esc(l.d||"")+'</small></span><b>'+esc(l.v)+'</b></li>'; }).join("")+'</ul><button type="button" class="btn small" data-act="log-clear">Очистить</button>' : '<p class="empty">Ещё ничего не бросали.</p>');
}

/* ---------------- modal ---------------- */
function openModal(h, cls){ var m=$("#modal"); $("#m-body").innerHTML=h; m.className="modal "+(cls||""); m.hidden=false; requestAnimationFrame(function(){ m.classList.add("open"); }); }
function closeModal(){ var m=$("#modal"); if (m.hidden) return; m.classList.remove("open"); setTimeout(function(){ m.hidden=true; }, 180); }

var HPV = "", HPWHO = "me";
function hpModal(mode, who){
  HPV = ""; HPWHO = "me";
  var now = '<div class="hpnow"><b>'+S.hp+'</b> / '+hpMax()+(S.temp?' <em>+'+S.temp+' врем.</em>':'')+'</div>';
  openModal('<h2>Хиты</h2>'+now+
    '<div class="hpin" id="hpv">0</div><div class="pad">'+[1,2,3,4,5,6,7,8,9,"⌫",0,"C"].map(function(k){ return '<button type="button" data-act="pad" data-k="'+k+'">'+k+'</button>'; }).join("")+'</div>'+
    '<div class="row3"><button type="button" class="btn bad'+(mode==="dmg"?' pre':'')+'" data-act="hp-apply" data-m="dmg">Урон</button><button type="button" class="btn good'+(mode==="heal"?' pre':'')+'" data-act="hp-apply" data-m="heal">Лечение</button>'+'<button type="button" class="btn'+(mode==="temp"?' pre':'')+'" data-act="hp-apply" data-m="temp">Врем. хиты</button>'+'</div>', "hpm");
}
function applyHP(m, v){
  if (!v) { closeModal(); return; }
  if (m==="dmg"){
    var t = Math.min(S.temp, v); S.temp -= t; var rest = v - t;
    var wasDown = S.hp<=0, before = S.hp;
    S.hp = Math.max(0, S.hp - rest);
    if (wasDown && rest>0){ S.death.f = Math.min(3, S.death.f+1); toast("Урон без сознания — провал спасброска от смерти."); }
    else if (before>0 && S.hp===0 && rest - before >= hpMax()) toast("Мгновенная смерть: урон сверх нуля ≥ максимуму хитов.");
    if (S.conc && rest+t>0){ var dc=Math.max(10, Math.floor(v/2)); toastAct("Концентрация на «"+S.conc+"»: спасбросок ТЕЛ Сл "+dc, "Бросить", "conc-save", dc); }
    addLog("Получен урон", -v, t?("врем. хиты поглотили "+t):"");
  } else if (m==="heal"){
    if (S.hp<=0){ S.death={s:0,f:0}; }
    S.hp = Math.min(hpMax(), S.hp + v); addLog("Лечение", "+"+v, "");
  } else { S.temp = Math.max(S.temp, v); addLog("Временные хиты", v, "берётся большее"); }
  save(); closeModal(); render();
}
/* ---------------- toast ---------------- */
function toast(t){ var el=$("#toast"); el.innerHTML=esc(t); el.hidden=false; el.classList.add("on"); clearTimeout(toast.t); toast.t=setTimeout(function(){ el.classList.remove("on"); setTimeout(function(){ el.hidden=true; },200); }, 3600); }
function toastAct(t, l, act, v){ var el=$("#toast"); el.innerHTML=esc(t)+' <button type="button" class="btn small gold" data-act="'+act+'" data-v="'+v+'">'+esc(l)+'</button>'; el.hidden=false; el.classList.add("on"); clearTimeout(toast.t); toast.t=setTimeout(function(){ el.classList.remove("on"); setTimeout(function(){ el.hidden=true; },200); }, 9000); }

/* ---------------- rests ---------------- */
function restModal(k){
  if (k==="short"){
    var ar = resByKey("arec");
    openModal('<h2>Короткий отдых</h2><p>Ячейки на коротком отдыхе сами <b>не</b> возвращаются — для этого Магическое восстановление.</p>'+
      '<p>Кости хитов: <b>'+C("hd")+'</b> — к'+S.hdDie+' '+sg(M("con"))+' за каждую.</p>'+
      (ar && resLeft(ar) ? '<p class="hint">Магическое восстановление: ячейки суммарным кругом до '+arecMax()+'. Раз в день.</p>' : '<p class="hint">Магическое восстановление сегодня уже было.</p>')+
      '<div class="row3"><button type="button" class="btn" data-act="hd-roll">Потратить кость хитов</button><button type="button" class="btn" data-act="arec"'+(ar&&resLeft(ar)?'':' disabled')+'>Магическое восстановление</button><button type="button" class="btn gold" data-act="rest-do" data-k="short">Отдохнуть</button></div>');
  } else {
    openModal('<h2>Долгий отдых</h2><p>Хиты до максимума, все ячейки, Магическое восстановление, ритуал за обычное время, «Туманный шаг» и «Приказ» без ячейки, половина костей хитов. Концентрация прерывается, Доспехи мага истекают. На рассвете палочка получает 1к6+1 зарядов.</p><p class="hint">После отдыха можно заново выбрать подготовленные заклинания на вкладке «Чары».</p><button type="button" class="btn gold wide" data-act="rest-do" data-k="long">Спать до рассвета</button>');
  }
}
function doRest(k){
  S.res.forEach(function(r){ if (r.reset==="none") return; if (r.reset!=="long" || k==="long") r.used = 0; });
  var extra = "";
  if (k==="long"){
    S.fac.sendUsed = 0; S.mageArmor = false; S.shieldOn = false;
    S.spells.forEach(function(x){ if (x.feat) x.freeUsed = false; });
    S.slotsUsed = [0,0,0,0,0,0,0,0,0];
    S.hp = hpMax(); S.temp = 0; S.death = {s:0,f:0};
    S.hdUsed = Math.max(0, num(S.hdUsed) - Math.max(1, Math.floor(hdTotal()/2)));
    S.conc = ""; S.concL = 0;
    if (!S.wand.gone && wandLeft()<7){ var wr = rnd(6)+1, before = wandLeft(); S.wand.left = Math.min(7, before+wr); extra = " Палочка: +"+wr+" (1к6+1) → "+S.wand.left+"/7."; addLog("Палочка: рассвет", "+"+(S.wand.left-before), "1к6+1 = "+wr); }
  }
  S.turn = {a:0,b:0,r:0,m:0};
  addLog(k==="long"?"Долгий отдых":"Короткий отдых","","");
  save(); closeModal(); render(); toast(k==="long"?"Утро. Свежая рубашка, бальзам на руки, книга открыта на нужной странице."+extra:"Передышка. Пара строк в Глоссарий, глоток воды — можно дальше.");
}
function spendHD(){
  if (num(S.hdUsed) >= hdTotal()){ toast("Костей хитов не осталось."); return; }
  S.hdUsed = num(S.hdUsed)+1;
  var r = rnd(num(S.hdDie)||8), v = Math.max(0, r + M("con"));
  S.hp = Math.min(hpMax(), S.hp + v); if (S.hp>0) S.death={s:0,f:0};
  addLog("Кость хитов", "+"+v, "к"+S.hdDie+" "+r+" "+sg(M("con")));
  save(); render(); if (!$("#modal").hidden) restModal("short");
  toast("Кость хитов: "+r+" "+sg(M("con"))+" = +"+v+" хитов.");
}

/* ---------------- death ---------------- */
function rollDeath(){
  var r = rnd(20), msg;
  if (r===20){ S.hp=1; S.death={s:0,f:0}; msg="НАТ 20! Эндер поднимается с 1 хитом и стирает кровь с татуировки: «Ещё не дописал»."; }
  else if (r===1){ S.death.f=Math.min(3,S.death.f+2); msg="Единица — два провала."; }
  else if (r>=10){ S.death.s=Math.min(3,S.death.s+1); msg="Успех."; }
  else { S.death.f=Math.min(3,S.death.f+1); msg="Провал."; }
  if (S.death.s>=3 && S.hp<=0){ msg+=" Три успеха — стабилизирован."; }
  if (S.death.f>=3){ msg+=" Три провала. Глоссарий остался недописанным…"; }
  addLog("Спасбросок от смерти", r, msg);
  save(); render();
  R = {k:"note", title:"Спасбросок от смерти", html:'<div class="dmgout">'+hexD(r, r===20?"crit":r===1?"fumble":"")+'<p class="rmsg">'+esc(msg)+'</p></div>'}; showRS(); renderRS(false);
}

/* ---------------- menu ---------------- */
function menuHtml(){
  return '<h2>Меню Эндера</h2><div class="menu">'+
    '<button type="button" class="btn" data-act="rest" data-k="short">Короткий отдых</button><button type="button" class="btn" data-act="rest" data-k="long">Долгий отдых</button>'+
    '<button type="button" class="btn" data-act="log">Журнал бросков</button><button type="button" class="btn" data-act="mirror">Портрет</button>'+
    '<button type="button" class="btn" data-act="export">Экспорт героя</button><button type="button" class="btn" data-act="import">Импорт героя</button>'+
    '<button type="button" class="btn" data-act="install" '+(deferred?'':'hidden')+'>Установить на планшет</button>'+
    '<button type="button" class="btn'+(wakeOn?' on':'')+'" data-act="wake">'+(wakeOn?'✓ ':'')+'Не гасить экран</button>'+
    '</div><h3>Тема</h3><div class="pals">'+PALS.map(function(p){ return '<button type="button" class="pal'+(p.k===pal?' on':'')+'" data-act="pal" data-k="'+p.k+'" style="background:'+p.c[1]+';color:'+(p.k==="parchment"?"#2a2116":"#efe6d2")+';border-color:'+p.c[2]+'"><span class="sw">'+p.c.map(function(c){return '<i style="background:'+c+'"></i>';}).join("")+'</span><b>'+p.n+'</b><small>'+p.d+'</small></button>'; }).join("")+'</div>'+
    '<label class="calm-l"><input type="checkbox" class="chk" data-act="calm"'+(document.documentElement.classList.contains("calm")?' checked':'')+'> Без анимаций</label>'+
    '<details class="danger"><summary>Сброс</summary><p>Вернуть лист к исходному Эндеру. Сначала сделай экспорт, если жалко.</p><button type="button" class="btn bad" data-act="reset">Сбросить лист</button></details>';
}

/* ---------------- портрет ---------------- */
function showMirror(){
  var m=$("#mirror");
  m.innerHTML = '<div class="mir-in"><div class="frame"><img src="img/portrait.webp" alt="Эндер в своей мастерской"></div><p class="mir-q">«'+esc(S.quote)+'»</p><small>тап — закрыть</small></div>';
  m.hidden=false; requestAnimationFrame(function(){ m.classList.add("open"); });
}

/* ---------------- export / import ---------------- */
function doExport(){
  var name = (S.name||"герой").replace(/[^\wа-яё\- ]/gi,"").trim() || "герой";
  var blob = new Blob([JSON.stringify(S,null,1)], {type:"application/json"});
  var file = null; try { file = new File([blob], name+".ender.json", {type:"application/json"}); } catch(e){}
  if (file && navigator.canShare && navigator.canShare({files:[file]})){
    navigator.share({files:[file], title:name}).catch(function(){});
  } else {
    var a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name+".ender.json"; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  toast("Копия героя сохранена.");
}
$("#imp").addEventListener("change", function(e){
  var f = e.target.files[0]; if (!f) return;
  var rd = new FileReader();
  rd.onload = function(){ try { var o=JSON.parse(rd.result); if (!o || !o.abil || !o.spells || o.bard!==undefined || o.wlk!==undefined || o.sling || o.pact) throw 0; S = normalize(o); save(); closeModal(); render(); toast("Герой загружен: "+S.name); } catch(err){ toast("Это не файл этого листа."); } };
  rd.readAsText(f); e.target.value="";
});

/* ---------------- install & wake ---------------- */
var deferred = null;
window.addEventListener("beforeinstallprompt", function(e){ e.preventDefault(); deferred = e; });
var wakeOn = false, wakeLock = null;
function setWake(on){
  wakeOn = on;
  if (on && navigator.wakeLock){ navigator.wakeLock.request("screen").then(function(l){ wakeLock=l; }).catch(function(){ wakeOn=false; toast("Экран не удержать в этом браузере."); }); }
  if (!on && wakeLock){ wakeLock.release(); wakeLock=null; }
  if (on && !navigator.wakeLock){ wakeOn=false; toast("Этот браузер не умеет держать экран."); }
}
document.addEventListener("visibilitychange", function(){ if (wakeOn && document.visibilityState==="visible") setWake(true); });

/* ---------------- events ---------------- */
function onField(e){
  var el = e.target; if (!el.matches || !el.matches("[data-p]")) return;
  if (!EDIT) return;
  var p = el.getAttribute("data-p"), v;
  if (el.type==="checkbox") v = el.checked;
  else if (el.getAttribute("data-t")==="num") v = el.value.trim()==="" ? "" : num(el.value);
  else v = el.value;
  if (/^spells\.\d+\.lvl$/.test(p)) v = Math.max(0, Math.min(9, num(v)));
  setPath(S, p, v);
  if (p==="wiz") S.level = lvl();
  if (S.hp > hpMax()) S.hp = hpMax();
  if (el.tagName==="TEXTAREA") fit(el);
  if (/^coins\./.test(p)){ var g=document.querySelector("[data-c-gold]"); if (g) g.textContent=goldTotal(); }
  refreshCalc(); renderTop(); save();
  if (p==="wiz"){ clearTimeout(onField.t); onField.t=setTimeout(function(){ var a=document.activeElement, ap=a&&a.getAttribute&&a.getAttribute("data-p"); render(); if (ap){ var n=document.querySelector('[data-p="'+ap+'"]'); if (n){ n.focus(); } } }, 500); }
}
document.addEventListener("input", onField);
document.addEventListener("pointerdown", function(e){ var f=e.target.closest && e.target.closest(".locked"); if (f && !EDIT){ clearTimeout(toast.lk); toast.lk=setTimeout(function(){ toast("Включи «✎ Правка», чтобы менять."); }, 60); } });
document.addEventListener("change", function(e){
  if (e.target.matches && e.target.matches("[data-act=calm]")){ document.documentElement.classList.toggle("calm", e.target.checked); try{ localStorage.setItem(CKEY, e.target.checked?"1":""); }catch(x){} return; }
  if (e.target.matches && e.target.matches("select[data-p], input[type=checkbox][data-p]")) onField(e);
});

document.addEventListener("click", function(e){
  var tab = e.target.closest("[data-tab]");
  if (tab){ view = tab.getAttribute("data-tab"); try{ localStorage.setItem(VKEY,view); }catch(x){} hideCast(); render(); window.scrollTo({top:0}); return; }
  var b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  var act = b.getAttribute("data-act"), i = +b.getAttribute("data-i"), k = b.getAttribute("data-k"), src = b.getAttribute("data-src");
  if (!EDIT && EDIT_ONLY.indexOf(act)>=0){ toast("Включи «✎ Правка», чтобы менять."); return; }
  switch (act){
    case "edit": EDIT=!EDIT; render(); toast(EDIT?"Режим правки: меняй цифры, списки и владения.":"Лист закрыт от случайных правок."); break;
    case "menu": openModal(menuHtml(), "menu-m"); break;
    case "m-close": closeModal(); break;
    case "rs-close": closeRS(); break;
    case "hp": hpModal(b.getAttribute("data-mode")||"dmg"); break;
    case "pad": var kk=b.getAttribute("data-k"); if (kk==="⌫") HPV=HPV.slice(0,-1); else if (kk==="C") HPV=""; else if (HPV.length<4) HPV+=kk; $("#hpv").textContent = HPV||"0"; break;
    case "hp-apply": applyHP(b.getAttribute("data-m"), num(HPV)); break;
    case "roll-init": openRoll({k:"d20", title:"Инициатива", sub:"Ловкость "+sg(M("dex"))+(jat()?" · мастер на все руки "+sg(jat()):"")+(num(S.initBonus)?" · прочее "+sg(num(S.initBonus)):""), bonus:initB()}); break;
    case "check": openRoll({k:"d20", title:"Проверка: "+ABN[k][2], sub:jat()?"мастер на все руки "+sg(jat()):"", bonus:checkB(k)}); break;
    case "save": openRoll({k:"d20", title:"Спасбросок: "+ABN[k][2], sub:S.saveProf[k]?"с владением":"", bonus:saveB(k)}); break;
    case "skill": openRoll({k:"d20", title:SKN[k][1], sub:ABN[SKN[k][2]][2]+(skP(k)?(skP(k)>1?" · экспертиза":" · владение"):(jat()?" · мастер на все руки":"")), bonus:skillB(k)}); break;
    case "atk": rollAttack(S.attacks[i]); break;
    case "dmg": var at=S.attacks[i]; dmgDialog({name:at.name, dice:at.dice, mod:atkDmgMod(at), type:at.type}, false, false); break;
    case "free-tog": var fs=S.spells[i]; if (fs) fs.freeUsed = !fs.freeUsed; save(); render(); break;
    case "prep-tog": var ps=S.spells[i]; if (!ps) break; if (!ps.prep && prepCount()>=prepMax()){ toast("Подготовлено уже "+prepCount()+" из "+prepMax()+" — сними что-нибудь другое."); break; } ps.prep=!ps.prep; save(); render(); break;
    case "ma-tog": S.mageArmor=!S.mageArmor; save(); render(); toast(S.mageArmor?"Доспехи мага: КД "+acVal()+".":"Доспехи мага сняты: КД "+acVal()+"."); break;
    case "sh-tog": S.shieldOn=!S.shieldOn; if (S.shieldOn) S.turn.r=1; save(); render(); break;
    case "wand-open": view="fight"; try{ localStorage.setItem(VKEY,view); }catch(x){} render(); var wc=document.querySelector(".book-c"); if (wc) wc.scrollIntoView({block:"center", behavior:"smooth"}); break;
    case "wand-pip": if (S.wand.gone) break; var wn=+b.getAttribute("data-n"), wl=wandLeft(); S.wand.left = wn<wl ? wn : wn+1; save(); render(); break;
    case "wand-use": useWand(+b.getAttribute("data-n")); break;
    case "wand-break": $("#toast").hidden=true; var wb=rnd(20); if (wb===1){ S.wand.gone=true; addLog("Палочка рассыпалась", 1, "к20 = 1"); } else addLog("Палочка уцелела", wb, "к20"); save(); render();
      R = {k:"note", title:"Последний заряд", html:'<div class="dmgout">'+hexD(wb, wb===1?"fumble":"")+'<p class="rmsg">'+(wb===1?"Палочка трескается и осыпается лавандовой пылью.":"Палочка уцелела. На рассвете зарядится.")+'</p></div>'}; showRS(); renderRS(false); break;
    case "arec": AR = null; arecModal(); break;
    case "arec-add": var al=+b.getAttribute("data-l"), ad=+b.getAttribute("data-d"); AR.add[al-1]=Math.max(0, AR.add[al-1]+ad); arecModal(); break;
    case "arec-do": var rr=resByKey("arec"); if (!rr || !resLeft(rr) || !AR) break; var got=[];
      AR.add.forEach(function(v,ix){ if (v){ S.slotsUsed[ix]=Math.max(0, num(S.slotsUsed[ix])-v); got.push(v+"×"+(ix+1)+" круг"); } });
      rr.used=num(rr.used)+1; AR=null; addLog("Магическое восстановление", "", got.join(", ")); save(); closeModal(); render(); toast("Страницы перелистаны, формулы снова в памяти: "+got.join(", ")+"."); break;
    case "owl-call": S.owl.out=true; if (!num(S.owl.hp)) S.owl.hp=G.OWL.hp; S.turn.a=1; save(); render(); toast("Контур отслаивается от плеча — сова на месте. Если её хиты падали до 0, нужен новый ритуал."); break;
    case "owl-away": S.owl.out=false; save(); render(); toast("Сова ложится на кожу рисунком."); break;
    case "owl-hit": S.owl.hp=Math.max(0, num(S.owl.hp)-1); if (!S.owl.hp){ S.owl.out=false; toast("Сова рассыпалась тушью. Нужен ритуал «Поиск фамильяра»."); } save(); render(); break;
    case "rs-dt": if (R && R.opt){ R.opt.dt=k; renderRS(false); } break;
    case "res-heal": var rh=S.res[i]; if (!resLeft(rh)) break; rh.used=num(rh.used)+1; S.turn.a=1; save(); render(); dmgDialog({name:rh.name, dice:healDice(rh), mod:0, type:""}, false, false, rh.name, {noCrit:true, heal:true, sub:diceRu(healDice(rh))+" хитов · осталось "+resLeft(rh)+"/"+resMax(rh)}); break;
    case "fame": S.fac.fame=Math.max(0,num(S.fac.fame)+(+b.getAttribute("data-d"))); save(); render(); break;
    case "pf": S.fac.pf=Math.max(0,num(S.fac.pf)+(+b.getAttribute("data-d"))); save(); render(); break;
    case "dt": S.downtime=Math.max(0,num(S.downtime)+(+b.getAttribute("data-d"))); save(); render(); break;
    case "fac-work": var wd=G.ZH.work[fRank()]||30; if (num(S.downtime)<wd){ toast("Нужно "+wd+" дней простоя."); break; } S.downtime=num(S.downtime)-wd; S.fac.fame=num(S.fac.fame)+1; S.fac.pf=num(S.fac.pf)+1; addLog("Фракционная работа", "+1 слава", wd+" дней простоя"); save(); render(); toast("Сеть довольна: +1 очко славы."); break;
    case "rank-up": var nx=G.ZH.ranks[fRank()]; if (!nx || !rankReady(nx)) break; S.fac.rank=nx.n; addLog("Новый ранг в Сети", nx.name, "ранг "+nx.n); save(); render(); toast("Ранг «"+nx.name+"». "+nx.quote); break;
    case "rank-down": S.fac.rank=Math.max(0,fRank()-1); while (S.fac.items.length>itemPicks()) S.fac.items.pop(); save(); render(); break;
    case "fac-sub": S.fac.sub = fDoom() ? "" : "doom"; save(); render(); toast(fDoom()?"Рейдеры Рока: новый Жентарим, власть через торговлю.":"Основная Сеть."); break;
    case "fitem": var nmI=k, ix=S.fac.items.indexOf(nmI); if (ix>=0) S.fac.items.splice(ix,1); else if (S.fac.items.length<itemPicks()) S.fac.items.push(nmI); save(); render(); break;
    case "cons-pick": S.fac.cons=k; S.fac.consUsed=false; save(); render(); break;
    case "cons-new": S.fac.consUsed=false; save(); render(); toast("Новое приключение — можно выбрать расходник заново."); break;
    case "cons-use":
      var cz=G.ZH.cons[S.fac.cons]; if (!cz || S.fac.consUsed) break; S.fac.consUsed=true; addLog("Расходник Сети: "+cz.name, "", cz.eff); save(); render();
      if (cz.dice) dmgDialog({name:cz.name, dice:cz.dice, mod:0, type:cz.type}, false, !!cz.half, cz.name, {noCrit:true, sub:cz.eff}); else toast(cz.name+": "+cz.eff); break;
    case "send": var sn=+b.getAttribute("data-n"), smx2=sendMax(); S.fac.sendUsed = sn < smx2-num(S.fac.sendUsed) ? smx2-sn : smx2-sn-1; S.fac.sendUsed=Math.max(0,Math.min(smx2,S.fac.sendUsed)); save(); render(); break;
    case "snake": var d4=rnd(4); openRoll({k:"d20", title:"Запугивание · змея", sub:"навык "+sg(skillB("itm"))+" + татуировка 1к4 ("+d4+")", bonus:skillB("itm")+d4}); break;
    case "cast-show": showCast(i, src); break;
    case "cast-close": hideCast(); break;
    case "cast-var": var cs=srcList(src)[i]; cs.vsel=+k; save(); var fl=$("#cast-fl"); if (fl){ fl.innerHTML=nl(cs.variants[+k].t); fl.classList.remove("swap"); void fl.offsetWidth; fl.classList.add("swap"); } document.querySelectorAll(".cast-vars button").forEach(function(y){ y.classList.toggle("on", y.getAttribute("data-k")===k); }); break;
    case "var-add": var vs=S.spells[i]; if (!vs.variants||!vs.variants.length) vs.variants=[{n:"Вариант 1", t:vs.flavor||""}]; vs.variants.push({n:"Вариант "+(vs.variants.length+1), t:""}); save(); render(); break;
    case "var-del": var vd=S.spells[i]; vd.variants.splice(+k,1); if (vd.variants.length===1){ vd.flavor=vd.variants[0].t; vd.variants=[]; } vd.vsel=0; save(); render(); break;
    case "sp-atk": hideCast(); var s=S.spells[i]; openRoll({k:"d20", title:s.name, sub:"атака заклинанием "+sg(sAtk(s)), bonus:sAtk(s), n:beamsOf(s), atk:{name:s.name, dice:s.dice||"1d10", mod:s.addMod?M(spAb(s)):0, type:s.type}}); break;
    case "sp-cast": hideCast(); castSpell(i); break;
    case "cast-at": doCast(i, +b.getAttribute("data-l"), b.getAttribute("data-m")||"slot"); break;
    case "sp-repeat": var rs=S.spells[i]; S.turn.b=1; save(); render(); dmgDialog({name:rs.name, dice:upDice(rs, num(S.concL)||rs.lvl), mod:0, type:rs.type}, false, false, rs.name+" · бонусным действием", {noCrit:true, saveNote: rs.save ? "держит или носит — спасбросок "+ABN[rs.save][2]+" Сл "+sDC()+", иначе роняет" : ""}); break;
    case "heal-self": if (R && R.out){ var hv=R.out.total; if (S.hp<=0) S.death={s:0,f:0}; S.hp=Math.min(hpMax(), S.hp+hv); addLog("Лечение себя", "+"+hv, ""); save(); render(); closeRS(); toast("+"+hv+" хитов."); } break;
    case "rs-mode": R.mode=+b.getAttribute("data-m"); R.rows=R.rows.map(function(){return d20();}); logD20(); renderRS(true); break;
    case "rs-reroll": R.rows=R.rows.map(function(){return d20();}); logD20(); renderRS(true); break;
    case "rs-dmg": var prev=R, row=R.rows[+b.getAttribute("data-row")], crit=kept(row)===20; dmgDialog(R.atk, crit, false); R.back=prev; R.title="Урон: "+prev.atk.name+(prev.rows.length>1?" · #"+(+b.getAttribute("data-row")+1):""); renderRS(false); break;
    case "rs-back": R=R.back; renderRS(false); break;
    case "rs-opt": R.opt[k]=!R.opt[k]; renderRS(false); break;
    case "rs-dmgroll": rollDamage(); break;
    case "free": R={k:"free", d:+b.getAttribute("data-d"), n:1}; showRS(); freeRoll(); break;
    case "free-n": R.n=Math.max(1,Math.min(20,R.n+(+b.getAttribute("data-d")))); freeRoll(); break;
    case "free-again": freeRoll(); break;
    case "res": var r=S.res[i], n=+b.getAttribute("data-n"), mx=resMax(r); var avail = n < mx-num(r.used); r.used = avail ? mx-n : mx-n-1; r.used=Math.max(0,Math.min(mx,r.used)); save(); render(); break;
    case "insp": S.insp=!S.insp; save(); render(); break;
    case "eco": S.turn[k]=S.turn[k]?0:1; save(); render(); break;
    case "new-turn": S.turn={a:0,b:0,r:0,m:0}; S.res.forEach(function(r){ if (r.reset==="turn") r.used=0; }); var hadSh=S.shieldOn; S.shieldOn=false; save(); render(); toast(hadSh?"Новый ход. Щит гаснет.":"Новый ход."); break;
    case "slot-toggle": var L=+b.getAttribute("data-l"), left=slotLeft(L), nn=+b.getAttribute("data-n"), smx=slotMax(L); S.slotsUsed[L-1] = nn<left ? smx-nn : smx-nn-1; S.slotsUsed[L-1]=Math.max(0,Math.min(smx,S.slotsUsed[L-1])); save(); render(); break;
    case "slot-spend": view="magic"; try{ localStorage.setItem(VKEY,view); }catch(x){} render(); window.scrollTo({top:0}); break;
    case "conc-drop": if (S.conc) toast("Концентрация на «"+S.conc+"» прервана."); S.conc=""; S.concL=0; save(); render(); break;
    case "conc-save": var dc=+b.getAttribute("data-v"); $("#toast").hidden=true; openRoll({k:"d20", title:"Концентрация: "+(S.conc||""), sub:"спасбросок Телосложения, Сл "+dc, bonus:saveB("con"), dc:dc}); break;
    case "death": var dk=k, dn=+b.getAttribute("data-n"); S.death[dk] = S.death[dk]>dn ? dn : dn+1; save(); render(); break;
    case "roll-death": rollDeath(); break;
    case "hd-roll": spendHD(); break;
    case "rest": restModal(k); break;
    case "rest-do": doRest(k); break;
    case "tog-save": if (!EDIT){ openRoll({k:"d20", title:"Спасбросок: "+ABN[k][2], bonus:saveB(k)}); break; } S.saveProf[k]=S.saveProf[k]?0:1; save(); render(); break;
    case "tog-skill": if (!EDIT){ openRoll({k:"d20", title:SKN[k][1], bonus:skillB(k)}); break; } S.skills[k]=(skP(k)+1)%3; save(); render(); break;
    case "add": addItem(b.getAttribute("data-l")); break;
    case "del": var l=b.getAttribute("data-l"); var nm = (S[l][i]&&S[l][i].name)||"запись"; if (confirmDel(b)) { S[l].splice(i,1); save(); render(); toast("Удалено: "+nm); } break;
    case "coin": var ck=k; S.coins[ck]=Math.max(0,num(S.coins[ck])+(+b.getAttribute("data-d"))); save(); render(); break;
    case "qty": var it=S.items[i]; it.qty=Math.max(0,num(it.qty)+(+b.getAttribute("data-d"))); save(); render(); break;
    case "log": openModal(logHtml(), "log-m"); break;
    case "log-clear": S.log=[]; save(); openModal(logHtml(), "log-m"); break;
    case "pal": applyPal(k); render(); openModal(menuHtml(), "menu-m"); break;
    case "export": doExport(); break;
    case "import": $("#imp").click(); break;
    case "install": if (deferred){ deferred.prompt(); deferred=null; closeModal(); } break;
    case "wake": setWake(!wakeOn); setTimeout(function(){ openModal(menuHtml(), "menu-m"); }, 150); break;
    case "reset": S = clone(G.SEED); save(); closeModal(); render(); toast("Лист вернулся к исходному Эндеру."); break;
    case "mirror": closeModal(); showMirror(); break;
    case "mirror-close": var mm=$("#mirror"); mm.classList.remove("open"); setTimeout(function(){ mm.hidden=true; }, 300); break;
  }
});
function confirmDel(b){
  if (b.classList.contains("sure")) return true;
  b.classList.add("sure"); var t=b.textContent; b.textContent = b.classList.contains("x2") ? "точно?" : "точно удалить?";
  setTimeout(function(){ if (b.isConnected){ b.classList.remove("sure"); b.textContent=t; } }, 2600);
  return false;
}
function freeRoll(){ R.r=[]; for (var i=0;i<R.n;i++) R.r.push(rnd(R.d)); R.sum=R.r.reduce(function(a,b){return a+b;},0); R.title="Бросок "+R.n+"к"+R.d; addLog(R.title, R.sum, R.r.join(", ")); renderRS(true); }
function addItem(l){
  var blank = {
    feats:{name:"Новое умение", src:"", desc:""},
    res:{name:"Новый ресурс", max:"1", reset:"long", used:0, note:"", minLvl:""},
    attacks:{name:"Новое оружие", abil:"dex", prof:true, bonus:0, dice:"1d6", addMod:true, type:"", range:"5 фт"},
    spells:{lvl:1, prep:false, name:"Новое заклинание", en:"", school:"", time:"Действие", range:"", dur:"Мгновенная", comp:"В, С", conc:false, kind:"util", dice:"", type:"", desc:"", fx:"sparks"},
    items:{name:"", qty:1, note:""},
    favors:{name:"", note:""}
  }[l];
  S[l].push(blank); save(); render();
  var els = document.querySelectorAll('[data-p^="'+l+'.'+(S[l].length-1)+'."]'); if (els[0]) { els[0].focus(); if (els[0].select) els[0].select(); els[0].scrollIntoView({block:"center", behavior:"smooth"}); }
}
document.addEventListener("keydown", function(e){
  if (e.key==="Escape"){ if (!$("#cast").hidden) hideCast(); else if (!$("#rs").hidden) closeRS(); else if (!$("#modal").hidden) closeModal(); else if (!$("#mirror").hidden) $("#mirror").click(); }
});

/* ---------------- boot ---------------- */
try { if (localStorage.getItem(CKEY)) document.documentElement.classList.add("calm"); } catch(e){}
load(); save(); applyPal(pal); render();
if ("serviceWorker" in navigator && location.protocol!=="file:") navigator.serviceWorker.register("sw.js").catch(function(){});
})();
