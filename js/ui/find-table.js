/* "יש לי קוד" in the lobby: finds which game the code belongs to, and opens it. Firebase is loaded only when it is needed. */
(function(){
"use strict";
const CONFIG = { // the same project as whist.html and sheshiyot.html
  apiKey: "AIzaSyDPyCNI4MQMgb1kfvEaQFK5Ss86bq8t_4A",
  authDomain: "whist-45d5e.firebaseapp.com",
  databaseURL: "https://whist-45d5e-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "whist-45d5e",
  storageBucket: "whist-45d5e.firebasestorage.app",
  messagingSenderId: "415893241295",
  appId: "1:415893241295:web:937158fd82c89283e8e6ba"
};
const load = src => new Promise((ok, no)=>{ const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ()=>no(new Error('network')); document.head.append(s); });
let db = null;
// Resolves to the address of the table, or '' when there is no open table with this code.
window.findTable = async code => {
  if(!db){
    if(!window.firebase){ await load('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js'); await load('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js'); }
    db = firebase.initializeApp(CONFIG, 'cards-find').database();
  }
  for(const [page, path] of [['whist.html','rooms/'], ['sheshiyot.html','sheshiyot_rooms/']]){
    const m = (await UI.net(db.ref(path+code+'/meta').once('value'))).val();
    if(m && m.status!=='closed') return page+'?room='+encodeURIComponent(code);
  }
  return '';
};
})();
