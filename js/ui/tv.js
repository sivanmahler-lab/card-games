/* The television. It reads a room of whist or of sheshiyot and shows the table to everyone:
   - whist: the four thrown cards in front of who threw them, the trump, the bids, the tricks, the score, whose turn.
   - sheshiyot: the closed pile, the open pile, whose turn, the score.
   A hand is never shown, except in sheshiyot when a round ends and everyone opens their cards.
   One line above the sofa says what happens. People move only when something happened. */
(function(){
"use strict";
const {INK, CLAY, CLAY_DARK, MUSTARD, CREAM, PETROL, SAGE, person, skinOf, cardFace, cardBack, suit, frieze} = Salon;
// The same project as whist.html and sheshiyot.html.
const CONFIG = {
  apiKey: "AIzaSyDPyCNI4MQMgb1kfvEaQFK5Ss86bq8t_4A",
  authDomain: "whist-45d5e.firebaseapp.com",
  databaseURL: "https://whist-45d5e-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "whist-45d5e",
  storageBucket: "whist-45d5e.firebasestorage.app",
  messagingSenderId: "415893241295",
  appId: "1:415893241295:web:937158fd82c89283e8e6ba"
};
const $ = id => document.getElementById(id);
const stage = $('stage'), KEY = ['c','d','h','s'], SYM = {'♣':'c','♦':'d','♥':'h','♠':'s'};
const wrank = r => r<=10 ? String(r) : ({11:'J',12:'Q',13:'K',14:'A'})[r];
const srank = r => ({1:'A',11:'J',12:'Q',13:'K'})[r]||String(r);
const iso = UI.iso, esc = UI.esc;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const BOTS = ['ארתור','ויקטוריה',"צ'רצ'יל",'אליזבט'];

let db = null, room = null, off = [], game = '', code = '';
let G = null, players = {}, peak = null, peakT = null, win = -1, prev = null, showing = false;

/* ---------- joining ---------- */
async function join(c){
  code = c.trim().toUpperCase();
  if(!/^[A-Z0-9]{6}$/.test(code)){ UI.onlineMsg('קוד הערב הוא 6 אותיות באנגלית או ספרות', 'error'); return; }
  UI.onlineMsg('מחפשים את השולחן', 'loading');
  try{
    if(!db) db = firebase.initializeApp(CONFIG, 'cards-tv').database();
    for(const [g, path] of [['whist','rooms/'], ['six','sheshiyot_rooms/']]){
      const ref = db.ref(path+code), m = (await UI.net(ref.child('meta').once('value'))).val();
      if(m && m.status!=='closed'){ UI.onlineMsg(''); open(g, ref); return; }
    }
    UI.onlineMsg('לא מצאנו שולחן פתוח עם הקוד '+UI.ltr(code)+'. בודקים את הקוד בטלפון ומנסים שוב.', 'error');
  }catch(e){ console.error('tv join failed', e); UI.onlineMsg(UI.netError(e), 'error'); }
}
function listen(ref, f){ const h = ref.on('value', s=>f(s.val()), e=>console.error('tv listener', e)); off.push(()=>ref.off('value', h)); }
function open(g, ref){
  close(); game = g; room = ref; G = null; players = {}; prev = null; win = -1; peak = null;
  $('ask').classList.remove('active'); $('tv').hidden = false; fit(); awake();
  try{ history.replaceState(null, '', '?code='+code); }catch(e){}
  listen(ref.child('players'), v=>{ players = v||{}; paint(); });
  listen(ref.child('gameState'), v=>{ take(v); });
  listen(ref.child('meta/status'), v=>{ if(v==='closed') leave('השולחן נסגר'); });
  listen(db.ref('.info/connected'), v=>{ if(v) line.was = true; line.lost = line.was && v===false; paint(); });
  paint();
}
function close(){ off.forEach(f=>f()); off = []; clearTimeout(peakT); }
function leave(msg){
  close(); room = null; G = null; stage.innerHTML = ''; for(const k in drawn) delete drawn[k];
  $('tv').hidden = true; $('ask').classList.add('active'); $('tv-code').value = '';
  try{ history.replaceState(null, '', location.pathname); }catch(e){}
  UI.onlineMsg(msg||'', 'info');
}
let lock = null;
async function awake(){ try{ if(!document.hidden && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); }catch(e){ /* not allowed now */ } }
document.addEventListener('visibilitychange', ()=>{ if(room) awake(); });
function fit(){
  const w = innerWidth, h = innerHeight, k = Math.min(w/1920, h/1080);
  stage.style.transform = 'translate('+(w-1920*k)/2+'px,'+(h-1080*k)/2+'px) scale('+k+')';
}
addEventListener('resize', fit);

/* ---------- who sits where ---------- */
const list = v => Array.isArray(v) ? v : v ? Object.keys(v).reduce((a,k)=>{ a[+k] = v[k]; return a; }, []) : [];
function people(){
  const at = p => players[p] && players[p].joined ? players[p] : null;
  const looks = UI.looksOf(players);
  let bot = 0;
  const all = [0,1,2,3].map(p=>{
    const x = at(p);
    if(game==='six' && G && G.names) return (!G.active || G.active[p]) ? {p, name:G.names[p], human:!!(G.isHuman && G.isHuman[p])} : null;
    if(x) return {p, name:x.name, human:true};
    return game==='whist' && G ? {p, name:BOTS[bot++], human:false} : null;
  }).filter(Boolean);
  return all.map(x=>({...x, look:Salon.lookFor(x.p, x.name, x.human, looks)}));
}

/* ---------- a new state of the game: is there a moment in it? ---------- */
function say(text, ms){ clearTimeout(peakT); peak = text; peakT = setTimeout(()=>{ peak = null; win = -1; paint(); }, ms); }
function take(v){
  G = v && v.phase && v.phase!=='idle' ? v : null;
  if(G) game==='whist' ? tidyWhist(G) : tidySix(G);
  const was = prev; prev = G;
  if(G && was) game==='whist' ? momentWhist(was) : momentSix(was);
  paint();
}
function tidyWhist(g){
  g.currentTrick = list(g.currentTrick); g.bids = [0,1,2,3].map(p=>{ const b = list(g.bids)[p]; return b===undefined ? null : b; });
  g.tricksWon = [0,1,2,3].map(p=>list(g.tricksWon)[p]||0); g.totals = [0,1,2,3].map(p=>list(g.totals)[p]||0);
  g.playerLastBid = list(g.playerLastBid); g.passedBidders = list(g.passedBidders); g.declareOrder = list(g.declareOrder); g.roundHistory = list(g.roundHistory);
  if(g.trumpSuit===undefined) g.trumpSuit = null;
}
function tidySix(g){
  g.discardPile = list(g.discardPile); g.matchHistory = list(g.matchHistory); g.hands = list(g.hands).map(list);
  if(g.finishCaller===undefined || g.finishCaller===null) g.finishCaller = -1;
}
const nameOf = p => { const x = people().find(y=>y.p===p); return iso(x ? x.name : ''); };
function trickWinner(g){
  let w = g.currentTrick[0];
  for(const x of g.currentTrick){
    if(x.card.suit===g.trumpSuit && w.card.suit!==g.trumpSuit) w = x;
    else if(x.card.suit===w.card.suit && x.card.rank>w.card.rank) w = x;
  }
  return w.player;
}
function momentWhist(was){
  if(G.currentTrick.length===4 && was.currentTrick.length<4){
    const sig = JSON.stringify(G.currentTrick), w = trickWinner(G);
    setTimeout(()=>{ if(G && JSON.stringify(G.currentTrick)===sig){ win = w; say('הלקיחה של '+nameOf(w), 1900); paint(); } }, 850);
  }
  if(win>=0 && !G.currentTrick.length && was.currentTrick.length===4){ win = -1; }
  if(G.roundType && !was.roundType) say(G.roundType==='UP' ? 'UP: נלחמים על כל לקיחה' : 'UNDER: מתחמקים מלקיחות', 2600);
  if(G.phase==='round-end' && was.phase!=='round-end' && G.matchLen && G.roundNum>=G.matchLen){
    const best = Math.max(...G.totals); win = G.totals.indexOf(best); say('הניצחון של '+nameOf(win), 9000);
  }
}
function momentSix(was){
  const had = was.discardPile.length, has = G.discardPile.length, d = G.pendingDraw, wd = was.pendingDraw;
  if(was.phase==='playing' && G.phase==='playing' || G.phase==='ended'){
    if(d && !wd) fly(d.source==='open' ? d.card : null, d.source==='open' ? 'open' : 'closed', d.owner);
    if(has>had && was.phase==='playing') fly(G.discardPile[has-1], was.turn, 'open');
  }
  if(G.finishCaller!==-1 && was.finishCaller===-1 && G.phase==='playing'){ win = G.finishCaller; say(nameOf(win)+': "סיימתי!"', 3200); }
  if(G.phase==='ended' && was.phase!=='ended'){
    const f = last(G).final, seats = people().map(x=>x.p), m = Math.min(...seats.map(p=>f[p])), w = seats.filter(p=>f[p]===m);
    win = w.length===1 ? w[0] : -1;
    say(w.length>1 ? 'תיקו בסבב' : G.finishCaller===win && m===-10 ? 'אפס! הסבב של '+nameOf(win) : 'הסבב של '+nameOf(win), 6000);
  }
}
const last = g => g.matchHistory[g.matchHistory.length-1]||{final:[0,0,0,0], raw:[0,0,0,0]};

/* ---------- drawing. Every layer is written again only when it changed, so nothing blinks. ---------- */
const drawn = {};
function layer(id, html, cls, tag){
  let el = drawn[id] && drawn[id].el;
  if(!el){
    el = tag==='svg' ? document.createElementNS('http://www.w3.org/2000/svg','svg') : document.createElement('div');
    if(tag==='svg'){ el.setAttribute('viewBox','0 0 1920 1080'); el.setAttribute('class','layer'); el.setAttribute('aria-hidden','true'); }
    el.id = 'l-'+id; stage.appendChild(el); drawn[id] = {el};
  }
  const sig = (cls||'')+html;
  if(drawn[id].sig===sig) return el;
  drawn[id].sig = sig;
  if(tag!=='svg') el.className = cls||'';
  el.innerHTML = html;
  return el;
}
const TOP = 494, box = (x,y,w,h) => 'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
const cardAt = (r, s, x, y, w, cls, st) => '<div class="t-card '+(cls||'')+'" style="position:absolute;'+box(x,y,w,Math.round(w*1.42))+';border-radius:'+Math.round(w*.09)+'px;'+(st||'')+'">'+(r ? cardFace(r,s) : cardBack)+'</div>';
const hands = (x, skin) => '<g transform="translate('+x+' '+(TOP+6)+')">'+[-46,46].map(e=>'<path d="M'+(e-20)+'-14Q'+e+'-24 '+(e+20)+'-14V8Q'+(e+18)+' 18 '+(e+8)+' 18H'+(e-8)+'Q'+(e-18)+' 18 '+(e-20)+' 8z" fill="'+skin+'" stroke="'+INK+'" stroke-width="2.4"/><path d="M'+(e-7)+' 0V17M'+(e+7)+' 0V17" stroke="'+INK+'" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>').join('')+'</g>';
const rays = Array.from({length:24}, (_,k)=>{ const p = t=>(170+460*Math.cos(t)).toFixed(0)+' '+(170+460*Math.sin(t)).toFixed(0); return '<path d="M170 170L'+p(Math.PI*k/12)+'L'+p(Math.PI*(k+.5)/12)+'z" fill="#F2CB80"/>'; }).join('');
const WALL = '<defs><pattern id="tvw" width="80" height="80" patternUnits="userSpaceOnUse"><g fill="none" stroke="#A9BF9A" stroke-width="5"><path d="M0 40A40 40 0 0 1 80 40M16 40A24 24 0 0 1 64 40M-40 80A40 40 0 0 1 40 80M-24 80A24 24 0 0 1 24 80M40 80A40 40 0 0 1 120 80M56 80A24 24 0 0 1 104 80"/></g></pattern><pattern id="tvf" width="90" height="90" patternUnits="userSpaceOnUse"><rect width="90" height="90" fill="'+CREAM+'"/><path d="M0 0H45V45H0zM45 45H90V90H45z" fill="#DDB98A"/></pattern></defs>'
  +'<rect y="130" width="1920" height="850" fill="#B9CBAA"/><rect y="136" width="1920" height="830" fill="url(#tvw)" opacity=".75"/><rect width="1920" height="130" fill="'+CLAY+'"/><rect y="130" width="1920" height="8" fill="'+INK+'"/><rect y="968" width="1920" height="112" fill="url(#tvf)"/><rect y="958" width="1920" height="12" fill="'+INK+'"/>';
const SOFA = '<rect x="150" y="428" width="1620" height="150" rx="26" fill="'+CLAY_DARK+'"/>'+[1,2,3].map(k=>'<path d="M'+(150+405*k)+' 434V548" stroke="'+INK+'" stroke-opacity=".22" stroke-width="4"/>').join('')+[118,1742].map(a=>'<path d="M'+a+' 612V488A30 30 0 0 1 '+(a+60)+' 488V612z" fill="'+CLAY+'"/><circle cx="'+(a+30)+'" cy="488" r="19" fill="'+MUSTARD+'"/><circle cx="'+(a+30)+'" cy="488" r="9" fill="'+CLAY+'"/>').join('');
const TABLE = '<path d="M130 1004H200L160 1074H140zM1790 1004H1720L1760 1074H1780z" fill="'+INK+'"/><rect x="40" y="494" width="1840" height="520" rx="18" fill="'+INK+'"/><rect x="58" y="504" width="1804" height="368" rx="8" fill="'+PETROL+'"/><g transform="translate(78 508)">'+frieze(1764,14)+'</g><g transform="translate(78 868) scale(1 -1)">'+frieze(1764,14)+'</g>';

let seatsX = {};
const line = {lost:false};
function paint(){
  if(!room) return;
  const P = people(), n = Math.max(P.length, G ? 1 : 4), step = 1780/n;
  seatsX = {}; P.forEach((x,k)=>{ seatsX[x.p] = Math.round(1850-step*((G ? k : x.p)+.5)); });
  const v = game==='whist' ? viewWhist(P) : viewSix(P);
  layer('wall', WALL, '', 'svg');
  layer('arch', v.turn>=0 && seatsX[v.turn] ? '<svg x="'+(seatsX[v.turn]-170)+'" y="236" width="340" height="270" viewBox="0 0 340 270"><defs><clipPath id="tva"><path d="M0 300V170A170 170 0 0 1 340 170V300z"/></clipPath></defs><g clip-path="url(#tva)"><rect width="340" height="300" fill="'+MUSTARD+'"/>'+rays+'</g></svg>' : '', '', 'svg');
  layer('sofa', SOFA, '', 'svg');
  const pose = p => win===p ? 'yes' : v.sad===p ? 'no' : 'table';
  layer('who', P.map(x=>'<g transform="translate('+seatsX[x.p]+' 560)"><g class="'+(win===x.p ? 't-jump' : '')+'">'+person(x.look, pose(x.p))+'</g></g>').join(''), '', 'svg');
  layer('table', TABLE, '', 'svg');
  layer('hands', P.map(x=>pose(x.p)==='table' ? hands(seatsX[x.p], skinOf(x.look)) : '').join(''), '', 'svg');
  layer('cloth', v.cloth);
  layer('bar', '<div><h1>'+(game==='whist' ? 'וויסט' : 'שישיות')+'</h1>'+v.bar+'</div><div class="btns"><button data-do="score">ניקוד</button>'+(document.fullscreenEnabled && !document.fullscreenElement ? '<button data-do="full">מסך מלא</button>' : '')+'<button data-do="lobby">ללובי הקלפים</button><button data-do="home">לדף הבית</button></div>', 't-bar');
  const m = line.lost ? 'אין חיבור, מנסים שוב' : peak||v.msg;
  const ml = layer('msg', esc(m), 't-msg'+(peak && !line.lost ? ' peak' : ''));
  ml.style.fontSize = Math.max(28, Math.min(48, Math.floor(1040/(.54*Math.max(1,m.length)))))+'px'; ml.setAttribute('role','status');
  const pw = Math.min(step-40, 420);
  layer('plates', P.map(x=>{ const q = v.plate(x.p); return '<div class="plate '+(v.turn===x.p||win===x.p ? 'on' : '')+'" style="position:absolute;left:'+(seatsX[x.p]-pw/2)+'px;width:'+pw+'px"><div class="a"><span>'+esc(x.name)+'</span>'+(q[0]===null ? '' : '<span><bdi dir="ltr">'+q[0]+'</bdi> <small>נק׳</small></span>')+'</div>'+(q[1] ? '<div class="b">'+q[1]+'</div>' : '')+'</div>'; }).join(''));
  if(!showing) layer('score', '', '');
}
function waiting(P, name){
  return {turn:-1, bar:'', msg:P.length ? 'מחכים שכולם ייכנסו' : 'אפשר להיכנס מהטלפון', plate:()=>[null,''],
    cloth:'<div class="t-code" style="position:absolute"><div class="h">בטלפון: salongames.co.il<br>סלון קלפים, '+name+', עם חברים<br>"יש לי קוד", ומקלידים:</div><div class="c" dir="ltr">'+code+'</div></div>'};
}
/* ---------- whist ---------- */
function bidHTML(b){
  if(!b) return '';
  if(b==='PASS') return '<div class="z">פס</div>';
  const [k, s] = String(b).split(' ');
  return '<div class="z"><span>'+esc(k)+'</span>'+(SYM[s] ? suit(SYM[s]) : '')+'</div>';
}
const paper = (p, inner, cls) => '<div class="t-paper '+(cls||'')+'" style="position:absolute;'+box(seatsX[p]-165, 540, 330, 290)+'">'+inner+'</div>';
let landed = new Set();
function viewWhist(P){
  if(!G) return waiting(P, 'וויסט');
  const g = G, playing = g.phase==='playing', trick = g.currentTrick;
  let turn = -1;
  if(g.phase==='trump-bidding') turn = g.bidTurn;
  else if(g.phase==='trick-bidding') turn = g.declareIdx<4 ? g.declareOrder[g.declareIdx] : -1;
  else if(playing && trick.length<4) turn = (g.leader+g.turnInTrick)%4;
  let cloth = '';
  if(g.phase==='trump-bidding') cloth = P.map(x=>g.playerLastBid[x.p] ? paper(x.p, bidHTML(g.playerLastBid[x.p])) : slot(x.p, x.p===turn)).join('');
  else if(g.phase==='trick-bidding') cloth = P.map(x=>g.bids[x.p]!==null ? paper(x.p, '<div class="z">'+g.bids[x.p]+'</div><div class="y">לקיחות</div>') : slot(x.p, x.p===turn)).join('');
  else if(g.phase==='round-end'){
    const h = g.roundHistory[g.roundHistory.length-1];
    if(h) cloth = list(h.results).map(r=>paper(r.p, '<div class="z" dir="ltr">'+(h.voided ? 0 : (r.pts>0?'+':'')+r.pts)+'</div><div class="y">'+(r.made ? 'בול, ' : '')+r.won+' מתוך '+r.bid+'</div>', r.made ? '' : 'miss')).join('');
  } else {
    const W = 212, Y = 535;
    if(!trick.length) landed = new Set();
    cloth = P.map(x=>trick.some(t=>t.player===x.p) ? '' : slot(x.p, x.p===turn)).join('');
    let k = 0;
    cloth += trick.map(t=>{
      const id = t.player+'-'+t.card.suit+'-'+t.card.rank, fresh = !landed.has(id); landed.add(id);
      const mine = t.player===win, dx = win>=0 && !mine ? seatsX[win]-seatsX[t.player] : 0;
      return cardAt(wrank(t.card.rank), KEY[t.card.suit], seatsX[t.player]-W/2, Y, W, (mine ? 'win ' : '')+(fresh ? 't-in' : ''), 'z-index:'+(mine ? 9 : k)+';transition:transform .7s cubic-bezier(.4,0,.2,1);'+(dx ? '--dx:'+dx+'px;--r:'+((k++)-1)*7+'deg' : ''));
    }).join('');
  }
  // The cards slide to whoever took them once they are on the page.
  if(win>=0 && playing) requestAnimationFrame(()=>requestAnimationFrame(()=>stage.querySelectorAll('#l-cloth .t-card').forEach(el=>{ if(el.style.getPropertyValue('--dx')) el.style.transform = 'translateX(var(--dx)) rotate(var(--r))'; })));
  const nm = turn>=0 ? nameOf(turn) : '';
  const msg = g.phase==='trump-bidding' ? 'הצעת שליט: התור של '+nm : g.phase==='trick-bidding' ? (turn>=0 ? 'כמה לקיחות? התור של '+nm : 'כולם הכריזו')
    : g.phase==='round-end' ? (list((g.roundHistory[g.roundHistory.length-1]||{}).results).every(r=>!r.made) ? 'כולם פספסו, הסיבוב לא נספר' : g.matchLen && g.roundNum>=g.matchLen ? 'סוף המשחק' : 'סוף סיבוב '+g.roundNum) : turn>=0 ? 'התור של '+nm : trick.length ? 'כולם זרקו' : 'מתחילים לזרוק';
  return {turn, msg, cloth, sad:-1,
    bar:(g.trumpSuit!==null ? '<span class="chip">שליט '+suit(KEY[g.trumpSuit])+'</span>' : '')+'<span class="st">סיבוב '+g.roundNum+(g.matchLen ? ' מתוך '+g.matchLen : '')+(g.roundType ? ', '+g.roundType : '')+'</span>',
    plate:p=>[g.totals[p], g.phase==='trump-bidding' ? (g.trumpBid && g.trumpBid.player===p ? 'ההצעה הגבוהה' : '') : g.bids[p]===null ? '' : playing||g.phase==='round-end' ? 'הכרזה '+g.bids[p]+', לקיחות '+g.tricksWon[p] : 'הכרזה '+g.bids[p]]};
}
const slot = (p, on) => '<div class="t-slot '+(on?'on':'')+'" style="position:absolute;'+box(seatsX[p]-106, 535, 212, 301)+'"></div>';

/* ---------- sheshiyot ---------- */
const PILE = {closed:[986,531], open:[726,531], w:208};
let air = 0; // cards on their way to the open pile: until they land, the card below is shown
function viewSix(P){
  if(!G) return waiting(P, 'שישיות');
  const g = G, ended = g.phase==='ended', turn = g.phase==='playing' ? g.turn : -1;
  const tot = p => g.matchHistory.reduce((a,r)=>a+(list(r.final)[p]||0), 0);
  let cloth = '', sad = -1;
  if(ended){
    const W = P.length>3 ? 108 : 112;
    P.forEach((x,k)=>list(g.hands[x.p]).forEach((c,i)=>{
      const pair = g.hands[x.p].filter(q=>q.rank===c.rank).length>1;
      cloth += cardAt(srank(c.rank), c.suit, seatsX[x.p]+[W+12,0,-W-12][i%3]-W/2, 529+Math.floor(i/3)*(W*1.42+9), W, 't-flip'+(pair ? ' zero' : ''), 'box-shadow:'+(pair ? '' : 'none')+';animation-delay:'+(k*.35+i*.05).toFixed(2)+'s');
    }));
    const f = list(last(g).final), seats = P.map(x=>x.p), hi = Math.max(...seats.map(p=>f[p]));
    if(peak && P.length>2 && seats.filter(p=>f[p]===hi).length===1) sad = seats.find(p=>f[p]===hi);
  } else {
    const [cx,cy] = PILE.closed, [ox,oy] = PILE.open, top = g.discardPile[g.discardPile.length-1-air];
    cloth = [2,1,0].map(j=>cardAt(null, null, cx+j*5, cy+6-j*6, PILE.w)).join('')
      + (top ? cardAt(srank(top.rank), top.suit, ox, oy, PILE.w) : '<div class="t-slot" style="position:absolute;'+box(ox,oy,PILE.w,295)+'"></div>')
      + '<div class="t-lbl" style="position:absolute;left:1230px;top:640px;width:300px;text-align:right">קופה<br>סגורה</div><div class="t-lbl" style="position:absolute;left:390px;top:640px;width:300px;text-align:left">ערימה<br>פתוחה</div>';
  }
  const d = g.pendingDraw;
  const peeking = g.phase==='peek' ? P.filter(x=>!list(g.peeked)[x.p]).map(x=>iso(x.name)) : [];
  const f = ended ? list(last(g).final) : null, raw = ended ? list(last(g).raw) : null;
  return {turn, cloth, sad,
    msg: g.phase==='peek' ? (peeking.length ? 'מציצים: '+peeking.join(', ') : 'מתחילים') : ended ? 'סוף סבב '+g.roundNum : d && d.owner===turn ? nameOf(turn)+(d.source==='open' ? ': הקלף הפתוח' : ': קלף מהקופה') : 'התור של '+nameOf(turn),
    bar:'<span class="st">סבב '+(g.roundNum||1)+', הנמוך מנצח</span>'+(g.phase==='playing' && g.finishCaller!==-1 ? '<span class="chip last">תור אחרון</span>' : ''),
    plate:p=>[tot(p), ended ? '<bdi dir="ltr">'+raw[p]+'</bdi> בסבב'+(f[p]<raw[p] ? ', בונוס <bdi dir="ltr">-10</bdi>' : f[p]>raw[p] ? ', קנס <bdi dir="ltr">+10</bdi>' : '') : g.finishCaller===p ? 'סיימתי!' : '']};
}
// A card travels between a player and a pile. from / to: a seat number, 'open' or 'closed'.
function fly(card, from, to){
  if(calm.matches) return;
  const spot = q => typeof q==='string' ? [PILE[q][0], PILE[q][1], 1] : seatsX[q]===undefined ? null : [seatsX[q]-PILE.w/2, 420, .45];
  const a = spot(from), b = spot(to);
  if(!a || !b) return;
  const el = document.createElement('div');
  el.innerHTML = card ? cardAt(srank(card.rank), card.suit, 0, 0, PILE.w) : cardAt(null, null, 0, 0, PILE.w);
  el.style.cssText = 'position:absolute;z-index:12;left:0;top:0;width:'+PILE.w+'px;height:295px';
  stage.appendChild(el);
  const down = to==='open'; if(down) air++;
  const t = q=>'translate('+q[0]+'px,'+q[1]+'px) scale('+q[2]+')';
  let done = false;
  const end = ()=>{ if(done) return; done = true; if(down){ air = Math.max(0, air-1); paint(); } el.remove(); };
  el.animate([{transform:t(a), opacity:down?.3:1}, {opacity:1, offset:.3}, {transform:t(b), opacity:down?1:.1}], {duration:620, easing:'cubic-bezier(.4,0,.2,1)', fill:'forwards'}).onfinish = end;
  setTimeout(end, 900);
}

/* ---------- the score window ---------- */
function score(){
  const P = people(), hist = G ? (game==='whist' ? G.roundHistory : G.matchHistory) : [];
  let h = '<h2><span>ניקוד</span><button data-do="score">סגירה</button></h2>';
  if(!hist.length) h += '<p style="font-size:36px;margin:20px 0 0">הניקוד יופיע כאן אחרי הסיבוב הראשון</p>';
  else {
    const cell = (r,p)=>{
      if(game==='six'){ const f = list(r.final), m = Math.min(...P.map(x=>f[x.p])); return '<td class="'+(f[p]===m?'best':'')+'" dir="ltr">'+f[p]+'</td>'; }
      const q = list(r.results)[p]; return '<td class="'+(q.made?'':'miss')+'"><span dir="ltr">'+(r.voided?0:(q.pts>0?'+':'')+q.pts)+'</span><small>'+q.won+' מתוך '+q.bid+'</small></td>';
    };
    const tot = p => game==='whist' ? G.totals[p] : hist.reduce((a,r)=>a+(list(r.final)[p]||0), 0);
    h += '<table class="score-table"><tr><th></th>'+P.map(x=>'<th>'+esc(x.name)+'</th>').join('')+'</tr>'
      + hist.map((r,i)=>'<tr><td>'+(i+1)+' '+(game==='whist' && r.trumpSuit!=null ? suit(KEY[r.trumpSuit]) : '')+'</td>'+P.map(x=>cell(r,x.p)).join('')+'</tr>').join('')
      + '<tr class="sum"><th>סה״כ</th>'+P.map(x=>'<td dir="ltr">'+tot(x.p)+'</td>').join('')+'</tr></table>';
  }
  layer('score', h, 't-score');
}
stage.addEventListener('click', e=>{
  const b = e.target.closest('[data-do]'); if(!b) return;
  if(b.dataset.do==='lobby') location.href = './index.html'; // the table leaves the screen, the game on the phones goes on
  else if(b.dataset.do==='home') location.href = UI.HOME;
  else if(b.dataset.do==='full') document.documentElement.requestFullscreen().catch(()=>{});
  else { showing = !showing; if(showing) score(); else layer('score', '', ''); }
});
document.addEventListener('fullscreenchange', ()=>paint());
$('ask-form').addEventListener('submit', e=>{ e.preventDefault(); join($('tv-code').value); });
$('tv-code').addEventListener('input', e=>{ e.target.value = e.target.value.toUpperCase(); });
const first = (new URLSearchParams(location.search).get('code')||'').toUpperCase();
if(/^[A-Z0-9]{6}$/.test(first)){ $('tv-code').value = first; join(first); } else $('tv-code').focus();
})();
