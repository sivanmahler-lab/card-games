/* Host hand-off for online rooms (shared by whist.html and sheshiyot.html).
 *
 * The room owner's device runs the game (host-authoritative). When the host's device has been
 * disconnected for HANDOFF_MS while a game is in progress, the connected player in the lowest
 * seat takes over running the game from the last saved gameState. The seat that lost hosting is
 * marked in meta/absentHosts, and the new host plays that seat automatically while it stays away.
 * When that player comes back they continue as an ordinary player.
 *
 * Firebase layout used here (inside the room node):
 *   meta/hostSeat        number, the seat currently running the game (missing = 0, the creator)
 *   meta/absentHosts/N   true while seat N lost hosting and has not come back yet
 *   players/N/present    kept true by every connected device (re-armed on every reconnect)
 *
 * The page supplies an adapter through HostHandoff.start(adapter):
 *   ref()            the room's Firebase ref
 *   db()             the Firebase database
 *   seat()           this device's seat
 *   isHost()         whether this device currently runs the game
 *   setHost(bool)
 *   becomeHost(gameState, players)   take over running the game from gameState
 *   becomeClient(gameState, players) stop running the game and follow gameState instead
 *   onAway()         optional: the set of away seats changed (host re-drives the current turn)
 *   toast(msg)
 */
