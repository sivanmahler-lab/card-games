/* How a whist game looks on a player's own screen: the seats, the four places for the thrown cards, the hand and the
   buttons. The rules and the flow of the game stay in whist.html; everything here only reads S and draws it.
   Loaded before the main script of whist.html, and uses its globals (S, SUITS, selectedCard ...) when called. */

const SUIT_KEY = ['c','d','h','s'];               // S keeps suits as 0..3
const cardSuit = s => SUIT_KEY[s];
const suitIcon = s => Salon.suit(cardSuit(s));
const cardLabel = c => ({11:'נסיך',12:'מלכה',13:'מלך',14:'אס'}[c.rank]||c.rank)+' '+SUITS[c.suit].name;
const cardInner = c => Salon.cardFace(RANK_LABEL(c.rank), cardSuit(c.suit));
let LOOKS = {};                                    // seat -> the figure that player chose
const lookOf = p => Salon.lookFor(p, S.names[p], S.isHuman[p], LOOKS);

/* ---------- the whole table ---------- */
function renderTable(){
  paintInfo();
  for(let p=0;p<4;p++) paintSeat(p);
  updateTurnBanner();
  renderTrickArea();
  renderHand();
  paintMain();
  if(isOnline && isHost) pushStateToFirebase();
  saveGame();
}
function paintInfo(){
  const t = document.getElementById('tb-trump');
  const has = S.trumpSuit!==null && S.trumpSuit!==undefined;
  t.style.display = has ? '' : 'none';
  if(has) t.innerHTML = '<span>שליט</span>'+suitIcon(S.trumpSuit);
  document.getElementById('tb-round').textContent = roundLabel()+(S.roundType ? ', '+S.roundType : '');
}
function bidHTML(b){                               // "6 ♠" / "PASS" as kept in S.playerLastBid
  if(!b) return '';
  if(b==='PASS') return 'פס';
  const [n, sym] = String(b).split(' '), s = SUITS.findIndex(x=>x.sym===sym);
  return s<0 ? UI.esc(b) : n+' '+suitIcon(s);
}
function paintSeat(p){
  const d = displayFor(p), seat = document.getElementById('seat-'+d);
  const look = lookOf(p);
  if(seat.dataset.look!==String(look)){ seat.dataset.look = look; seat.querySelector('.fig').innerHTML = Salon.face(look); }
  const nm = document.getElementById('badge-'+d).querySelector('.nm');
  if(nm.textContent!==S.names[p]) nm.textContent = S.names[p];
  seat.classList.toggle('active', isCurrentActor(p));
  const bid = S.bids[p], known = bid!==null && bid!==undefined;
  let h = '';
  if(S.phase==='trump-bidding') h = bidHTML(S.playerLastBid[p]);
  else if(!known) h = '';
  else if(S.phase==='trick-bidding') h = 'הכרזה '+bid;
  else h = '<span class="narrow-only">'+S.tricksWon[p]+' מתוך '+bid+'</span><span class="wide-only">הכרזה '+bid+', לקיחות '+S.tricksWon[p]+'</span>';
  const el = document.getElementById('bid-'+d);
  if(el.dataset.h!==h){ el.dataset.h = h; el.innerHTML = h; }
}

