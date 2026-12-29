"use strict";
/* ================= UI: paneles, biblioteca, ejercicios y asistente en vivo =================
   La mesa (dibujarla y jugar) esta en mesa.js, que se carga despues. */
const PIPMAP={0:[],1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,4,7,3,6,9]};
const ROLE={0:"Tú",1:"Derecha",2:"Compañero",3:"Izquierda"};

function halfHTML(n){const on=new Set(PIPMAP[n]);let c="";for(let i=1;i<=9;i++)c+=`<span class="pip ${on.has(i)?'on':''}"></span>`;return `<span class="half">${c}</span>`;}
function tileHTML(a,b,cls=""){return `<span class="domino ${cls}">${halfHTML(a)}<span class="divider"></span>${halfHTML(b)}</span>`;}
function tileK(k,cls=""){const t=kt(k);return tileHTML(t[0],t[1],cls+(t[0]===t[1]?" vert":""));}

const $=s=>document.querySelector(s);
const SCREENS=['liveSetup','liveGame','liveResult','simGame','simBulk'];
function show(id){SCREENS.forEach(s=>document.getElementById(s).classList.toggle('hidden',s!==id));window.scrollTo(0,0);}
document.querySelectorAll('[data-mesa]').forEach(b=>b.onclick=()=>{Mesa.recogeVivo();show('simGame');Mesa.ciclo();});

const cuantas=n=>n+(n===1?" jugada":" jugadas");

/* ---- aviso breve, con botones si hay algo que decidir o deshacer ---- */
let toastT=null;
function toast(msg,botones){
  const t=$("#toast");clearTimeout(toastT);
  t.innerHTML=`<span>${htmlSeguro(msg)}</span>`;
  (botones||[]).forEach(([txt,fn])=>{const b=document.createElement("button");b.textContent=txt;b.onclick=()=>{t.hidden=true;fn();};t.appendChild(b);});
  t.hidden=false;toastT=setTimeout(()=>t.hidden=true,botones?7000:2600);
}

/* ---- el panel: uno solo para todo ----
   Se cierra con ESC y se arrastra por el titulo para ver la mesa; en el
   telefono sube desde abajo. Mientras esta abierto, la mano espera. */
function dpanel(titulo,html){
  const p=$("#panel"),nuevo=p.hidden;
  $("#ptit").textContent=titulo;$("#dpanel").innerHTML=html;
  p.hidden=false;p.dataset.modo="";$("#dpanel").scrollTop=0;
  if(nuevo){
    if(!p.dataset.movido){p.style.left=Math.max(12,innerWidth-p.offsetWidth-20)+"px";p.style.top="58px";}
    // si lo dejaste muy abajo, sube lo justo para que quepa entero
    else p.style.top=Math.max(0,Math.min(p.offsetTop,innerHeight-p.offsetHeight-8))+"px";
    Mesa.espera();$("#pcerrar").focus({preventScroll:true});
  }
}
function clearPanel(){const p=$("#panel");if(p.hidden)return;p.hidden=true;$("#dpanel").innerHTML="";Mesa.ciclo();}
$("#pcerrar").onclick=clearPanel;
document.addEventListener("keydown",ev=>{
  if(ev.key!=="Escape")return;
  if(!$("#panel").hidden)clearPanel();else Mesa.suelta();
});
{
  const cab=$("#panel").firstElementChild,p=$("#panel");let d=null;
  cab.onpointerdown=e=>{if(e.target.closest("button")||innerWidth<700)return;
    const r=p.getBoundingClientRect();d=[e.clientX-r.left,e.clientY-r.top];cab.setPointerCapture(e.pointerId);};
  cab.onpointermove=e=>{if(!d)return;p.dataset.movido=1;
    p.style.left=Math.min(innerWidth-90,Math.max(90-p.offsetWidth,e.clientX-d[0]))+"px";
    p.style.top=Math.min(innerHeight-56,Math.max(0,e.clientY-d[1]))+"px";};
  cab.onpointerup=cab.onpointercancel=()=>{d=null;};
}

/* ============================================================
   MODO 1 · ASISTENTE EN VIVO  (solo conoces tu mano)
   ============================================================ */
let LS=null; const L_PARTNER=2,L_OPPS=[1,3],L_OTHERS=[1,2,3];
let liveSel=new Set(), liveStarter=null;

function buildPicker(){
  const grid=$("#pickGrid");grid.innerHTML="";
  allTiles().forEach(t=>{
    const k=key(t[0],t[1]);const d=document.createElement("div");d.className="pick";d.dataset.k=k;
    d.innerHTML=tileHTML(t[0],t[1]);
    d.onclick=()=>{
      if(liveSel.has(k)){liveSel.delete(k);d.classList.remove("sel");}
      else{if(liveSel.size>=7){toast("Ya elegiste 7");return;}liveSel.add(k);d.classList.add("sel");}
      $("#selCount").textContent=liveSel.size;liveUpdateStart();
      grid.querySelectorAll(".pick").forEach(el=>el.classList.toggle("dis",liveSel.size>=7&&!liveSel.has(el.dataset.k)));
    };
    grid.appendChild(d);
  });
}
function liveUpdateStart(){$("#startBtn").disabled=!(liveSel.size===7&&liveStarter!==null);}
$("#seatPick").querySelectorAll("button").forEach(b=>b.onclick=()=>{
  $("#seatPick").querySelectorAll("button").forEach(x=>x.classList.remove("sel"));
  b.classList.add("sel");liveStarter=+b.dataset.seat;liveUpdateStart();
});
$("#startBtn").onclick=()=>{
  const unseen=new Set(allTiles().map(t=>key(t[0],t[1])));liveSel.forEach(k=>unseen.delete(k));
  LS={hand:new Set(liveSel),ends:null,sequence:[],unseen,remaining:{1:7,2:7,3:7},
      forbidden:{1:new Set(),2:new Set(),3:new Set()},current:liveStarter,passes:0,history:[],over:false,hist:[]};
  liveMarca=null;
  show('liveGame');liveRender();
};
function liveRestart(){liveSel=new Set();liveStarter=null;LS=null;$("#selCount").textContent="0";
  $("#seatPick").querySelectorAll("button").forEach(x=>x.classList.remove("sel"));$("#startBtn").disabled=true;buildPicker();}
$("#undoBtn").onclick=()=>{if(!LS.history.length){toast("Nada que deshacer");return;}liveRestore(LS.history.pop());liveRender();};

let liveMarca=null;                       // CPP / SPP / null ("no vi") para la proxima jugada ajena
function liveSnap(){return JSON.stringify({hand:[...LS.hand],ends:LS.ends,sequence:LS.sequence,unseen:[...LS.unseen],hist:(LS.hist||[]).slice(),
  remaining:{...LS.remaining},forbidden:{1:[...LS.forbidden[1]],2:[...LS.forbidden[2]],3:[...LS.forbidden[3]]},current:LS.current,passes:LS.passes,over:LS.over});}
function livePush(){LS.history.push(liveSnap());if(LS.history.length>60)LS.history.shift();}
function liveRestore(s){const o=JSON.parse(s);LS.hand=new Set(o.hand);LS.ends=o.ends;LS.sequence=o.sequence;LS.unseen=new Set(o.unseen);
  LS.remaining=o.remaining;LS.forbidden={1:new Set(o.forbidden[1]),2:new Set(o.forbidden[2]),3:new Set(o.forbidden[3])};LS.current=o.current;LS.passes=o.passes;LS.over=o.over;LS.hist=o.hist||[];}

function liveSuggest(numProb){
  const moves=legalMoves([...LS.hand],LS.ends);
  moves.forEach(m=>{const t=kt(m.k);const[e0,e1]=m.newEnds;let oppT=0,pH=0;
    if(numProb){for(const v of[e0,e1])oppT+=(numProb[L_OPPS[0]][v]+numProb[L_OPPS[1]][v])/2;pH=numProb[L_PARTNER][e0]+numProb[L_PARTNER][e1];}
    m.score=(-1.0*oppT)+(0.5*pH)+(0.12*pip(t))+(isDouble(t)?0.6:0);m.oppT=oppT;m.pH=pH;
    const r=[];if(numProb){r.push(`rivales enganchan ~${Math.round(oppT/2*100)}%`);r.push(`tu compa ~${Math.round(pH/2*100)}%`);}
    if(isDouble(t))r.push("suelta un doble");if(pip(t)>=9)r.push("ficha pesada");m.reason=r.join(" · ");
  });
  moves.sort((a,b)=>b.score-a.score);return moves;
}
function liveRender(){
  if(LS.over)return;const cur=LS.current;const who=$("#whoTurn");
  who.innerHTML=(cur===0?`Tu turno`:cur===L_PARTNER?`Turno de tu compañero`:`Turno de rival`)+` <span class="tag tag${cur}">${ROLE[cur]}</span>`;
  const ev=$("#endsView");
  ev.innerHTML=LS.ends===null?`<div class="muted">Tablero vacío — falta la primera ficha</div>`:
    `<div class="endbox"><div class="lbl">IZQ</div><div class="val">${LS.ends[0]}</div></div><div class="muted">•••</div><div class="endbox"><div class="lbl">DER</div><div class="val">${LS.ends[1]}</div></div>`;
  $("#chainView").innerHTML=LS.sequence.map(t=>tileHTML(t[0],t[1],"sm"+(t[0]===t[1]?" vert":""))).join("");
  $("#countsView").innerHTML=`<span class="chip">Tu mano: <b>${LS.hand.size}</b></span>`+L_OTHERS.map(p=>`<span class="chip">${ROLE[p]}: <b>${LS.remaining[p]}</b></span>`).join("");
  const f=L_OTHERS.filter(p=>LS.forbidden[p].size).map(p=>`${ROLE[p]} sin ${[...LS.forbidden[p]].sort().join(",")}`);
  $("#faltasView").innerHTML=f.length?"🔎 "+f.join("  ·  "):"";
  if(cur===0)liveYourTurn();else liveOtherTurn(cur);
}
function liveYourTurn(){
  $("#analysisCard").classList.remove("hidden");
  const est=liveEstimate();const numProb=est?est.numProb:null;liveAnalysis(est);
  const moves=liveSuggest(numProb);const bestKey=moves.length?moves[0].k:null;
  const playable={};moves.forEach(m=>{(playable[m.k]=playable[m.k]||[]).push(m.side);});
  const ac=$("#actionCard");ac.innerHTML=`<h2>Tu jugada</h2>`;
  const hand=document.createElement("div");hand.className="hand";
  [...LS.hand].sort((a,b)=>pip(kt(b))-pip(kt(a))).forEach(k=>{const t=kt(k);const d=document.createElement("div");d.className="pick";
    const can=!!playable[k];d.innerHTML=tileHTML(t[0],t[1])+(k===bestKey?`<span class="star">⭐</span>`:"");
    if(!can)d.classList.add("dis");d.onclick=()=>{if(can)liveChoose(k,playable[k]);};hand.appendChild(d);});
  ac.appendChild(hand);
  const box=document.createElement("div");box.id="sideBox";ac.appendChild(box);
  const row=document.createElement("div");row.className="btnrow grow";row.style.marginTop="12px";
  const pb=document.createElement("button");pb.className="btn ghost";pb.textContent=moves.length?"No quiero / no puedo — Paso":"No tienes jugada — Paso";
  pb.onclick=()=>liveUserPass(moves.length>0);row.appendChild(pb);ac.appendChild(row);
}
function liveChoose(k,sides){
  if(LS.ends!==null&&sides.length===2){const box=$("#sideBox");
    box.innerHTML=`<div class="sidechoice"><span class="muted">${tileK(k)} ¿por qué punta?</span><button class="btn gold" data-s="I">IZQ (${LS.ends[0]})</button><button class="btn gold" data-s="D">DER (${LS.ends[1]})</button></div>`;
    box.querySelectorAll("button").forEach(b=>b.onclick=()=>livePlay(k,b.dataset.s));
  }else livePlay(k,LS.ends===null?"inicio":sides[0]);
}
function livePlay(k,side){livePush();
  (LS.hist=LS.hist||[]).push({jugador:0,ficha:k,punta:LS.ends===null?null:side,pensada:null,veredicto:null,comentario:null});
  placeOnBoard(LS,k,side);LS.unseen.delete(k);LS.hand.delete(k);LS.passes=0;toast(`Jugaste ${k}`);liveAfter();}
function liveUserPass(had){livePush();(LS.hist=LS.hist||[]).push({jugador:0,paso:true,pensada:null,veredicto:null,comentario:null});if(had&&!confirm("Sí tienes jugada legal. ¿Seguro que pasas?")){LS.history.pop();return;}LS.passes++;liveAfter();}
function liveOtherTurn(p){
  $("#analysisCard").classList.add("hidden");const ac=$("#actionCard");
  ac.innerHTML=`<h2>¿Qué hizo ${ROLE[p]}?</h2><div class="muted">Toca la ficha que jugó, o “Se pasó”.</div>`;
  const fits=[];[...LS.unseen].forEach(k=>{const t=kt(k);if(LS.ends===null)fits.push({k,sides:["inicio"]});
    else{const s=[];if(t.includes(LS.ends[0]))s.push("I");if(t.includes(LS.ends[1]))s.push("D");if(s.length)fits.push({k,sides:s});}});
  fits.sort((a,b)=>pip(kt(b.k))-pip(kt(a.k)));
  const grid=document.createElement("div");grid.className="hand";grid.style.marginTop="8px";
  fits.forEach(f=>{const t=kt(f.k);const d=document.createElement("div");d.className="pick";d.innerHTML=tileHTML(t[0],t[1]);d.onclick=()=>liveChooseOther(p,f.k,f.sides);grid.appendChild(d);});
  // ¿viste la pensada? Por defecto no: se anota null y no se inventa nada.
  const mb=document.createElement("div");mb.className="btnrow grow";mb.style.marginTop="10px";
  mb.innerHTML=`<div class="muted" style="width:100%;margin-bottom:4px">¿Con qué pensada la jugó?</div>`+
    ["CPP","SPP","no vi"].map(v=>{const val=(v==="no vi")?"":v;
      return `<button class="btn ${((liveMarca||"")===val)?"gold":"ghost"}" data-marca="${val}" style="padding:7px 10px;font-size:.8rem">${v}</button>`;}).join("");
  mb.querySelectorAll("[data-marca]").forEach(b=>b.onclick=()=>{liveMarca=b.dataset.marca||null;liveOtherTurn(p);});
  ac.appendChild(mb);                 // primero la marca, luego se toca la ficha
  ac.appendChild(grid);
  const box=document.createElement("div");box.id="sideBox";ac.appendChild(box);
  const row=document.createElement("div");row.className="btnrow grow";row.style.marginTop="12px";
  const pb=document.createElement("button");pb.className="btn red";pb.textContent=`${ROLE[p]} se pasó`;pb.onclick=()=>liveOtherPass(p);
  row.appendChild(pb);ac.appendChild(row);
}
function liveChooseOther(p,k,sides){
  if(LS.ends!==null&&sides.length===2){const box=$("#sideBox");
    box.innerHTML=`<div class="sidechoice"><span class="muted">${tileK(k)} ¿por qué punta?</span><button class="btn gold" data-s="I">IZQ (${LS.ends[0]})</button><button class="btn gold" data-s="D">DER (${LS.ends[1]})</button></div>`;
    box.querySelectorAll("button").forEach(b=>b.onclick=()=>liveOtherPlay(p,k,b.dataset.s));
  }else liveOtherPlay(p,k,LS.ends===null?"inicio":sides[0]);
}
function liveOtherPlay(p,k,side){livePush();
  const cast=LS.ends===null?null:(side==="I"?LS.ends[0]:LS.ends[1]);
  (LS.hist=LS.hist||[]).push({jugador:p,ficha:k,punta:LS.ends===null?null:side,castiga:cast,pensada:liveMarca,sistema:null,veredicto:null,comentario:null});
  placeOnBoard(LS,k,side);LS.unseen.delete(k);LS.remaining[p]--;LS.passes=0;
  toast(`${ROLE[p]} jugó ${k}${liveMarca?" · "+liveMarca:""}`);liveMarca=null;liveAfter();}
function liveOtherPass(p){livePush();(LS.hist=LS.hist||[]).push({jugador:p,paso:true,pensada:null,veredicto:null,comentario:null});if(LS.ends!==null){LS.forbidden[p].add(LS.ends[0]);LS.forbidden[p].add(LS.ends[1]);}LS.passes++;toast(`${ROLE[p]} se pasó`);liveAfter();}
function liveAfter(){
  if(LS.current===0&&LS.hand.size===0)return liveEnd("Te quedaste sin fichas 🎉",0);
  if(LS.current!==0&&LS.remaining[LS.current]===0)return liveEnd(`${ROLE[LS.current]} se quedó sin fichas`,LS.current);
  if(LS.passes>=4)return liveEnd("TRANCA — nadie puede jugar",null);
  LS.current=(LS.current+1)%4;liveRender();window.scrollTo({top:0,behavior:"smooth"});
}
function heat(v){const r=Math.round(60+v*195),g=Math.round(200-v*160),b=Math.round(120-v*70);return `background:rgba(${r},${g},${b},.28)`;}
function liveAnalysis(est){
  const pt=$("#probTable"),sv=$("#sugView");
  if(!est){pt.innerHTML=`<div class="muted">Aún no hay suficiente info para estimar.</div>`;sv.innerHTML="";return;}
  const np=est.numProb;let h=`<div class="muted">Prob. de que cada jugador pueda jugar cada número:</div><table><tr><th></th>`;
  for(let v=0;v<=6;v++)h+=`<th>${v}</th>`;h+=`</tr>`;
  L_OTHERS.forEach(p=>{h+=`<tr><td class="name ${p===L_PARTNER?"compa":"rival"}">${ROLE[p]}${p===L_PARTNER?" 🤝":""}</td>`;
    for(let v=0;v<=6;v++){const x=np[p][v];h+=`<td class="heat" style="${heat(x)}">${Math.round(x*100)}</td>`;}h+=`</tr>`;});
  h+=`</table>`;pt.innerHTML=h;
  const moves=liveSuggest(np);
  if(!moves.length){sv.innerHTML=`<div class="sug"><b>No tienes jugada legal.</b> Te toca pasar.</div>`;return;}
  const b=moves[0];const et=b.side==="inicio"?"":` por <b>${b.side==="I"?"IZQ":"DER"}</b>`;
  let s=`<div class="sug"><div class="top"><span>⭐ Mejor jugada:</span> ${tileK(b.k)} ${et}<span class="muted">→ deja puntas [${b.newEnds.join(" · ")}]</span></div><div class="reason">${b.reason}</div>`;
  if(moves.length>1)s+=`<div class="alt">Alternativas: `+moves.slice(1,3).map(m=>tileK(m.k,"sm")+(m.side==="inicio"?"":` (${m.side})`)).join(" &nbsp; ")+`</div>`;
  sv.innerHTML=s+`</div>`;
}
function liveEnd(motivo,winner){
  LS.over=true;const tuPts=[...LS.hand].reduce((s,k)=>s+pip(kt(k)),0);
  let h=`<div><b>${motivo}</b></div><div>Puntos en tu mano: <b>${tuPts}</b></div>`;
  const est=liveEstimate(1500);
  if(est){h+=`<div style="margin-top:8px" class="muted">Puntos estimados en mano de los demás:</div>`;
    L_OTHERS.forEach(p=>{let e=0;[...LS.unseen].forEach(k=>e+=pip(kt(k))*est.tileProbByKey[k][p]);h+=`<div>${ROLE[p]}: ~${Math.round(e)} pts</div>`;});}
  if(winner!==null){const mine=(winner===0||winner===L_PARTNER);
    h+=`<div style="margin-top:10px" class="${mine?'win':'lose'}">Domino de ${ROLE[winner]} → gana ${mine?"tu pareja 🎉":"la otra pareja"}.</div>`;
  }else h+=`<div style="margin-top:10px" class="muted">Tranca: gana la pareja con menos puntos sumados en mano.</div>`;
  $("#resultView").innerHTML=h;show('liveResult');
}

