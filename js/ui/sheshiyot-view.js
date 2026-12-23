/* How a game of sheshiyot looks on a player's own screen: the other players, the two piles, my six cards and the buttons.
   The rules and the flow stay in sheshiyot.html; everything here only reads S and draws it.
   Loaded before the main script of sheshiyot.html, and uses its globals when called. */

let LOOKS = {};                                    // seat -> the figure that player chose
const lookOf = p => Salon.lookFor(p, S.names[p], S.isHuman[p], LOOKS);
const cardInner = c => Salon.cardFace(rankLabel(c.rank), c.suit);
const cardName = c => ({1:'אס',11:'נסיך',12:'מלכה',13:'מלך'}[c.rank]||c.rank)+' '+{h:'לב',d:'מעוין',c:'תלתן',s:'עלה'}[c.suit];
function cardHTML(c, cls){ return '<div class="pcell face '+(cls||'')+'" role="img" aria-label="'+cardName(c)+'">'+cardInner(c)+'</div>'; }

// The piles. The closed one shows its back, or the card I drew from it and have not placed yet.
function revealPileFace(el, card){
  const sig = card ? card.suit+card.rank : el.id==='pile-closed' ? 'back' : '';
  if(el.dataset.faceSig===sig) return;
  el.dataset.faceSig = sig;
  el.classList.remove('face','face-pop','empty');
  void el.offsetWidth;                             // restarts the short pop
  el.innerHTML = card ? cardInner(card) : sig==='back' ? Salon.cardBack : '';
  if(card) el.classList.add('face','face-pop');
  else if(!sig) el.classList.add('empty');
}
function setPileFace(el, card, pop){
  if(!el) return;
  revealPileFace(el, card);
  if(!pop) el.classList.remove('face-pop');
}