/* ---------- the thrown cards, each under the player who threw it ---------- */
function renderTrickArea(){
  const area = document.getElementById('trick-area');
  const actor = S.phase==='playing' && S.currentTrick.length<4 ? currentTrickPlayer() : -1;
  for(let p=0;p<4;p++) area.querySelector('[data-d="'+displayFor(p)+'"]').classList.toggle('next', p===actor);
  const now = new Map(S.currentTrick.map(pc=>[String(pc.player), pc.card]));
  area.querySelectorAll('.played-card').forEach(el=>{
    const c = now.get(el.dataset.player);
    if(!c || el.dataset.card!==c.suit+'-'+c.rank) el.remove(); else now.delete(el.dataset.player);
  });
  now.forEach((c,p)=>{
    const el = document.createElement('div');
    el.className = 'card played-card';
    el.dataset.player = p; el.dataset.card = c.suit+'-'+c.rank;
    el.setAttribute('role','img'); el.setAttribute('aria-label', S.names[p]+': '+cardLabel(c));
    el.innerHTML = cardInner(c);
    area.querySelector('[data-d="'+displayFor(+p)+'"]').appendChild(el);
  });
}
function trickWinner(trick){
  let w = trick[0];
  for(const pc of trick){
    if(pc.card.suit===S.trumpSuit && w.card.suit!==S.trumpSuit) w = pc;
    else if(pc.card.suit===w.card.suit && pc.card.rank>w.card.rank) w = pc;
  }
  return w.player;
}
function announceTrick(p){
  const seat = document.getElementById('seat-'+displayFor(p));
  seat.classList.remove('jump'); void seat.offsetWidth; seat.classList.add('jump');
  setTimeout(()=>seat.classList.remove('jump'), 1000);
  tableNote(p===myOnlineSeat ? 'הלקיחה שלכם!' : 'הלקיחה של '+UI.iso(S.names[p]), 1500, true);
}
// The four cards gather at the winner's place, and then leave the table.
function animateTrickToWinner(winner, cb){
  const cards = [...document.querySelectorAll('#trick-area .played-card')];
  const home = document.querySelector('#trick-area [data-d="'+displayFor(winner)+'"]').getBoundingClientRect();
  if(!cards.length){ setTimeout(cb, 300); return; }
  let k = 0;
  cards.forEach(el=>{
    const mine = +el.dataset.player===winner, r = el.getBoundingClientRect();
    el.style.zIndex = mine ? 9 : 1+k;
    if(mine){ el.classList.add('win'); return; }
    el.style.transition = 'transform .5s cubic-bezier(.35,0,.25,1)';
    el.style.transform = 'translate('+(home.left+home.width/2-r.left-r.width/2)+'px,'+(home.top+home.height/2-r.top-r.height/2)+'px) rotate('+((k++)-1)*7+'deg)';
  });
  setTimeout(()=>cards.forEach(el=>{ el.style.transition = 'opacity .25s'; el.style.opacity = '0'; }), 800);
  setTimeout(cb, 1050);
}

/* ---------- my hand ----------
   Held as a fan. On a phone, two arcs one behind the other, so that each card shows a strip wide enough to read and to
   touch; from seven cards down, one arc. A suit is never divided between the arcs, so that it can be counted at a glance:
   the arcs may be unequal, and a long one holds its cards closer together. The size of the cards is set for 13 cards, once per screen size, so a card
   never grows or shrinks during a round. When a card leaves, its arc closes the gap. */