/* ============================================================
   LA MANO EN LA MESA
   Siempre una partida (partida.js) y un cursor: n jugadas hechas. Jugar,
   retroceder, abrir una guardada o mirar una compartida es lo mismo: cambia n
   o cambia la partida. soloLectura = compartida por otro: jugar sobre ella
   crea una variante. mesa.js la pinta y la mueve.
   ============================================================ */
let juego=null;            // {partida, n, soloLectura}
let previa=null;           // la mano sin guardar que se dejo al empezar otra
const SEAT_DE=L=>"SENO".indexOf(L);
const posAhora=()=>Tablero.posicion(juego.partida,juego.n);
/* Pone otra partida en la mesa. La que habia, si no estaba guardada, queda a mano. */
function ponerJuego(partida,n,soloLectura){
  if(juego&&juego.partida.jugadas.length&&!juego.soloLectura&&!estaGuardada(juego.partida))previa=juego;
  juego={partida:partida,n:n===undefined?partida.jugadas.length:n,soloLectura:!!soloLectura};
}
function irAJugada(n){juego.n=Math.max(0,Math.min(n,juego.partida.jugadas.length));Mesa.quieta();}


/* ============================================================
   Guardar / recuperar "fotos" de las manos
   - Modo backend: si el host (dominopro) inyecta window.DOMINOPRO
     { apiBase, token } (por variable global o postMessage), usa la API.
   - Modo local: si no hay backend o falla la red, usa localStorage.
   Formato transportado = contrato (ver INTEGRATION.md): {id,name,createdAt,position,meta,summary}
   ============================================================ */
const Store={
  cfg:(typeof window!=="undefined"&&window.DOMINOPRO&&window.DOMINOPRO.apiBase)?window.DOMINOPRO:null,
  api(){return this.cfg&&this.cfg.apiBase?String(this.cfg.apiBase).replace(/\/$/,""):null;},
  headers(){const h={"Content-Type":"application/json"};if(this.cfg&&this.cfg.token)h["Authorization"]="Bearer "+this.cfg.token;return h;},
  online(){return !!this.api();},
  localAll(){try{return JSON.parse(localStorage.getItem("domino_saves")||"[]");}catch(e){return memSaves;}},
  localSet(a){memSaves=a;try{localStorage.setItem("domino_saves",JSON.stringify(a));}catch(e){}},
  async list(){
    if(this.online()){try{const r=await fetch(this.api()+"/api/sim/positions",{headers:this.headers()});if(r.ok)return await r.json();}catch(e){}}
    return this.localAll();
  },
  async get(id){
    if(this.online()){try{const r=await fetch(this.api()+"/api/sim/positions/"+id,{headers:this.headers()});if(r.ok)return await r.json();}catch(e){}}
    return this.localAll().find(x=>x.id===id);
  },
  async save(item){
    if(this.online()){try{const r=await fetch(this.api()+"/api/sim/positions",{method:"POST",headers:this.headers(),body:JSON.stringify(item)});if(r.ok){const j=await r.json();return {id:j.id,remote:true};}}catch(e){}}
    const a=this.localAll();item.id="loc-"+Date.now();a.unshift(item);this.localSet(a.slice(0,60));return {id:item.id,remote:false};
  },
  async remove(id){
    if(this.online()){try{const r=await fetch(this.api()+"/api/sim/positions/"+id,{method:"DELETE",headers:this.headers()});if(r.ok||r.status===204)return;}catch(e){}}
    this.localSet(this.localAll().filter(x=>x.id!==id));
  }
};
let memSaves=[];
/* El host puede enviar la config por postMessage (para iframes), pero SOLO se
   acepta de un remitente conocido. Sin este filtro, cualquier pagina que meta
   el simulador en un iframe suyo podria apuntarlo a su propio servidor y
   quedarse con cada posicion que guardes.

   Se acepta:
     - el propio origen del simulador, que cubre el caso recomendado de
       INTEGRATION.md (dominopro lo sirve desde /simulator/: mismo origen);
     - los de ORIGENES_HOST, para cuando dominopro este en otro dominio.
   Esa lista va escrita aqui a proposito: si se pudiera declarar desde fuera
   (por URL o en el propio mensaje) no filtraria nada. */
const ORIGENES_HOST=[];     // vacia a proposito: el simulador va por su cuenta
                            // y no acepta configuracion de nadie de fuera.
                            // Para un iframe entre dominios distintos, aqui
                            // iria el del host, p.ej. "https://dominopro.org".
function origenDeConfianza(o){
  try{ return o===window.location.origin||ORIGENES_HOST.indexOf(o)>=0; }catch(e){ return false; }
}
window.addEventListener("message",e=>{
  const d=e.data;
  if(!d||d.type!=="DOMINOPRO_CONFIG"||!d.apiBase)return;
  if(!origenDeConfianza(e.origin)){
    console.warn("Simulador: descarto una configuracion que llega de "+e.origin);
    return;
  }
  Store.cfg={apiBase:d.apiBase,token:d.token};toast("Conectado a dominopro");
});

/* La posicion de ahora en el formato de INTEGRATION.md. */
function posicionPlana(){
  const pos=posAhora(),seq=[];let st={ends:null,sequence:seq};
  pos.hist.filter(h=>!h.paso).forEach(h=>placeOnBoard(st,h.ficha,h.punta==="I"?"I":"D"));
  return {hands:pos.m.map(m=>m||[]),ends:pos.ends,sequence:st.sequence,current:pos.current,passes:pos.passes,
          starter:pos.salidor,sistemas:pos.sistemas,convenio:pos.convenio,hist:pos.hist};
}
function itemPos(s){return s.position||s.pos;}          // compat con formato antiguo
function itemPlayed(s){return s.summary?s.summary.played:(28-itemPos(s).hands.reduce((n,h)=>n+h.length,0));}
function itemDate(s){try{return new Date(s.createdAt||s.ts).toLocaleString();}catch(e){return "";}}
/* Posiciones sueltas: las que ya habia en este dispositivo y, si la app corre
   dentro de DominoPro, las de alli. Las nuevas de aqui son partidas. */
async function guardarPosicion(nombre){
  const pos=posicionPlana();
  const res=await Store.save({name:nombre,createdAt:ahoraISO(),position:pos,meta:{app:"domino-sim",version:1},
    summary:{played:28-pos.hands.reduce((n,h)=>n+h.length,0),starter:pos.starter}});
  toast((res.remote?"Guardada en DominoPro: ":"Guardada en este dispositivo: ")+nombre);
}
async function pintaPosiciones(){
  const a=await Store.list(),box=$("#gameSaves");
  if(!box||!a||!a.length)return;
  box.innerHTML=`<h3>Posiciones guardadas</h3>`+a.map((s,i)=>`<div class="item"><div>${htmlSeguro(s.name)}
    <small>${itemDate(s)} · ${itemPlayed(s)} jugadas</small></div>
    <button class="btn" data-foto="${i}">Abrir</button><button class="btn" data-fotodel="${i}">Borrar</button></div>`).join("");
  box.querySelectorAll("[data-foto]").forEach(b=>b.onclick=async()=>{
    const s=a[+b.dataset.foto],full=await Store.get(s.id),pos=itemPos(full||s);if(pos)abrirPosicion(pos,s.name);else toast("No se pudo abrir");});
  box.querySelectorAll("[data-fotodel]").forEach(b=>b.onclick=async()=>{await Store.remove(a[+b.dataset.fotodel].id);panelPartidas("partidas");});
}
function abrirPosicion(pos,nombre){
  if((pos.sequence||[]).length&&!(pos.hist||[]).length){
    toast("Esa posición es muy antigua: no guarda quién jugó cada ficha y no se puede abrir");return;}
  const p=desdeEstado({hands:pos.hands.map(h=>new Set(h)),hist:pos.hist||[]},{salidor:pos.starter||0,
    sistemas:pos.sistemas||sistemas,convenio:pos.convenio||convenioMesa,modo:"simulador",id:nuevoId(),titulo:nombre,fecha:ahoraISO()});
  abrirPartida(p);
}

function panelProbabilidad(){
  const pos=posAhora();
  if(pos.fin){toast("La mano ya terminó");return;}
  if(pos.m.some(m=>!m)){toast("No se conocen las cuatro manos");return;}
  dpanel("Probabilidad de ganar",`<p>Calculando…</p>`);
  setTimeout(()=>{
    const r=winProbMC(posicionPlana(),2000,1.1);
    const pa=Math.round(r.pA*100),pb=Math.round(r.pB*100),pt=Math.round(r.pTie*100);
    dpanel("Probabilidad de ganar",`<div class="probpanel">
      <div class="row"><b class="lab0">Tu pareja</b><b>${pa}%</b></div>
      <div class="bar"><div class="seg" style="width:${pa}%;background:var(--pTU)"></div><div class="seg" style="width:${pb}%;background:var(--pRD)"></div><div class="seg" style="width:${pt}%;background:#666"></div></div>
      <div class="row" style="margin-top:6px"><b class="lab1">La otra pareja</b><b>${pb}%</b></div>
      <div class="row"><span class="muted">empate (tranca)</span><span>${pt}%</span></div>
      <div class="row" style="margin-top:6px"><span class="muted">terminan en dominó</span><span>${Math.round(r.pDom*100)}%</span></div>
      <div class="row"><span class="muted">puntos medios si gana cada una</span><span>${r.avgA.toFixed(0)} / ${r.avgB.toFixed(0)}</span></div>
      <div class="muted" style="margin-top:6px;">${r.N} simulaciones (Monte Carlo).</div>
      </div>`);
  },30);
}

/* ---- análisis didáctico de la mano (criterios del taller) ----
   El cálculo vive en conocimiento.js (puro); aquí solo se elige qué mano se
   analiza y se redacta el panel. En partida se analiza la mano viva de Sur y
   se pasan las fichas de la mesa, para medir la fuerza contra lo que queda
   vivo de cada palo; con solo el reparto hecho, la mano repartida. */
function decimal(v){return String(v).replace(".",",");}
function listaPalos(ps){
  const t=ps.map(p=>NOMBRE_PALO[p]);          // mismos nombres que las filas de palo
  if(t.length<=1)return t.join("");
  return t.slice(0,-1).join(", ")+" y "+t[t.length-1];
}
function conMayuscula(t){return t.charAt(0).toUpperCase()+t.slice(1);}
function fichasHTML(lista){
  return `<div style="display:flex;flex-wrap:wrap;gap:3px;justify-content:center;margin:6px 0">`+
    lista.map(k=>{const t=kt(k);return tileHTML(t[0],t[1],"xs");}).join("")+`</div>`;
}
function textoDobles(d){
  if(!d.n) return `Ninguno. Manos sin dobles hay un ${decimal(PROB_DOBLES[0])}%.`;
  const p=d.prob===null?"menos del 0,01":decimal(d.prob);
  return `${d.n===1?"Un doble":d.n+" dobles"}: el ${p}% de las manos lleva ${d.n}.`;
}
function textoFallas(f){
  // Los palos ya salen en la fila de arriba; aquí solo la referencia.
  if(!f.n) return `No fallas a nada. Eso pasa en el ${decimal(PROB_FALLAS[0])}% de las manos.`;
  const p=f.prob===null?"menos del 0,01":decimal(f.prob);
  return `Con ${f.n} falla${f.n>1?"s":""} estás en el ${p}% de las manos.`;
}
function bloqueSalida(sal){
  if(!sal) return "";
  const t=kt(sal.ficha);
  const col={alta:"var(--ok)",media:"var(--gold)",baja:"var(--dim)"}[sal.confianza]||"var(--dim)";
  return `<div class="probpanel" style="border:1px solid var(--gold)">
    <div class="muted" style="margin-bottom:4px">Salida recomendada</div>
    <div style="display:flex;align-items:center;gap:8px">
      ${tileHTML(t[0],t[1],"md")}
      <div><div style="font-weight:800">${sal.ficha} · ${sal.pensada==="SPP"?"sin pensada":"con pensada"}</div>
        <div class="muted">${sal.pensada}</div></div>
    </div>
    <div class="muted" style="margin-top:6px">${sal.motivo}</div>
    <div style="margin-top:4px">Confianza: <b style="color:${col}">${sal.confianza}</b></div>
  </div>`;
}
/* Qué quiere decir cada etiqueta: la misma condición con que la pone
   analizarMano (conocimiento.js), en palabras. Mala, Regular y Buena salen
   de la teoría del Taller; Poderosa la definió Andy (desde 4 de un palo).
   Equilibrada aún no aplica su definición (sin fallas y máximo 3 de un palo):
   aquí la condición es de la app y se dice así. */
const ETIQUETAS_TALLER=["Mala","Regular","Buena","Poderosa"];
const TXT_ETIQUETA={
  Mala:"2 o más dobles y 2 o más fallas",
  Regular:"2 dobles, 2 fallas, o un doble y una falla",
  Buena:"sin dobles ni fallas",
  Poderosa:"4 o más fichas de un palo",
  Equilibrada:"sin fallas y sin fuerza en ningún palo",
};
function htmlMano(p,e){
  if(!e.miMano.length)return "<p>Ya no quedan fichas en esa mano.</p>";
  const a=analizarMano(e.miMano,e.secuencia.map(s=>s.ficha)),salida=!e.ends&&e.salidor===p?asesorSalida(e.miMano):null;
  const fila=(izq,der)=>`<div class="row"><span class="muted">${izq}</span><span>${der}</span></div>`;
  const palos=a.porPalo.map(x=>{
    const nombre=`<b>${conMayuscula(x.nombre)}</b>`;
    if(!x.n) return `<div class="row" style="opacity:.45"><span>${nombre}</span><span>falla</span></div>`;
    const marca=x.fuerza?` · <b style="color:var(--ok)">fuerza ${x.claseFuerza==="origen"?"de origen":"adquirida"}</b>`:"";
    const det=x.fuerza?`<div class="muted" style="text-align:right">(${x.motivo})</div>`:"";
    return `<div class="row"><span>${nombre}</span><span>${x.n} ficha${x.n>1?"s":""}${marca}</span></div>${det}`;
  }).join("");
  const frec=a.frecuenciaPaloMasLargo
    ? `<div class="muted" style="margin-top:4px;">Tu palo más largo: <b>${conMayuscula(a.paloMasLargo.nombre)}</b>, con ${a.paloMasLargo.n} fichas. Llevar ${a.paloMasLargo.n} de un palo es ${a.frecuenciaPaloMasLargo}.</div>` : "";
  const etiq=a.etiquetas.length
    ? a.etiquetas.map(e=>`<span class="badge" style="position:static;display:inline-block;margin:0 4px 4px 0">${e}</span>`).join("")
    : `<span class="muted">sin etiqueta del taller</span>`;
  const explica=(intro,es)=>es.length
    ? `<div class="muted" style="margin-top:2px">${intro} ${
        es.map(e=>`<b>${e}</b>: ${TXT_ETIQUETA[e]}`).join(" · ")}.</div>` : "";
  const etiqTxt=explica("Según el Taller.",a.etiquetas.filter(e=>ETIQUETAS_TALLER.includes(e)))
    +explica("Criterio de la app, no del Taller.",a.etiquetas.filter(e=>!ETIQUETAS_TALLER.includes(e)));
  // Los porcentajes del taller describen la mano REPARTIDA, de 7. A media
  // partida siguen siendo útiles como referencia, pero hay que decir que ya
  // no es una mano de 7 o el panel estaría mintiendo.
  const aviso=a.n===7?"":`<div class="muted center" style="margin-bottom:4px">Te quedan ${a.n} fichas: los porcentajes de referencia son de manos de 7.</div>`;
  return `${aviso}
    ${fichasHTML(a.fichas)}
    ${bloqueSalida(salida)}
    <div class="probpanel">
      ${fila("Puntos",`<b>${a.puntos}</b> · mano <b>${a.categoria}</b>`)}
      <div class="muted">Baja ≤32 · Media 33–49 · Alta ≥50</div>
      ${fila("Dobles",a.dobles.n?a.dobles.lista.join(" "):"ninguno")}
      <div class="muted">${textoDobles(a.dobles)}</div>
      ${fila("Fallas",a.fallas.n?`<b>${a.fallas.n}</b> (${listaPalos(a.fallas.lista)})`:"ninguna")}
      <div class="muted">${textoFallas(a.fallas)}</div>
    </div>
    <div class="probpanel">
      <div class="muted" style="margin-bottom:4px">Fuerza por palo${a.conJugadas?" (contra lo que queda vivo)":""}:</div>
      ${palos}
      ${frec}
    </div>
    <div class="probpanel"><div class="center">${etiq}</div>${etiqTxt}</div>`;
}
/* La mano de un asiento, con las fichas que quedan vivas segun la mesa. El
   consejo de salida solo tiene sentido con la mesa vacia y saliendo el. */