/* ---------- the whole screen ---------- */
function renderAll(){
  if(!S) return;
  const me = seatFor(0), ended = S.phase==='ended', last = S.phase==='playing' && hasFinishCaller();
  document.getElementById('tb-round').textContent = 'סבב '+(S.roundNum||1);
  document.getElementById('final-round-banner').style.display = last ? '' : 'none';
  document.getElementById('screen-game').classList.toggle('ended', ended);

  // Which places are in use: everyone who plays; with two players, the other one sits in the middle.
  const disps = [0,1,2,3].filter(d=>!S.active || S.active[seatFor(d)]);
  const used = new Set(disps.map(layoutSlotFor));
  for(let k=0;k<4;k++) document.getElementById('pw-'+k).style.display = used.has(k) ? '' : 'none';
  document.getElementById('seats').dataset.n = disps.length-1;

  const hist = S.matchHistory||[], lastRound = ended && hist.length ? hist[hist.length-1] : null;
  if(!ended && magnifiedSeat!==null) closeMagnifyOverlay();
  for(const d of disps){
    const p = seatFor(d), k = layoutSlotFor(d), turn = S.phase==='playing' && S.turn===p;
    const nm = document.getElementById('pn-'+k);
    const best = lastRound && lastRound.final[p]===Math.min(...disps.map(x=>lastRound.final[seatFor(x)]));
    const h = (k===0 ? (ended ? '<svg class="face-ic big" viewBox="'+(best ? '-110 -290 220 190' : '-75 -290 150 190')+'" aria-hidden="true">'+Salon.person(lookOf(p), best ? 'yes' : 'table')+'</svg>' : '') : Salon.face(lookOf(p)))
      + '<span class="pn-text">'+escapeHTML(S.names[p])+'</span>'+(lastRound ? '<b class="pn-score" dir="ltr">'+lastRound.final[p]+'</b>' : S.finishCaller===p && last ? '<b class="pn-done">סיימתי</b>' : '');
    if(nm.dataset.h!==h){ nm.dataset.h = h; nm.innerHTML = h; }
    nm.classList.toggle('active', turn);
    nm.onclick = ended ? ()=>toggleMagnifiedSeat(p) : null;
    document.getElementById('pw-'+k).classList.toggle('turn-active', turn);
    renderPlayerGrid(k, p);
  }
  layoutTable();
  paintPiles();
  paintActions();
  paintLine();
  if(isOnline && isHost) pushStateToFirebase();
  // Local-only autosave: this function runs after every change of the game.
  saveGame();
}
function paintPiles(){
  const closed = document.getElementById('pile-closed'), open = document.getElementById('pile-open');
  const can = isMyTurnLocal();
  revealPileFace(closed, pendingDraw ? pendingDraw.card : null);
  closed.classList.toggle('drawn', !!pendingDraw);
  closed.classList.toggle('turn-hint', can);
  closed.onclick = pendingDraw ? null : onDrawClosed;
  document.getElementById('lbl-closed').textContent = pendingDraw ? 'הקלף שלכם' : 'קופה';
  revealPileFace(open, botRevealedDraw && botRevealedDraw.source==='open' ? botRevealedDraw.card : S.discardPile[S.discardPile.length-1]||null);
  open.classList.toggle('turn-hint', (can && S.discardPile.length>0) || (!!pendingDraw && pendingDraw.source==='closed'));
  open.onclick = onTakeOpen;
}
// The buttons are always the same four; only what the big one does changes.
let _main = null;
function paintActions(){
  const me = seatFor(0), b = document.getElementById('main-btn'), f = document.getElementById('btn-finish');
  const mine = S.phase==='playing' && S.turn===me && S.isHuman[me];
  let t = 'מעבירים את התור', go = null;
  if(S.phase==='peek'){ t = 'מתחילים'; if(!S.peeked[me] && peekedCards.some(Boolean)) go = startFromPeek; }
  else if(S.phase==='ended'){ t = 'הסבב הבא'; go = onClickNextRound; }
  else if(mine && pendingDraw){
    if(pendingDraw.source==='closed'){ t = 'זורקים את ה־'+UI.ltr(rankLabel(pendingDraw.card.rank)); go = discardDrawn; } else t = 'בוחרים קלף';
  }
  else if(mine && !S.turnActed){ t = 'מושכים מהקופה'; go = onDrawClosed; }
  else if(mine) go = endMyTurn;
  _main = go; b.disabled = !go;
  if(b.textContent!==t) b.textContent = t;
  f.disabled = !(mine && S.turnActed && !hasFinishCaller() && !pendingDraw);
}
function pressMain(){ if(_main) _main(); }
function paintLine(){
  const me = seatFor(0), mine = S.phase==='playing' && S.turn===me && S.isHuman[me];
  if(S.phase==='ended'){
    const seats = [0,1,2,3].filter(p=>!S.active || S.active[p]), f = S.matchHistory.length ? S.matchHistory[S.matchHistory.length-1].final : [0,0,0,0];
    const min = Math.min(...seats.map(p=>f[p])), won = seats.filter(p=>f[p]===min);
    return setTableLine({peak:true, text: (won.length>1 ? 'תיקו בסבב: '+won.map(p=>UI.iso(S.names[p])).join(', ') : won[0]===me ? 'הסבב שלכם' : 'הסבב של '+UI.iso(S.names[won[0]]))+', '+UI.ltr(min)+' נק׳'});
  }
  if(S.phase==='peek'){
    if(!S.peeked[me]) return setTableLine({mine:true, text:'נוגעים בשלושת הקלפים התחתונים, מציצים וזוכרים'});
    const wait = [0,1,2,3].filter(p=>(!S.active || S.active[p]) && !S.peeked[p]).map(p=>UI.iso(S.names[p]));
    return setTableLine({text: wait.length ? 'עדיין מציצים: '+wait.join(', ') : 'מתחילים'});
  }
  if(!mine) return setTableLine({text:'התור של '+UI.iso(S.names[S.turn])});
  const lastTurn = hasFinishCaller() ? 'התור האחרון שלכם! ' : '';
  if(pendingDraw) return setTableLine({mine:true, text: pendingDraw.source==='closed' ? 'נוגעים בקלף שרוצים להחליף, או זורקים' : 'נוגעים בקלף שרוצים להחליף'});
  if(!S.turnActed) return setTableLine({mine:true, text: lastTurn || 'התור שלכם!', sub:'קלף מהקופה, או הקלף הפתוח'});
  setTableLine({mine:true, text: lastTurn ? 'זהו, מעבירים את התור' : 'מעבירים את התור', sub: lastTurn ? '' : 'חושבים שיש לכם הכי מעט? אומרים "סיימתי!"'});
}