let _hand = {deal:null, w:0, rows:new Map()};
const rad = d => d*Math.PI/180;
function fanSize(W, H){
  const two = W<1000, per = two ? 7 : 13, half = two ? 17 : 22;      // half: the angle of the last card, in degrees
  const LIFT = 16, BACK = .68, SINK = .08;                             // how much of the back arc shows; how deep the hand holds
  const sin = Math.sin(rad(half)), cos = Math.cos(rad(half));
  let w = 176, h, R, strip;
  for(;; w--){
    h = w*1.42;
    R = Math.min((W/2 - w/2*cos - h/2*sin)/sin, w*.6*(per-1)/(2*rad(half)));
    strip = 2*R*rad(half)/(per-1);
    const tall = h*(1-SINK) + (two ? h*BACK : 0) + R*(1-cos) + LIFT;
    if(tall<=H && strip>=w*.44 || w<=44) break;
  }
  return {two, per, w, h, R, step:2*half/(per-1), back:h*BACK, sink:h*SINK};
}
// Which suits go to the front arc: the most even division of whole suits, and where possible not two suits of one colour side by side.
function splitSuits(hand){
  const suits = [...new Set(hand.map(c=>c.suit))], many = s => hand.filter(c=>c.suit===s).length;
  const red = s => SUITS[s].color==='red';
  let best = null, front = new Set();
  for(let m=1; m<1<<suits.length; m++){
    if(m&1) continue;                                                  // the first suit always stays behind
    const a = suits.filter((s,i)=>!(m>>i&1)), b = suits.filter((s,i)=>m>>i&1);
    const alike = [a,b].filter(g=>g.some((s,i)=>i && red(s)===red(g[i-1]))).length;
    const cost = Math.max(...[a,b].map(g=>g.reduce((t,s)=>t+many(s), 0))) + alike*1.5;
    if(best===null || cost<best){ best = cost; front = new Set(b); }
  }
  return front;
}
function renderHand(){
  const fan = document.getElementById('fan-0'), me = seatFor(0), hand = S.hands[me]||[];
  const W = fan.clientWidth, H = fan.clientHeight;
  if(!W || !H) return;
  const key = c=>c.suit+'-'+c.rank;
  if(_hand.deal!==S.dealNum || _hand.W!==W || _hand.H!==H){
    if(_hand.deal!==S.dealNum) fan.querySelectorAll('.card').forEach(el=>el.remove());
    _hand = Object.assign(fanSize(W, H), {deal:S.dealNum, W, H, rows:new Map()});
    fan.style.setProperty('--w', _hand.w+'px'); fan.style.setProperty('--h', _hand.h.toFixed(1)+'px');
    fan.parentElement.style.setProperty('--thumb', Math.round(_hand.w*.36)+'px');
  }
  const f = _hand, n = hand.length;
  // An arc keeps its suits until it is empty, or until the whole hand fits in one.
  const inRow = r => hand.some(c=>f.rows.get(key(c))===r);
  if(!f.two || n<=f.per) f.rows.clear();
  else if(hand.some(c=>!f.rows.has(key(c))) || !inRow(0) || !inRow(1)){
    const front = splitSuits(hand);
    f.rows.clear(); if(front.size) hand.forEach(c=>f.rows.set(key(c), front.has(c.suit) ? 1 : 0));
  }
  const arcs = f.rows.size ? [hand.filter(c=>f.rows.get(key(c))===0), hand.filter(c=>f.rows.get(key(c))===1)] : [[], hand];

  fan.parentElement.scrollTop = 0;   // for browsers that do not know overflow: clip
  const legal = getLegalCardsForHuman();
  const mine = S.phase==='playing' && S.currentTrick.length<4 && currentTrickPlayer()===me && S.isHuman[me];
  const ok = c => !legal || legal.some(l=>l.suit===c.suit && l.rank===c.rank);
  if(selectedCard && !(mine && hand.some(c=>c.suit===selectedCard.suit && c.rank===selectedCard.rank && ok(c)))) selectedCard = null;
  const old = new Map([...fan.querySelectorAll('.card')].map(el=>[el.dataset.key, el]));
  let k = 0;
  arcs.forEach((arc,row)=>{ const step = Math.min(f.step, f.step*(f.per-1)/Math.max(1, arc.length-1)); arc.forEach((c,i)=>{
    let el = old.get(key(c));
    if(!el){
      el = document.createElement('button');
      el.type = 'button'; el.dataset.key = key(c);
      el.innerHTML = Salon.fanFace(RANK_LABEL(c.rank), cardSuit(c.suit)); el.setAttribute('aria-label', cardLabel(c));
      el.style.animationDelay = (k*.022).toFixed(3)+'s';
      el.onclick = ()=>tapCard(c);
      fan.appendChild(el);
    }
    old.delete(key(c));
    const picked = !!selectedCard && key(selectedCard)===key(c);
    el.className = 'card'+(mine && !ok(c) ? ' dim' : '')+(picked ? ' picked' : '');
    el.setAttribute('aria-pressed', picked);
    // The first card is the rightmost, and lies on top: every card shows its left corner.
    const deg = ((arc.length-1)/2-i)*step, a = rad(deg), r = f.R+(picked ? 16 : 0);
    const x = W/2 + r*Math.sin(a) - f.w/2;
    const y = H + f.sink - f.h - (row===0 ? f.back : 0) - f.R*(1-Math.cos(rad((f.per-1)/2*f.step))) + f.R - r*Math.cos(a);
    el.style.zIndex = row*20 + arc.length-i;
    el.style.transform = 'translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) rotate('+deg.toFixed(2)+'deg)';
    k++;
  }); });
  old.forEach(el=>el.remove());
  const skin = Salon.skinOf(lookOf(me)), th = document.getElementById('thumbs');
  if(th.dataset.skin!==skin){ th.dataset.skin = skin; th.innerHTML = Salon.thumb(skin)+Salon.thumb(skin); }
  th.style.display = n ? '' : 'none';
}
// First tap picks a card, a second tap (or the button below) throws it. A card that is not allowed now says why.
function tapCard(c){
  const me = seatFor(0);
  if(S.phase!=='playing') return;
  if(S.currentTrick.length>=4) return;
  if(currentTrickPlayer()!==me){ showToast('עוד רגע, עכשיו התור של '+UI.iso(S.names[currentTrickPlayer()])); return; }
  if(!S.isHuman[me]) return;
  const legal = getLegalCardsForHuman();
  if(legal && !legal.some(l=>l.suit===c.suit && l.rank===c.rank)){ showToast(whyIllegal(c), 2600); return; }
  if(selectedCard && selectedCard.suit===c.suit && selectedCard.rank===c.rank){ throwPicked(); return; }
  selectedCard = {suit:c.suit, rank:c.rank};
  updateTurnBanner(); renderHand(); paintMain();
}
function throwPicked(){
  const c = selectedCard, me = seatFor(0);
  if(!c || S.phase!=='playing' || S.currentTrick.length>=4 || currentTrickPlayer()!==me) return;
  selectedCard = null;
  playHumanCard(c);
}
function whyIllegal(){
  if(S.currentTrick.length===0) return 'אי אפשר לפתוח בשליט ('+SUITS[S.trumpSuit].name+') לפני שהוא נשבר';
  return 'חייבים לזרוק '+SUITS[S.currentTrick[0].card.suit].name+' כל עוד יש לכם';
}