/* ---- sistemas de informacion y registro de la marca ----
   Cada asiento tiene su configuracion: {sistema, salida}.
     sistema : ninguno | clasico | moderno | combinado (por defecto combinado)
   El convenio de salida NO va aqui: es de la mesa, en convenioMesa.
   La pensada NUNCA se infiere: la calcula el sistema de quien juega, o la
   anota quien la vio. Se elige en el reparto y viaja con la partida.

   Combinado hay uno solo: el jugador sabe cuando y como informar, y su
   compañero interpretarlo. No se elige con cual "empieza". */
function cfgPorDefecto(){return {sistema:"combinado",salida:null};}
/* El convenio de salida es UNO de la mesa: la salida es una sola. Se elige en
   el reparto y viaja con la partida. (El nombre no es convenioSalida porque
   asi se llama la funcion de conocimiento.js, que tambien es global.) */
let convenioMesa=CONVENIO_DEFECTO;
let sistemas={0:cfgPorDefecto(),1:cfgPorDefecto(),2:cfgPorDefecto(),3:cfgPorDefecto()};
/* sistemas y convenioMesa son los de tus manos nuevas. Los de la mano que esta
   en la mesa viajan con ella. */
const cfgEn=p=>configJugador(juego.partida.jugadores[Tablero.L4[p]]);

/* La pensada que calcula el sistema de quien juega, o null si no marca. */
function pensadaAuto(partida,n,j){
  const p=j.jugador,est=estadoPara(partida,n,p);
  if(!est)return null;
  const cast=est.ends?est.ends[j.lado==="I"?0:1]:null,t=kt(j.ficha);
  const s=pensadaSugerida(est,{ficha:j.ficha,punta:j.lado,castiga:cast,genera:cast===null?null:t[0]===cast?t[1]:t[0]},est.secuencia);
  return s?s.larga?"larga":s.marca:null;
}
/* Salida con convenio "fuerza o calidad" cuando cada uno marcaria distinto:
   elige el jugador. Devuelve las dos marcas, o null si no hay que elegir. */
function salidaDudosa(partida,n,j){
  const est=estadoPara(partida,n,j.jugador);
  if(!est||est.ends||est.convenio!=="fuerza-o-calidad")return null;
  const una=c=>pensadaPara({ficha:j.ficha,numeroCastigado:null,numeroGenerado:null,mano:est.miMano,salida:c});
  const f=una("fuerza"),c=una("calidad");
  return f===c?null:{fuerza:f,calidad:c};
}
const NOMBRE_SIS={clasico:"clásico",moderno:"moderno",combinado:"combinado",ninguno:"ninguno"};
const SIS_CORTO={clasico:"clás",moderno:"mod"};
const TXT_SALIDA={fuerza:"fuerza",calidad:"calidad","fuerza-o-calidad":"fuerza o calidad",ninguna:"no marca"};
/* De que habla la marca de una jugada, segun el sistema de quien la hizo. */
function queInforma(partida,n){
  const j=partida.jugadas[n-1],pos=posicionEn(partida,n-1);
  if(!j||j.pase||!pos.ends)return queInformaPensada(partida,n);
  const c=pos.ends[j.lado==="I"?0:1],t=kt(j.ficha),q=cuadreInformativo(pos.secuencia,SEAT_DE(j.jugador),j.ficha,t[0]===c?t[1]:t[0]);
  return (q?`<b>Cuadre informativo:</b> ${textoCuadre(q,j.pensada)}. `:"")+queInformaPensada(partida,n);
}
function queInformaPensada(partida,n){
  const j=partida.jugadas[n-1],pos=posicionEn(partida,n-1);
  if(!j||!j.pensada)return "";
  if(!pos.ends)return {fuerza:"Por fuerza: habla del acompañamiento de la salida.",calidad:"Por calidad: dice si la mano es buena.",
    "fuerza-o-calidad":"Fuerza o calidad: puede hablar de una cosa o de la otra."}[pos.convenio]||"";
  const sis=configJugador((partida.jugadores||{})[j.jugador]).sistema,s=sis==="combinado"?j.sistema||sis:sis;
  const c=pos.ends[j.lado==="I"?0:1],t=kt(j.ficha),g=t[0]===c?t[1]:t[0];
  if(sis==="ninguno")return "";
  const cab=jugadaDeCabeza(pos.secuencia.map(x=>x.ficha),j.ficha,c,pos.ends[j.lado==="I"?1:0],j.larga);
  if(cab)return cab.tipo==="larga"?`Si estaba encabezado por el ${cab.v}, dice que no le interesa jugarlo.`
    :`Se fue de la cabeza del ${cab.v}: dice si le gusta el ${cab.da} que da, y que no tiene ${NOMBRE_PALO[cab.otra]}.`;
  if(t[0]===t[1])return `Es un doble: habla del ${c}.`;
  return s==="clasico"?`En clásico habla del número que castiga: el ${c}.`
    :s==="moderno"?`En moderno habla del número que genera: el ${g}.`
    :`Juega combinado: en clásico hablaría del ${c}, que castiga; en moderno, del ${g}, que genera.`;
}

/* ---- lectura de pensadas para el panel de Sugerir ---- */
// "moderno", "combinado → clásico", y en la salida tambien la convencion
function etiquetaLectura(n){
  if(n.cabeza)return "encabezado";
  // De un combinado ajeno no se sabe con cual jugo: por eso se deduce.
  // De una jugada propia sin anotar tampoco se supone: se dice que no consta.
  const sis=n.sistemaDeclarado==="combinado"
    ? (n.deducida?(n.jugador===0?"combinado · sin anotar con cuál":"combinado · hay que deducirlo"):`combinado → ${NOMBRE_SIS[n.sistema]}`)
    : (NOMBRE_SIS[n.sistemaDeclarado]||n.sistemaDeclarado);
  // quien no lleva sistema en partida solo tiene la convencion que enseñar
  if(n.esSalida&&n.convencion)
    return (n.sistemaDeclarado==="ninguno"?"":sis+" · ")+`salida por ${TXT_SALIDA[n.convencion]}`;
  return sis;
}
/* Una lectura deducida se enseña entera, con las dos posibilidades y cual pesa
   mas. Esconder la ambiguedad seria mentir: en la mesa tampoco se sabe. */
function lineasDeduccion(n){
  if(!n.deducida)return "";
  const pct=x=>Math.round(x*100)+"%";
  // el doble es el unico sitio donde los dos sistemas hablan del mismo numero
  if(n.coinciden)
    return `<div class="muted">→ ${n.dice} <b>(los dos sistemas dicen lo mismo, así que es seguro)</b></div>`;
  if(!n.opciones||n.opciones.length<2)
    return `<div class="muted" style="text-align:right">→ ${n.dice}</div>`;
  const como={clasico:"si va en clásico",moderno:"si va en moderno"};
  const filas=n.opciones.map(o=>
    `<div class="muted">· ${como[o.sistema]}, ${o.dice} — <b>${pct(o.peso)}</b></div>`).join("");
  return filas+`<div class="muted" style="font-style:italic">por el momento de la mano, lo primero es más probable</div>`;
}
/* Lo que se ha deducido del sistema de cada contrario, en lenguaje de mesa.
   Es lo que hace un buen jugador y lo que un principiante no sabe hacer. */
const NOMBRE_SIS_LARGO={clasico:"clásico",moderno:"moderno",combinado:"combinado",ninguno:"ningún sistema"};
function bloqueCreencias(cre){
  if(!cre)return "";
  const filas=Object.keys(cre).map(j=>{
    const c=cre[j];
    if(!c||!c.jugadas)return `<div class="muted">${ROLE[j]}: aún no ha jugado nada que leer.</div>`;
    const pct=Math.round((c.prob[c.mejor]||0)*100);
    const pl=(n,una,varias)=>n+" "+(n===1?una:varias);
    const sinPistas=!c.aciertos&&!c.fallos&&!c.sinMarca;
    const seguro=sinPistas?"de momento solo cabe suponer"
               :pct>=55?"probablemente juega":pct>=40?"puede que juegue":"no está claro, quizá";
    let visto;
    if(c.sinMarca&&!c.marcadas) visto=`lleva ${pl(c.sinMarca,"jugada","jugadas")} sin marcar`;
    else if(c.aciertos&&c.fallos) visto=`lleva ${pl(c.aciertos,"jugada que encaja","jugadas que encajan")} y ${c.fallos} que no`;
    else if(c.aciertos) visto=`lleva ${pl(c.aciertos,"jugada que encaja","jugadas que encajan")} de ${c.marcadas}`;
    else if(c.fallos) visto=`lleva ${pl(c.fallos,"jugada que no encaja","jugadas que no encajan")} con nada`;
    else visto=`lleva ${pl(c.marcadas,"jugada marcada","jugadas marcadas")} que aún no dicen nada`;
    /* No todas las jugadas valen lo mismo: la mayoria no distingue entre
       sistemas. Decirlo es la diferencia entre leer y adivinar. */
    const sueltas=(c.notas||[]).slice(-3).map(n=>{
      if(n.pensada===null)
        return `<div class="muted">· ${n.ficha} sin marcar: eso solo lo hace quien no lleva sistema</div>`;
      if(!n.diagnostica)
        return `<div class="muted">· ${n.ficha} ${n.pensada}: esta jugada no distingue entre sistemas</div>`;
      return `<div class="muted">· ${n.ficha} ${n.pensada}: <b>solo tiene sentido en ${NOMBRE_SIS_LARGO[n.apunta]}</b></div>`;
    }).join("");
    /* Las jugadas sin marcar tambien distinguen (y mucho): se cuentan aparte
       porque no entran en el reparto clasico/moderno. */
    const reparto=c.sinMarca&&!c.marcadas
      ? `<div class="muted">no marcar es por si solo la señal más clara</div>`
      : c.diagnosticas
      ? `<div class="muted">${c.diagnosticas} de ${c.marcadas} marcadas distinguen algo (${c.apuntanC} a clásico, ${c.apuntanM} a moderno)</div>`
      : `<div class="muted">ninguna de sus jugadas marcadas distingue todavía</div>`;
    return `<div class="row"><span>${ROLE[j]} ${visto}: ${seguro} <b>${NOMBRE_SIS_LARGO[c.mejor]}</b></span>`+
      `<span class="muted">${pct}%</span></div>`+reparto+sueltas;
  }).join("");
  return `<div class="probpanel" style="margin-top:8px">
    <div class="muted" style="margin-bottom:4px">Qué sistema parece que llevan los contrarios:</div>${filas}
    <div class="muted" style="margin-top:4px">El sistema del compañero se sabe, porque se acordó antes. El de ellos hay que deducirlo viéndolos jugar.</div>
  </div>`;
}
function bloqueLecturas(lecturas){
  if(!lecturas||!lecturas.length)return "";
  const filas=lecturas.slice(-6).map(n=>
    `<div class="row"><span>${ROLE[n.jugador]} jugó ${n.ficha} <b>${n.pensada}</b> <span class="muted">(${etiquetaLectura(n)})</span></span></div>`+
    (n.deducida
      ? lineasDeduccion(n)
      : `<div class="muted" style="text-align:right">→ ${n.dice}</div>`)).join("");
  return `<div class="probpanel" style="margin-top:8px">
    <div class="muted" style="margin-bottom:4px">Lectura de pensadas:</div>${filas}
    <div class="muted" style="margin-top:4px">CPP = con pensada previa · SPP = sin pensada previa. En clásico la marca habla del número que castiga; en moderno, del que genera. La salida por calidad habla de la mano entera, no de un palo. De quien juega combinado no se sabe con cuál va: se muestran las dos lecturas con lo que pesa cada una.</div>
  </div>`;
}

/* ---- sugerir jugada con explicación ----
   El consejo sale de conocimiento.js, que solo mira lo que tú sabes: tu mano,
   las puntas, quién jugó qué y quién pasó. La IA (aiBestMovesDeep) ve las
   cuatro manos, así que se muestra aparte, como contraste. */
/* La frase completa de la jugada: ficha, punta y pensada, que en esta escuela
   son una sola decision. Devuelve "" si ese jugador no marca nada. */
function frasePensada(s){
  const p=s.pensada;
  if(!p)return "";
  const punta=s.recomendada.punta==="I"?"por la izquierda"
            :s.recomendada.punta==="D"?"por la derecha":"de salida";
  const sis=p.combinado&&p.sistema?` en ${NOMBRE_SIS[p.sistema]}`
           :p.sistema?` (${NOMBRE_SIS[p.sistema]})`:"";
  const cola=p.combinado&&p.motivoSistema?`: ${p.texto}, y ${p.motivoSistema}`:`: ${p.texto}`;
  return `${s.recomendada.ficha} ${punta}, <b>${p.marca}${p.larga?" larga":""}</b>${sis}${cola}`;
}
const NOTA_COMBINADO="Combinado: generalmente moderno al principio y clásico al final, sin ser regla ni dogma.";
function bloquePensada(s){
  const frase=frasePensada(s);
  if(!frase&&s.esSalida&&convenioMesa==="fuerza-o-calidad")
    return `<div class="probpanel" style="margin-top:8px"><div class="muted" style="margin-bottom:4px">Con qué pensada:</div>
      <div style="font-size:.82rem">Por fuerza y por calidad no sale la misma marca. Elige tú, CPP o SPP.</div></div>`;
  if(!frase)return "";
  return `<div class="probpanel" style="margin-top:8px">
    <div class="muted" style="margin-bottom:4px">Con qué pensada:</div>
    <div style="font-size:.82rem">${frase}</div>
    ${s.pensada.combinado&&s.pensada.sistema?`<div class="muted" style="margin-top:4px">${NOTA_COMBINADO}</div>`:""}
    ${s.pensada.aviso?`<div class="muted" style="margin-top:4px">⚠ ${s.pensada.aviso}</div>`:""}
  </div>`;
}
function panelSugerir(s,ia){
  const t=kt(s.recomendada.ficha);
  const col={alta:"var(--ok)",media:"var(--gold)",baja:"var(--dim)"}[s.confianza]||"var(--dim)";
  const punta=s.recomendada.punta==="I"?"punta izquierda":s.recomendada.punta==="D"?"punta derecha":"salida";
  const razones=s.razones.map(r=>`<div class="row"><span>${r.texto}</span><span class="muted" style="white-space:nowrap">&nbsp;${r.principio}</span></div>`).join("")
    || `<div class="muted">Sin razones de peso: es la menos mala.</div>`;
  const contras=s.contras.length
    ? `<div class="muted" style="margin-top:4px">En contra: ${s.contras.map(r=>r.texto).join("; ")}.</div>` : "";
  const alts=s.alternativas.slice(0,3).map(a=>
    `<div class="row"><span>${a.ficha} <span class="muted">(${a.punta==="I"?"izq":"der"})</span></span><span>${a.puntos}</span></div>`).join("");
  const coincide=ia&&ia.k===s.recomendada.ficha;
  const bloqueIA=ia
    ? `<div class="probpanel" style="margin-top:8px">
         <div class="muted">La IA con información completa jugaría:</div>
         <div style="font-weight:800">${ia.k} <span class="muted" style="font-weight:400">(${ia.side==="I"?"izq":ia.side==="D"?"der":"salida"})</span></div>
         <div class="muted" style="margin-top:2px">${coincide
             ? "✅ Coincide con el consejo."
             : "↔️ No coincide: la IA ve las cuatro manos; el consejo solo lo que tú sabes."}</div>
       </div>` : "";
  dpanel("Jugada sugerida",`
    <div style="display:flex;align-items:center;gap:8px;justify-content:center;margin:6px 0">
      ${tileHTML(t[0],t[1],"md")}
      <div><div style="font-weight:800">${s.recomendada.ficha}</div>
        <div class="muted">por la ${punta}</div></div>
    </div>
    <div class="probpanel">
      <div class="muted" style="margin-bottom:4px">Por qué:</div>
      ${razones}${contras}
      <div style="margin-top:6px">Confianza: <b style="color:${col}">${s.confianza}</b></div>
    </div>
    ${bloquePensada(s)}
    ${s.porQueNo?`<div class="muted" style="margin-top:6px">${s.porQueNo}</div>`:""}
    ${alts?`<div class="probpanel" style="margin-top:8px"><div class="muted" style="margin-bottom:4px">Alternativas:</div>${alts}</div>`:""}
    ${bloqueLecturas(s.lecturas)}
    ${bloqueCreencias(s.creencias)}
    ${bloqueIA}`);
}

/* ---- simulación masiva ----
   Dos fuentes:
   · "global": repartos nuevos al azar en cada ronda (lo de siempre). Mide el
     juego, no una mano: por eso usa simulateRound, que es determinista.
   · "reparto": las 4 manos y el salidor de AHORA, repetidos N veces. Aquí
     simulateRound no sirve — con la mano fija devolvería N veces el mismo
     resultado —, así que se juega con playoutRandom, el mismo motor con
     temperatura que usa "Prob", que sí explora variantes. */
