"use strict";
/* ================= LA MESA =================
   Dibuja la mano que esta en la mesa (juego, en ui.js) y la mueve: jugar,
   retroceder, avanzar, reproducir, sugerir y resolver ejercicios.

   Los tres robots juegan con sugerirJugada: solo con lo que cada uno sabe, y
   con su pensada. La IA que ve las cuatro manos es la estrella, aparte.
   Las reglas de colocacion y el ritmo estan en tablero.js. */
const Mesa=(()=>{
const {num,norm,L4}=Tablero, LET=["Sur","Este","Norte","Oeste"];
const mesa=$("#mesa"), barraEl=$("#barra");

/* ---- ajustes, recordados en este dispositivo ---- */
const CLAVE_AJUSTES="mesa_ajustes_v1";
const aj={marcas:"siempre",ritmo:true,vista:false,todos:false,estrella:false,larga:true,sale:"r"};
try{
  const g=JSON.parse(localStorage.getItem(CLAVE_AJUSTES)||"{}");
  Object.keys(aj).forEach(k=>{if(typeof g[k]===typeof aj[k])aj[k]=g[k];});
  if(g.sistemas)[0,1,2,3].forEach(p=>{sistemas[p]=configJugador(g.sistemas[p]);});
  if(SALIDAS.includes(g.convenio))convenioMesa=g.convenio;
}catch(e){}
function guardaAjustes(){
  try{localStorage.setItem(CLAVE_AJUSTES,JSON.stringify(Object.assign({sistemas:sistemas,convenio:convenioMesa},aj)));}catch(e){}
}

let sel=null;          // ficha elegida que aun no tiene punta: {ficha, lado}
let sug=null;          // sugerencia puesta en la mesa: {ficha, lado, pensada, texto, s}
let pen="auto";        // con que pensada va tu proxima jugada
let pausa=false;       // los robots esperan a que digas "Seguir"
let rep=false;         // reproduciendo lo ya jugado
let esp=null, reloj=0; // jugada que esta "pensando" quien le toca
let nueva=-1;          // ficha recien puesta, para animarla
let ej=null;           // ejercicio abierto; la mano de la mesa espera debajo

/* ---- lo que se ve: la mano o el ejercicio ---- */
function escena(){
  const partida=ej?ej.e.partida:juego.partida, n=ej?ej.e.n-1:juego.n;
  const pos=Tablero.posicion(partida,n), yo=ej?ej.yo:aj.todos?pos.current:0;
  const mio=!pos.fin&&pos.current===yo&&!!pos.m[yo];
  return {partida,n,pos,yo,mio,legales:mio?Tablero.jugadasDe(pos,yo):[]};
}
const nombre=p=>ej?(ej.e.taller?"ABCD":LET)[p]:ROLE[p];
// a los lados, en pantalla chica, el nombre entero no cabe
const corto=p=>p%2&&(innerWidth<700||innerHeight<=520)?["","Der.","","Izq."][p]:ROLE[p];
const ultima=pos=>{for(let i=pos.hist.length-1;i>=0;i--)if(!pos.hist[i].paso)return i;return -1;};
const seVe=(i,ult)=>!!ej||aj.marcas==="siempre"||(aj.marcas==="ultima"&&i===ult);
const frase=t=>t?t[0].toUpperCase()+t.slice(1)+(/[.?!]$/.test(t)?"":"."):"";
const txt=x=>x.ficha+(x.pensada?" "+marcaDe(x):"");

/* ---- fichas: una sola medida para todas, --u ---- */
const PUNTOS=[[],[[2,2]],[[1,1],[3,3]],[[1,1],[2,2],[3,3]],[[1,1],[1,3],[3,1],[3,3]],[[1,1],[1,3],[3,1],[3,3],[2,2]],[[1,1],[2,1],[3,1],[1,3],[2,3],[3,3]]];
const mitad=(v,x,y,giro)=>PUNTOS[v].map(([c,f])=>giro?[4-f,c]:[c,f]).map(([c,f])=>`<circle cx="${x+c*25}" cy="${y+f*25}" r="8.5"/>`).join("");
function ficha(a,b,dePie){
  return `<svg class="ficha" viewBox="0 0 ${dePie?"100 200":"200 100"}" aria-hidden="true"><rect x="2" y="2" width="${dePie?96:196}" height="${dePie?196:96}" rx="14" fill="#fbf4e1" stroke="#b9a77c" stroke-width="3"/><path d="${dePie?"M18 100H82":"M100 18V82"}" stroke="#b9a77c" stroke-width="4"/><g fill="#17231c">${mitad(a,0,0,!dePie)}${mitad(b,dePie?0:100,dePie?100:0,!dePie)}</g></svg>`;
}
let U=24, medido="";
const ponU=u=>{U=u;document.documentElement.style.setProperty("--u",u+"px");};
/* La medida se elige para que quepa una mano larga y no cambia mientras juegas. */
function medida(){
  const W=mesa.clientWidth,H=mesa.clientHeight,v=W+"x"+H;
  if(v===medido||!W)return;
  medido=v;
  const nota=W<700?58:0;
  for(let u=44;u>=14;u--){
    const alto=H-4*u-24-nota,ancho=W-4*u-24;
    if(u===14||(Math.floor((ancho/u-1)/2)*Math.floor((alto-20)/(2*u))>=27&&7*(u+2)+30<=H&&7*(u+(nota?10:2))+90<=W))return ponU(u);
  }
}

/* ---- la cadena, con las fichas de muestra (sugerencia, dos puntas, solucion) ---- */
function pintaMesa(pos,muestras){
  medida();
  const t=$("#t"),W=t.clientWidth,H=t.clientHeight,ult=ultima(pos),br=Tablero.brazos(pos);
  let extra=muestras.map(x=>Object.assign({muestra:true},x,pos.ends?Tablero.une(x.ficha,pos.ends[x.lado==="I"?0:1]):{}));
  if(!br.ini&&extra.length){const f=num(extra[0].ficha);br.ini=Object.assign(extra[0],{a:f[0],b:f[1]});extra=[];}
  let L=[],u=U,cx=0,cy=0;
  for(;u>=12;u--){                      // solo encoge si una mano rarisima no cabe
    L=Tablero.serpiente(br,extra,Math.floor(W/u)/2-.3);
    if(!L.length)break;
    const x1=Math.min(...L.map(q=>q.x)),x2=Math.max(...L.map(q=>q.x+q.w)),y1=Math.min(...L.map(q=>q.y)),y2=Math.max(...L.map(q=>q.y+q.h));
    cx=(x1+x2)/2;cy=(y1+y2)/2;
    if((x2-x1)*u<=W-12&&(y2-y1)*u<=H-20)break;
  }
  if(u<U&&u>=12)ponU(u);
  const viejas={},vivas=new Set();
  t.querySelectorAll(".f[data-i]").forEach(e=>{viejas[e.dataset.i]=e;});
  t.querySelectorAll(".f.muestra,#vacia").forEach(e=>e.remove());
  L.forEach(q=>{
    const o=q.o;let e=!o.muestra&&viejas[o.i];
    if(!e){e=document.createElement("div");if(!o.muestra)e.dataset.i=o.i;t.append(e);}
    e.className="f"+(o.muestra?" muestra"+(o.elige?" hueco":""):o.i===ult?" ult":"")+(!o.muestra&&o.i===nueva?" nueva":"");
    e.style.cssText=`left:${W/2+(q.x-cx)*u}px;top:${H/2+(q.y-cy)*u+8}px;width:${q.w*u}px;height:${q.h*u}px`;
    const m=o.muestra||seVe(o.i,ult)?o.pensada:null, chica=u<32&&(ej||aj.marcas==="siempre");
    e.innerHTML=ficha(q.a,q.b,q.v)+(m?`<span class="mk ${m}${chica?" chica":""}">${o.larga?"Larga":m}</span>`:"")+
      (!o.muestra?`<button class="toca" data-ver="${o.i}" aria-label="${o.ficha} de ${nombre(o.jugador)}${m?", "+marcaDe(o):""}"></button>`
        :o.elige?`<button class="toca" data-elige="${o.lado||""}" aria-label="Poner aquí el ${o.ficha}"></button>`:"");
    if(!o.muestra)vivas.add(String(o.i));
  });
  Object.keys(viejas).forEach(i=>{if(!vivas.has(i))viejas[i].remove();});
  nueva=-1;
  if(!L.length)t.insertAdjacentHTML("beforeend",`<div id="vacia">${pos.hist.length?"Mesa vacía":"Sale: "+nombre(pos.current)}</div>`);
}

/* ---- la estrella: la mejor jugada viendo las cuatro manos ---- */
let cacheEstrella=["",null];
function mejorViendoTodo(pos){
  if(pos.fin||pos.m.some(m=>!m))return null;
  const mv=aiBestMovesDeep(pos.m.map(m=>new Set(m)),pos.ends,pos.current,pos.passes);
  return mv.length?mv[0]:null;
}
function estrella(s){
  if(!aj.estrella||ej||!s.mio)return null;
  const clave=JSON.stringify([s.pos.m,s.pos.ends,s.pos.current]);
  if(cacheEstrella[0]!==clave){const m=mejorViendoTodo(s.pos);cacheEstrella=[clave,m&&m.k];}
  return cacheEstrella[1];
}

/* ---- pintar todo ---- */
function pinta(){
  if(!juego)return;
  if(Reparto.activo())return Reparto.pinta();
  const s=escena(),{pos,yo,mio,legales}=s,fijo=ej?ej.yo:0;
  [1,2,3].forEach(d=>{
    const p=(fijo+d)%4,e=$("#s"+d),mano=pos.m[p];
    const ve=mano&&!ej&&(aj.vista||pos.fin||(aj.todos&&pos.current===p));
    const h=pos.hist.filter(x=>x.jugador===p).pop();
    const quien=ej?nombre(p):corto(p);
    e.className="seat"+(!pos.fin&&pos.current===p?" turno":"");
    e.innerHTML=`<b>${quien}${pos.fin&&mano&&mano.length?" · "+puntos(mano):""}</b><div class="fs">${ve?mano.map(k=>`<span class="cara">${ficha(...num(k),d===2)}</span>`).join("")
      :'<i class="dorso"></i>'.repeat(pos.fichas[p])}</div>${h&&h.paso?"<small>pasó</small>":""}`;
  });
  const hay=new Set(legales.map(x=>x.ficha)),cerrada=ej&&ej.intento,mejor=estrella(s);
  $("#mano").innerHTML=(pos.m[yo]||[]).map(k=>`<button data-k="${k}" class="${sel&&sel.ficha===k?"sel":mio&&!cerrada&&!hay.has(k)?"no":""}" ${hay.has(k)&&!cerrada?"":"disabled"} aria-label="Ficha ${k}${k===mejor?", la mejor viendo las cuatro manos":""}">${ficha(...num(k),true)}${k===mejor?'<i class="estrella">★</i>':""}</button>`).join("");
  $("#s0").className="seat"+(mio?" turno":"");
  $("#yo").textContent=nombre(yo)+(pos.fin&&pos.m[yo]&&pos.m[yo].length?" · "+puntos(pos.m[yo]):"");
  let muestras=[];
  if(cerrada){const v=vistas().find(x=>x.id===ej.ve);if(v&&v.ficha)muestras=[v];}
  else if(sel)muestras=sel.lado!==undefined?[{ficha:sel.ficha,lado:sel.lado,pensada:pen==="auto"?null:pen==="larga"?"CPP":pen,larga:pen==="larga"}]
    :legales.filter(x=>x.ficha===sel.ficha).map(x=>Object.assign({elige:true},x));
  else if(sug)muestras=[Object.assign({elige:true},sug)];
  barra(s);nota(s);pintaMesa(pos,muestras);
  if(!ej)PanelAnalisis.refresca();
}
const puntos=mano=>mano.reduce((t,k)=>t+pip(num(k)),0);

/* ---- el texto corto, junto a tu mano: solo cuando dice algo ---- */
function nota(s){
  const pos=s.pos;let h="";
  if(ej&&ej.intento){
    const v=vistas().find(x=>x.id===ej.ve);
    h=`<b>${v.ficha?txt(v):"Sin respuesta"}</b> ${htmlSeguro(v.texto)}`;
  }else if(sug)h=`<b>${txt(sug)}</b> ${htmlSeguro(frase(sug.texto).split(/\.\s/)[0].replace(/\.?$/,"."))} <button data-porque>Por qué</button>`;
  else if(ej)h=!ej.marca?"¿Qué ficha juegas?":new Set(s.legales.map(x=>x.ficha)).size===1?"Jugada obligada: ¿CPP o SPP?":"¿Qué ficha y con qué pensada?";
  else if(pos.fin){
    const como=pos.fin==="tranca"?"por tranca":"dominó: "+ROLE[pos.ganador];
    if(pos.m.some(m=>!m))h=`<b>Terminó la mano</b> ${como}`;
    else{
      const r=roundScore(pos.m.map(m=>new Set(m)),pos.fin==="domino"?teamOf(pos.ganador):null,pos.fin,0,pos.salidor,pos.ganador);
      h=`<b>${r.winTeam===null?"Empate":(r.winTeam===0?"Ganó tu pareja":"Ganó la otra pareja")+", "+r.points+" puntos"}</b> ${como}`;
    }
  }
  if($("#nota").innerHTML!==h)$("#nota").innerHTML=h;
}

/* ---- la barra ---- */
const ICO={ini:"M5 5h3v14H5zM20 5v14L9 12z",atras:"M17 5v14L6 12z",sig:"M7 5v14l11-7z",rep:"M4 6l8 6-8 6zM12 6l8 6-8 6z",parar:"M6 5h4v14H6zM14 5h4v14h-4z",fin:"M16 5h3v14h-3zM4 5v14l11-7z"};
let barraPuesta="";
const boton=(id,t,on=true,main=false)=>`<button data-b="${id}"${main?' class="main"':""}${on?"":" disabled"}>${t}</button>`;
const grupo=(h,x="")=>`<div class="gr" ${x}>${h}</div>`;
const pensadas=op=>grupo(op.map(x=>`<button data-pen="${x}" aria-pressed="${pen===x}">${{auto:"Auto",larga:"Larga"}[x]||x}</button>`).join(""),'role="group" aria-label="Con qué pensada juegas"');
function ponBarra(h){
  if(h===barraPuesta)return;
  const a=document.activeElement,k=barraEl.contains(a)?["b","pen","ir","ve","mv"].filter(x=>a.dataset[x]!==undefined&&(x!=="ir")).map(x=>`[data-${x}="${a.dataset[x]}"]`)[0]||(a.title?`[title="${a.title}"]`:""):"";
  barraEl.innerHTML=barraPuesta=h;
  if(k){const b=barraEl.querySelector(k);if(b)b.focus();}
}
function barra(s){
  const {pos,mio,legales,n}=s;
  if(ej){
    const i=ej.ids.indexOf(ej.e.id),mover=`<button data-mv="-1"${i>0?"":" disabled"}>Anterior</button><button data-mv="1"${i<ej.ids.length-1?"":" disabled"}>Siguiente</button>`;
    const lista=sel&&sel.lado!==undefined&&(pen!=="auto"||!ej.marca);
    return ponBarra(grupo(boton("volver","Volver"))+`<span id="tit">${htmlSeguro(ej.e.titulo||"Ejercicio")}</span>`+(ej.intento
      ?grupo(vistas().map(v=>`<button data-ve="${v.id}" aria-pressed="${v.id===ej.ve}">${v.nom}</button>`).join(""),'role="group" aria-label="Ver en la mesa"')+
        grupo(boton("porque","Por qué")+boton("repetir","Repetir")+mover)
      :(ej.marca?pensadas(["SPP","CPP"].concat(aj.larga||ej.e.solucion.larga?["larga"]:[])):"")+grupo(boton("responder","Responder",lista,lista)+boton("nose","No sé")+boton("sugerir","Sugerir",!!ej.ia))+grupo(mover)));
  }
  const t=juego.partida.jugadas.length,ico=(a,tit,on,d)=>`<button ${a} title="${tit}" aria-label="${tit}"${on?"":" disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
  const robot=!pos.fin&&!mio&&!!pos.m[pos.current];
  const accion=pos.fin?boton("otra","Otra mano",true,true):mio&&!legales.length&&n===t?boton("pasa","Paso",true,true)
    :pausa&&(robot||n<t)&&!mio&&!esp&&!rep?boton("sigue","Seguir",true,true):boton("sugerir","Sugerir",mio&&!!legales.length);
  ponBarra(grupo(ico('data-ir="0"',"Al inicio",n,ICO.ini)+ico(`data-ir="${n-1}"`,"Atrás",n,ICO.atras)+
      `<button data-b="historial" class="cuenta" title="Historial" aria-label="Jugada ${n} de ${t}. Ver el historial"><span>${n}<span class="de"> de </span>${t}</span></button>`+
      ico(`data-ir="${n+1}"`,"Adelante",n<t||robot,ICO.sig)+ico('data-b="reproduce"',rep?"Parar":"Reproducir la mano",n<t,rep?ICO.parar:ICO.rep)+
      ico(`data-ir="${t}"`,"Al final",n<t,ICO.fin),'id="nav"')+
    pensadas(["auto","SPP","CPP"].concat(aj.larga?["larga"]:[]))+
    grupo(accion+boton("analisis","Análisis")+boton("partidas","Partidas")+boton("ejercicios","Ejercicios")+boton("marcas","Marcas")+boton("mesa","Mesa")));
}

/* ---- jugar ---- */
/* Seguir por otro camino: la mano que habia queda entera, para deshacer o para
   volver a ella desde Partidas. Si estaba guardada o es de otro, la nueva
   lleva id propio (es una variante). */
const hayQueDesviar=()=>juego.n<juego.partida.jugadas.length||juego.soloLectura;
const datosVariante=()=>juego.soloLectura||enBiblioteca(juego.partida.id)?{id:nuevoId(),fecha:ahoraISO()}:null;
function avisaDesvio(era){
  if(!era.soloLectura&&!estaGuardada(era.partida))previa=era;
  toast("Sigues por otro camino.",[["Deshacer",()=>{if(previa===era)previa=null;juego=era;limpia();pausa=true;ciclo();}]]);
}
function pon(j){
  const era=juego,desvia=hayQueDesviar();
  juego={partida:Tablero.poner(era.partida,era.n,j,desvia?datosVariante():null),n:era.n+1,soloLectura:false};
  if(desvia)avisaDesvio(era);
  nueva=era.n;sel=sug=null;pen="auto";ciclo();
}
function juega(x,marca){
  const p=escena().yo,j={jugador:p,ficha:x.ficha,lado:x.lado||null};
  if(marca===undefined&&pen==="auto"){
    const d=salidaDudosa(juego.partida,juego.n,j);
    if(d){                       // fuerza y calidad marcarian distinto: elige quien juega
      toast(`Por fuerza sería ${d.fuerza} y por calidad ${d.calidad}. ¿Con cuál sales?`,["CPP","SPP"].map(v=>[v,()=>juega(x,v)]));return;
    }
  }
  j.pensada=marca||(pen==="auto"?pensadaAuto(juego.partida,juego.n,j):pen);
  if(j.pensada==="larga"){j.pensada="CPP";j.larga=true;}
  pausa=false;pon(j);
}
/* Lo que aconseja el sugeridor a quien le toca, con lo que el sabe. */
function consejo(partida,n,p){
  const e=estadoPara(partida,n,p),s=e&&sugerirJugada(e);
  if(!s)return null;
  const r=s.recomendada;
  return {ficha:norm(...num(r.ficha)),lado:e.ends?(r.punta==="I"?"I":"D"):null,pensada:s.pensada?s.pensada.marca:null,larga:!!(s.pensada&&s.pensada.larga),
          texto:(s.razones||[]).slice(0,2).map(x=>x.texto).join("; "),s:s};
}
function eligeRobot(pos){
  const p=pos.current;
  if(!Tablero.jugadasDe(pos,p).length)return {jugador:p,pase:true};
  const c=consejo(juego.partida,juego.n,p);
  return {jugador:p,ficha:c.ficha,lado:c.lado,pensada:c.pensada,larga:c.larga};
}

/* ---- el paso del tiempo ---- */
function para(){clearTimeout(reloj);esp=null;}
// el analisis se consulta jugando: con el abierto, la mano sigue
const libre=()=>($("#panel").hidden||PanelAnalisis.abierto())&&!$("#simGame").classList.contains("hidden")&&!Reparto.activo();
/* Quien le toca "piensa" lo que marca su pensada y luego juega. */
function paso(){
  const pos=posAhora();
  if(pos.fin)return;
  para();sel=sug=null;
  esp=juego.n<juego.partida.jugadas.length?juego.partida.jugadas[juego.n]:eligeRobot(pos);
  pinta();reloj=setTimeout(avanza,Tablero.tempo(esp,aj.ritmo));
}
function avanza(){
  const j=esp;para();
  if(juego.n<juego.partida.jugadas.length){nueva=juego.n;juego.n++;if(juego.n>=juego.partida.jugadas.length)rep=false;ciclo();}
  else pon(j);
}
function ciclo(){
  para();
  if(!juego)return;
  if(ej||!libre()){pinta();return;}
  const t=juego.partida.jugadas.length;
  if(rep&&juego.n<t)return paso();
  rep=false;pinta();
  const pos=posAhora();
  if(!pos.fin&&!aj.todos&&!pausa&&pos.current!==0&&pos.m[pos.current]&&juego.n===t)paso();
}
function ir(x){
  rep=false;sel=sug=null;
  const t=juego.partida.jugadas.length;
  if(x===juego.n+1){
    if(!esp){pausa=true;return paso();}
    // otro toque mientras piensa: la pone ya y empieza la siguiente
    pausa=juego.n+1<t||pausa;avanza();
    const pos=posAhora();
    if(!esp&&!pos.fin&&(juego.n<juego.partida.jugadas.length||(!escena().mio&&pos.m[pos.current])))paso();
    return;
  }
  juego.n=Math.max(0,Math.min(x,t));pausa=true;ciclo();
}

/* ---- tocar una ficha tuya ---- */
function toca(k){
  const s=escena(),op=s.legales.filter(x=>x.ficha===k);
  if(!op.length)return;
  para();rep=false;sug=null;
  if(ej){sel=op.length===1?op[0]:{ficha:k};return pinta();}
  if(sel&&sel.ficha===k){sel=null;return pinta();}
  if(op.length===1)return juega(op[0]);
  sel={ficha:k};pinta();
}
function eligePunta(lado){
  const x=sug||{ficha:sel.ficha,lado:lado||null};
  if(ej){if(sug&&sug.pensada)pen=sug.larga?"larga":sug.pensada;sel={ficha:x.ficha,lado:x.lado||null};sug=null;return pinta();}
  if(sug&&sug.pensada&&pen==="auto")return juega(x,sug.larga?"larga":sug.pensada);
  juega(x);
}
/* ---- o arrastrarla a la mesa: sobre una de las dos puntas, si hay dos ---- */
let arr=null,arrastro=false;
$("#mano").addEventListener("pointerdown",ev=>{
  const b=ev.target.closest("button[data-k]");arrastro=false;
  if(!b||b.disabled||!ev.isPrimary)return;
  arr={k:b.dataset.k,x:ev.clientX,y:ev.clientY,el:null};
});
document.addEventListener("pointermove",ev=>{
  if(!arr||!ev.isPrimary)return;
  if(!arr.el){
    if(Math.hypot(ev.clientX-arr.x,ev.clientY-arr.y)<8)return;
    para();sug=null;
    const s=escena();arr.op=s.legales.filter(x=>x.ficha===arr.k);
    arr.el=document.createElement("div");arr.el.className="arrastre";arr.el.innerHTML=ficha(...num(arr.k),true);document.body.append(arr.el);
    pintaMesa(s.pos,arr.op.map(x=>Object.assign({elige:true},x)));
  }
  arr.el.style.transform=`translate(${ev.clientX}px,${ev.clientY}px) translate(-50%,-75%)`;
});
["pointerup","pointercancel"].forEach(tipo=>document.addEventListener(tipo,ev=>{
  const a=arr;arr=null;
  if(!a||!a.el)return;
  a.el.remove();arrastro=true;setTimeout(()=>{arrastro=false;},50);
  const r=$("#t").getBoundingClientRect(),dentro=ev.clientX>r.left&&ev.clientX<r.right&&ev.clientY>r.top&&ev.clientY<r.bottom;
  if(tipo==="pointercancel"||!dentro)return ciclo();
  let x=a.op[0],d=Infinity;
  if(a.op.length>1)document.querySelectorAll("#t [data-elige]").forEach(b=>{
    const q=b.getBoundingClientRect(),e=Math.hypot(ev.clientX-q.left-q.width/2,ev.clientY-q.top-q.height/2);
    if(e<d){d=e;x=a.op.find(o=>o.lado===b.dataset.elige);}});
  if(ej){sel=x;pinta();}else{sel=null;juega(x);}
}));

/* ---- manos nuevas ---- */
function nuevaMano(manos,salidor){
  ponerJuego(desdeEstado({hands:manos.map(m=>new Set(m)),hist:[]},
    {salidor:salidor,sistemas:sistemas,convenio:convenioMesa,modo:"simulador",id:nuevoId(),fecha:ahoraISO()}),0);
  if(aj.larga)juego.partida.larga=true;
  limpia();pausa=false;
}
const quienSale=()=>aj.sale==="r"?Math.floor(Math.random()*4):+aj.sale;
function reparte(){nuevaMano(Tablero.repartir(),quienSale());}
function limpia(){para();ej=null;sel=sug=null;pen="auto";rep=false;medido="";}
function hastaElFinal(){
  limpia();
  const era=juego,desvia=hayQueDesviar();
  for(let i=0;i<200;i++){
    const pos=posAhora();
    if(pos.fin||!pos.m[pos.current])break;
    juego={partida:Tablero.poner(juego.partida,juego.n,eligeRobot(pos),hayQueDesviar()?datosVariante():null),n:juego.n+1,soloLectura:false};
  }
  if(desvia&&juego!==era)avisaDesvio(era);
  pausa=true;
}
/* Lo anotado en el asistente en vivo pasa a la mesa, para repasarlo o guardarlo. */
function recogeVivo(){
  if(!LS||!LS.hist||!LS.hist.length)return;
  ponerJuego(desdeEstado(LS,{modo:"vivo",salidor:liveStarter,sistemas:sistemas,convenio:convenioMesa,id:nuevoId(),fecha:ahoraISO()}));
  LS=null;limpia();pausa=true;
}

/* ================= EJERCICIOS EN LA MESA ================= */
function ejercicio(id,ids){
  const e=todosEjercicios().find(x=>x.id===id);
  if(!e)return;
  if(!manoDeEjercicio(e)){toast("No se conoce la mano de quien resuelve");return;}
  const pos=posicionEjercicio(e),yo=SEAT_DE(e.jugador);
  limpia();$("#toast").hidden=true;
  ej={e:e,ids:ids||todosEjercicios().map(x=>x.id),yo:yo,ia:Intentos.opcionesIA(e),inicio:Date.now(),pidio:false,intento:null,ve:null,
      marca:!!e.solucion.pensada||e.taller?!!e.solucion.pensada:pos.ends?pos.sistemas[yo].sistema!=="ninguno":pos.convenio!=="ninguna"};
  const op=escena().legales;
  if(op.length===1)sel=op[0];
  if($("#panel").hidden)ciclo();else clearPanel();
}
const claveDe=(pos,x)=>Intentos.clave(x.ficha,pos.ends?pos.ends[x.lado==="I"?0:1]:null);
function responde(x){
  const pos=escena().pos,autor=autorLocal();
  const numero=leerIntentos().filter(i=>i.ejercicio_id===ej.e.id&&i.autor_id===autor).length+1;
  const intento=Intentos.crear(ej.e,{id:idNuevo("i-"),autor_id:autor,fecha:ahoraISO(),numero:numero,
    clave:x?claveDe(pos,x):null,pensada:pen==="auto"?null:pen==="larga"?"CPP":pen,larga:pen==="larga",pidio_recomendacion:ej.pidio,
    recomendada:ej.ia&&ej.ia.recomendada,segundos:Math.round((Date.now()-ej.inicio)/1000)});
  if(!intento)return;
  guardarIntento(intento);
  ej.intento=intento;ej.ve=x?"tu":"autor";sel=sug=null;pinta();
}
/* La tuya, la del autor y la de la IA: las tres se miran en la misma mesa. */
function vistas(){
  const pos=posicionEjercicio(ej.e),i=ej.intento,sol=ej.e.solucion,r=[];
  // lo anotado como error o dudoso no se presenta como solucion
  const vd=(ej.e.partida.jugadas[ej.e.n-1]||{}).veredicto,mala=vd==="error"||vd==="dudosa";
  if(i.ficha){
    const misma=i.clave===claveDe(pos,sol),admitida=(sol.tambien||[]).some(x=>i.clave===claveDe(pos,x));
    r.push({id:"tu",nom:"La tuya",ficha:i.ficha,lado:i.lado,pensada:i.pensada,larga:i.larga,
      texto:mala?(misma?`Es la que se jugó, anotada como ${vd}.`:`Lo que se jugó está anotado como ${vd}.`)
        :admitida?"El autor también la admite.":!misma?"El autor jugó otra.":!sol.pensada||!i.pensada||marcaDe(i)===marcaDe(sol)?"Coincide con la del autor.":"Misma ficha que el autor; cambia la pensada."});
  }
  r.push({id:"autor",nom:mala?"Lo jugado":"La del autor",ficha:sol.ficha,lado:sol.lado,pensada:sol.pensada,larga:sol.larga,
    texto:(mala?`Anotada como ${vd}. `:"")+(frase(ej.e.explicacion)||"Es la jugada que se hizo en la partida.")});
  const o=ej.ia&&ej.ia.opciones[0];
  if(o){
    const m=[...new Set(o.pensadas.map(p=>p.marca))];
    r.push({id:"ia",nom:"La de la IA",ficha:o.ficha,lado:o.lado,pensada:m.length===1?m[0]:null,
      texto:frase(o.razones.slice(0,2).map(x=>x.texto).join("; "))||"Sin razones de peso."});
  }
  return r;
}

/* ================= PANELES DE LA MESA ================= */
const opciones=(o,v)=>Object.keys(o).map(k=>`<option value="${k}"${String(v)===k?" selected":""}>${o[k]}</option>`).join("");
const casilla=(k,t,ayuda)=>`<label class="campo"><span>${t}${ayuda?`<small>${ayuda}</small>`:""}</span><input type="checkbox" data-aj="${k}"${aj[k]?" checked":""}></label>`;
const mayus=t=>t[0].toUpperCase()+t.slice(1);
function panelMesa(){
  const conv=convenioDe(juego.partida).convenio;
  dpanel("Mesa",`<div class="btnrow grow"><button class="btn gold" id="mNueva">Repartir otra mano</button><button class="btn" id="mMano">Repartir a mano</button></div>
    <label class="campo">Quién sale <select class="txtcampo" id="mSale">${opciones({r:"Al azar",0:"Tú",1:"Derecha",2:"Compañero",3:"Izquierda"},aj.sale)}</select></label>
    ${casilla("vista","Ver todas las fichas")}${casilla("todos","Juego yo por los cuatro")}
    ${casilla("estrella","Estrella ★ en la mejor jugada","La IA la elige viendo las cuatro manos.")}
    <div class="btnrow"><button class="btn" id="mFin">Que terminen la mano solos</button></div>
    <h3>Cómo informan</h3>
    <label class="campo">Convenio de salida <select class="txtcampo" id="mConv">${opciones(Object.fromEntries(SALIDAS.map(x=>[x,mayus(TXT_SALIDA[x])])),conv)}</select></label>
    ${[0,1,2,3].map(p=>`<label class="campo">Sistema: ${ROLE[p]} <select class="txtcampo" data-sis="${p}">${opciones(Object.fromEntries(SISTEMAS.map(x=>[x,mayus(NOMBRE_SIS[x])])),cfgEn(p).sistema)}</select></label>`).join("")}
    ${casilla("larga","Existe la pensada larga","Aparece junto a SPP y CPP. Los demás la usan si están encabezados y juegan por el otro lado.")}
    <h3>Estudiar</h3>
    <div class="btnrow"><button class="btn" id="mProb">Probabilidad de ganar</button><button class="btn" id="mMasiva">Simular muchas rondas</button>
      <button class="btn" id="mTorneo">Torneo de sistemas</button><button class="btn" id="mVivo">Asistente en vivo</button></div>`);
  $("#mNueva").onclick=()=>{reparte();clearPanel();};
  $("#mMano").onclick=()=>{ej=null;Reparto.abre();clearPanel();};
  $("#mSale").onchange=ev=>{aj.sale=ev.target.value;guardaAjustes();};
  $("#mFin").onclick=()=>{hastaElFinal();clearPanel();};
  document.querySelectorAll("#dpanel [data-aj]").forEach(c=>c.onchange=()=>{aj[c.dataset.aj]=c.checked;sel=sug=null;
    if(c.dataset.aj==="larga"){if(pen==="larga")pen="auto";if(!juego.soloLectura)juego.partida.larga=aj.larga;}
    guardaAjustes();pinta();});
  // cambia la mano de la mesa (si es tuya) y las que vengan
  $("#mConv").onchange=ev=>{convenioMesa=ev.target.value;if(!juego.soloLectura)juego.partida.convenio=convenioMesa;guardaAjustes();sug=null;pinta();};
  document.querySelectorAll("#dpanel [data-sis]").forEach(s=>s.onchange=()=>{
    const p=+s.dataset.sis;sistemas[p]={sistema:s.value,salida:null};
    if(!juego.soloLectura)juego.partida.jugadores[L4[p]].sistema=s.value;
    guardaAjustes();sug=null;pinta();
  });
  $("#mProb").onclick=panelProbabilidad;$("#mMasiva").onclick=abrirMasiva;$("#mTorneo").onclick=panelMatriz;
  $("#mVivo").onclick=()=>{clearPanel();espera();liveRestart();show("liveSetup");};
}
function panelMarcas(){
  dpanel("Marcas CPP y SPP",`<p>¿Cuándo se ven en la mesa?</p>${Object.entries({
    siempre:["Siempre","Cada ficha conserva su marca."],
    ultima:["Hasta la siguiente jugada","Se ve y desaparece: te toca recordarla."],
    nunca:["Nunca","Solo te guía el ritmo con que juegan."],
  }).map(([k,[t,s]])=>`<div class="item"><div>${t}<small>${s}</small></div><button class="btn${aj.marcas===k?" gold":""}" data-marcas="${k}" aria-pressed="${aj.marcas===k}">${aj.marcas===k?"Elegido":"Elegir"}</button></div>`).join("")}
    ${casilla("ritmo","Jugar al ritmo de la pensada","SPP rápido, CPP lento, CPP larga más aún. También al avanzar y al reproducir.")}`);
  document.querySelectorAll("#dpanel [data-marcas]").forEach(b=>b.onclick=()=>{aj.marcas=b.dataset.marcas;guardaAjustes();pinta();panelMarcas();});
  $("#dpanel [data-aj]").onchange=ev=>{aj.ritmo=ev.target.checked;guardaAjustes();};
}
/* Una ficha de la mesa: quien la jugo, su marca (se puede corregir la de
   cualquiera) y el camino a esa jugada. Si la marca esta oculta, primero
   pregunta si la recuerdas. */
function panelFicha(i,respuesta){
  const s=escena(),j=s.partida.jugadas[i],p=SEAT_DE(j.jugador);
  if(respuesta===undefined&&j.pensada&&!seVe(i,ultima(s.pos))){
    dpanel(j.ficha,`<p>La jugó <b>${nombre(p)}</b>. ¿Recuerdas con qué pensada?</p><div class="btnrow grow">${["SPP","CPP",...(s.partida.jugadas.some(x=>x.larga)?["CPP larga"]:[]),""].map(v=>`<button class="btn" data-rec="${v}">${v||"No recuerdo"}</button>`).join("")}</div>`);
    document.querySelectorAll("#dpanel [data-rec]").forEach(b=>b.onclick=()=>panelFicha(i,b.dataset.rec));
    return;
  }
  const fija=ej||juego.soloLectura;
  dpanel(j.ficha,`${respuesta===undefined?"":`<p><b>${!respuesta?"Era "+marcaDe(j):respuesta===marcaDe(j)?"Correcto: "+marcaDe(j):"No: era "+marcaDe(j)}.</b></p>`}
    <p>La jugó <b>${nombre(p)}</b> en la jugada ${i+1}, ${marcaDe(j)||"sin marca"}. ${queInforma(s.partida,i+1)}</p>
    ${fija?"":`<p>Si no estás de acuerdo con la pensada, cámbiala:</p><div class="pest" role="group" aria-label="Pensada">${["SPP","CPP",...(aj.larga||j.larga?["CPP larga"]:[]),""].map(v=>`<button data-cambia="${v}" aria-pressed="${marcaDe(j)===v}">${v||"Sin marca"}</button>`).join("")}</div>`}
    ${ej?"":`<div class="btnrow grow"><button class="btn" id="fIr">Ir a esta jugada</button><button class="btn" id="fAnota">${juego.soloLectura?"Ver la anotación":"Anotar y comparar"}</button></div>`}`);
  document.querySelectorAll("#dpanel [data-cambia]").forEach(b=>b.onclick=()=>{
    j.pensada=b.dataset.cambia.slice(0,3)||null;
    if(b.dataset.cambia==="CPP larga")j.larga=true;else delete j.larga;
    if(enBiblioteca(juego.partida.id))guardarAnotacion();
    pinta();panelFicha(i,respuesta===undefined?undefined:marcaDe(j));
  });
  if(!ej){$("#fIr").onclick=()=>{ir0(i+1);clearPanel();};$("#fAnota").onclick=()=>{ir0(i+1);panelJugada(i+1);};}
}
function ir0(n){rep=false;sel=sug=null;pausa=true;irAJugada(n);}

/* ---- mandos ---- */
function espera(){para();rep=false;pinta();}
function quieta(){limpia();pausa=true;pinta();}
function suelta(){if(sel||sug){sel=sug=null;pinta();}}
const HACE={
  volver(){ej=null;limpia();ciclo();},
  porque(){compararEjercicio(ej.e,ej.intento,ej.ia);},
  repetir(){ejercicio(ej.e.id,ej.ids);},
  responder(){responde(sel);},
  nose(){responde(null);},
  sugerir(){
    para();rep=false;sel=null;
    if(sug)sug=null;
    else if(ej){ej.pidio=true;const e=ej.e;sug=consejo(e.partida,e.n-1,ej.yo);}
    else sug=consejo(juego.partida,juego.n,posAhora().current);
    pinta();
  },
  pasa(){pausa=false;pon({jugador:escena().yo,pase:true});},
  sigue(){juego.n=juego.partida.jugadas.length;pausa=false;ciclo();},
  otra(){reparte();ciclo();},
  reproduce(){rep=!rep;pausa=true;ciclo();},
  historial(){panelHistorial();},
  analisis(){if(PanelAnalisis.abierto())clearPanel();else PanelAnalisis.abre();},
  partidas(){panelPartidas("guardar");},
  ejercicios(){panelEjercicios();},
  marcas:panelMarcas, mesa:panelMesa,
};
barraEl.addEventListener("click",ev=>{
  const b=ev.target.closest("button");if(!b||b.disabled||Reparto.activo())return;
  const d=b.dataset;
  if(d.b){if(HACE[d.b])HACE[d.b]();}   // los "r…" son de reparto.js
  else if(d.ir!==undefined)ir(+d.ir);
  else if(d.pen){pen=d.pen;pinta();}
  else if(d.ve){ej.ve=d.ve;pinta();}
  else if(d.mv)ejercicio(ej.ids[ej.ids.indexOf(ej.e.id)+(+d.mv)],ej.ids);
});
mesa.addEventListener("click",ev=>{
  const b=ev.target.closest("button");if(!b||b.disabled||arrastro||Reparto.activo())return;
  const d=b.dataset;
  if(d.k)toca(d.k);
  else if(d.elige!==undefined)eligePunta(d.elige);
  else if(d.ver)panelFicha(+d.ver);
  else if(d.porque!==undefined){
    const s=escena(),m=ej?null:mejorViendoTodo(s.pos);
    panelSugerir(sug.s,m?{k:m.k,side:m.side}:null);
  }
});
document.addEventListener("keydown",ev=>{
  if(ev.key!=="ArrowLeft"&&ev.key!=="ArrowRight")return;
  if(/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)||ej||!libre()||!juego)return;
  if(ev.key==="ArrowLeft"&&juego.n)ir(juego.n-1);
  if(ev.key==="ArrowRight"&&juego.n<juego.partida.jugadas.length)ir(juego.n+1);
});

/* para el analisis: desde donde se mira y si se pueden mirar otras manos */
function vista(){const s=escena();return Object.assign({libre:!juego.partida.manos.S||aj.vista||aj.todos||!!s.pos.fin},s);}

return {vista,ficha,corto,ponBarra,grupo,boton,pinta,ciclo,espera,quieta,suelta,ejercicio,nuevaMano,reparte,recogeVivo,medida};
})();

/* ================= ARRANQUE ================= */
show("simGame");
Mesa.reparte();
new ResizeObserver(()=>Mesa.pinta()).observe($("#mesa"));
// si la app se abre con #p=..., manda la partida compartida
if(location.hash.indexOf("p=")>=0){Mesa.quieta();abrirDesdeEnlace();}
else Mesa.ciclo();

// registro del service worker (para funcionar sin conexión / instalable)
if("serviceWorker" in navigator){
  window.addEventListener("load",()=>{
    try{ navigator.serviceWorker.register(new URL("sw.js",location.href)); }catch(e){}
  });
}