/* ---------- the one main button. It is always there; only what it does changes. ---------- */
let _bid = null; // {kind:'trump', suit, count} or {kind:'declare', value}, while it is my turn to bid
function paintMain(){
  const b = document.getElementById('main-btn');
  let html = 'זורקים קלף', on = false;
  if(_bid && _bid.kind==='trump'){ on = _bid.suit!==null; html = on ? 'מציעים '+_bid.count+' '+suitIcon(_bid.suit) : 'בוחרים צורה'; }
  else if(_bid){ on = _bid.value!==null; html = on ? 'מכריזים '+_bid.value : 'בוחרים מספר'; }
  else if(S.phase==='trump-bidding' || S.phase==='trick-bidding') html = 'ממתינים';
  else if(selectedCard){ on = true; html = 'זורקים <bdi>'+RANK_LABEL(selectedCard.rank)+'</bdi>'+suitIcon(selectedCard.suit); }
  b.disabled = !on;
  if(b.dataset.h!==html){ b.dataset.h = html; b.innerHTML = '<span>'+html+'</span>'; }
}
function pressMain(){
  if(_bid && _bid.kind==='trump') confirmTrumpBid(_bid.player);
  else if(_bid) confirmDeclare(_bid.player, _bid.value);
  else throwPicked();
}