let bulkStartMode="d6";
let bulkSource="global";
const BULK_T=1.1;                 // misma temperatura que el botón Prob
function dealCompleto(){return !!juego&&"SENO".split("").every(L=>juego.partida.manos[L]);}
function bulkUI(){
  const deReparto=(bulkSource==="reparto");
  const row=$("#bulkStartRow"); if(row) row.style.display=deReparto?"none":"";
  const marca=(b,on)=>{ if(!b)return; b.classList.toggle("gold",on); b.classList.toggle("sel",on); b.classList.toggle("ghost",!on); };
  marca($("#bulkSrcDeal"),deReparto); marca($("#bulkSrcGlobal"),!deReparto);
  const ctx=$("#bulkCtx");
  if(ctx) ctx.innerHTML=deReparto
    ? `Sobre el <b>reparto actual</b> · sale: ${ROLE[SEAT_DE(juego.partida.salidor)]}`
    : `Sobre <b>repartos nuevos al azar</b> en cada ronda`;
  $("#bulkOut").innerHTML="";
}
function abrirMasiva(){clearPanel();Mesa.espera();bulkSource=dealCompleto()?"reparto":"global";bulkUI();show('simBulk');}
$("#bulkBack").onclick=()=>{show('simGame');Mesa.ciclo();};
/* Las dos fuentes, que antes solo se elegian segun por donde se entrara:
   el reparto de la mesa, o repartos nuevos en cada ronda. */
function bulkFuente(cual){
  if(cual==="reparto"&&!dealCompleto()){toast("No se conocen las cuatro manos");return;}
  bulkSource=cual; bulkUI();
}
$("#bulkSrcDeal").onclick=()=>bulkFuente("reparto");
$("#bulkSrcGlobal").onclick=()=>bulkFuente("global");   // vuelve a la mesa tal como estaba
$("#bulkN").oninput=e=>$("#bulkNlab").textContent=e.target.value;
$("#startD6").onclick=()=>{bulkStartMode="d6";$("#startD6").classList.add("sel","gold");$("#startD6").classList.remove("ghost");$("#startRnd").classList.add("ghost");$("#startRnd").classList.remove("sel","gold");};
$("#startRnd").onclick=()=>{bulkStartMode="rnd";$("#startRnd").classList.add("sel","gold");$("#startRnd").classList.remove("ghost");$("#startD6").classList.add("ghost");$("#startD6").classList.remove("sel","gold");};
$("#runBulk").onclick=()=>{
  const N=+$("#bulkN").value;$("#bulkOut").innerHTML=`<div class="muted center" style="margin-top:12px">Simulando ${N} rondas…</div>`;
  setTimeout(()=>runBulk(N),30);
};
function runBulk(N){
  if(bulkSource==="reparto")return runBulkDeal(N);
  let winA=0,winB=0,ties=0,domino=0,tranca=0,starterWin=0,ptsSum=0,turnsSum=0;
  const allK=allTiles().map(x=>key(x[0],x[1]));
  for(let i=0;i<N;i++){
    const sh=shuffle(allK.slice());const hands=[0,1,2,3].map(p=>sh.slice(p*7,p*7+7));
    let starter;
    if(bulkStartMode==="d6"){starter=hands.findIndex(h=>h.includes("6-6"));}
    else starter=Math.floor(Math.random()*4);
    const r=simulateRound(hands,starter);
    if(r.type==="domino")domino++;else tranca++;
    if(r.winTeam===0)winA++;else if(r.winTeam===1)winB++;else ties++;
    if(r.winTeam!==null&&r.winTeam===teamOf(starter))starterWin++;
    ptsSum+=r.points;turnsSum+=r.turns;
  }
  const decided=winA+winB;
  const pct=x=>Math.round(x/N*100);
  const seg=(a,b,c)=>`<div class="bar"><div class="seg" style="width:${a}%;background:var(--pTU)"></div><div class="seg" style="width:${b}%;background:var(--pRD)"></div><div class="seg" style="width:${c}%;background:#666"></div></div>`;
  let h=`<div class="stat">
    <div class="box"><div class="n">${pct(winA)}%</div><div class="l">gana tu pareja</div></div>
    <div class="box"><div class="n">${pct(winB)}%</div><div class="l">gana la otra</div></div>
    <div class="box"><div class="n">${decided?Math.round(starterWin/decided*100):0}%</div><div class="l">gana la pareja que SALE</div></div>
    <div class="box"><div class="n">${pct(domino)}%</div><div class="l">terminan en dominó</div></div>
    <div class="box"><div class="n">${pct(tranca)}%</div><div class="l">terminan en tranca</div></div>
    <div class="box"><div class="n">${(ptsSum/N).toFixed(1)}</div><div class="l">puntos medios/ronda</div></div>
  </div>`;
  h+=`<div class="muted" style="margin-top:10px">Reparto de victorias (tu pareja / la otra / empate):</div>${seg(pct(winA),pct(winB),pct(ties))}`;
  h+=`<div class="muted" style="margin-top:8px">Turnos medios por ronda: ${(turnsSum/N).toFixed(1)} · empates (tranca): ${pct(ties)}%</div>`;
  h+=`<div class="muted" style="margin-top:10px">Salida: ${bulkStartMode==="d6"?"sale quien tiene el 6|6":"sale un jugador al azar"}. Con reparto y estrategia simétricos, la ventaja sobre 50% mide lo que pesa <b>salir</b>.</div>`;
  $("#bulkOut").innerHTML=h;
}

// Reparto fijo: playoutRandom reparte el juego con temperatura, así que las N
// rondas son variantes de LA MISMA mano. No informa de turnos porque
// playoutRandom no los cuenta (devuelve turns:0), ni de "gana quien sale",
// que aquí sería siempre la misma pareja.
function runBulkDeal(N){
  const s=SEAT_DE(juego.partida.salidor);
  const pos={hands:"SENO".split("").map(L=>juego.partida.manos[L]),ends:null,sequence:[],current:s,passes:0,starter:s};
  let winA=0,winB=0,ties=0,domino=0,tranca=0,ptsA=0,ptsB=0;
  for(let i=0;i<N;i++){
    const r=playoutRandom(pos,BULK_T);
    if(r.type==="domino")domino++;else tranca++;
    if(r.winTeam===0){winA++;ptsA+=r.points;}
    else if(r.winTeam===1){winB++;ptsB+=r.points;}
    else ties++;
  }
  const pct=x=>Math.round(x/N*100);
  const manos=[0,1,2,3].map(p=>`${ROLE[p]} ${pos.hands[p].length}`).join(" · ");
  let h=`<div class="stat">
    <div class="box"><div class="n">${pct(winA)}%</div><div class="l">gana tu pareja</div></div>
    <div class="box"><div class="n">${pct(winB)}%</div><div class="l">gana la otra</div></div>
    <div class="box"><div class="n">${pct(domino)}%</div><div class="l">terminan en dominó</div></div>
    <div class="box"><div class="n">${pct(tranca)}%</div><div class="l">terminan en tranca</div></div>
    <div class="box"><div class="n">${winA?(ptsA/winA).toFixed(0):0}</div><div class="l">puntos si gana tu pareja</div></div>
    <div class="box"><div class="n">${winB?(ptsB/winB).toFixed(0):0}</div><div class="l">puntos si gana la otra</div></div>
  </div>`;
  h+=`<div class="muted" style="margin-top:10px">Reparto de victorias (tu pareja / la otra / empate):</div>`;
  h+=`<div class="bar"><div class="seg" style="width:${pct(winA)}%;background:var(--pTU)"></div><div class="seg" style="width:${pct(winB)}%;background:var(--pRD)"></div><div class="seg" style="width:${pct(ties)}%;background:#666"></div></div>`;
  h+=`<div class="muted" style="margin-top:8px">Empates (tranca): ${pct(ties)}%.</div>`;
  h+=`<div class="muted" style="margin-top:10px">Siempre la misma mano (${manos} fichas) (sale: ${ROLE[pos.starter]}). Las ${N} rondas son formas distintas de jugarla, así que el reparto de victorias mide cuánto pesa <b>la mano</b> y cuánto el juego.</div>`;
  $("#bulkOut").innerHTML=h;
}
/* ---- partidas: biblioteca local, texto y enlace ----
   La conversion vive en partida.js (puro). Aqui solo el pegamento con la UI
   y el almacen en localStorage bajo la clave partidas_v1. */
const CLAVE_PARTIDAS="partidas_v1";
/* writeText devuelve una promesa: sin catch, un fallo (sin foco, sin permiso,
   navegador viejo) sale como rechazo no capturado. Siempre queda el textarea. */
function alPortapapeles(txt){
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).catch(()=>{});
      return true;
    }
  }catch(e){}
  return false;
}
function nuevoId(){return "p"+Date.now().toString(36)+Math.floor(performance.now()%1000).toString(36);}
function ahoraISO(){try{return new Date().toISOString();}catch(e){return "";}}
function fechaCorta(iso){
  try{const d=new Date(iso);if(isNaN(d))return "";
    return d.toLocaleDateString("es",{day:"numeric",month:"short"})+", "+d.toLocaleTimeString("es",{hour:"2-digit",minute:"2-digit"});}catch(e){return "";}
}
const tituloPorDefecto=()=>"Mano del "+fechaCorta(ahoraISO());

function leerBiblioteca(){
  let lista=[];
  try{lista=JSON.parse(localStorage.getItem(CLAVE_PARTIDAS)||"[]");}catch(e){lista=[];}
  if(!Array.isArray(lista))lista=[];
  // migracion: el guardado unico anterior pasa a la lista, una sola vez
  try{
    if(!localStorage.getItem(CLAVE_PARTIDAS+"_migrado")){
      const viejo=JSON.parse(localStorage.getItem("domino_saves_v1")||localStorage.getItem("domino_saves")||"[]");
      (Array.isArray(viejo)?viejo:[]).forEach(s=>{
        const pos=s.position||s.pos; if(!pos||!pos.hands)return;
        lista.push({id:nuevoId(),titulo:s.name||"Importada",fecha:s.createdAt||s.ts||ahoraISO(),
          etiquetas:["importada"],modo:"simulador",partida:partidaDesdePos(pos,s.name)});
      });
      localStorage.setItem(CLAVE_PARTIDAS+"_migrado","1");
      if(viejo&&viejo.length)guardarBiblioteca(lista);
    }
  }catch(e){}
  return lista;
}
function guardarBiblioteca(lista){
  try{localStorage.setItem(CLAVE_PARTIDAS,JSON.stringify(lista));}catch(e){toast("No se pudo guardar: memoria llena");return false;}
  return true;
}
// convierte una "foto" del formato antiguo en una partida v1
function partidaDesdePos(pos,titulo){
  const est={hands:(pos.hands||[]).map(a=>new Set(a)),hist:pos.hist||[]};
  const defecto={0:cfgPorDefecto(),1:cfgPorDefecto(),2:cfgPorDefecto(),3:cfgPorDefecto()};
  return desdeEstado(est,{salidor:pos.starter||0,sistemas:pos.sistemas||defecto,convenio:pos.convenio,
    modo:"simulador",id:nuevoId(),titulo:titulo||"Importada",fecha:ahoraISO()});
}

const enBiblioteca=id=>id?leerBiblioteca().find(x=>x.id===id):null;
/* Lo jugado y lo anotado, tal como esta en la biblioteca. */
function estaGuardada(p){
  const e=enBiblioteca(p.id);
  return !!e&&JSON.stringify(e.partida.jugadas)===JSON.stringify(p.jugadas);
}
/* Escribe la partida en la biblioteca: actualiza su entrada o crea una. */
function escribePartida(p){
  const lista=leerBiblioteca(),i=lista.findIndex(x=>x.id===p.id);
  const e={id:p.id,titulo:p.titulo||"(sin título)",fecha:p.fecha,etiquetas:p.etiquetas||[],modo:p.modo,
           clasificacion:p.clasificacion||null,jugadas:p.jugadas.length,partida:JSON.parse(JSON.stringify(p))};
  if(i>=0)lista[i]=e;else lista.push(e);
  return guardarBiblioteca(lista);
}
function guardarPartida(titulo,aparte){
  const p=juego.partida;
  if(aparte||!p.id)p.id=nuevoId();
  p.titulo=titulo||p.titulo||tituloPorDefecto();p.fecha=ahoraISO();
  if(!escribePartida(p))return;
  clearPanel();toast("Partida guardada");
}

/* ---- abrir: en su ultima jugada, y en pausa ---- */
function abrirPartida(p){
  const v=validar(p);
  if(!v.ok){toast("No se pudo abrir: "+v.errores[0].texto);return;}
  p=JSON.parse(JSON.stringify(p));
  const c=convenioDe(p);
  if(c.heredado)p.convenio=c.convenio;      // las antiguas lo llevaban por jugador
  p.jugadores=p.jugadores||{};if(!p.id)p.id=nuevoId();
  "SENO".split("").forEach(L=>{p.jugadores[L]=p.jugadores[L]||{nombre:null,sistema:"combinado"};});
  ponerJuego(p);
  Mesa.quieta();clearPanel();
  toast((p.titulo||"Partida")+` · ${cuantas(p.jugadas.length)}`+(c.heredado?` · convenio de salida: ${TXT_SALIDA[c.convenio]}`:""));
}

/* ---- texto: copiar y pegar ---- */
function panelTexto(titulo,txt,nota,volver){
  const copiado=alPortapapeles(txt);
  dpanel(titulo,`<p class="muted">${nota?nota+" ":""}${copiado?"Copiado. ":""}Si no se copió, selecciónalo y cópialo a mano.</p>
    <textarea id="txtPartida" class="txtpartida" readonly>${htmlSeguro(txt)}</textarea>
    ${volver?'<button class="btn" id="txVolver">Volver</button>':""}`);
  const ta=$("#txtPartida");ta.focus();ta.select();
  if(volver)$("#txVolver").onclick=volver;
}
function panelPegar(){
  dpanel("Pegar una partida",`<p class="muted">Pega aquí el texto de una partida.</p>
    <textarea id="txtPegar" class="txtpartida" placeholder="# Partida: ..."></textarea><div id="pegarErr"></div>
    <div class="btnrow grow"><button class="btn gold" id="btnCargarTexto">Abrir</button>
      <button class="btn" id="txVolver">Volver</button></div>`);
  $("#txVolver").onclick=()=>panelPartidas("partidas");
  $("#btnCargarTexto").onclick=()=>{
    const p=desdeTexto($("#txtPegar").value);
    const errs=(p._errores||[]).concat(validar(p).errores||[]);
    if(!errs.length){abrirPartida(p);return;}
    $("#pegarErr").innerHTML=`<div class="probpanel"><b>No se pudo abrir:</b>`+
      errs.slice(0,6).map(e=>`<div class="row"><span>${htmlSeguro(e.texto)}</span><span class="muted">${e.linea?"línea "+e.linea:""}</span></div>`).join("")+`</div>`;
  };
}

/* ================= PARTIDAS: guardar, abrir y ejercicios en un solo sitio ================= */
const PESTANAS={guardar:"Guardar",partidas:"Partidas",ejercicios:"Ejercicios"};
function panelPartidas(cual,filtros){
  filtros=filtros||{temas:[]};
  const cuerpo={guardar:htmlGuardar,partidas:htmlPartidas,ejercicios:htmlEjercicios}[cual](filtros);
  dpanel("Partidas y ejercicios",`<div class="pest" role="group" aria-label="Secciones">${Object.keys(PESTANAS).map(k=>
    `<button data-pest="${k}" aria-pressed="${k===cual}">${PESTANAS[k]}</button>`).join("")}</div>${cuerpo}`);
  document.querySelectorAll("#dpanel [data-pest]").forEach(b=>b.onclick=()=>panelPartidas(b.dataset.pest));
  ({guardar:conectaGuardar,partidas:conectaPartidas,ejercicios:conectaEjercicios}[cual])(filtros);
}
const panelEjercicios=filtros=>panelPartidas("ejercicios",filtros);

/* la ultima ficha puesta hasta el cursor: es la que se convierte en ejercicio */
function ultimaFicha(){
  for(let i=juego.n;i>0;i--)if(!juego.partida.jugadas[i-1].pase)return i;
  return 0;
}
/* la marca que se lee: la larga es una CPP a la que se le añade algo */
const marcaDe=j=>j.pensada?j.pensada+(j.larga?" larga":""):"";
const txtJugada=j=>j.pase?"pasó":j.ficha+(j.pensada?" "+marcaDe(j):"");
/* Un ejercicio sin jugar nada: la mesa tal como esta y la respuesta que elijas.
   Vale tambien antes de la primera ficha (¿con que sales?). */
