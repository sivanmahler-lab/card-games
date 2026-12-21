/* =============================================================================================
   TURN ALERT — js/ui/turn-alert.js
   In an online game, tells a player the moment their turn arrives: a short vibration (phones
   that support it, mostly Android), a soft two-note chime, and, if the tab is in the background,
   a blinking "🔔 התור שלכם!" tab title until they come back.
   Each game page calls TurnAlert.check(isMyTurnNow) on a short interval; the alert fires only on
   the change from "not my turn" to "my turn", so it never repeats while a player is thinking.
   Browsers only allow sound after the player has tapped the page once, so the audio is unlocked
   on the first tap/key press. Phones pause a page that is fully in the background (another app
   in front), so there the alert plays when the player returns rather than while they are away.
   ============================================================================================= */
(function(){
  let wasMine = false, ctx = null, flashTimer = null;
  const baseTitle = document.title;

  function unlockAudio(){
    try{
      if(!ctx){
        const AC = window.AudioContext || window.webkitAudioContext;
        if(AC) ctx = new AC();
      }
      if(ctx && ctx.state === 'suspended') ctx.resume();
    }catch(e){}
  }
  ['pointerdown','touchstart','keydown'].forEach(ev => window.addEventListener(ev, unlockAudio, {passive:true}));

  function chime(){
    if(!ctx || ctx.state !== 'running') return;
    try{
      const t = ctx.currentTime;
      [[0, 784], [0.17, 1046]].forEach(([delay, freq]) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t + delay);
        gain.gain.exponentialRampToValueAtTime(0.22, t + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.22);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t + delay); osc.stop(t + delay + 0.25);
      });
    }catch(e){}
  }

  function startTitleFlash(){
    if(flashTimer) return;
    let on = true;
    document.title = '🔔 התור שלכם!';
    flashTimer = setInterval(() => { on = !on; document.title = on ? '🔔 התור שלכם!' : baseTitle; }, 1000);
  }
  function stopTitleFlash(){
    if(flashTimer){ clearInterval(flashTimer); flashTimer = null; }
    document.title = baseTitle;
  }
  document.addEventListener('visibilitychange', () => { if(!document.hidden) stopTitleFlash(); });

  window.TurnAlert = {
    check(isMine){
      isMine = !!isMine;
      if(isMine && !wasMine){
        try{ if(navigator.vibrate) navigator.vibrate([150, 80, 150]); }catch(e){}
        chime();
        if(document.hidden) startTitleFlash();
      }
      if(!isMine) stopTitleFlash();
      wasMine = isMine;
    }
  };
})();