/* ---------- bidding: over the four empty places of the table ---------- */
function showControlPanel(){
  document.getElementById('control-panel').classList.add('show');
  document.getElementById('trick-area').classList.add('hidden');
}
function hideControlPanel(){
  _bid = null;
  document.getElementById('control-panel').classList.remove('show');
  document.getElementById('trick-area').classList.remove('hidden');
  document.getElementById('cp-inner').innerHTML = '';
  if(S) { updateTurnBanner(); paintMain(); }
}
function showTrumpBidUI(p){
  if(!(_bid && _bid.kind==='trump' && _bid.player===p)) _bid = {kind:'trump', player:p, suit:null, count:0};
  if(_bid.suit!==null) _bid.count = Math.max(_bid.count, minCountForSuit(_bid.suit));
  showControlPanel(); paintTrumpBid(); updateTurnBanner(); paintMain();
}
function paintTrumpBid(){
  const p = _bid.player;
  const can = s => minCountForSuit(s)<=13;
  document.getElementById('cp-inner').innerHTML =
    '<div class="bid-suits">'+[3,2,1,0].map(s=>'<button type="button" class="opt-btn" '+(can(s)?'':'disabled ')+'aria-pressed="'+(_bid.suit===s)+'" aria-label="'+SUITS[s].name+', מינימום '+minCountForSuit(s)+'" onclick="selectBidSuit('+s+')">'+suitIcon(s)+'<small>מ־'+minCountForSuit(s)+'</small></button>').join('')
    + '<button type="button" class="opt-btn pass" onclick="humanTrumpPass('+p+')">פס</button></div>'
    + '<div class="bid-count'+(_bid.suit===null?' off':'')+'"><button type="button" class="opt-btn" aria-label="לקיחה אחת פחות" onclick="stepBid(-1)">−</button><output aria-live="polite">'+(_bid.suit===null?'':_bid.count)+'</output><button type="button" class="opt-btn" aria-label="לקיחה אחת יותר" onclick="stepBid(1)">+</button></div>';
}
function selectBidSuit(s){
  const min = minCountForSuit(s);
  _bid.count = _bid.suit===null ? min : Math.max(min, _bid.count);
  _bid.suit = s;
  paintTrumpBid(); paintMain();
}
function stepBid(d){
  if(!_bid || _bid.suit===null) return;
  _bid.count = Math.max(minCountForSuit(_bid.suit), Math.min(13, _bid.count+d));
  paintTrumpBid(); paintMain();
}
function showDeclareUI(p){
  if(!(_bid && _bid.kind==='declare' && _bid.player===p)) _bid = {kind:'declare', player:p, value:null};
  showControlPanel(); paintDeclare(); updateTurnBanner(); paintMain();
}
function paintDeclare(){
  const min = _bid.player===S.trumpBid.player ? S.trumpBid.count : 0, no = forbiddenLastValue();
  let h = '';
  for(let v=0; v<=13; v++) h += '<button type="button" class="opt-btn'+(v===no?' no':'')+'" '+(v<min||v===no?'disabled ':'')+'aria-pressed="'+(_bid.value===v)+'" onclick="pickDeclare('+v+')">'+v+'</button>';
  document.getElementById('cp-inner').innerHTML = '<div class="bid-nums">'+h+'</div>';
}
function pickDeclare(v){ if(!_bid) return; _bid.value = v; paintDeclare(); paintMain(); }