function jugadasDesdeAqui(){
  const pos=posAhora(),mano=pos.m[pos.current];
  return pos.fin||!mano?[]:Intentos.jugadasPosibles([...mano],pos.ends);
}
function htmlDesdeAqui(abierto){
  const l=jugadasDesdeAqui(),pos=posAhora(),q=pos.current;
  if(!l.length)return "";
  return `<details class="desde"${abierto?" open":""}><summary>Crear un ejercicio desde aquí</summary>
    <p class="muted">${pos.ends?`${q?`Le toca a <b>${ROLE[q]}</b>`:"Te toca"}. La mesa queda como está ahora`:`Antes de la primera ficha. ${q?`Sale <b>${ROLE[q]}</b>`:"Sales tú"}`}; tú eliges la respuesta.</p>
    <label class="campo">Respuesta <select id="dFicha" class="txtcampo"><option value="">(elige la ficha)</option>${l.map((x,i)=>
      `<option value="${i}">${x.ficha}${x.lado?` ${NOMBRE_LADO[x.lado]}, al ${x.castiga}`:""}</option>`).join("")}</select></label>
    <label class="campo">Pensada <select id="dPen" class="txtcampo"><option value="">(sin indicar)</option><option>SPP</option><option>CPP</option>${pos.ends?'<option value="larga">CPP larga</option>':""}</select></label>
    <label class="campo">Título <input type="text" id="dTit" class="txtcampo" maxlength="80" placeholder="${pos.ends?"¿Qué juega?":"¿Con qué sale?"}"></label>
    <label class="campo">Por qué <input type="text" id="dPor" class="txtcampo" placeholder="La razón, si quieres"></label>
    <label class="campo">Quién lo puso <input type="text" id="dAutor" class="txtcampo" maxlength="60" value="${htmlSeguro(miNombre()).replace(/"/g,"&quot;")}" placeholder="Tu nombre"></label>
    <div class="btnrow"><button class="btn gold" id="dCrear">Crear ejercicio</button></div></details>`;
}
function crearDesdeAqui(){
  const x=jugadasDesdeAqui()[$("#dFicha").value||-1],pen=$("#dPen").value,pos=posAhora(),n=juego.n;
  if(!x){toast("Elige primero la ficha de la respuesta");$("#dFicha").focus();return;}
  const p=truncar(juego.partida,n,{titulo:juego.partida.titulo||""});delete p.variante_de;
  const j={n:n+1,jugador:"SENO"[pos.current],ficha:x.ficha,lado:x.lado,pensada:pen==="larga"?"CPP":pen||null};
  if(pen==="larga")j.larga=true;
  p.jugadas.push(j);
  recuerdaNombre($("#dAutor").value.trim());
  avisaEjercicio(crearEjercicio(p,n+1,{titulo:$("#dTit").value.trim()||(pos.ends?"¿Qué juega "+ROLE[pos.current]+"?":"¿Con qué sale?"),explicacion:$("#dPor").value.trim()}));
}
function avisaEjercicio(ej){
  if(ej){clearPanel();toast("Ejercicio guardado",[["Resolver",()=>Mesa.ejercicio(ej.id)],["Clasificar",()=>clasificarEjercicio(ej.id,{temas:[]})]]);}
}
function htmlGuardar(){
  const p=juego.partida,t=p.jugadas.length,n=ultimaFicha(),j=n&&p.jugadas[n-1],esta=!!enBiblioteca(p.id);
  const vuelta=previa?`<div class="item"><div>La mano anterior, sin guardar<small>${cuantas(previa.partida.jugadas.length)}</small></div><button class="btn" id="gPrevia">Volver a ella</button></div>`:"";
  if(!t)return `<p>Todavía no se ha jugado nada en esta mano.</p>${vuelta}${htmlDesdeAqui(true)}`;
  return `<label class="campo">Nombre <input type="text" id="gNom" class="txtcampo" value="${htmlSeguro(p.titulo||tituloPorDefecto())}"></label>
    <div class="item"><div>Toda la partida<small>${cuantas(t)}${juego.soloLectura?" · te la compartieron":esta?(estaGuardada(p)?" · guardada":" · con cambios sin guardar"):""}</small></div>
      ${esta&&!juego.soloLectura?'<button class="btn" id="gAparte">Guardar aparte</button>':""}<button class="btn gold" id="gPart">Guardar</button></div>
    ${j&&p.manos[j.jugador]?`<div class="item"><div>Solo esta jugada, como ejercicio<small>${ROLE[SEAT_DE(j.jugador)]}: ${txtJugada(j)}</small></div><button class="btn gold" id="gEj">Guardar</button></div>
    <label class="campo">Por qué <input type="text" id="gPor" class="txtcampo" value="${htmlSeguro(j.comentario)}" placeholder="La razón, si quieres"></label>`:""}
    ${htmlDesdeAqui(false)}${vuelta}
    <h3>Más de esta partida</h3>
    <div class="btnrow"><button class="btn" id="gHist">Historial y anotaciones</button>${juego.soloLectura?"":'<button class="btn" id="gDatos">Etiquetas y notas</button>'}
      <button class="btn" id="gEnlace">Enlace para compartir</button><button class="btn" id="gTexto">Copiar como texto</button>
      ${Store.online()?'<button class="btn" id="gPos">Guardar la posición en DominoPro</button>':""}</div>`;
}
function conectaGuardar(){
  const on=(id,f)=>{const b=$(id);if(b)b.onclick=f;},nom=()=>$("#gNom").value.trim();
  on("#gPart",()=>juego.soloLectura?guardarCompartida(nom()):guardarPartida(nom()));
  on("#gAparte",()=>guardarPartida(nom()===juego.partida.titulo?nom()+" (copia)":nom(),true));
  on("#gEj",()=>{
    const p=juego.partida,n=ultimaFicha(),propio=nom()!==(p.titulo||"")&&!/^Mano del /.test(nom());
    const ej=crearEjercicio(p,n,{titulo:propio?nom():"",clasificacion:p.jugadas[n-1].clasificacion,explicacion:$("#gPor").value.trim()});
    avisaEjercicio(ej);
  });
  on("#dCrear",crearDesdeAqui);
  on("#gPrevia",()=>{const v=previa;previa=null;ponerJuego(v.partida,v.n);Mesa.quieta();clearPanel();});
  on("#gHist",panelHistorial);on("#gDatos",panelDatosPartida);on("#gEnlace",panelEnlace);
  on("#gTexto",()=>panelTexto("Texto de la partida",aTexto(juego.partida),"",()=>panelPartidas("guardar")));
  on("#gPos",()=>guardarPosicion(nom()||tituloPorDefecto()));
}

const conClas=()=>leerBiblioteca().map(e=>Object.assign({},e,{clasificacion:e.clasificacion||(e.partida&&e.partida.clasificacion)||null}));
function htmlPartidas(filtros){
  const todas=conClas(),lista=filtrar(todas,filtros);
  return `<div class="btnrow"><button class="btn" id="pPegar">Pegar una partida</button><button class="btn" id="pCopia">Copia de seguridad</button></div>
    ${todas.length?barraFiltros(todas,filtros):"<p>Todavía no hay partidas guardadas.</p>"}
    ${lista.slice().reverse().map(e=>{const r=resumenClasificacion(e.clasificacion);
      const mas=[(e.etiquetas||[]).join(", "),r.ejes,r.temas].filter(Boolean).join(" · ");
      return `<div class="item"><div>${htmlSeguro(e.titulo||"(sin título)")}
        <small>${[fechaCorta(e.fecha),(e.jugadas===undefined?(e.partida.jugadas||[]).length:e.jugadas)+" jugadas",e.modo==="vivo"?"en vivo":""].filter(Boolean).join(" · ")}</small>
        ${mas?`<small>${htmlSeguro(mas)}</small>`:""}</div>
        <button class="btn gold" data-abrir="${e.id}">Abrir</button><button class="btn" data-dup="${e.id}">Duplicar</button>
        <button class="btn" data-txt="${e.id}">Texto</button><button class="btn" data-del="${e.id}">Borrar</button></div>`;}).join("")}
    <div id="gameSaves"></div>`;
}
function conectaPartidas(filtros){
  const otra=()=>panelPartidas("partidas",filtros);
  const cada=(attr,f)=>document.querySelectorAll(`#dpanel [data-${attr}]`).forEach(b=>b.onclick=()=>{const e=enBiblioteca(b.dataset[attr]);if(e)f(e);});
  $("#pPegar").onclick=panelPegar;$("#pCopia").onclick=panelCopia;
  conectarFiltros(conClas(),filtros,f=>panelPartidas("partidas",f));
  cada("abrir",e=>abrirPartida(Object.assign({id:e.id},e.partida)));
  cada("dup",e=>{
    const c=JSON.parse(JSON.stringify(e.partida));
    c.id=nuevoId();c.titulo=(e.titulo||"")+" (copia)";c.fecha=ahoraISO();
    if(escribePartida(c)){otra();toast("Duplicada");}
  });
  cada("txt",e=>panelTexto(e.titulo||"Partida",aTexto(e.partida),"",otra));
  cada("del",e=>{
    guardarBiblioteca(leerBiblioteca().filter(x=>x.id!==e.id));otra();
    toast("Borrada: "+(e.titulo||"partida"),[["Deshacer",()=>{guardarBiblioteca(leerBiblioteca().concat([e]));if($("#gameSaves"))otra();}]]);
  });
  pintaPosiciones();
}

/* ---- copia de seguridad: un archivo con todo lo guardado (copia.js) ---- */
const loMio=()=>({autor:autorLocal(),partidas:leerBiblioteca(),ejercicios:leerEjercicios(),intentos:leerIntentos(),notas:leerNotas()});
const cuentaDe=(n,uno,varios)=>n+" "+(n===1?uno:varios);
const cuentaCopia=c=>[cuentaDe(c.partidas,"partida","partidas"),cuentaDe(c.ejercicios,"ejercicio","ejercicios"),cuentaDe(c.intentos,"respuesta","respuestas")].concat(c.notas?[cuentaDe(c.notas,"nota del Taller","notas del Taller")]:[]).join(", ");
function panelCopia(){
  const m=loMio();
  dpanel("Copia de seguridad",`<p>Lo que guardas está solo en este dispositivo. Con una copia no lo pierdes y puedes llevarlo a otro.</p>
    <div class="item"><div>Guardar una copia<small>${cuentaCopia({partidas:m.partidas.length,ejercicios:m.ejercicios.length,intentos:m.intentos.length,notas:m.notas.length})}</small></div><button class="btn gold" id="cpGuardar">Guardar</button></div>
    <div class="item"><div>Abrir una copia<small>Se suma a lo que ya tienes. No borra nada.</small></div><button class="btn" id="cpAbrir">Abrir</button></div>
    <input type="file" id="cpArchivo" accept=".json,application/json" hidden><div id="cpErr" role="alert"></div>
    <div class="btnrow"><button class="btn" id="txVolver">Volver</button></div>`);
  $("#txVolver").onclick=()=>panelPartidas("partidas");
  $("#cpGuardar").onclick=guardarCopia;
  $("#cpAbrir").onclick=()=>$("#cpArchivo").click();
  $("#cpArchivo").onchange=e=>{const f=e.target.files[0];e.target.value="";
    if(f)f.text().then(abrirCopia,()=>{$("#cpErr").textContent="No se pudo leer el archivo.";});};
}
/* En el telefono, el menu de compartir (Archivos, correo...): una app instalada
   en iPhone no siempre descarga. Donde no lo haya, descarga normal. */
function guardarCopia(){
  const nombre="domino-copia-"+ahoraISO().slice(0,10)+".json";
  const f=new File([Copia.crear(Object.assign({fecha:ahoraISO()},loMio()))],nombre,{type:"application/json"});
  const baja=()=>{const a=document.createElement("a"),u=URL.createObjectURL(f);a.href=u;a.download=nombre;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);toast("Copia descargada: "+nombre);};
  let comparte=false;
  try{comparte=matchMedia("(pointer:coarse)").matches&&!!navigator.canShare&&navigator.canShare({files:[f]});}catch(e){}
  if(comparte)navigator.share({files:[f]}).catch(e=>{if(e.name!=="AbortError")baja();});
  else baja();
}
function abrirCopia(txt){
  const l=Copia.leer(txt);
  if(l.error){const c=$("#cpErr");if(c)c.textContent=l.error;return;}
  const antes=loMio(),r=Copia.juntar(antes,l.copia);
  const escribe=x=>guardarBiblioteca(x.partidas)&&guardarEjercicios(x.ejercicios)&&guardarIntentos(x.intentos)&&guardarNotas(x.notas);
  if(!escribe(r)){escribe(antes);toast("No cabe en este dispositivo. No se cambió nada");return;}
  const n=r.nuevos.partidas+r.nuevos.ejercicios+r.nuevos.intentos+r.nuevos.notas;
  panelPartidas("partidas");
  toast((n?"Se agregó: "+cuentaCopia(r.nuevos):"Ya tenías todo lo de esa copia")+(l.malos?`. ${l.malos} con errores, fuera`:""),
    n?[["Deshacer",()=>{escribe(antes);if($("#gameSaves"))panelPartidas("partidas");}]]:undefined);
}

/* ---- datos de la partida abierta: titulo y etiquetas ---- */
function panelDatosPartida(){
  const a=juego.partida;
  dpanel("Etiquetas y notas",`
    <label class="fld">Título</label>
    <input id="pTitulo" class="txtcampo" value="${(a.titulo||"").replace(/"/g,"&quot;")}">
    ${campoAutor("pAutor",a.autor)}
    <p class="muted">La app ya sabe, de tu mano: ${deducidoTexto(a)}.</p>
    <label class="fld">Etiquetas (separadas por comas)</label>
    <input id="pEtiq" class="txtcampo" value="${(a.etiquetas||[]).join(", ").replace(/"/g,"&quot;")}">
    <label class="fld">Notas</label>
    <textarea id="pNotas" class="txtpartida" style="height:70px">${(a.notas||"").replace(/</g,"&lt;")}</textarea>
    ${editorClasificacion(a.clasificacion,"pc","Clasificación de la partida entera")}
    <div class="btnrow grow" style="margin-top:8px">
      <button class="btn gold" id="pOk">Guardar datos</button><button class="btn" id="txVolver">Volver</button>
    </div>`);
  $("#txVolver").onclick=()=>panelPartidas("guardar");
  $("#pOk").onclick=()=>{
    a.titulo=$("#pTitulo").value.trim();
    a.etiquetas=$("#pEtiq").value.split(",").map(x=>x.trim()).filter(Boolean);
    a.notas=$("#pNotas").value;a.autor=$("#pAutor").value.trim();recuerdaNombre(a.autor);
    const c=leerEditorClasificacion("pc");if(c)a.clasificacion=c;else delete a.clasificacion;
    if(enBiblioteca(a.id)){if(escribePartida(a))toast("Datos guardados");}
    else toast("Anotado. Se guarda con la partida");
    panelPartidas("guardar");
  };
}
/* ---- historial navegable y anotable ---- */
const ICONO={correcta:"✓",dudosa:"?",error:"✗"};
function panelHistorial(){
  const p=juego.partida;
  const filas=p.jugadas.map(j=>{
    const marca=j.veredicto?`<b class="vd v-${j.veredicto}">${ICONO[j.veredicto]}</b>`:"";
    const com=j.comentario?`<span title="${j.comentario.replace(/"/g,"'")}">💬</span>`:"";
    const txt=j.pase?"pasa":`${j.ficha}${j.lado?" "+(j.lado==="I"?"izq":"der"):""}${j.pensada?" · "+marcaDe(j)+(j.sistema?`<span class="muted"> (${SIS_CORTO[j.sistema]})</span>`:""):""}`;
    return `<button class="histrow${juego.n===j.n?" aqui":""}" data-jug="${j.n}">
      <span>${j.n}. <b>${ROLE[SEAT_DE(j.jugador)]}</b> ${txt}</span><span>${marca} ${com}</span></button>`;
  }).join("");
  dpanel("Historial",`
    <div class="muted" style="margin-bottom:4px">Toca una jugada para ir a ella y anotarla.</div>
    <div class="probpanel">${filas||'<div class="muted">Sin jugadas.</div>'}</div>
    <div class="btnrow grow" style="margin-top:8px">
      <button class="btn ghost" id="verResumen">Resumen</button></div>`);
  document.querySelectorAll("#dpanel [data-jug]").forEach(el=>el.onclick=()=>{
    irAJugada(+el.dataset.jug); panelJugada(+el.dataset.jug);
  });
  $("#verResumen").onclick=panelResumen;
}