/* ---------- the line above the table ---------- */
let _note = null, _noteTimer = null, _line = {text:''}, _lineMine = false;
function setTableLine(line){
  // My own action moved the game on ("the row is locked", then a drawn card): the note is stale.
  if(_note && !_note.isCaption && line.mine && _lineMine && line.text!==_line.text && Date.now()-_note.at>400){ clearTimeout(_noteTimer); _note = null; }
  if(line.mine && !_lineMine && _note){ clearTimeout(_noteTimer); _noteTimer = setTimeout(clearTableNote, 900); }
  _line = line; _lineMine = !!line.mine;
  paintTableLine();
}
function tableNote(text, ms, isCaption, peak){
  clearTimeout(_noteTimer);
  _note = {text, isCaption, peak, at:Date.now()};
  if(ms) _noteTimer = setTimeout(clearTableNote, ms);
  paintTableLine();
}
function clearTableNote(){ clearTimeout(_noteTimer); _note = null; paintTableLine(); }
function paintTableLine(){
  const el = document.getElementById('action-bar-hint'), m = _note || _line;
  const cls = 'table-line'+(m.peak ? ' peak' : _note ? '' : m.mine ? ' mine' : ''), h = '<div>'+escapeHTML(m.text||'')+'</div>'+(m.sub ? '<small>'+escapeHTML(m.sub)+'</small>' : '');
  if(el.dataset.sig===cls+h) return;
  el.dataset.sig = cls+h;
  el.className = cls; el.innerHTML = h; el.style.fontSize = '';
  for(let z = parseFloat(getComputedStyle(el).fontSize); z>12 && (el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1); ) el.style.fontSize = (z -= .5)+'px';
}
function announceFinishCalled(p){
  hideBotCaption();
  const seat = document.getElementById('pw-'+layoutSlotFor(displayFor(p)));
  seat.classList.add('jump'); setTimeout(()=>seat.classList.remove('jump'), 1000);
  tableNote((p===seatFor(0) ? 'סיימתם!' : UI.iso(S.names[p])+': "סיימתי!"')+' לכל השאר עוד תור אחד', 2600, false, true);
}

/* ---------- sizes: only the size of the screen decides, so nothing moves between turns ---------- */
function layoutTable(){
  const box = document.getElementById('pg-0').parentElement, W = box.clientWidth, H = box.clientHeight;
  if(!W || !H) return;
  const w = Math.floor(Math.min((W-2*10)/3, (H-10)/2/1.42, 170));
  document.getElementById('screen-game').style.setProperty('--own-w', w+'px');
}
window.addEventListener('resize', ()=>{ if(typeof S!=='undefined' && S) layoutTable(); });

function renderPlayerGrid(k, p){
  const el = document.getElementById('pg-'+k);
  // Never rebuild a hand in the middle of a drag in it: that would destroy the card being dragged.
  if(dragReorder && el.contains(dragReorder.cellEl)) return;
  el.innerHTML = '';
  const me = seatFor(0), self = p===me, all = S.phase==='ended';
  const row = S.graduated[p] ? [0,1,2] : [0,1,2,3,4,5];
  const glow = S.graduated[p] ? [0,1,2] : [3,4,5];
  const pair = all ? pairClasses(S.hands[p]) : [];
  const peeking = self && S.phase==='peek' && !S.peeked[p];
  for(let i=0;i<6;i++){
    const wrap = document.createElement('div');
    wrap.innerHTML = all || (peeking && i>2 && peekedCards[i-3]) ? cardHTML(S.hands[p][i], pair[i]) : '<div class="pcell">'+Salon.cardBack+'</div>';
    const c = wrap.firstElementChild;
    c.dataset.slotIdx = i;
    if(S.graduated[p] && S.phase==='playing' && i>2) c.classList.add('locked');
    if(self){
      if(peeking && i>2){ c.classList.add('selectable'); attachReorderDrag(c, i, ()=>togglePeekCard(i)); }
      else if(S.phase==='playing' && S.turn===me && pendingDraw && row.includes(i)){
        c.classList.add(glow.includes(i) ? 'selectable' : 'clickable');
        c.onclick = ()=>useDrawnOnSlot(i);
      } else if(!pendingDraw && !all){
        attachReorderDrag(c, i, ()=>{
          if(S.phase==='playing' && !row.includes(i)){ showToast('השורה התחתונה נעולה אחרי מעבר לעליונה', 3000); return; }
          showToast(whyNotNow() || 'קודם מושכים קלף, ואז בוחרים את מי להחליף');
        });
      } else if(pendingDraw) c.onclick = ()=>showToast('השורה התחתונה נעולה אחרי מעבר לעליונה', 3000);
    } else if(all) c.onclick = ()=>toggleMagnifiedSeat(p);
    el.appendChild(c);
  }
}