/* ---------- the line above the table ---------- */
let _noteTimer = null, _noteOn = false, _wasMine = false;
function setLine(cls, text, sub){
  const el = document.getElementById('card-confirm-hint'), h = '<div>'+UI.esc(text)+'</div>'+(sub ? '<small>'+UI.esc(sub)+'</small>' : ''), sig = cls+h;
  if(el.dataset.sig===sig) return;
  el.dataset.sig = sig;
  el.className = 'table-line '+cls;
  el.innerHTML = h;
  el.style.fontSize = '';
  for(let z = parseFloat(getComputedStyle(el).fontSize); z>12 && (el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1); ) el.style.fontSize = (z -= .5)+'px';
}
function tableNote(msg, duration=1800, peak){
  clearTimeout(_noteTimer);
  _noteOn = true;
  setLine(peak ? 'peak' : 'note', msg);
  _noteTimer = setTimeout(clearTableNote, duration);
}
function clearTableNote(){ clearTimeout(_noteTimer); _noteOn = false; if(S) updateTurnBanner(); }
function updateTurnBanner(){
  const me = seatFor(0), el = document.getElementById('card-confirm-hint');
  const actor = [0,1,2,3].find(isCurrentActor);
  const mine = actor===me && !!S.isHuman[me] && (S.phase!=='playing' || (S.hands[me]||[]).length>0);
  const picked = mine && S.phase==='playing' && !!selectedCard;
  // My turn cuts a notice short (still long enough to read); a card I just picked replaces it at once.
  // "One moment, it's X's turn" is simply no longer true, so it goes at once too.
  if(_noteOn && (picked || (mine && el.textContent.startsWith('עוד רגע')))){ clearTimeout(_noteTimer); _noteOn = false; }
  else if(_noteOn && mine && !_wasMine){ clearTimeout(_noteTimer); _noteTimer = setTimeout(clearTableNote, 1200); }
  _wasMine = mine;
  if(_noteOn) return;
  if(picked) return setLine('picked', 'הקישו שוב על הקלף, או על הכפתור');
  if(!mine) return setLine('', actor!==undefined ? 'התור של '+UI.iso(S.names[actor]) : S.phase==='trick-bidding' ? 'כולם הכריזו' : S.phase==='playing' && S.currentTrick.length ? 'כולם זרקו' : S.phase==='round-end' ? 'סוף סיבוב '+S.roundNum : 'רגע');
  if(S.phase==='trump-bidding') return setLine('mine', 'התור שלכם! מציעים שליט, או פס');
  if(S.phase==='trick-bidding'){
    const no = forbiddenLastValue(), min = me===S.trumpBid.player ? S.trumpBid.count : 0;
    return setLine('mine', 'כמה לקיחות תיקחו?', no!==null && no>=min ? 'אי אפשר '+no+': סך ההכרזות לא יכול להיות 13' : min ? 'הצעתם '+min+', אז לפחות '+min : '');
  }
  const led = S.currentTrick.length ? SUITS[S.currentTrick[0].card.suit].name : '';
  const has = led && (S.hands[me]||[]).some(c=>c.suit===S.currentTrick[0].card.suit);
  setLine('mine', !led ? 'התור שלכם! אתם פותחים' : has ? 'התור שלכם! זורקים '+led : 'התור שלכם! אין לכם '+led+', זורקים מה שרוצים');
}