/* ficha de anotacion de una jugada */
function panelJugada(n){
  const p=juego.partida, j=p.jugadas[n-1];
  if(!j){clearPanel();return;}
  const seat=SEAT_DE(j.jugador);
  // que habria sugerido el propio jugador, con lo que el sabia
  let sug=null, est=null;
  try{ est=estadoPara(p,n-1,j.jugador); if(est) sug=sugerirJugada(est); }catch(e){}
  // y la IA con informacion completa, solo si se conocen las cuatro manos
  let ia=null;
  const completas=["S","E","N","O"].every(L=>Array.isArray(p.manos[L]));
  if(completas&&!j.pase){
    try{
      const pos=posicionEn(p,n-1);
      const manos=["S","E","N","O"].map(L=>new Set(pos.manos[L]));
      const mv=aiBestMovesDeep(manos,pos.ends,seat,pos.passes);
      if(mv.length)ia={k:mv[0].k,side:mv[0].side};
    }catch(e){}
  }
  const jugado=j.pase?null:j.ficha;
  const difiere=sug&&jugado&&sug.recomendada.ficha!==jugado;
  const bot=(v,txt)=>`<button class="btn ${j.veredicto===v?"gold":"ghost"}" data-vd="${v===null?"":v}">${txt}</button>`;
  /* El sistema de la jugada solo existe para un combinado: es con cual estaba
     jugando en ese momento. En analisis se puede corregir; en una partida
     compartida solo se mira. */
  const cfgJ=configJugador((p.jugadores||{})[j.jugador]);
  /* Lo deducible se SUGIERE, no se impone: si la jugada aun no esta
     clasificada se parte del momento por el numero de jugada y del sistema
     del propio jugador, y se puede cambiar todo. */
  const clasJugada=j.clasificacion||clasSugerida(p,n);
  const esComb=cfgJ.sistema==="combinado"&&!j.pase;
  const sisJ=esComb?(j.sistema||null):null;
  const botSis=(v,txt)=>`<button class="btn ${sisJ===v?"gold":"ghost"}" data-sis="${v}">${txt}</button>`;
  const bloqueSis=!esComb?"":`<div class="probpanel" style="margin-top:8px">
      <div class="muted" style="margin-bottom:4px">Sistema de esta jugada (${ROLE[seat]} juega combinado):</div>
      ${juego.soloLectura
        ? `<div class="row"><span>combinado${sisJ?` → <b>${NOMBRE_SIS[sisJ]}</b>`:""}</span><span class="muted">${sisJ?"anotado":"sin anotar con cuál"}</span></div>`
        : `<div class="btnrow grow">${botSis("clasico","Clásico")}${botSis("moderno","Moderno")}</div>`}
    </div>`;
  dpanel(`Jugada ${n} · ${ROLE[seat]}`,`
    <div class="center" style="margin-bottom:6px">${j.pase?'<span class="muted">pasa</span>'
      :tileHTML(kt(j.ficha)[0],kt(j.ficha)[1],"md")+`<div class="muted">${j.lado==="I"?"por la izquierda":j.lado==="D"?"por la derecha":"salida"}${j.pensada?" · "+marcaDe(j):""}</div>`}</div>
    <div class="probpanel">
      ${juego.soloLectura
        ? `<div class="row"><span class="muted">Veredicto</span><span>${j.veredicto?ICONO[j.veredicto]+" "+j.veredicto:"sin veredicto"}</span></div>`+
          (j.comentario?`<div class="muted" style="margin-top:4px">“${j.comentario.replace(/</g,"&lt;")}”</div>`:"")
        : `<div class="muted" style="margin-bottom:4px">Veredicto (lo pones tú):</div>
      <div class="btnrow grow">${bot("correcta","✓ correcta")}${bot("dudosa","? dudosa")}${bot("error","✗ error")}</div>
      <div class="btnrow grow" style="margin-top:6px">${bot(null,"sin veredicto")}</div>
      <label class="fld">Comentario</label>
      <textarea id="jComent" class="txtpartida" style="min-height:60px">${(j.comentario||"").replace(/</g,"&lt;")}</textarea>`}
    </div>
    ${bloqueSis}
    <div class="probpanel" style="margin-top:8px">
      ${juego.soloLectura
        ? (()=>{const r=resumenClasificacion(j.clasificacion);
                return `<div class="muted">Clasificación</div>`+
                  `<div>${r.ejes||"sin clasificar"}${r.temas?" · "+r.temas:""}</div>`;})()
        : editorClasificacion(clasJugada,"jc","Clasificación de esta jugada (se sugiere lo deducible; cámbialo)")}
    </div>
    <div class="probpanel" style="margin-top:8px">
      <div class="muted" style="margin-bottom:4px">Sugerir aquí (solo con lo que se sabía desde ese asiento):</div>
      ${!est?'<div class="muted">No se conoce su mano.</div>'
        :!sug?'<div class="muted">Sin jugada posible.</div>'
        :`<div class="row"><span><b>${sug.recomendada.ficha}</b> ${sug.recomendada.punta==="I"?"izq":sug.recomendada.punta==="D"?"der":"salida"}</span><span class="muted">${sug.confianza}</span></div>`+
          sug.razones.map(r=>`<div class="muted">· ${r.texto} <i>${r.principio}</i></div>`).join("")}
      ${difiere?`<div class="difiere">Sugerir habría jugado <b>${sug.recomendada.ficha}</b> por la ${sug.recomendada.punta==="I"?"izquierda":"derecha"} · se jugó ${jugado}</div>`:""}
    </div>
    ${ia?`<div class="probpanel" style="margin-top:8px">
      <div class="muted">IA aquí (ve las cuatro manos):</div>
      <div><b>${ia.k}</b> <span class="muted">${ia.side==="I"?"izq":ia.side==="D"?"der":"salida"}</span>${ia.k===jugado?' <span class="muted">— coincide</span>':""}</div>
    </div>`:(completas?"":`<div class="muted" style="margin-top:6px">IA aquí no disponible: no se conocen las cuatro manos.</div>`)}
    <div class="btnrow grow" style="margin-top:8px">
      ${juego.soloLectura?"":'<button class="btn gold" id="jGuardar">Guardar anotación</button>'}
      <button class="btn ghost" id="jVolver">Volver al historial</button>
    </div>
    <div class="btnrow grow" style="margin-top:6px">
      <button class="btn blue" id="jProbar">Probar desde aquí</button>
      ${j.pase?"":'<button class="btn ghost" id="jEjercicio">Convertir en ejercicio</button>'}
    </div>`);
  // nada de lo que se escribe aqui se pierde al cerrar con ESC
  const alMomento=()=>{if(enBiblioteca(p.id))escribePartida(p);};
  const cj=$("#jComent"); if(cj) cj.oninput=()=>{j.comentario=cj.value;alMomento();};
  document.querySelectorAll("#dpanel [data-vd]").forEach(b=>b.onclick=()=>{
    j.veredicto=b.dataset.vd||null; alMomento(); panelJugada(n);
  });
  document.querySelectorAll("#dpanel [data-sis]").forEach(b=>b.onclick=()=>{
    j.sistema=b.dataset.sis; alMomento(); Mesa.pinta(); panelJugada(n);
  });
  const gb=$("#jGuardar"); if(gb) gb.onclick=()=>{
    j.comentario=$("#jComent").value;
    const c=leerEditorClasificacion("jc"); if(c)j.clasificacion=c; else delete j.clasificacion;
    guardarAnotacion(); panelHistorial();
  };
  const eb=$("#jEjercicio"); if(eb) eb.onclick=()=>{
    if($("#jComent")) j.comentario=$("#jComent").value;
    const c=leerEditorClasificacion("jc"); if(c)j.clasificacion=c;
    const ej=crearEjercicio(juego.partida,n,{clasificacion:c,explicacion:j.comentario||""});
    if(ej){clearPanel();toast("Ejercicio guardado",[["Resolver",()=>Mesa.ejercicio(ej.id)]]);}
  };
  $("#jVolver").onclick=()=>{ if($("#jComent")) j.comentario=$("#jComent").value; panelHistorial(); };
  $("#jProbar").onclick=()=>probarDesdeAqui(n);
}

/* Las anotaciones se guardan solas si la partida ya esta en la biblioteca. */
function guardarAnotacion(){
  if(!enBiblioteca(juego.partida.id)){toast("Anotado. Se guarda con la partida");return;}
  if(escribePartida(juego.partida))toast("Anotación guardada");
}

/* ---- probar desde aqui: una copia hasta esa jugada, que se guarda si quieres ---- */
function probarDesdeAqui(n){
  ponerJuego(truncar(juego.partida,n,{id:nuevoId(),fecha:ahoraISO()}));
  Mesa.quieta();clearPanel();
  toast("Sigues desde la jugada "+n+". La otra partida no cambia.");
}

/* ---- resumen del analisis ---- */
function panelResumen(){
  const p=juego.partida;
  const cuenta={}; ["S","E","N","O"].forEach(L=>cuenta[L]={correcta:0,dudosa:0,error:0,total:0});
  const difs=[];
  p.jugadas.forEach(j=>{
    cuenta[j.jugador].total++;
    if(j.veredicto)cuenta[j.jugador][j.veredicto]++;
    if(j.pase)return;
    let s=null; try{const e=estadoPara(p,j.n-1,j.jugador); if(e)s=sugerirJugada(e);}catch(x){}
    if(s&&s.recomendada.ficha!==j.ficha)
      difs.push({n:j.n,jugador:j.jugador,jugado:j.ficha,sugerido:s.recomendada.ficha,
                 punta:s.recomendada.punta,veredicto:j.veredicto||null});
  });
  const filas=["S","E","N","O"].map(L=>`<div class="row"><span><b>${ROLE[SEAT_DE(L)]}</b> <span class="muted">(${cuenta[L].total})</span></span>
    <span><b class="v-correcta">✓ ${cuenta[L].correcta}</b> · <b class="v-dudosa">? ${cuenta[L].dudosa}</b> · <b class="v-error">✗ ${cuenta[L].error}</b></span></div>`).join("");
  const listaDif=difs.length?difs.map(d=>`<button class="histrow" data-jug="${d.n}"><span>${d.n}. <b>${ROLE[SEAT_DE(d.jugador)]}</b> jugó ${d.jugado}</span><span class="muted">Sugerir: ${d.sugerido} ${d.punta==="I"?"izq":"der"}</span></button>`).join("")
    :`<div class="muted">Ninguna: coincide en todas (o no se conocen las manos).</div>`;
  dpanel("Resumen del análisis",`
    <div class="probpanel"><div class="muted" style="margin-bottom:4px">Veredictos por jugador:</div>${filas}</div>
    <div class="probpanel" style="margin-top:8px">
      <div class="muted" style="margin-bottom:4px">Difieren de Sugerir (${difs.length}):</div>${listaDif}</div>
    <div class="btnrow grow" style="margin-top:8px">
      <button class="btn blue" id="expPos">Exportar posiciones</button>
      <button class="btn ghost" id="resVolver">Volver al historial</button></div>
    `);
  document.querySelectorAll("#dpanel [data-jug]").forEach(el=>el.onclick=()=>{
    irAJugada(+el.dataset.jug); panelJugada(+el.dataset.jug);});
  $("#resVolver").onclick=panelHistorial;
  $("#expPos").onclick=()=>exportarPosiciones(p);
}

/* semilla del corpus de calibracion */
function exportarPosiciones(p){
  const out=[];
  p.jugadas.forEach(j=>{
    if(!j.veredicto&&!j.comentario)return;          // solo las anotadas
    let estado=null,sug=null;
    try{ estado=estadoPara(p,j.n-1,j.jugador); if(estado)sug=sugerirJugada(estado); }catch(e){}
    out.push({
      partida:p.id||null, titulo:p.titulo||"", n:j.n, jugador:j.jugador,
      estado:estado,
      jugado:j.pase?{pase:true}:{ficha:j.ficha,lado:j.lado,pensada:j.pensada||null,larga:!!j.larga},
      sugerido:sug?{ficha:sug.recomendada.ficha,punta:sug.recomendada.punta,
                    confianza:sug.confianza,razones:sug.razones}:null,
      veredicto:j.veredicto||null, comentario:j.comentario||"",
    });
  });
  const txt=JSON.stringify(out,null,2);
  alPortapapeles(txt);
  dpanel(`Posiciones anotadas (${out.length})`,`
    <div class="muted" style="margin-bottom:6px">JSON con el estado legítimo de cada jugada anotada, lo jugado, lo sugerido y tu veredicto.</div>
    <textarea id="txtPartida" class="txtpartida" readonly>${txt.replace(/</g,"&lt;")}</textarea>
    <div class="btnrow grow" style="margin-top:8px">
      <button class="btn ghost" id="expVolver">Volver al resumen</button></div>`);
  const ta=$("#txtPartida"); if(ta){ta.focus();ta.select();}
  $("#expVolver").onclick=panelResumen;
}

/* ---- compartir por enlace y abrir una partida compartida ----
   Todo el acceso a "la nube" pasa por nube.js. Hoy el enlace lleva la partida
   dentro del fragmento; manana sera el backend y esta parte no cambia. */

function kb(n){return (n/1024).toFixed(1).replace(".",",")+" KB";}

async function panelEnlace(){
  const p=juego.partida;
  dpanel("Enlace de la partida",`<p>Preparando el enlace…</p>`);
  let r;
  try{ r=await publicar(p); }catch(e){ toast("No pude generar el enlace"); clearPanel(); return; }
  if(r.ok){ mostrarEnlace(r); return; }
  // demasiado largo: nunca devolvemos en silencio una URL que el navegador corte
  const sinCom=await publicar(p,{sinComentarios:true});
  dpanel("El enlace no cabe",`
    <div class="muted">Ocupa ${r.tamano} caracteres y el límite seguro son ${r.limite}.
      Algunos navegadores lo cortarían sin avisar, así que no te lo doy tal cual.</div>
    <div class="btnrow grow" style="margin-top:10px">
      <button class="btn gold" id="enSinCom">Sin comentarios de jugada (${sinCom.tamano} car.)</button>
    </div>
    <div class="btnrow grow" style="margin-top:6px">
      <button class="btn blue" id="enTexto">Compartir el texto en su lugar</button>
      <button class="btn ghost" onclick="clearPanel()">Cancelar</button>
    </div>`);
  $("#enSinCom").onclick=()=>{
    if(!sinCom.ok){toast("Sigue sin caber: comparte el texto");return;}
    mostrarEnlace(sinCom,"Sin los comentarios de jugada.");
  };
  $("#enTexto").onclick=()=>panelTexto("Texto de la partida",aTexto(p));
}

function mostrarEnlace(r,nota){
  const copiado=alPortapapeles(r.url);
  dpanel("Enlace de la partida",`
    <div class="muted" style="margin-bottom:6px">
      ${copiado?"Copiado al portapapeles. ":""}Si no se copió, selecciona y copia a mano:</div>
    <textarea id="txtPartida" class="txtpartida" style="min-height:110px" readonly>${r.url}</textarea>
    <div class="row" style="margin-top:6px"><span class="muted">Tamaño</span>
      <span>${kb(r.tamano)} de ${kb(r.limite)}</span></div>
    ${nota?`<div class="muted">${nota}</div>`:""}
    <div class="muted" style="margin-top:6px">La partida viaja dentro del enlace, en la parte que el navegador no manda a ningún servidor.</div>
  `);
  const ta=$("#txtPartida"); if(ta){ta.focus();ta.select();}
}

/* ---- abrir una partida compartida (solo lectura) ---- */
async function abrirDesdeEnlace(){
  const h=location.hash||"";
  if(h.indexOf("p=")<0)return false;
  let p;
  try{ p=await abrir(h); }
  catch(e){
    dpanel("No pude abrir el enlace",`
      <div class="muted">${(e.message||"Enlace no válido").replace(/</g,"&lt;")}</div>
      <div class="muted" style="margin-top:6px">Puede haberse cortado al copiarlo. Pide que te lo manden otra vez, o usa «Pegar una partida» con el texto de la partida.</div>
      <button class="btn ghost" style="width:100%;margin-top:8px" onclick="clearPanel()">Seguir a la mesa</button>
    `);
    return false;                       // la app arranca normal igualmente
  }
  compartidaAbrir(p);
  return true;
}

function compartidaAbrir(p){
  abrirPartida(p);
  if(juego.partida.id!==p.id&&p.id)return;      // no era valida: ya se aviso
  juego.soloLectura=true;
  panelCompartida();
}

function panelCompartida(){
  const p=juego.partida;
  let f=""; try{f=p.fecha?new Date(p.fecha).toLocaleString():"";}catch(e){f=p.fecha||"";}
  dpanel("Partida compartida",`
    <div class="center" style="margin:6px 0 2px"><b>${(p.titulo||"(sin título)").replace(/</g,"&lt;")}</b></div>
    <div class="muted center">${p.autor?htmlSeguro(p.autor)+" · ":""}${f}${p.etiquetas&&p.etiquetas.length?" · "+p.etiquetas.join(", "):""}</div>
    <div class="muted center" style="margin-top:4px">${cuantas(p.jugadas.length)} · ${p.modo||"simulador"}</div>
    ${p.notas?`<div class="probpanel" style="margin-top:8px"><div class="muted">${p.notas.replace(/</g,"&lt;")}</div></div>`:""}
    <div class="muted" style="margin-top:8px">Puedes recorrerla y pedir la sugerencia en cada jugada. Para anotarla, guárdala. Si juegas sobre ella se abre una variante tuya; la original no cambia.</div>
    <div class="btnrow grow" style="margin-top:10px">
      <button class="btn gold" id="cGuardar">Guardar en mi biblioteca</button>
    </div>
    <div class="btnrow grow" style="margin-top:6px">
      <button class="btn ghost" onclick="clearPanel()">Ver la partida</button>
    </div>`);
  $("#cGuardar").onclick=()=>guardarCompartida();
}

/* Copia la partida compartida a la biblioteca conservando id, autor y
   anotaciones. Si ese id ya esta, pregunta antes de pisar nada. */
function guardarCompartida(titulo){
  const p=JSON.parse(JSON.stringify(juego.partida));
  if(titulo)p.titulo=titulo;
  const lista=leerBiblioteca();
  const i=lista.findIndex(x=>x.id===p.id);
  const meter=(id)=>{
    p.id=id;
    p.fecha=p.fecha||ahoraISO();
    if(!escribePartida(p))return;
    juego.partida=p;juego.soloLectura=false;       // ya es tuya: puedes anotarla
    clearPanel();
    toast("Guardada en tu biblioteca");
  };
  if(i<0){meter(p.id||nuevoId());return;}
  dpanel("Ya tienes esa partida",`
    <div class="muted">"${(lista[i].titulo||"").replace(/</g,"&lt;")}" ya está en tu biblioteca con el mismo identificador.</div>
    <div class="btnrow grow" style="margin-top:10px">
      <button class="btn red" id="gRempl">Reemplazar</button>
      <button class="btn gold" id="gDupl">Duplicar</button>
    </div>
    <div class="btnrow grow" style="margin-top:6px"><button class="btn ghost" onclick="clearPanel()">Cancelar</button></div>
  `);
  $("#gRempl").onclick=()=>meter(p.id);
  $("#gDupl").onclick=()=>{p.titulo=(p.titulo||"")+" (copia)";meter(nuevoId());};
}
/* ================= CLASIFICACION, EJERCICIOS, FILTROS E IMPRESION =========
   Los cuatro ejes salen de clasificacion.js y SOLO de ahi: este fichero no
   escribe ni un tema a mano. Anadir uno es tocar aquella lista. */

const CLAVE_EJERCICIOS = "ejercicios_v1";
function leerEjercicios(){
  let l=[]; try{ l=JSON.parse(localStorage.getItem(CLAVE_EJERCICIOS)||"[]"); }catch(e){ l=[]; }
  return Array.isArray(l)?l:[];
}
function guardarEjercicios(l){
  try{ localStorage.setItem(CLAVE_EJERCICIOS, JSON.stringify(l)); return true; }
  catch(e){ toast("No se pudo guardar: memoria llena"); return false; }
}

/* Los tuyos y los del Taller (taller.js), que vienen con la app: esos no se
   guardan ni se borran. */
const quienResuelve=ej=>ej.taller?ej.taller.jugador:NOMBRE_ASIENTO[ej.jugador];
/* Lo que anotas sobre uno del Taller se guarda aparte y se pone encima. */
const CLAVE_NOTAS="taller_notas_v1";
function leerNotas(){let l=[];try{l=JSON.parse(localStorage.getItem(CLAVE_NOTAS)||"[]");}catch(e){l=[];}return Array.isArray(l)?l:[];}
function guardarNotas(l){try{localStorage.setItem(CLAVE_NOTAS,JSON.stringify(l));return true;}catch(e){toast("No se pudo guardar: memoria llena");return false;}}
const delTaller=()=>{const n=new Map(leerNotas().map(x=>[x.id,x]));return EJERCICIOS_TALLER.map(e=>{const x=n.get(e.id);
  return x?Object.assign({},e,{clasificacion:x.clasificacion,descartadas:x.descartadas,explicacion:x.explicacion}):e;});};
const todosEjercicios=()=>delTaller().concat(leerEjercicios());
/* ¿La app jugaria lo mismo? Sirve para ver donde le falta aprender. */
const appJuega=new Map();
function conApp(l){
  return l.map(e=>{
    if(!appJuega.has(e.id)){
      let v=null;
      try{const ia=Intentos.opcionesIA(e),pos=posicionEjercicio(e),k=x=>Intentos.clave(x.ficha,pos.ends?pos.ends[x.lado==="I"?0:1]:null);
        if(ia)v=[e.solucion].concat(e.solucion.tambien||[]).map(k).indexOf(ia.recomendada)>=0?"si":"no";}catch(x){}
      appJuega.set(e.id,v);
    }
    return Object.assign({},e,{app:appJuega.get(e.id)});
  });
}
/* Quien pone los ejercicios: se escribe una vez y se recuerda. */
const CLAVE_NOMBRE="nombre_autor_v1";
const miNombre=()=>{try{return localStorage.getItem(CLAVE_NOMBRE)||"";}catch(e){return "";}};
const recuerdaNombre=n=>{if(n)try{localStorage.setItem(CLAVE_NOMBRE,n);}catch(e){}};
const campoAutor=(id,v)=>`<label class="fld">Quién lo puso</label><input id="${id}" class="txtcampo" maxlength="60" value="${htmlSeguro(v||miNombre()).replace(/"/g,"&quot;")}" placeholder="Tu nombre">`;