(function(){
  const HANDOFF_MS = 20000;

  let A = null;            // adapter
  let connected = true;    // last .info/connected value
  let verifying = false;   // host reconnected, checking meta/hostSeat before acting again
  let hostSeat = 0;
  let status = '';
  let players = {};
  let absent = {};
  let handoffTimer = null;
  let offlineTimer = null;
  let offs = [];

  function readHostSeat(meta){
    const v = meta && meta.hostSeat;
    return (typeof v==='number' && v>=0 && v<4) ? v : 0;
  }
  function nameOf(s){ const n = (players[s] && players[s].name) || ''; return n ? '\u2068'+n+'\u2069' : ''; }
  function isPresent(s){ return !!(players[s] && players[s].present); }

  function clearTimer(){ if(handoffTimer){ clearTimeout(handoffTimer); handoffTimer=null; } }

  // Who should take over: the lowest connected seat other than the absent host.
  function successor(){
    for(let s=0;s<4;s++){
      if(s===hostSeat) continue;
      if(players[s] && players[s].joined!==false && isPresent(s)) return s;
    }
    return -1;
  }

  function evaluate(){
    if(!A) return;
    const needed = status==='playing' && !A.isHost() && players[hostSeat] && !isPresent(hostSeat);
    if(!needed){ clearTimer(); return; }
    if(handoffTimer) return;
    const watchedSeat = hostSeat;
    A.toast('מנהל המשחק התנתק. מחכים '+(HANDOFF_MS/1000)+' שניות, ואז המשחק ממשיך לבד');
    handoffTimer = setTimeout(()=>{
      handoffTimer = null;
      if(!A || A.isHost() || hostSeat!==watchedSeat || status!=='playing' || isPresent(watchedSeat)) return;
      if(!connected) return;
      if(successor()!==A.seat()){ evaluate(); return; }
      claim(watchedSeat);
    }, HANDOFF_MS);
  }

  async function claim(oldSeat){
    const ref = A.ref();
    const me = A.seat();
    try{
      const res = await ref.child('meta/hostSeat').transaction(cur=>{
        const curSeat = (typeof cur==='number') ? cur : 0;
        return curSeat===oldSeat ? me : undefined; // undefined aborts
      });
      if(!res.committed) return;
      await ref.child('meta/absentHosts/'+oldSeat).set(true);
      hostSeat = me;
      absent[oldSeat] = true;
      const snap = await ref.once('value');
      const data = snap.val() || {};
      if(!data.gameState){ return; }
      A.setHost(true);
      ref.child('meta/lastActive').onDisconnect().set(Date.now());
      A.becomeHost(data.gameState, data.players || {});
      A.toast('המשחק ממשיך. הניהול עבר למכשיר הזה');
    }catch(e){ console.error('host hand-off claim failed', e); if(A) evaluate(); }
  }

  async function demote(){
    if(!A || !A.isHost()) return;
    try{
      A.setHost(false);
      const snap = await A.ref().once('value');
      const data = snap.val() || {};
      if(data.gameState) A.becomeClient(data.gameState, data.players || {});
      const n = nameOf(hostSeat);
      A.toast(n ? 'חזרתם למשחק. הניהול עבר אל '+n : 'חזרתם למשחק');
    }catch(e){ console.error('host hand-off demote failed', e); }
  }

  // Called on every (re)connect: keep this seat marked present, and if this device was running
  // the game, make sure nobody took over while it was away before acting as host again.
  async function onReconnect(isFirst){
    const ref = A.ref();
    const me = A.seat();
    ref.child('players/'+me+'/present').set(true).catch(()=>{});
    ref.child('players/'+me+'/present').onDisconnect().set(false);
    ref.child('meta/absentHosts/'+me).remove().catch(()=>{});
    if(!A.isHost() || isFirst) return;
    verifying = true;
    try{
      const snap = await ref.child('meta/hostSeat').get();
      const hs = (typeof snap.val()==='number') ? snap.val() : 0;
      hostSeat = hs;
      verifying = false;
      if(hs!==me){ await demote(); return; }
      ref.child('meta/lastActive').onDisconnect().set(Date.now());
      if(A.resumeHosting) A.resumeHosting();
    }catch(e){ verifying = false; console.error('host reconnect check failed', e); }
  }

  function start(adapter){
    stop();
    A = adapter;
    connected = true; verifying = false;
    hostSeat = 0; status = ''; players = {}; absent = {};
    const ref = A.ref();
    if(!ref) return;

    const connRef = A.db().ref('.info/connected');
    let first = true;
    const connH = connRef.on('value', snap=>{
      const was = connected;
      connected = snap.val()===true;
      if(connected && (!was || first)) onReconnect(first);
      if(!first && was!==connected){
        clearTimeout(offlineTimer);
        if(!connected) offlineTimer = setTimeout(()=>{ if(A && !connected) A.toast('החיבור נותק. מנסים להתחבר מחדש...'); }, 2500);
      }
      first = false;
    });
    offs.push(()=>connRef.off('value', connH));

    const metaRef = ref.child('meta');
    const metaH = metaRef.on('value', snap=>{
      const m = snap.val() || {};
      const prev = hostSeat;
      status = m.status || '';
      hostSeat = readHostSeat(m);
      const prevAbsent = JSON.stringify(absent);
      absent = m.absentHosts || {};
      if(A.isHost() && hostSeat!==A.seat() && !verifying){ demote(); }
      else if(prev!==hostSeat && !A.isHost() && hostSeat!==A.seat()){
        const n = nameOf(hostSeat);
        if(n) A.toast('המשחק ממשיך. הניהול עבר אל '+n);
      }
      if(prevAbsent!==JSON.stringify(absent) && A.isHost() && A.onAway) A.onAway();
      evaluate();
    });
    offs.push(()=>metaRef.off('value', metaH));

    const plRef = ref.child('players');
    const plH = plRef.on('value', snap=>{
      const prev = players;
      players = snap.val() || {};
      // An away seat whose presence changed: let the host re-check whose turn it is.
      if(A.isHost() && A.onAway){
        for(const s in absent){ if(!!(prev[s]&&prev[s].present)!==isPresent(+s)){ A.onAway(); break; } }
      }
      evaluate();
    });
    offs.push(()=>plRef.off('value', plH));
  }

  function stop(){
    clearTimer();
    clearTimeout(offlineTimer);
    offs.forEach(f=>{ try{ f(); }catch(e){} });
    offs = [];
    A = null;
  }

  window.HostHandoff = {
    start, stop,
    // The host may push state / process actions only while connected and still the host.
    canHostAct(){ return !!A && connected && !verifying && A.isHost() && hostSeat===A.seat(); },
    // A seat that lost hosting and is still away: the host plays it automatically.
    isAway(seat){ return !!A && !!absent[seat] && !isPresent(seat); },
    hostSeat(){ return hostSeat; },
    readHostSeat,
    _state(){ return {connected, verifying, hostSeat, status, players, absent, timer:!!handoffTimer}; },
  };
})();