/* ---------- scores ---------- */
const signed = n => (n>0?'+':'')+n;
const facesRow = (p, v, sub, first) => '<div class="st-row'+(first?' first':'')+'">'+Salon.face(lookOf(p))+'<span class="n">'+UI.esc(S.names[p])+(sub?'<br><small>'+sub+'</small>':'')+'</span><span class="v" dir="ltr">'+v+'</span></div>';
function whistScoreHTML(){
  const hist = S.roundHistory||[];
  const head = '<tr><th></th>'+S.names.map(n=>'<th>'+UI.esc(n)+'</th>').join('')+'</tr>';
  const rows = hist.map(h=>'<tr><td>'+h.roundNum+' '+(h.trumpSuit!=null && SUITS[h.trumpSuit] ? suitIcon(h.trumpSuit) : '')+'<small>'+(h.roundType||'')+'</small></td>'
    + h.results.map(r=>'<td class="'+(r.made?'':'miss')+'"><span dir="ltr">'+(h.voided ? 0 : signed(r.pts))+'</span><small>'+r.won+' מתוך '+r.bid+'</small></td>').join('')+'</tr>'
    + (h.voided ? '<tr><td colspan="5" class="void-note">כולם פספסו, והסיבוב בוטל</td></tr>' : '')).join('');
  return '<div class="score-wrap"><table class="score-table">'+head+rows+'<tr class="sum"><th>סה״כ</th>'+S.totals.map(t=>'<td dir="ltr">'+t+'</td>').join('')+'</tr></table></div>';
}
function byTotal(tot){ return [0,1,2,3].sort((a,b)=>tot[b]-tot[a]); }
function showRoundEndModal(results){
  const host = !isOnline || isHost;
  if(isMatchOver()){ showMatchEndModal(results, host); return; }
  const best = Math.max(...S.totals), voided = results.every(r=>!r.made);
  document.getElementById('round-end-content').innerHTML = '<h3>סוף סיבוב '+S.roundNum+'</h3>'
    + (voided ? '<p class="note-p">כולם פספסו את ההכרזה, אז הסיבוב לא נספר.</p>' : '')
    + '<div class="standings">'+byTotal(S.totals).map(p=>{ const r = results[p]; return facesRow(p, S.totals[p], (r.made?'בול! ':'')+r.won+' מתוך '+r.bid+', <bdi dir="ltr">'+(voided?0:signed(r.pts))+'</bdi>', S.totals[p]===best); }).join('')+'</div>'
    + '<details class="match-history"><summary>כל הסיבובים</summary>'+whistScoreHTML()+'</details>'
    + (host ? '<div class="sticky-actions"><button class="btn-primary" onclick="closeRoundEnd(); nextRound();">הסיבוב הבא</button><button class="btn-secondary" onclick="leaveToHub()">ללובי הקלפים</button></div>'
            : '<p class="note-p">מחכים שמי שפתח את השולחן יתחיל את הסיבוב הבא</p>');
  document.getElementById('round-end-modal').classList.add('show');
}
function overallStandingsHTML(title){
  const tot = overallTotals(), best = Math.max(...tot);
  return '<div class="overall-title">'+title+'</div><div class="standings">'+byTotal(tot).map(p=>facesRow(p, tot[p], '', tot[p]===best)).join('')+'</div>';
}
function showMatchEndModal(results, isHostOrLocal){
  if(isOnline) clearOnlineSession();
  const best = Math.max(...S.totals), won = [0,1,2,3].filter(p=>S.totals[p]===best);
  const me = isOnline ? myOnlineSeat : 0;
  const head = won.length>1 ? 'תיקו: '+won.map(p=>UI.esc(UI.iso(S.names[p]))).join(', ') : won[0]===me && S.isHuman[me] ? 'ניצחתם!' : 'הניצחון של '+UI.esc(UI.iso(S.names[won[0]]));
  document.getElementById('round-end-content').innerHTML = '<svg viewBox="-150 -290 300 210" height="150" width="214" style="margin:0 auto;background:var(--mustard);border-radius:14px" aria-hidden="true">'+Salon.person(lookOf(won[0]),'yes')+'</svg>'
    + '<div class="match-winner">'+head+'</div>'
    + '<div class="standings">'+byTotal(S.totals).map(p=>facesRow(p, S.totals[p], '', S.totals[p]===best)).join('')+'</div>'
    + (S.carry && S.carry.games ? overallStandingsHTML('ניקוד מצטבר, '+(S.carry.games+1)+' משחקים') : '')
    + '<details class="match-history"><summary>כל הסיבובים</summary>'+whistScoreHTML()+'</details>'
    + (S.carry && S.carry.games ? '' : '<p class="note-p">במשחק הבא יופיע גם ניקוד מצטבר משני המשחקים</p>')
    + '<div class="sticky-actions"><button class="btn-primary" onclick="startAnotherMatch()">עוד משחק</button><button class="btn-secondary" onclick="leaveToHub()">ללובי הקלפים</button></div>';
  document.getElementById('round-end-modal').classList.add('show');
  if(!isOnline) clearSavedGame();
}
function openScoreboard(){
  if(!S || !S.totals) return;
  const any = S.roundHistory && S.roundHistory.length;
  document.getElementById('scoreboard-content').innerHTML = '<h3>ניקוד</h3>'
    + (S.carry && S.carry.games ? overallStandingsHTML('ניקוד מצטבר, עם '+(S.carry.games===1?'המשחק הקודם':S.carry.games+' משחקים קודמים')) : '')
    + (any ? whistScoreHTML() : '<p class="note-p">הניקוד יופיע כאן אחרי הסיבוב הראשון</p>')
    + '<div class="sticky-actions"><button class="btn-primary" onclick="closeScoreboard()">סגירה</button></div>';
  document.getElementById('scoreboard-modal').classList.add('show');
}

window.addEventListener('resize', ()=>{ if(typeof S!=='undefined' && S && document.body.classList.contains('in-game')) renderHand(); });