/* ---------- editor de clasificacion, reutilizable ----------
   pref distingue varios editores en el mismo panel. Los temas son casillas
   porque son varios; el resto, desplegables porque son uno. */
function editorClasificacion(c, pref, titulo){
  const n = normalizarClas(c);
  const sel=(eje,campo,valor,vacio)=>
    `<select class="txtcampo clasel" id="${pref}-${campo}" style="padding:4px 6px">`+
    `<option value="">${vacio}</option>`+
    EJES[eje].map(x=>`<option value="${x.id}"${valor===x.id?" selected":""}>${x.nombre}${x.ayuda?" — "+x.ayuda:""}</option>`).join("")+
    `</select>`;
  const temas = TEMAS.map(t=>
    `<label class="chip${n.temas.indexOf(t.id)>=0?" on":""}">`+
    `<input type="checkbox" data-tema="${pref}" value="${t.id}"${n.temas.indexOf(t.id)>=0?" checked":""}>`+
    `${t.nombre}</label>`).join("");
  return `<div class="clasbloque">
    ${titulo?`<div class="muted" style="margin-bottom:4px">${titulo}</div>`:""}
    <label class="fld">Por qué se juega así (temas)</label><div class="chips">${temas}</div>
    ${pref==="pc"?"":`<details${n.informa.length?" open":""}><summary>Qué informa al compañero</summary>${DICE.map(d=>
      `<div class="fila-dice"><span>${d.nombre}</span><span class="chips">${[0,1,2,3,4,5,6].map(v=>{const id=d.id+"-"+v,on=n.informa.indexOf(id)>=0;
        return `<label class="chip${on?" on":""}"><input type="checkbox" data-informa="${pref}" value="${id}"${on?" checked":""} aria-label="${d.nombre} ${v}">${v}</label>`;}).join("")}</span></div>`).join("")}</details>`}
    <details><summary>Momento, sistema, dificultad y origen</summary>
    <label class="fld">Momento</label>${sel("momento","momento",n.momento,"(sin indicar)")}
    <label class="fld">Sistema implicado</label>${sel("sistema","sistema",n.sistema,"(sin indicar)")}
    <label class="fld">Dificultad</label>${sel("dificultad","dificultad",n.dificultad,"(sin indicar)")}
    <label class="fld">Origen</label>${sel("origen","origen",n.origen,"(sin indicar)")}
    </details>
  </div>`;
}
function leerEditorClasificacion(pref){
  const v=campo=>{const e=$("#"+pref+"-"+campo);return e?e.value||null:null;};
  const temas=[...document.querySelectorAll(`[data-tema="${pref}"]:checked`)].map(x=>x.value);
  return paraGuardar({momento:v("momento"),sistema:v("sistema"),
                      dificultad:v("dificultad"),origen:v("origen"),temas:temas,
                      informa:[...document.querySelectorAll(`[data-informa="${pref}"]:checked`)].map(x=>x.value)});
}
// la casilla se pinta sola al marcarla
document.addEventListener("change",ev=>{
  const b=ev.target.closest("[data-tema]");
  if(b&&b.parentElement)b.parentElement.classList.toggle("on",b.checked);
});

/* ---------- etiquetas legibles de una clasificacion ---------- */
function resumenClasificacion(c){
  const n=normalizarClas(c), p=[];
  if(n.momento)p.push(nombreDe("momento",n.momento));
  if(n.dificultad)p.push(nombreDe("dificultad",n.dificultad));
  if(n.sistema)p.push(nombreDe("sistema",n.sistema));
  const t=nombresTemas(n.temas);
  return {ejes:p.join(" · "), temas:t.join(", ")};
}

/* ---------- panel de filtros, comun a partidas y ejercicios ----------
   En movil es un panel que se abre y se cierra: una barra fija empujaria la
   lista fuera de la pantalla, que es justo lo que no queremos. */
let filtrosAbiertos=false;
function barraFiltros(lista, filtros, alCambiar){
  const total=lista.length, quedan=filtrar(lista,filtros).length;
  const activos=hayFiltro(filtros);
  return `<div class="filtrobarra">
      <button class="btn ${activos?"gold":"ghost"}" id="fAbrir">⚙ Filtros${activos?" · activos":""}</button>
      <span class="muted">${quedan} de ${total}</span>
      ${activos?'<button class="btn ghost" id="fLimpiar">Quitar</button>':""}
    </div>
    ${filtrosAbiertos?panelDeFiltros(lista,filtros):""}`;
}
const EJES_FILTRO=[["posicion","Posición"],["piedra","Piedra que juega"],["salida","Salida"],["calidad","Mano, por calidad"],["cantidad","Mano, por puntos"],
  ["momento","Momento"],["informa","Qué informa"],["sistema","Sistema"],["dificultad","Dificultad"],["origen","Origen"],["app","La app"]];
/* Lo que la app calcula sola, en una linea. */
function deducidoTexto(item){
  const d=deducir(item),v=k=>d[k].map(x=>nombreDe(k,x)).join(" y ");
  return [d.posicion.length&&"Posición "+v("posicion"),d.piedra.length&&v("piedra").toLowerCase()+" piedra",d.salida.length&&"salida: "+v("salida").toLowerCase(),
    d.calidad.length&&"mano "+v("calidad").toLowerCase(),d.cantidad.length&&v("cantidad").toLowerCase()].filter(Boolean).join(" · ");
}
function panelDeFiltros(lista, filtros){
  const c=(eje)=>cuenta(lista,filtros,eje);
  const uno=(eje,campo)=>{
    const n=c(eje);
    // un eje que aqui no dice nada no se enseña
    if(!filtros[campo]&&!Object.keys(n).some(k=>n[k]))return "";
    return `<label class="filcampo"><span>${EJES_FILTRO.find(x=>x[0]===campo)[1]}</span>`+
      `<select class="txtcampo filsel" data-filtro="${campo}" style="padding:4px 6px">`+
      `<option value="">(todos)</option>`+
      EJES[eje].map(x=>`<option value="${x.id}"${filtros[campo]===x.id?" selected":""}>${x.nombre} (${n[x.id]})</option>`).join("")+
      `</select></label>`;
  };
  const autores=[...new Set(lista.map(quienLoPuso).filter(Boolean))].sort(),esc=t=>htmlSeguro(t).replace(/"/g,"&quot;");
  const autor=!autores.length?"":`<label class="filcampo"><span>Quién lo puso</span><select class="txtcampo filsel" data-filtro="autor" style="padding:4px 6px"><option value="">(todos)</option>${
    autores.map(a=>`<option value="${esc(a)}"${filtros.autor===a?" selected":""}>${esc(a)} (${filtrar(lista,Object.assign({},filtros,{autor:a})).length})</option>`).join("")}</select></label>`;
  const nT=c("tema");
  const temas=TEMAS.map(t=>{
    const on=(filtros.temas||[]).indexOf(t.id)>=0;
    const n=on?filtrar(lista,filtros).length:nT[t.id];
    return `<label class="chip${on?" on":""}${!on&&!n?" cero":""}">`+
      `<input type="checkbox" data-filtrotema value="${t.id}"${on?" checked":""}>${t.nombre} <b>${n}</b></label>`;
  }).join("");
  return `<div class="filtropanel">
    <div class="filejes">${autor}${EJES_FILTRO.map(x=>uno(x[0],x[0])).join("")}</div>
    <label class="fld">Temas <span class="muted" style="font-weight:400">(pide todos los marcados)</span></label>
    <div class="chips">${temas}</div>
  </div>`;
}

/* ---------- ejercicios ---------- */
function crearEjercicio(partida, n, extra){
  const ej=desdeJugada(partida, n, extra||{});
  if(!ej){toast("Un pase no se puede convertir en ejercicio");return null;}
  ej.id="e-"+Math.random().toString(36).slice(2,10);
  ej.fecha=ahoraISO();ej.autor=miNombre();
  if(!ej.titulo)ej.titulo=(partida.titulo||"Partida")+" · jugada "+n;
  const v=validarEjercicio(ej);
  if(!v.ok){toast("No se pudo crear: "+v.errores[0]);return null;}
  const l=leerEjercicios(); l.push(ej); if(!guardarEjercicios(l))return null;
  return ej;
}

/* Diagrama de la mesa para la ficha y para la hoja impresa: la linea de
   fichas como estan puestas, de izquierda a derecha. No usa la geometria de la mesa,
   que necesita medir el DOM y no sirve para imprimir. */
function diagramaMesa(pos){
  const seq=Intentos.enOrdenDeMesa(pos.secuencia).map(s=>kt(s.ficha));
  if(!seq.length)return `<div class="muted">Mesa vacía</div>`;
  let linea; try{ linea=orientedLine(seq); }catch(e){ linea=seq.map(t=>({a:t[0],b:t[1]})); }
  return `<div class="diagrama">`+
    linea.map(x=>tileHTML(x.a,x.b,"sm"+(x.a===x.b?" vert":""))).join("")+`</div>`;
}
function manoHTML(fichas){
  return `<div class="diagrama">`+(fichas||[]).map(k=>tileK(k,"sm")).join("")+`</div>`;
}

/* Los marcados sirven para imprimir una hoja con ellos. */
const ejMarcados=new Set();
/* quien lo creo; vacio si no consta */
const loPuso=ej=>{const a=quienLoPuso(ej);return a?"Lo puso "+htmlSeguro(a):"";};
function htmlEjercicios(filtros){
  const todos=conApp(todosEjercicios()),lista=filtrar(todos,filtros);
  return `<p class="muted">Los del Taller vienen con la app. Para hacer uno tuyo, pon la mesa como quieras, también antes de la primera ficha, y entra en «Guardar».</p>`+barraFiltros(todos,filtros)+(lista.filter(e=>!e.taller).reverse().concat(lista.filter(e=>e.taller)).map(ej=>{
      const r=resumenClasificacion(ej.clasificacion);
      return `<div class="item"><input type="checkbox" data-ejsel value="${ej.id}"${ejMarcados.has(ej.id)?" checked":""} aria-label="Marcar para imprimir">
        <div>${htmlSeguro(ej.titulo||"(sin título)")}${loPuso(ej)?`<small>${loPuso(ej)}</small>`:""}<small>${[r.ejes,r.temas].filter(Boolean).join(" · ")||"sin clasificar"}</small></div>
        <button class="btn gold" data-ejres="${ej.id}">Resolver</button><button class="btn" data-ejver="${ej.id}">Solución</button>
        <button class="btn" data-ejclas="${ej.id}">Clasificar</button>${ej.taller?"":`<button class="btn" data-ejdel="${ej.id}">Borrar</button>`}</div>`;
    }).join("")||`<p>No hay ejercicios con esos filtros.</p>`)+
    (hayFiltro(filtros)?"":MANOS_TALLER.map((m,i)=>`<div class="item"><div>${m.titulo}<small>Las cuatro manos, para jugarla</small></div><button class="btn" data-tmano="${i}">Jugar</button></div>`).join(""))+
    (lista.length?`<div class="btnrow"><button class="btn" id="ejImprimir">Imprimir hoja</button><button class="btn" id="ejTodos">Marcar todos (${lista.length})</button></div>`:"");
}
function conectaEjercicios(filtros){
  const todos=conApp(todosEjercicios()),lista=filtrar(todos,filtros);
  const cada=(attr,f)=>document.querySelectorAll(`#dpanel [data-${attr}]`).forEach(b=>b.onclick=()=>f(b.dataset[attr]||b.value,b));
  conectarFiltros(todos,filtros,panelEjercicios);
  cada("ejsel",(id,b)=>{if(b.checked)ejMarcados.add(id);else ejMarcados.delete(id);});
  cada("ejres",id=>Mesa.ejercicio(id,lista.map(e=>e.id)));
  cada("ejver",id=>verEjercicio(id,filtros));
  cada("tmano",i=>{Mesa.nuevaMano(MANOS_TALLER[i].manos.map(m=>m.slice()),0);juego.partida.titulo=MANOS_TALLER[i].titulo;clearPanel();});
  cada("ejclas",id=>clasificarEjercicio(id,filtros));
  cada("ejdel",id=>{
    const ej=leerEjercicios().find(e=>e.id===id);
    guardarEjercicios(leerEjercicios().filter(e=>e.id!==id));ejMarcados.delete(id);panelEjercicios(filtros);
    toast("Ejercicio borrado",[["Deshacer",()=>{guardarEjercicios(leerEjercicios().concat([ej]));panelEjercicios(filtros);}]]);
  });
  const on=(id,f)=>{const b=$(id);if(b)b.onclick=f;};
  on("#ejTodos",()=>{lista.forEach(e=>ejMarcados.add(e.id));panelEjercicios(filtros);});
  on("#ejImprimir",()=>{const m=todos.filter(e=>ejMarcados.has(e.id));panelImprimir(m.length?m:lista);});
}
/* Los filtros se conectan igual en ejercicios y en la biblioteca. */
function conectarFiltros(lista, filtros, refresca){
  const f=$("#fAbrir"); if(f)f.onclick=()=>{filtrosAbiertos=!filtrosAbiertos;refresca(filtros);};
  const l=$("#fLimpiar"); if(l)l.onclick=()=>refresca({temas:[]});
  document.querySelectorAll("#dpanel .filsel").forEach(sel=>sel.onchange=()=>{
    const n=Object.assign({},filtros); n[sel.dataset.filtro]=sel.value||null; refresca(n);
  });
  document.querySelectorAll("#dpanel [data-filtrotema]").forEach(b=>b.onchange=()=>{
    const t=new Set(filtros.temas||[]);
    if(b.checked)t.add(b.value); else t.delete(b.value);
    refresca(Object.assign({},filtros,{temas:[...t]}));
  });
}
/* El porque, junto a la solucion: temas, lo que informa y por que no las otras. */
function porQueHTML(ej){
  const c=normalizarClas(ej.clasificacion),no=ej.descartadas||{},l=(t,x)=>x?`<div style="margin-top:4px"><b>${t}</b> ${x}</div>`:"";
  return l("Por qué:",nombresTemas(c.temas).join(", "))+l("Informa:",c.informa.map(nombreInforma).join("; "))+
    Object.keys(no).map(f=>l(f+", no:",htmlSeguro(no[f]))).join("");
}
function verEjercicio(id, filtros){
  const ej=todosEjercicios().find(e=>e.id===id);
  if(!ej)return;
  const pos=posicionEjercicio(ej), mano=manoDeEjercicio(ej);
  dpanel(ej.titulo||"Ejercicio",`${loPuso(ej)?`<p class="muted">${loPuso(ej)}</p>`:""}
    <div class="probpanel">${diagramaMesa(pos)}</div>
    <div class="muted" style="margin-top:6px">Mano de ${quienResuelve(ej)}:</div>
    ${manoHTML(mano)}
    <div style="font-size:.8rem;margin-top:6px">${enunciadoEjercicio(ej)}</div>
    <div class="probpanel" style="margin-top:8px">
      <div class="muted">Solución</div>
      <div style="font-weight:800">${solucionTextoEjercicio(ej)}</div>
      ${ej.explicacion?`<div class="muted" style="margin-top:4px">${ej.explicacion.replace(/</g,"&lt;")}</div>`:""}${porQueHTML(ej)}
    </div>
    <div class="btnrow grow" style="margin-top:8px">
      <button class="btn ghost" id="ejVolver">Volver a ejercicios</button></div>`);
  $("#ejVolver").onclick=()=>panelEjercicios(filtros);
}
/* ---------- resolver en dos tiempos ----------
   Se resuelve en la mesa (mesa.js): primero decide el alumno, sin ver nada de
   la IA. Puede pedir la recomendacion antes de responder, y queda anotado. Lo
   que se guarda y lo que se compara sale de intentos.js; aqui, el detalle de
   la comparacion, que se abre desde la mesa. */
const CLAVE_INTENTOS="intentos_v1", CLAVE_AUTOR="autor_local_v1";
function leerIntentos(){
  let l=[]; try{ l=JSON.parse(localStorage.getItem(CLAVE_INTENTOS)||"[]"); }catch(e){ l=[]; }
  return Array.isArray(l)?l:[];
}
function idNuevo(pref){
  try{ if(crypto.randomUUID)return pref+crypto.randomUUID(); }catch(e){}
  return pref+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,12);
}
/* Quien responde, sin cuenta: un id al azar de este dispositivo. No dice nada
   de la persona; sirve para no contar dos veces lo mismo cuando haya nube. */
