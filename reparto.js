"use strict";
/* ================= REPARTIR A MANO, SOBRE LA MESA =================
   Las fichas sin dueño van al centro y se dan a los cuatro jugadores:
   arrastrandolas, o tocando la ficha y luego al jugador. Tocar una ya dada la
   devuelve al centro. Se entra desde Mesa y conserva el reparto que hubiera.

   Arrastre con eventos de puntero, no con el nativo de HTML: el nativo solo
   responde al raton y en un telefono no pasa nada. */
const Reparto=(()=>{
let dueno=null;          // {ficha: asiento} mientras se reparte; null si no
let sale=0, elegida=null, arr=null, arrastro=false;
const mesa=$("#mesa"), todas=()=>allTiles().map(t=>key(t[0],t[1]));
const de=p=>Object.keys(dueno).filter(k=>dueno[k]===p).sort();
const libres=()=>todas().filter(k=>dueno[k]===undefined);

function abre(){
  dueno={};elegida=null;
  const p=juego.partida;sale=SEAT_DE(p.salidor);
  if(dealCompleto())"SENO".split("").forEach((L,i)=>p.manos[L].forEach(k=>{dueno[k]=i;}));
}
function pinta(){
  Mesa.medida();mesa.classList.add("repartiendo");
  const faltan=libres();
  [0,1,2,3].forEach(p=>{
    const m=de(p),e=$("#s"+p);
    e.className="seat"+(m.length===7?" llena":"");
    const caras=m.map(k=>`<button class="cara" data-dada="${k}" aria-label="Devolver el ${k}">${Mesa.ficha(...kt(k),p%2===0)}</button>`).join("");
    if(p)e.innerHTML=`<b>${Mesa.corto(p)} ${m.length}/7</b><div class="fs">${caras}</div>`;
    else{$("#yo").textContent="Tú "+m.length+"/7";$("#mano").innerHTML=caras;}
  });
  $("#t").innerHTML=`<div id="monton">${faltan.map(k=>`<button class="cara${elegida===k?" sel":""}" data-libre="${k}" aria-label="Ficha ${k}">${Mesa.ficha(...kt(k),true)}</button>`).join("")||"<p>Todo repartido. Toca una ficha para cambiarla.</p>"}</div>`;
  $("#nota").innerHTML=elegida?`Toca al jugador que se lleva el <b>${elegida}</b>.`:faltan.length===28?"Arrastra cada ficha a un jugador, o tócala y luego tócalo a él.":"";
  Mesa.ponBarra(Mesa.grupo(Mesa.boton("rVolver","Volver"))+`<span id="tit">${28-faltan.length} de 28</span>`+
    Mesa.grupo(Mesa.boton("rResto","Resto al azar",!!faltan.length)+Mesa.boton("rVacia","Vaciar",faltan.length<28))+
    Mesa.grupo(`<label>Sale <select data-sale>${[0,1,2,3].map(p=>`<option value="${p}"${p===sale?" selected":""}>${ROLE[p]}</option>`).join("")}</select></label>`)+
    Mesa.grupo(Mesa.boton("rEmpieza","Empezar",!faltan.length,!faltan.length)));
}
function cierra(){
  dueno=elegida=null;mesa.classList.remove("repartiendo");
  $("#t").innerHTML="";$("#nota").innerHTML="";
}
function da(k,p){
  elegida=null;
  if(dueno[k]!==p){
    if(de(p).length>=7){toast(ROLE[p]+" ya tiene 7");return pinta();}
    dueno[k]=p;
    // con 21 dadas, las 7 que quedan son por fuerza del cuarto jugador
    const quedan=libres(),falta=[0,1,2,3].find(x=>!de(x).length);
    if(quedan.length===7&&falta!==undefined)quedan.forEach(x=>{dueno[x]=falta;});
  }
  pinta();
}
/* un hueco por cada sitio libre: asi nadie pasa de 7 ni queda corto */
function resto(){
  const huecos=[];
  [0,1,2,3].forEach(p=>{for(let i=de(p).length;i<7;i++)huecos.push(p);});
  shuffle(huecos);libres().forEach((k,i)=>{dueno[k]=huecos[i];});
  elegida=null;pinta();
}
const HACE={
  rVolver(){cierra();Mesa.quieta();},
  rResto:resto,
  rVacia(){dueno={};elegida=null;pinta();},
  rEmpieza(){const m=[0,1,2,3].map(de),s=sale;cierra();Mesa.nuevaMano(m,s);Mesa.ciclo();},
};
$("#barra").addEventListener("click",ev=>{
  const b=ev.target.closest("[data-b]");
  if(dueno&&b&&!b.disabled&&HACE[b.dataset.b])HACE[b.dataset.b]();
});
$("#barra").addEventListener("change",ev=>{if(ev.target.dataset.sale!==undefined)sale=+ev.target.value;});
const asientoEn=el=>{const s=el&&el.closest(".seat");return s?+s.id[1]:null;};
mesa.addEventListener("click",ev=>{
  if(!dueno||arrastro)return;
  const b=ev.target.closest("[data-libre],[data-dada]");
  if(b&&b.dataset.libre){elegida=elegida===b.dataset.libre?null:b.dataset.libre;return pinta();}
  const p=asientoEn(ev.target);
  if(elegida&&p!==null)return da(elegida,p);
  if(b){delete dueno[b.dataset.dada];pinta();}
});

/* arrastrar: a un jugador se la da, al centro la devuelve */
mesa.addEventListener("pointerdown",ev=>{
  arrastro=false;
  const b=dueno&&ev.isPrimary&&ev.target.closest("[data-libre],[data-dada]");
  if(b)arr={k:b.dataset.libre||b.dataset.dada,x:ev.clientX,y:ev.clientY,el:null};
});
document.addEventListener("pointermove",ev=>{
  if(!arr||!ev.isPrimary)return;
  if(!arr.el){
    if(Math.hypot(ev.clientX-arr.x,ev.clientY-arr.y)<8)return;
    arr.el=document.createElement("div");arr.el.className="arrastre";arr.el.innerHTML=Mesa.ficha(...kt(arr.k),true);document.body.append(arr.el);
  }
  arr.el.style.transform=`translate(${ev.clientX}px,${ev.clientY}px) translate(-50%,-75%)`;
});
["pointerup","pointercancel"].forEach(tipo=>document.addEventListener(tipo,ev=>{
  const a=arr;arr=null;
  if(!a||!a.el)return;
  a.el.remove();arrastro=true;setTimeout(()=>{arrastro=false;},50);
  if(tipo==="pointercancel"||!dueno)return;
  const el=document.elementFromPoint(ev.clientX,ev.clientY),p=asientoEn(el);
  if(p!==null)da(a.k,p);
  else if(el&&el.closest("#t")){delete dueno[a.k];pinta();}
}));

return {activo:()=>!!dueno,abre,pinta};
})();