/* ---------- one hand, large (end of a round) ---------- */
let magnifiedSeat = null;
function toggleMagnifiedSeat(p){
  if(S.phase!=='ended') return;
  if(magnifiedSeat===p){ closeMagnifyOverlay(); return; }
  magnifiedSeat = p;
  const hand = S.hands[p]||[], raw = computeRawScore(hand), h = S.matchHistory, final = h && h.length ? h[h.length-1].final[p] : raw;
  document.getElementById('magnify-card-name').textContent = S.names[p]||'';
  document.getElementById('magnify-card-grid').innerHTML = handHTML(hand);
  document.getElementById('magnify-card-score').innerHTML = '<b>'+UI.ltr(final)+' נק׳</b>'
    + (final<raw ? '<p>הכרזה עם 0 נקודות: בונוס של '+UI.ltr('-10')+'</p>' : final>raw ? '<p>הכרזה, ולמישהו אחר היו פחות: קנס של '+UI.ltr('+10')+'</p>' : '')
    + (pairClasses(hand).some(Boolean) ? '<p>קלפים זהים מתבטלים ושווים 0</p>' : '');
  document.getElementById('magnify-overlay').classList.add('show');
}
function closeMagnifyOverlay(){
  magnifiedSeat = null;
  document.getElementById('magnify-overlay').classList.remove('show');
}

/* ---------- scores ---------- */
function openScoreboard(){ if(S && S.names) showRoundEndModal(); }
function showRoundEndModal(){
  const hist = S.matchHistory||[], seats = [0,1,2,3].filter(p=>!S.active || S.active[p]);
  const tot = [0,1,2,3].map(p=>hist.reduce((a,r)=>a+(r.final[p]||0), 0)), low = Math.min(...seats.map(p=>tot[p]));
  document.getElementById('round-end-content').innerHTML = '<h2>ניקוד</h2><p class="note-p">הנמוך מנצח</p>'
    + (hist.length ? '<div class="standings">'+seats.slice().sort((a,b)=>tot[a]-tot[b]).map(p=>'<div class="st-row'+(tot[p]===low?' first':'')+'">'+Salon.face(lookOf(p))+'<span class="n">'+UI.esc(S.names[p])+'</span><span class="v" dir="ltr">'+tot[p]+'</span></div>').join('')+'</div>'
        + '<div class="score-wrap"><table class="score-table"><tr><th>סבב</th>'+seats.map(p=>'<th>'+UI.esc(S.names[p])+'</th>').join('')+'</tr>'
        + hist.map((r,i)=>{ const m = Math.min(...seats.map(p=>r.final[p])); return '<tr><td>'+(i+1)+'</td>'+seats.map(p=>'<td class="'+(r.final[p]===m?'best':'')+'"><span dir="ltr">'+r.final[p]+'</span></td>').join('')+'</tr>'; }).join('')+'</table></div>'
      : '<p class="note-p">הניקוד יופיע כאן אחרי הסבב הראשון</p>')
    + '<div class="sticky-actions"><button class="btn-primary" onclick="document.getElementById(\'results-panel\').classList.remove(\'show\')">סגירה</button></div>';
  document.getElementById('results-panel').classList.add('show');
}