function autorLocal(){
  let a=null; try{ a=localStorage.getItem(CLAVE_AUTOR); }catch(e){}
  if(!a){ a=idNuevo("a-"); try{ localStorage.setItem(CLAVE_AUTOR,a); }catch(e){} }
  return a;
}
function guardarIntento(i){
  return guardarIntentos(leerIntentos().concat([i]));
}
function guardarIntentos(l){
  try{ localStorage.setItem(CLAVE_INTENTOS,JSON.stringify(l)); return true; }
  catch(e){ toast("No se pudo guardar: memoria llena"); return false; }
}
const htmlSeguro=t=>String(t||"").replace(/&/g,"&amp;").replace(/</g,"&lt;");
const NOMBRE_LADO={I:"por la izquierda",D:"por la derecha"};
const marcaPensadas=l=>l.map(p=>`<b>${p.marca}</b>${p.sistema&&l.length>1?` en ${NOMBRE_SIS[p.sistema]}`:p.convencion?` por ${p.convencion}`:""}: ${p.texto}`).join(" · ");
function razonesHTML(o){
  const una=(r,signo)=>`<div class="razon">${signo} ${htmlSeguro(r.texto)}<span class="fuente">${r.fuente.texto}</span></div>`;
  return o.razones.map(r=>una(r,"+")).join("")+o.contras.map(r=>una(r,"−")).join("")
    ||`<div class="muted">Sin razones de peso.</div>`;
}
function opcionHTML(o,rotulo){
  return `<div class="opcionia">
    <div><b>${o.ficha}</b> ${o.lado?NOMBRE_LADO[o.lado]:"de salida"}${rotulo?` <span class="rotulo">${rotulo}</span>`:""}
      ${o.puntos===null?"":`<span class="muted" style="float:right">${o.puntos}</span>`}</div>
    ${razonesHTML(o)}
    ${o.pensadas.length?`<div class="razon">Pensada: ${marcaPensadas(o.pensadas)}</div>`:""}
  </div>`;
}
function cabeceraEjercicio(pos,yo,ej){
  const s=i=>NOMBRE_SIS[pos.sistemas[i].sistema];
  if(ej.taller)return `<p class="muted">La lámina no dice con qué sistema juega cada uno.</p>`;
  return `<p class="muted">Tu sistema: ${s(yo)} · el de tu compañero: ${s((yo+2)%4)} · convenio de salida: ${TXT_SALIDA[pos.convenio]}</p>`;
}
function compararEjercicio(ej,intento,ia){
  const pos=posicionEjercicio(ej), mia=intento.clave;
  const ops=ia?ia.opciones:[], puesto=ops.findIndex(o=>o.clave===mia);
  const veredicto=!mia?"Dijiste «No sé, muéstrame». Esto es lo que mira la IA."
    :puesto===0?"Es la que recomienda la IA."
    :puesto>0?(ops[puesto].puntos===null?"La IA recomienda otra; la tuya también la contempla."
      :`La IA recomienda otra; la tuya queda ${puesto+1}ª de ${ops.length}.`)
    :"La IA recomienda otra y no valora la tuya.";
  // la recomendada, la tuya y las que siguen; el resto, plegado
  const primeras=ops.filter((o,i)=>i<3||i===puesto), resto=ops.filter((o,i)=>i>=3&&i!==puesto);
  const rot=o=>[o===ops[0]?"recomendada":"",o.clave===mia?"tu respuesta":""].filter(Boolean).join(" · ");
  // lo anotado como error o dudoso no se presenta como solucion
  const vd=((ej.partida.jugadas||[])[ej.n-1]||{}).veredicto;
  const rotSol=vd==="error"||vd==="dudosa"?`Lo que se jugó (anotado como ${vd})`:"Solución del ejercicio";
  let vista=null;
  if("SENO".split("").every(L=>Array.isArray(ej.partida.manos[L]))){
    try{ const m=aiBestMovesDeep("SENO".split("").map(L=>new Set(pos.manos[L])),pos.ends,"SENO".indexOf(ej.jugador),pos.passes)[0];
      if(m)vista=m; }catch(e){}
  }
  const otros=Intentos.repartoDeOtros(leerIntentos(),ej.id,intento.autor_id);
  const pc=n=>Math.round(100*n/otros.total)+"%";
  dpanel(ej.titulo||"Ejercicio",`${loPuso(ej)?`<p class="muted">${loPuso(ej)}</p>`:""}${cabeceraEjercicio(pos,"SENO".indexOf(ej.jugador),ej)}
    <div class="probpanel" style="margin-top:8px">
      <div class="muted">Tu respuesta</div>
      <div style="font-weight:800">${mia?`${intento.ficha} ${intento.lado?NOMBRE_LADO[intento.lado]:"de salida"}${intento.pensada?", "+marcaDe(intento):""}`:"No sé, muéstrame"}</div>
      <div style="margin-top:2px">${veredicto}</div>
      ${intento.pidio_recomendacion?`<div class="muted">Viste la recomendación antes de responder.</div>`:""}
    </div>
    ${ops.length?`<div class="probpanel" style="margin-top:8px">
      <div class="muted">Opciones de la IA, solo con lo que sabe ${quienResuelve(ej)}</div>
      ${primeras.map(o=>opcionHTML(o,rot(o))).join("")}
      ${ia.desempate?`<div class="razon">${htmlSeguro(ia.desempate)}</div>`:""}
      ${resto.length?`<details><summary>Ver ${resto.length} más</summary>${resto.map(o=>opcionHTML(o,"")).join("")}</details>`:""}
      ${ops[0].puntos===null?"":`<div class="muted" style="margin-top:4px">El número es el peso que suma la app, no del Taller.</div>`}
      ${pos.ends&&pos.sistemas["SENO".indexOf(ej.jugador)].sistema==="combinado"?`<div class="muted" style="margin-top:4px">${NOTA_COMBINADO}</div>`:""}
      ${ia.aviso?`<div class="muted" style="margin-top:4px">⚠ ${ia.aviso}</div>`:""}
    </div>`:""}
    <div class="probpanel" style="margin-top:8px">
      <div class="muted">${rotSol}</div>
      <div style="font-weight:800">${solucionTextoEjercicio(ej)}</div>
      ${ej.explicacion?`<div class="muted" style="margin-top:4px">${htmlSeguro(ej.explicacion)}</div>`:""}${porQueHTML(ej)}
    </div>
    ${vista?`<div class="probpanel" style="margin-top:8px">
      <div class="muted">Viendo las cuatro manos, la IA jugaría</div>
      <div><b>${vista.k}</b> ${NOMBRE_LADO[vista.side]||"de salida"}</div>
      <div class="muted">En la mesa nadie tiene esa información: es solo contraste.</div></div>`:""}
    ${otros?`<div class="probpanel" style="margin-top:8px">
      <div class="muted">Cómo lo resolvieron otros (${otros.total})</div>
      ${otros.jugadas.map(j=>{const c=j.clave.split(":")[1];
        return `<div class="row"><span>${j.ficha}${c==="salida"?"":` al ${c}`}${j.clave===mia?' <span class="rotulo">tu respuesta</span>':""}</span><span>${j.n} · ${pc(j.n)}</span></div>`;}).join("")}
      ${otros.no_se?`<div class="row"><span>No sé, muéstrame</span><span>${otros.no_se} · ${pc(otros.no_se)}</span></div>`:""}</div>`:""}
    <div class="muted" style="margin-top:8px">«Son principios. No son dogmas. No son leyes.» (Taller, Teoría, lámina 10) Tu respuesta queda guardada en este dispositivo.</div>`);
}
function clasificarEjercicio(id, filtros){
  const ej=todosEjercicios().find(e=>e.id===id);
  if(!ej)return;
  const sol=ej.solucion.ficha,tambien=(ej.solucion.tambien||[]).map(x=>x.ficha),no=ej.descartadas||{};
  const pos=posicionEjercicio(ej),otras=pos.ends?[...new Set(Intentos.jugadasPosibles(manoDeEjercicio(ej),pos.ends).map(x=>x.ficha))].filter(f=>f!==sol&&tambien.indexOf(f)<0):[];
  dpanel("Clasificar",`
    ${ej.taller?`<p><b>${htmlSeguro(ej.titulo)}</b></p>`:`<label class="fld">Título</label>
    <input id="ejTitulo" class="txtcampo" value="${(ej.titulo||"").replace(/"/g,"&quot;")}">${campoAutor("ejAutor",ej.autor)}`}
    <p class="muted">La app ya sabe: ${deducidoTexto(ej)}.</p>
    <p>Se juega <b>${solucionTextoEjercicio(ej)}</b></p>
    ${editorClasificacion(ej.clasificacion,"ejc")}
    ${otras.length?`<details${Object.keys(no).length?" open":""}><summary>Por qué no las otras</summary>${otras.map(f=>
      `<label class="campo">${f} <input type="text" class="txtcampo" data-porqueno="${f}" value="${htmlSeguro(no[f]).replace(/"/g,"&quot;")}"></label>`).join("")}</details>`:""}
    <label class="fld">Explicación</label>
    <textarea id="ejExpl" class="txtpartida" style="min-height:60px">${(ej.explicacion||"").replace(/</g,"&lt;")}</textarea>
    <div class="btnrow grow" style="margin-top:8px">
      <button class="btn gold" id="ejOk">Guardar</button>
      <button class="btn ghost" id="ejCancel">Cancelar</button></div>`);
  $("#ejOk").onclick=()=>{
    const c={clasificacion:leerEditorClasificacion("ejc"),explicacion:$("#ejExpl").value,descartadas:{}};
    document.querySelectorAll("#dpanel [data-porqueno]").forEach(i=>{const t=i.value.trim();if(t)c.descartadas[i.dataset.porqueno]=t;});
    let bien;
    if(ej.taller)bien=guardarNotas(leerNotas().filter(x=>x.id!==id).concat([Object.assign({id:id},c)]));
    else{
      const l=leerEjercicios(),e=l.find(x=>x.id===id);if(!e)return;
      c.titulo=$("#ejTitulo").value.trim();c.autor=$("#ejAutor").value.trim();recuerdaNombre(c.autor);
      Object.assign(e,c);if(!Object.keys(e.descartadas).length)delete e.descartadas;
      bien=guardarEjercicios(l);
    }
    if(bien){toast("Clasificado"); panelEjercicios(filtros);}
  };
  $("#ejCancel").onclick=()=>panelEjercicios(filtros);
}

/* ---------- hoja imprimible ---------- */
function panelImprimir(ejs){
  if(!ejs.length){toast("No hay ejercicios que imprimir");return;}
  dpanel("Imprimir hoja",`
    <div class="muted">${ejs.length} ejercicio${ejs.length===1?"":"s"}.</div>
    <label class="fld">Título del taller</label>
    <input id="hjTitulo" class="txtcampo" value="Taller de dominó">
    <label class="fld">Fecha</label>
    <input id="hjFecha" class="txtcampo" value="${new Date().toLocaleDateString()}">
    <label class="chip on" style="margin-top:8px"><input type="checkbox" id="hjSol"> Incluir las soluciones</label>
    <div class="btnrow grow" style="margin-top:10px">
      <button class="btn blue" id="hjOk">Imprimir</button>
      <button class="btn ghost" onclick="clearPanel()">Cancelar</button></div>`);
  $("#hjOk").onclick=()=>{
    construirHoja(ejs,{titulo:$("#hjTitulo").value,fecha:$("#hjFecha").value,soluciones:$("#hjSol").checked});
    clearPanel();
    setTimeout(()=>{try{window.print();}catch(e){toast("Usa Ctrl+P para imprimir");}},80);
  };
}
function construirHoja(ejs,o){
  const h=document.getElementById("hoja"); if(!h)return;
  const cab=`<div class="hojacab">
      <div class="hojatitulo">${(o.titulo||"Taller de dominó").replace(/</g,"&lt;")}</div>
      <div class="hojameta"><span>${(o.fecha||"").replace(/</g,"&lt;")}</span>
        <span class="hojanombre">Nombre: ______________________________</span></div>
    </div>`;
  const cuerpo=ejs.map((ej,i)=>{
    const pos=posicionEjercicio(ej), mano=manoDeEjercicio(ej);
    return `<section class="hojaej">
      <div class="hojaenum">${i+1}</div>
      <div class="hojacuerpo">
        <div class="hojasub">Mesa</div>${diagramaMesa(pos)}
        <div class="hojasub">Mano de ${quienResuelve(ej)}</div>${manoHTML(mano)}
        <div class="hojapide">${enunciadoEjercicio(ej)}</div>
        <div class="hojarespuesta">
          <span>Ficha: <u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u></span>
          <span>Pensada: <u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u></span>
        </div>
      </div></section>`;
  }).join("");
  const sol=o.soluciones?`<section class="hojasol">
      <div class="hojatitulo">Soluciones</div>
      ${ejs.map((ej,i)=>{
        const r=resumenClasificacion(ej.clasificacion);
        return `<div class="hojasolitem"><b>${i+1}.</b> ${solucionTextoEjercicio(ej)}
          ${ej.explicacion?`<div class="hojaexpl">${ej.explicacion.replace(/</g,"&lt;")}</div>`:""}
          ${r.temas?`<div class="hojatemas">Entrena: ${r.temas}</div>`:""}</div>`;
      }).join("")}</section>`:"";
  h.innerHTML=cab+cuerpo+sol;
}
/* ================= MATRIZ DE SISTEMAS =================
   El experimento central: cuatro jugadores movidos por Sugerir, cada pareja
   con un sistema, para medir si informar sirve y cual rinde mas.

   El aviso de que esto mide NUESTRA implementacion y no el sistema sale en la
   propia pantalla, no solo en el reporte: quien lea la tabla tiene que leerlo
   al lado. */
const CLAVE_MATRIZ = "matriz_v1";
function repartidorMatriz(semilla){
  return function(i){
    let x=(semilla+i*2654435761)>>>0;
    const rnd=()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296;};
    const t=allTiles().map(p=>key(p[0],p[1]));
    for(let k=t.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[t[k],t[j]]=[t[j],t[k]];}
    return [0,1,2,3].map(p=>t.slice(p*7,p*7+7));
  };
}
function avisoMatriz(){
  return `<div class="avisomatriz"><b>Cuidado al leer esto.</b> ${AVISO_MATRIZ}</div>`;
}
function panelMatriz(){
  dpanel("Matriz de sistemas",`
    ${avisoMatriz()}
    <div class="muted" style="margin-top:6px">Los cuatro jugadores mueven con
      \u{1F4A1} Sugerir, que solo usa información legítima. Cada celda cruza el sistema de una
      pareja con el de la otra, con los mismos repartos.</div>
    <label class="fld">Manos por celda</label>
    <select id="mtManos" class="txtcampo">
      <option value="100">100 (rápido, muy ruidoso)</option>
      <option value="500" selected>500</option>
      <option value="2000">2000 (tarda)</option>
    </select>
    <div class="btnrow grow" style="margin-top:10px">
      <button class="btn blue" id="mtCordura">Control de cordura</button>
      <button class="btn gold" id="mtCorrer">Correr la matriz</button>
    </div>
    <div class="btnrow grow" style="margin-top:6px">
      <button class="btn ghost" id="mtUltima">Ver la última</button>
    </div>
    <div id="mtSalida"></div>`);
  $("#mtCordura").onclick=()=>correrMatriz(true);
  $("#mtCorrer").onclick=()=>correrMatriz(false);
  $("#mtUltima").onclick=()=>{
    let g=null; try{ g=JSON.parse(localStorage.getItem(CLAVE_MATRIZ)||"null"); }catch(e){}
    if(!g){toast("Todavía no has corrido ninguna");return;}
    $("#mtSalida").innerHTML=tablaMatriz(g);
  };
}
function correrMatriz(soloCordura){
  const n=+$("#mtManos").value;
  const semilla=Date.now()%100000;
  $("#mtSalida").innerHTML=`<div class="muted center" style="margin-top:10px">Jugando…</div>`;
  // en un hueco, para que la pantalla llegue a pintar el aviso
  setTimeout(()=>{
    const rep=repartidorMatriz(semilla);
    if(soloCordura){
      const c=cordura(n,rep,convenioMesa);
      $("#mtSalida").innerHTML=tablaCordura(c,n);
      return;
    }
    const m=matriz(n,rep,convenioMesa);
    const g={fecha:ahoraISO(),semilla:semilla,manosPorCelda:n,convenio:convenioMesa,
             aviso:m.aviso,celdas:m.celdas,sistemas:m.sistemas};
    try{ localStorage.setItem(CLAVE_MATRIZ,JSON.stringify(g)); }catch(e){}
    $("#mtSalida").innerHTML=tablaMatriz(g);
  },60);
}
function tablaCordura(c,n){
  const filas=c.filas.map(f=>`<div class="row"><span>${f.sistema}</span>`+
    `<span>gana 0-2 <b>${f.pctA}%</b> · sale y gana <b>${f.pctSale}%</b></span></div>`).join("");
  return `<div class="probpanel" style="margin-top:10px">
    <div class="muted" style="margin-bottom:4px">Control · ${n} manos por sistema, los dos bandos con el mismo</div>
    ${filas}
    <div class="muted" style="margin-top:6px">Esperado: gana 0-2 cerca del 50 %
      (solo distingue el reparto) y sale y gana alrededor del 60 %.</div>
    <div style="font-weight:800;margin-top:4px">${c.ok?"✓ Control superado":"✗ Hay un fallo en el arnes, no un hallazgo"}</div>
  </div>`;
}
function tablaMatriz(g){
  const S=g.sistemas||SISTEMAS_TORNEO;
  const sim=simetrizar({sistemas:S,celdas:g.celdas});
  const cab=`<tr><th></th>${S.map(b=>`<th>${b.slice(0,5)}</th>`).join("")}</tr>`;
  const cuerpo=(tabla,err)=>S.map(a=>`<tr><th>${a}</th>`+S.map(b=>{
    const x=tabla[a][b];
    const e=err?err[a][b]:null;
    const fuerte=e!==null&&Math.abs(x)>2*e;
    return `<td${fuerte?' class="fuerte"':''}>${x>0?"+":""}${x}${e!==null?`<small>±${e}</small>`:""}</td>`;
  }).join("")+"</tr>").join("");
  const err=(100/Math.sqrt(2*g.manosPorCelda)).toFixed(2);
  return `<div class="probpanel" style="margin-top:10px">
    ${avisoMatriz()}
    <div class="muted" style="margin:6px 0 2px">Ventaja de la fila sobre la columna,
      en puntos de % de victorias · ${g.manosPorCelda} manos por celda (${g.manosPorCelda*16} en total)</div>
    <table class="matriz">${cab}${cuerpo(sim.victorias,null)}</table>
    <div class="muted">Error aproximado ±${err}. Menos que eso es ruido.</div>
    <div class="muted" style="margin:8px 0 2px">Lo mismo en puntos por mano, con su error</div>
    <table class="matriz">${cab}${cuerpo(sim.puntos,sim.errPuntos)}</table>
    <div class="muted">En negrita, lo que pasa del doble de su error.
      La diagonal es cero por construcción: cada cruce se compara con su espejo para
      cancelar el sesgo del reparto.</div>
  </div>`;
}

buildPicker();
