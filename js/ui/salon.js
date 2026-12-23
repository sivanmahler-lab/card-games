/* The "רטרו חם" look of the salon, shared by the card games: the colours, the twelve people, the playing cards.
   The people are the same ones as on the main site (salon-games/src/art/people.js). Plain script, exposes window.Salon. */
(function(){
"use strict";
/* The twelve people of the salon, drawn in code (the "רטרו חם" look). A player's look is a number, 0 to 11.
   person(i, pose) returns the inside of an <svg> <g>: x 0 is the middle of the body, y 0 is the seat line, the head is above.
   Poses: "" (sitting, hands together), "table" (hands are on the table, drawn by the screen), "yes", "no", "talk". */

const INK = "#3B2318", CLAY = "#C65A3E", MUSTARD = "#E6AC45", CREAM = "#F5E6C9", PAPER = "#FFFAEE";
const PETROL = "#1F4F55", SAGE = "#A9BF9A", SAGE_LIGHT = "#B9CBAA", CLAY_DARK = "#A8452F", CARD_RED = "#B4362A";
const K = INK, R = CLAY, Y = MUSTARD, C = CREAM, P = PAPER, T = PETROL, G4 = SAGE, CRED = CARD_RED;
const S1 = "#F0BC98", S2 = "#CB8E62", S3 = "#915A3C", KR = "#B9AD98"; // skins, and grey hair
const SHADE = { [S1]: "#E19A76", [S2]: "#B27148", [S3]: "#77432B" };
const cloth = (n) => `url(#s${n})`; // the patterned fabrics, see FABRICS in scenes.js

// shirt, skin, hair, woman, what is on the body (collar, tie, necklace)
const WHO = [[cloth(0),S1,K,1,""],
  [T,S1,"#B4512F",1,`<rect x="-17" y="-140" width="34" height="25" rx="4" fill="${T}"/><path d="M-17-126H17" stroke="${C}" stroke-opacity=".35" stroke-width="2"/><path d="M-26-117L0-72L26-117" stroke="${Y}" stroke-width="4" fill="none"/><circle cx="0" cy="-60" r="13" fill="${Y}"/><circle cx="0" cy="-60" r="5" fill="${R}"/>`],
  [cloth(2),S3,K,1,""],
  [Y,S1,K,0,`<path d="M-44-114H-30V14H-44zM30-114H44V14H30z" fill="${K}"/><path d="M-24-124L0-100L24-124L16-86L0-100L-16-86z" fill="${C}"/>`],
  [K,S3,K,0,`<path d="M-26-123L0-30L26-123z" fill="${C}"/><path d="M-7-116H7L10-62L0-42L-10-62z" fill="${G4}"/><path d="M-26-123L-34-84L0-30L34-84L26-123L0-34z" fill="#5A392A"/>`],
  [C,S1,KR,1,`<path d="M-26-124L0-74L26-124L34-92L0-58L-34-92z" fill="${G4}"/><circle cx="0" cy="-34" r="5" fill="${K}"/><circle cx="0" cy="-10" r="5" fill="${K}"/>`],
  [cloth(6),S2,K,1,""],
  [C,S1,K,0,`<path d="M-62-104L-22-122L-6-40V14H-70zM62-104L22-122L6-40V14H70z" fill="${K}"/><path d="M-22-122L-40-92L-26-84L-32-74L-6-40zM22-122L40-92L26-84L32-74L6-40z" fill="${Y}"/>`],
  [cloth(8),S2,K,1,""],
  [G4,S3,K,0,`<rect x="-18" y="-142" width="36" height="26" rx="5" fill="${G4}"/><path d="M-18-129H18" stroke="${K}" stroke-opacity=".5" stroke-width="2.5"/>`],
  [cloth(10),S1,"#C4623B",1,""],
  [cloth(11),S1,"#D99A3E",0,""]];
const PEOPLE = WHO.length;
const skinOf = (i) => WHO[((i % PEOPLE) + PEOPLE) % PEOPLE][1];
// hair behind the head, and hair, hats, beards and glasses in front of it
const BACK = {0:(h) => `<path d="M-47-148V-218A47 46 0 0 1 47-218V-148H28V-200H-28V-148z" fill="${h}"/>`,2:(h) => `<circle cx="0" cy="-212" r="60" fill="${h}"/>`,8:(h) => `<path d="M-42-84V-222A42 40 0 0 1 42-222V-84H22V-200H-22V-84z" fill="${h}"/>`,10:(h) => [[-38, -170],[-42, -202],[-30, -234],[0, -248],[30, -234],[42, -202],[38, -170]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="21" fill="${h}"/>`).join(""),6:(h) => `<path d="M-40-140V-240H40V-140H26V-200H-26V-140z" fill="${h}"/>`};
const FRONT = {0:(h) => `<path d="M-34-250H34V-219H-34z" fill="${h}"/><circle cx="-39" cy="-140" r="8" fill="${R}"/><circle cx="39" cy="-140" r="8" fill="${R}"/>`,
1:(h) => `<circle cx="0" cy="-268" r="16" fill="${h}"/><path d="M-37-196V-222A37 34 0 0 1 37-222V-196L30-206V-222Q0-222-16-240Q-20-222-30-216V-206z" fill="${h}"/>`,
2:(h) => `<path d="M-32-244H32V-226L0-236L-32-226z" fill="${h}"/><path d="M-42-172L-32-148H-52zM42-172L52-148H32z" fill="${Y}"/>`,
3:(h) => `<path d="M-35-204V-240L-20-266H42L35-240V-204L28-228H-24z" fill="${h}"/><path d="M-33-196L-22-180H22L33-196V-168L14-140H-14L-33-168z" fill="${h}"/>`,
4:(h) => `<path d="M-36-210V-260Q-36-270-26-270H26Q36-270 36-260V-210L28-232H-28z" fill="${h}"/><path d="M-30-213H-3V-203Q-4-190-16-190Q-28-190-30-203zM3-213H30V-203Q28-190 16-190Q4-190 3-203z" fill="${Y}" fill-opacity=".28" stroke="${K}" stroke-width="4"/>`,
5:(h) => `<path d="M-40-172V-226Q-40-258-4-258H20Q42-258 42-222V-190L33-200V-226H4L-28-206V-172z" fill="${h}"/><path d="M-30-216H-4V-196H-30zM4-216H30V-196H4zM-4-208H4" fill="none" stroke="${CRED}" stroke-width="5"/>`,
6:(h) => `<path d="M-33-242H33V-220L-10-226L-33-206z" fill="${h}"/><path d="M-46-234Q-50-268 6-268Q56-266 50-238z" fill="${Y}"/><path d="M6-268V-278" stroke="${Y}" stroke-width="6"/>`,
7:(h) => `<path d="M-33-228V-198H-28V-228zM33-228V-198H28V-228z" fill="${h}"/><path d="M-60-230H60V-222H-60z" fill="${K}"/><path d="M-36-230L-30-270Q0-260 30-270L36-230z" fill="${K}"/><path d="M-36-240H36V-230H-36z" fill="${Y}"/><path d="M-20-166L0-176L20-166L16-160H-16z" fill="${h}"/>`,
8:(h) => `<path d="M-33-244H33V-206L0-240L-33-206z" fill="${h}"/><path d="M-41-232Q0-256 41-232" stroke="${Y}" stroke-width="9" fill="none"/>`,
9:(h) => `<path d="M-33-204L-24-184H24L33-204V-168L14-140H-14L-33-168z" fill="${h}"/>`,
10:(h) => `<path d="M-32-244H32V-218Q16-236 0-220Q-16-236-32-218z" fill="${h}"/>`,
11:(h) => `<path d="M-36-204V-236Q-36-262-8-262H38V-236L35-204L30-228H-14L-29-216z" fill="${h}"/><path d="M-19-164L0-174L19-164L14-159H-14z" fill="${h}"/>`};
const LEGS = [T, K, K, K, K, T, K, "#5A392A", T, K, K, T];
const GLANCE = [-3, 3, -2, 3, -3, 2, -3, 3, 2, -2, 3, -3];
const BROW = { 1: "#8E3C22", 5: "#8C8070", 10: "#98452A", 11: "#A06C25" };
const LINE = `stroke="${K}" stroke-width="2.4" stroke-linejoin="round"`;

const cache = {};
function person(i, pose = "") {
  const n = ((i % PEOPLE) + PEOPLE) % PEOPLE;
  const key = `${n}|${pose}`;
  return cache[key] || (cache[key] = draw(n, pose));
}

function draw(i, pose) {
  const [shirt, skin, hair, woman, extra] = WHO[i];
  const sh = shirt, sk = skin, sd = SHADE[skin], w = !!woman, beard = i === 3 || i === 9, bald = i === 9;
  const face = w ? "M-33-226Q-33-243-18-243H18Q33-243 33-226V-190Q32-150 0-144Q-32-150-33-190z" : "M-34-226Q-34-244-18-244H18Q34-244 34-226V-184Q33-160 15-146Q0-139-15-146Q-33-160-34-184z";
  const side = w ? "M22-240Q33-238 33-226V-190Q32-150 0-144Q17-156 17-174Q14-186 23-198Q17-222 22-240z" : "M23-241Q34-238 34-226V-184Q33-160 15-146Q8-142 0-142Q17-156 18-174Q14-186 24-198Q18-222 23-241z";
  const top = bald ? `<path d="M-34-242Q-32-264 0-264Q32-264 34-242z" fill="${sk}"/><path d="M-34-206V-242Q-32-264 0-264Q32-264 34-242V-206" fill="none" ${LINE}/><rect x="-32" y="-245" width="64" height="8" fill="${sk}"/>` : "";
  const ears = w ? "" : `<path d="M-33-206Q-44-208-42-194Q-40-184-33-186zM33-206Q44-208 42-194Q40-184 33-186z" fill="${sk}" ${LINE}/>`;
  let o = BACK[i] ? BACK[i](hair) : "";
  o +=`<path d="M-62-6H-4L-12 92H-42zM62-6H4L12 92H42z" fill="${LEGS[i]}"/><path d="M-42 90H-12V102H-42zM42 90H12V102H42z" fill="${[Y, G4, C][i % 3]}"/><path d="M-66 116Q-64 102-44 100H-12V116zM66 116Q64 102 44 100H12V116z" fill="${K}"/>`;
  o +=`<path d="M-13-160H13V-116Q0-104-13-116z" fill="${sk}"/><path d="M-13-146Q4-140 13-150V-116Q4-122-13-134z" fill="${sd}"/><path d="M-70 14L-63-94Q-61-106-50-110L-22-122Q0-104 22-122L50-110Q61-106 63-94L70 14z" fill="${sh}" ${LINE}/>${extra}`;
  const dx = GLANCE[i];
  const eye = (a, m) => `<path d="M${a - 11}-201Q${a - 2 * m}-213 ${a + 11}-202Q${a}-192 ${a - 11}-201z" fill="${P}"/><circle cx="${a + dx}" cy="-202" r="5" fill="${K}"/><circle cx="${a + dx + 1.6}" cy="-204" r="1.5" fill="${P}"/><path d="M${a - 12}-200Q${a - 2 * m}-214 ${a + 12}-202" stroke="${K}" stroke-width="3.2" fill="none" stroke-linecap="round"/>${w ? `<path d="M${a + 11 * m}-202l${6 * m}-5" stroke="${K}" stroke-width="3" stroke-linecap="round"/>` : ""}`;
  const up = pose === "yes" || pose === "no" ? -3 : 0;
  const brow = [0, 4, 8].includes(i) ? "" : `<path d="M-28${-216 + up}Q-18${-224 + up}-7${-219 + up}M28${-217 + up}Q18${-226 + up} 7${-220 + up}" stroke="${BROW[i] || K}" stroke-width="4.4" fill="none" stroke-linecap="round"/>`;
  const nose = `<path d="M-3-198Q-3-188-8-181Q-7-176 2-177" stroke="${K}" stroke-opacity=".75" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  const lip = skin === S3 ? "#B8503F" : "#A93F31";
  let mouth = w
    ? `<path d="M-13-166Q-6-172 0-168Q6-172 13-167Q3-154-13-166z" fill="${lip}"/><path d="M-14-167Q0-161 14-168" stroke="${K}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    : i === 7 || i === 11
      ? `<path d="M-9-157Q1-151 10-158" stroke="${K}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`
      : `<path d="M-11-163Q2-154 13-166" stroke="${beard ? C : K}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
  const arm = (d) => `<path d="${d}" stroke="${K}" stroke-width="29" fill="none" stroke-linejoin="round"/><path d="${d}" stroke="${shirt}" stroke-width="25" fill="none" stroke-linejoin="round"/>`;
  let a = "";
  if (pose === "yes") {
    a = arm("M-52-94L-90-164L-71-236") + arm("M52-94L90-164L71-236") + `<path d="M-84-232Q-90-262-76-270Q-58-276-57-254L-59-234zM84-232Q90-262 76-270Q58-276 57-254L59-234z" fill="${skin}" ${LINE}/>`;
    mouth = `<path d="M-16-173Q0-168 16-173Q13-151 0-151Q-13-151-16-173z" fill="#7C2A22"/><path d="M-13-171Q0-167 13-171L11-165Q0-162-11-165z" fill="${P}"/>`;
  } else if (pose === "no") {
    a = arm("M-52-94L-86-154L-52-212") + arm("M52-94L86-154L52-212") + `<path d="M-66-208Q-58-238-36-250Q-24-246-32-232L-44-204zM66-208Q58-238 36-250Q24-246 32-232L44-204z" fill="${skin}" ${LINE}/>`;
    mouth = `<ellipse cx="1" cy="-161" rx="6.5" ry="7.5" fill="${beard ? C : "#7C2A22"}"/>`;
  } else if (pose === "talk") {
    a = arm("M-52-94L-96-92L-100-150") + arm("M52-94L96-92L100-150") + [-1, 1].map((e) => `<path d="M${e * 100 - 14}-150Q${e * 100 - 18}-178 ${e * 100}-184Q${e * 100 + 18}-178 ${e * 100 + 14}-150z" fill="${skin}" ${LINE}/>`).join("");
    mouth = `<path d="M-10-168Q0-164 11-168Q9-152 0-152Q-9-152-10-168z" fill="#7C2A22"/>`;
  } else if (pose !== "table") {
    const dark = shirt === K || shirt === T || i === 7;
    a = `<path d="M-50-82Q-60-30-44-12L-18-10M50-82Q60-30 44-12L18-10" stroke="${dark ? C : K}" stroke-opacity="${dark ? 0.45 : 0.55}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M-26-16Q-12-24 0-18Q12-24 26-16Q28 0 14 8H-14Q-28 0-26-16z" fill="${skin}" ${LINE}/><path d="M0-18Q-3-6 2 6" stroke="${K}" stroke-opacity=".6" stroke-width="2.4" fill="none"/>`;
  }
  const outline = w ? "M-33-208V-190Q-32-150 0-144Q32-150 33-190V-208" : "M-34-208V-184Q-33-160-15-146Q0-139 15-146Q33-160 34-184V-208";
  const head = `${ears}<path d="${face}" fill="${skin}"/>${top}<path d="${side}" fill="${sd}"/><path d="${outline}" fill="none" ${LINE}/>`;
  return `${o}${head}${nose}${eye(-15, -1)}${eye(16, 1)}${brow}${beard ? "" : mouth}${FRONT[i](hair)}${beard ? mouth : ""}${a}`;
}

const FABRICS = "<pattern id=\"s0\" width=\"20\" height=\"26\" patternUnits=\"userSpaceOnUse\"><rect width=\"20\" height=\"26\" fill=\"#F5E6C9\"/><rect width=\"20\" height=\"11\" fill=\"#1F4F55\"/></pattern><pattern id=\"s2\" width=\"34\" height=\"44\" patternUnits=\"userSpaceOnUse\" x=\"-17\"><rect width=\"34\" height=\"44\" fill=\"#F5E6C9\"/><path d=\"M17 0L34 22L17 44L0 22z\" fill=\"#1F4F55\"/><path d=\"M17 13L24 22L17 31L10 22z\" fill=\"#E6AC45\"/></pattern><pattern id=\"s6\" width=\"36\" height=\"36\" patternUnits=\"userSpaceOnUse\"><rect width=\"36\" height=\"36\" fill=\"#F5E6C9\"/><path d=\"M0 0H18V18H0zM18 18H36V36H18z\" fill=\"#A9BF9A\"/></pattern><pattern id=\"s8\" width=\"24\" height=\"20\" patternUnits=\"userSpaceOnUse\" x=\"-6\"><rect width=\"24\" height=\"20\" fill=\"#F5E6C9\"/><rect width=\"12\" height=\"20\" fill=\"#E6AC45\"/></pattern><pattern id=\"s10\" width=\"30\" height=\"30\" patternUnits=\"userSpaceOnUse\"><rect width=\"30\" height=\"30\" fill=\"#1F4F55\"/><circle cx=\"8\" cy=\"8\" r=\"5.5\" fill=\"#F5E6C9\"/><circle cx=\"23\" cy=\"23\" r=\"5.5\" fill=\"#F5E6C9\"/></pattern><pattern id=\"s11\" width=\"40\" height=\"40\" patternUnits=\"userSpaceOnUse\" x=\"-20\"><rect width=\"40\" height=\"40\" fill=\"#F5E6C9\"/><path d=\"M0 40A20 20 0 0 1 40 40zM0 20A20 20 0 0 1 40 20z\" fill=\"#3B2318\"/><path d=\"M9 40A11 11 0 0 1 31 40zM9 20A11 11 0 0 1 31 20z\" fill=\"#E6AC45\"/></pattern><pattern id=\"wall\" width=\"80\" height=\"80\" patternUnits=\"userSpaceOnUse\"><g fill=\"none\" stroke=\"#A7BC98\" stroke-width=\"5\"><path d=\"M0 40A40 40 0 0 1 80 40M16 40A24 24 0 0 1 64 40M-40 80A40 40 0 0 1 40 80M-24 80A24 24 0 0 1 24 80M40 80A40 40 0 0 1 120 80M56 80A24 24 0 0 1 104 80\"/></g></pattern>";

// ---- Playing cards: one large rank and one large suit, read from across the room. Deep red against near black.
const CARD_INK = "#2A1710";
const SUIT = {
  s:"M0-26C30 0 24 16 10 14C6 14 3 11 2 9L7 24H-7L-2 9C-3 11-6 14-10 14C-24 16-30 0 0-26z",
  h:"M0 24C-34 0-24-24-8-22C-2-21 0-14 0-12C0-14 2-21 8-22C24-24 34 0 0 24z",
  d:"M0-27L20 0L0 27L-20 0z",
  c:"M0-26A12 12 0 0 1 10-7A12 12 0 1 1 3 9L7 24H-7L-3 9A12 12 0 1 1-10-7A12 12 0 0 1 0-26z"
};
const SUIT_NAME = {s:"עלה", h:"לב", d:"מעוין", c:"תלתן"};
const isRed = s => s==="h" || s==="d";
const cardColor = s => isRed(s) ? CARD_RED : CARD_INK;
const suitPath = (s, x, y, k) => '<path transform="translate('+x+' '+y+') scale('+k+')" d="'+SUIT[s]+'" fill="'+cardColor(s)+'"/>';
const suit = (s, cls) => '<svg class="suit-ic '+(cls||'')+'" viewBox="-28 -29 56 58" role="img" aria-label="'+SUIT_NAME[s]+'">'+suitPath(s,0,0,1)+'</svg>';
// The face of a card, 100 x 142. The paper itself is the element around it (.card / .pcell.face).
const cardFace = (r, s) => '<svg viewBox="0 0 100 142" aria-hidden="true"><text x="'+(r==="10"?48:50)+'" y="66" text-anchor="middle" direction="ltr" font-family="Heebo, sans-serif" font-weight="800" font-size="'+(r==="10"?60:66)+'" letter-spacing="'+(r==="10"?-5:0)+'" fill="'+cardColor(s)+'">'+r+'</text>'+suitPath(s,50,104,1.12)+'</svg>';
// The same card for a hand that is held as a fan: the rank and the suit sit in the left corner, the part that stays in sight.
const fanFace = (r, s) => '<svg viewBox="0 0 100 142" aria-hidden="true"><text x="'+(r==="10"?24:25)+'" y="42" text-anchor="middle" direction="ltr" font-family="Heebo, sans-serif" font-weight="800" font-size="'+(r==="10"?41:46)+'" letter-spacing="'+(r==="10"?-5:0)+'" fill="'+cardColor(s)+'">'+r+'</text>'+suitPath(s,24,65,.66)+suitPath(s,64,104,.95)+'</svg>';
// The thumbs that hold it, in the skin of the player's figure.
const thumb = skin => '<svg viewBox="0 0 60 110" aria-hidden="true"><path d="M8 112V34Q8 6 30 6Q52 6 52 34V112z" fill="'+skin+'" stroke="'+INK+'" stroke-width="4"/><path d="M19 30Q19 15 30 15Q41 15 41 30Q30 36 19 30z" fill="#FFFAEE" fill-opacity=".55"/></svg>';
const PETALS = Array.from({length:8}, (_,k)=>'<path d="M0 0Q14-18 0-36Q-14-18 0 0z" transform="rotate('+k*45+')" fill="'+(k%2?CLAY:CREAM)+'"/>').join("");
const cardBack = '<svg viewBox="0 0 208 295" aria-hidden="true"><rect x="13" y="13" width="182" height="269" rx="12" fill="'+SAGE+'"/><rect x="27" y="27" width="154" height="241" rx="8" fill="none" stroke="'+PETROL+'" stroke-width="5"/><g transform="translate(104 147) scale(1.75)"><circle r="41" fill="'+PETROL+'"/>'+PETALS+'<circle r="8" fill="'+MUSTARD+'"/><path d="M0-62L7-52L0-42L-7-52zM0 62L7 52L0 42L-7 52z" fill="'+PETROL+'"/></g></svg>';

const frieze = (w, h) => { let s = ""; for(let a=0; a<=w-2*h; a+=2*h) s += '<path d="M'+a+' '+h+'A'+h+' '+h+' 0 0 1 '+(a+2*h)+' '+h+'z" fill="'+[MUSTARD,CLAY,SAGE][(a/(2*h))%3]+'"/>'; return s; };
const edge = '<svg class="edge" height="9" width="100%" aria-hidden="true"><g>'+frieze(2592, 9)+'</g></svg>';

// The fabrics of the shirts are patterns that every picture on the page uses.
function fabrics(){
  if(document.getElementById('salon-fabrics')) return;
  const d = document.createElement('div');
  d.id = 'salon-fabrics';
  d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs>'+FABRICS+'</defs></svg>';
  document.body.appendChild(d);
}
const face = (look, pose) => '<svg class="face-ic" viewBox="-62 -286 124 176" aria-hidden="true">'+person(look, pose||"table")+'</svg>';

// ---- Who looks like whom. The four computer players always look the same; people choose, or get one by their seat.
const BOT_LOOK = {'ארתור':4, 'ויקטוריה':0, "צ'רצ'יל":7, 'אליזבט':5};
const SEAT_LOOK = [1,3,2,8];
const LOOK_KEY = 'salon_cards_look';
function myLook(){ try{ const v = parseInt(localStorage.getItem(LOOK_KEY), 10); return v>=0 && v<PEOPLE ? v : null; }catch(e){ return null; } }
function setMyLook(v){ try{ localStorage.setItem(LOOK_KEY, v); }catch(e){} }
// looks: seat -> number, as chosen by the players. Two people never look the same.
function lookFor(seat, name, isHuman, looks){
  const own = p => looks && Number.isInteger(looks[p]) ? looks[p] : null;
  if(own(seat)!==null) return own(seat);
  if(!isHuman && BOT_LOOK[name]!==undefined && !Object.values(looks||{}).includes(BOT_LOOK[name])) return BOT_LOOK[name];
  const taken = [0,1,2,3].map(own);
  const first = isHuman ? SEAT_LOOK[seat] : [9,10,11,6][seat];
  return [first,9,10,11,6,8,2,3,1].find(v=>!taken.includes(v));
}
// "החלפת דמות": the next look that nobody else at the table has.
function nextLook(cur, taken){
  let v = cur;
  for(let i=0;i<PEOPLE;i++){ v = (v+1)%PEOPLE; if(!(taken||[]).includes(v)) return v; }
  return cur;
}

// Two people at a small round table with cards on it: the opening picture. game: 'whist' | 'six'
const tiny = (r, s, x, y, w, rot) => '<g transform="translate('+x+' '+y+') rotate('+rot+') scale('+w/100+')"><rect width="100" height="142" rx="10" fill="'+PAPER+'" stroke="'+INK+'" stroke-width="3"/>'+cardFace(r,s).replace(/^<svg[^>]*>|<\/svg>$/g,'')+'</g>';
const tinyBack = (x, y, w) => '<g transform="translate('+x+' '+y+') scale('+w/208+')"><rect width="208" height="295" rx="18" fill="'+PAPER+'" stroke="'+INK+'" stroke-width="6"/>'+cardBack.replace(/^<svg[^>]*>|<\/svg>$/g,'')+'</g>';
function hero(game){
  const rays = Array.from({length:22}, (_,k)=>{ const a = Math.PI*k/11, b = a+Math.PI/22; return '<path d="M300 190L'+(300+520*Math.cos(a)).toFixed(0)+' '+(190+520*Math.sin(a)).toFixed(0)+'L'+(300+520*Math.cos(b)).toFixed(0)+' '+(190+520*Math.sin(b)).toFixed(0)+'z" fill="#EDBE68"/>'; }).join('');
  const who = game==='six' ? [1,4] : [3,6];
  const cards = game==='six'
    ? [0,1,2,3,4,5].map(k=>k===4 ? tiny('7','h',223+(k%3)*54,34+Math.floor(k/3)*70,46,0) : tinyBack(223+(k%3)*54,34+Math.floor(k/3)*70,46)).join('')
    : tiny('A','s',198,72,56,-16)+tiny('K','h',240,54,56,-5)+tiny('Q','c',286,52,56,5)+tiny('J','d',332,60,56,16);
  return '<svg class="hero-art" viewBox="0 0 600 190" aria-hidden="true">'+rays+'<g transform="translate(96 206) scale(.64)">'+person(who[0],'table')+'</g><g transform="translate(504 206) scale(.64)">'+person(who[1],'table')+'</g>'+cards+'</svg>';
}

window.Salon = {hero, INK, CLAY, CLAY_DARK, MUSTARD, CREAM, PAPER, PETROL, SAGE, CARD_RED, PEOPLE, person, skinOf, face, fabrics, FABRICS,
  suit, suitPath, cardFace, fanFace, thumb, cardBack, frieze, edge, isRed, myLook, setMyLook, lookFor, nextLook};
if(document.body) fabrics(); else document.addEventListener('DOMContentLoaded', fabrics);
})();
