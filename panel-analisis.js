"use strict";
/* ================= MODO DE ANALISIS =================
   Un panel que se queda abierto mientras juegas o te mueves por la mano, y
   cuenta que se sabe en cada momento desde tu asiento. La logica esta en
   analisis.js; aqui se escribe en palabras. Tres pestañas: lo que se sabe,
   que jugar segun la IA, y tu mano. */
const PanelAnalisis=(()=>{
let pest="sabe", desde=null, pintado="", turno=0;
const abierto=()=>!$("#panel").hidden&&$("#panel").dataset.modo==="analisis";
const lista=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+(/^i/i.test(a[a.length-1])?" e ":" y ")+a[a.length-1];
const palo=(v,n)=>n===1?["blanca","uno","dos","tres","cuatro","quinto","seis"][v]:NOMBRE_PALO[v];
const pct=p=>p>0&&p<.01?"<1%":p<1&&p>.99?">99%":Math.round(p*100)+"%";
const fichasDe=a=>`<div class="fichas">${a.map(k=>tileK(k,"sm")).join("")}</div>`;

function abre(){desde=null;pinta(true);}
/* La mesa avisa en cada cambio; si nada cambio, no se toca. */
function refresca(){if(abierto())pinta(false);}
function pinta(forzar){
  const v=Mesa.vista(),yo=v.libre&&desde!==null?desde:v.yo;
  const clave=JSON.stringify([juego.partida.jugadas.slice(0,juego.n),juego.partida.manos,juego.partida.jugadores,juego.partida.convenio,yo,v.libre,pest]);
  if(!forzar&&clave===pintado)return;
  pintado=clave;turno++;
  const e=estadoPara(juego.partida,juego.n,yo),s=e&&Analisis.saber(e);
  const arriba=$("#dpanel").scrollTop,seguia=abierto();
  dpanel("Análisis",`<div class="pest" role="group" aria-label="Qué ver">${[["sabe","Qué se sabe"],["jugar","Qué jugar"],["mano",yo?"Su mano":"Mi mano"]]
      .map(([k,t])=>`<button data-pest="${k}" aria-pressed="${pest===k}">${t}</button>`).join("")}</div>
    ${v.libre?`<label class="campo">Visto desde <select class="txtcampo" id="anDesde">${[0,1,2,3].map(p=>`<option value="${p}"${p===yo?" selected":""}>${ROLE[p]}</option>`).join("")}</select></label>`:""}
    ${!e?"<p>No se conoce esa mano, así que no hay desde dónde analizar.</p>":!s?"<p>Lo jugado no cuadra: alguien pasó teniendo ficha, o falta una jugada por anotar.</p>"
      :pest==="mano"?htmlMano(yo,e):pest==="jugar"?htmlJugar(e,s):htmlSabe(e,s)}`);
  $("#panel").dataset.modo="analisis";
  if(seguia&&!forzar)$("#dpanel").scrollTop=arriba;
  document.querySelectorAll("#dpanel [data-pest]").forEach(b=>b.onclick=()=>{pest=b.dataset.pest;pinta(true);});
  if($("#anDesde"))$("#anDesde").onchange=ev=>{desde=+ev.target.value;pinta(true);};
  if(e&&s&&pest==="jugar")calcula(e,s,turno);
  if(!seguia)Mesa.ciclo();                 // aqui la mano sigue con el panel abierto
}

/* ---- que se sabe ---- */
function htmlSabe(e,s){
  const L=Analisis.lecturas(e,s),D=Analisis.dobles(e,s,L),puntas=e.ends?[...new Set(e.ends)]:[];
  const seguro=[];
  s.jugadores.forEach(x=>{
    if(x.fallas.length&&x.descartadas.length)seguro.push(`<p><b>${ROLE[x.jugador]}</b> no tiene ${x.fallas.map(v=>NOMBRE_PALO[v]).join(" ni ")}: pasó. Quedan descartadas ${x.descartadas.length} fichas:</p>${fichasDe(x.descartadas)}`);
    if(x.seguras.length)seguro.push(`<p><b>${ROLE[x.jugador]}</b> tiene seguro:</p>${fichasDe(x.seguras)}`);
  });
  const deNumero=v=>{
    const n=s.numeros[v];
    return `<p><b>${conMayuscula(NOMBRE_PALO[v])}</b>: ${n.jugadas.length} en la mesa, ${n.mias.length} ${e.yo?"en su mano":"en tu mano"} y ${n.fuera.length} fuera.
      ${n.fuera.length?(n.pueden.length===1?`Todas las tiene ${ROLE[n.pueden[0]]}.`:`Las pueden tener ${lista(n.pueden.map(p=>ROLE[p]))}.`):""}</p>${n.fuera.length?fichasDe(n.fuera):""}`;
  };
  return `<table class="sabe"><tr><th></th>${[0,1,2,3,4,5,6].map(v=>`<th${puntas.includes(v)?' class="punta"':""}>${v}</th>`).join("")}</tr>
      ${s.jugadores.map(x=>`<tr><th>${ROLE[x.jugador]}<small>${x.quedan} ficha${x.quedan===1?"":"s"}</small></th>${x.numeros.map(q=>
        `<td class="${q.max===0?"no":q.min?"si":""}">${q.max===0?"no":q.min?(q.min===q.max?q.min:q.min+"+"):pct(q.p)}</td>`).join("")}</tr>`).join("")}</table>
    <p class="muted">Probabilidad de que tenga alguna ficha de cada número, solo por lo jugado y los pases. «No» y los números en verde (cuántas tiene) son seguros.</p>
    <h3>Seguro</h3>${seguro.join("")||"<p>Nadie ha pasado: todavía no se descarta nada.</p>"}
    ${Analisis.reventadas(e,s).map(r=>`<h3>Reventadas de ${ROLE[r.jugador]}</h3><p>Solo ${ROLE[r.jugador]} puede jugar el ${r.punta}. ${r.genera.length===1?"Generaría":`Tiene ${r.genera.length} formas y puede generar`}:</p>${r.genera.map(g=>
        `<div class="item">${tileK(g.ficha,"sm")}<div>${g.v===r.punta?`El doble: deja el ${g.v}`:`Genera el <b>${g.v}</b>`}<small>${g.v===r.punta?"":g.mias.length?`${e.yo?"Tiene":"Tienes"} ${g.mias.length} ${palo(g.v,g.mias.length)}: ${g.mias.join(", ")}`:`${e.yo?"No tiene":"No tienes"} ${NOMBRE_PALO[g.v]}`}</small></div></div>`).join("")}`).join("")}
    ${(c=>c.length?`<h3>Encabezado</h3>${c.map(x=>htmlEncabezado(x,e)).join("")}`:"")(Analisis.encabezados(e,s))}
    ${puntas.length?`<h3>En las puntas</h3>${puntas.map(deNumero).join("")}
      <details><summary>Los demás números</summary>${[0,1,2,3,4,5,6].filter(v=>!puntas.includes(v)).map(deNumero).join("")}</details>`:""}
    ${L.length?`<h3>Lo que dicen las pensadas</h3><p class="muted">Vale si quien jugó informa así. No es seguro.</p>${L.slice().reverse().map(htmlLectura).join("")}`:""}
    ${D.length?`<h3>${e.yo?"Sus":"Tus"} dobles</h3>${D.map(d=>htmlDoble(d,e)).join("")}`:""}`;
}
const cuantasQuedan=o=>{
  if(!o.max)return `no le quedan ${NOMBRE_PALO[o.numero]}`;
  if(o.min)return `le queda${o.min>1?"n":""} al menos ${o.min} ${palo(o.numero,o.min)}`;
  return o.max<7?`le queda${o.max>1?"n":""} como mucho ${o.max} ${palo(o.numero,o.max)}`:"";
};
function htmlLectura(l){
  const cab=`<b>${ROLE[l.jugador]}</b> ${l.esSalida?"salió con":"jugó"} ${l.ficha} ${l.pensada}${l.larga?" larga":""}`;
  if(l.esSalida||!l.opciones.length&&!l.cabeza)return `<div class="item"><div>${cab}<small>${conMayuscula(l.dice)}.</small></div></div>`;
  return `<div class="item"><div>${cab}${l.opciones.map(o=>{
    const q=cuantasQuedan(o),como=o.sistema?`Si habla en ${NOMBRE_SIS[o.sistema]}${o.peso<1?` (${pct(o.peso)})`:""}: `:"";
    return `<small${o.cuadra?"":' class="tachada"'}>${como}${o.dice}${q?`; ahora ${q}`:""}.${o.cuadra?"":" No cuadra con lo que se sabe seguro."}</small>`;
  }).join("")}${l.cabeza?htmlCabeza(l.cabeza):""}${l.cuadre?`<small><b>Cuadre informativo:</b> ${textoCuadre(l.cuadre,l.pensada)}.</small>`:""}</div></div>`;
}
function htmlCabeza(c){
  if(c.tipo==="larga")return `<small>${c.p===1?`Estaba encabezado por el ${c.v}, con ${c.ficha},`:`Si estaba encabezado por el ${c.v}, con ${c.ficha} (${pct(c.p)}),`} pensó largo y jugó por el otro lado: no le interesa jugar la cabeza por alguna razón, quizá por no dar la piedra del oponente.</small>`;
  return `<small${c.cuadra?"":' class="tachada"'}>Estaba encabezado por el ${c.v} y se fue de la cabeza ${c.tipo==="spp"
    ?`SPP: no tenía ${NOMBRE_PALO[c.otra]} para el otro lado y le gusta el ${c.da} que da`
    :`con pensada corta: probablemente no tenía ${NOMBRE_PALO[c.otra]} para el otro lado, y no le gusta el ${c.da} que da`}.${c.cuadra?"":" No cuadra con lo que se sabe seguro."}</small>${
    c.ahorca?`<small>${c.ahorcaSeguro?`Ahorcó el ${c.ahorca}.`:`Si no tenía el ${c.ahorca}, lo ahorcó.`}</small>`:""}`;
}
/* quien esta encabezado ahora, y con que */
const listaP=a=>lista(a.map(x=>x.p===1?ROLE[x.jugador]:`${ROLE[x.jugador]} (${pct(x.p)})`));
function htmlEncabezado(c,e){
  const de=c.mio?e.yo||null:c.pueden.length===1?c.pueden[0].jugador:null;
  const quien=c.mio&&!e.yo?`Estás encabezado por el <b>${c.v}</b>`:de!==null?`${ROLE[de]} está encabezado por el <b>${c.v}</b>`:`Quien tenga esta ficha está encabezado por el <b>${c.v}</b>: ${listaP(c.pueden)}`;
  const doble=c.ficha===c.v+"-"+c.v?"":!c.doble?`El ${c.v}-${c.v} ya se jugó.`
    :c.dobleMio?(c.mio?`También ${e.yo?"tiene":"tienes"} el ${c.doble}.`:`${e.yo?"Tiene":"Tienes"} el ${c.doble}: te lo pueden ahorcar.`)
    :`El ${c.doble} está fuera y se puede ahorcar. Lo tiene ${c.dobleEn.length>1?"uno de estos: ":""}${listaP(c.dobleEn)}.`;
  return `<div class="item">${tileK(c.ficha,"sm")}<div>${quien}<small>${doble}</small></div></div>`;
}
/* puedes cuadrar a dos numeros: lo que oye tu compañero con cada uno */
function htmlCuadre(e,s,legales){
  if(!e.ends)return "";
  const v=e.ends.map(a=>legales.map(x=>cuadreInformativo(e.secuencia,e.yo,x.ficha,a)).find(Boolean)).filter(Boolean);
  if(v.length<2)return "";
  const f=[v[0].salida,v[0].otro].sort().join("-"),linea=(c,p)=>`<p><b>${f}${p?" "+p:""}</b>: ${textoCuadre(c,p)}.</p>`;
  return `<h3>Cuadre informativo</h3>`+v.sort((a,b)=>b.alSalidor-a.alSalidor).map(c=>c.alSalidor?linea(c,"CPP")+linea(c,"SPP"):linea(c,"")).join("");
}
/* antes de jugar: lo que oiria tu compañero segun la pensada */
function htmlDirias(e,s,legales){
  return Analisis.encabezados(e,s).filter(c=>c.mio&&c.otra!==c.v&&e.ends).map(c=>{
    const t=c.ficha.split("-").map(Number),da=t[0]===c.v?t[1]:t[0],hay=legales.some(x=>x.ficha!==c.ficha&&x.ficha.split("-").includes(String(c.otra)));
    if(da===c.v)return "";
    return `<h3>Qué diría tu pensada</h3><p>${e.yo?"Está":"Estás"} encabezado por el <b>${c.v}</b> con ${c.ficha}.${c.doble&&!c.dobleMio?` Si la ${e.yo?"juega, ahorca":"juegas, ahorcas"} el ${c.doble}.`:""}</p>
      ${da===c.otra?"":`<p><b>${c.ficha} SPP</b>: no hay ${NOMBRE_PALO[c.otra]} para el otro lado y gusta el ${da}.</p><p><b>${c.ficha} CPP</b>: probablemente no hay ${NOMBRE_PALO[c.otra]}, y el ${da} no gusta.</p>`}
      ${hay&&e.larga?`<p><b>Por el ${c.otra} con pensada larga</b>: no interesa jugar la cabeza por alguna razón, quizá por no dar la piedra del oponente.</p>`:""}`;
  }).join("");
}
function htmlDoble(d,e){
  const n=NOMBRE_PALO[d.v],comp=ROLE[(e.yo+2)%4];
  const deComp=d.companero?` ${comp} tiene seguro ${d.companero}.`:d.companeroDice?` Por su pensada, ${comp} tendría al menos ${d.companeroDice}.`:"";
  const t=d.abierto?`El ${d.v} está abierto: se puede jugar ya. Quedan ${d.fuera} ${palo(d.v,d.fuera)} fuera.${deComp}`
    :d.muerto?`Ya no se puede jugar: no queda ningún ${palo(d.v,1)} que lo abra.`
    :`Quedan ${d.fuera} ${palo(d.v,d.fuera)} fuera y ${d.mias||"ninguna"} más en ${e.yo?"su":"tu"} mano para abrirlo.${deComp}`;
  return `<div class="item">${tileK(d.ficha,"sm")}<div><small>${t}</small></div></div>`;
}

/* ---- que jugar ---- */
function htmlJugar(e,s){
  const v=Mesa.vista();
  if(v.pos.fin)return "<p>La mano ya terminó.</p>";
  if(v.pos.current!==e.yo)return `<p>Le toca a <b>${ROLE[v.pos.current]}</b>. ${e.ends?`Pasa ${pct(Analisis.probPasa(s,v.pos.current,e.ends))} de las veces, por lo que se sabe.`:""}</p>`;
  if(!v.legales.length)return `<p>No hay ficha para el ${lista([...new Set(e.ends)])}: toca pasar.</p>`;
  return `<p id="anCuenta">Probando repartos posibles…</p><div id="anLista"></div>${htmlDirias(e,s,v.legales)}${htmlCuadre(e,s,v.legales)}`;
}
/* Cada jugada se prueba en los MISMOS repartos imaginados, para compararlas
   de igual a igual. Va por tandas para no parar la pantalla. */
function calcula(e,s,mio){
  const op=Mesa.vista().legales.map(x=>({x:x,gana:0,puntos:0,dif:[]}));
  if(!$("#anLista"))return;
  const TANDA=100,TOTAL=3000;
  let hechos=0,mesas=null;
  const sigue=()=>{
    if(mio!==turno||!$("#anLista"))return;
    if(!mesas)mesas=Analisis.repartos(e,s,TOTAL);
    for(let i=0;i<TANDA&&hechos<TOTAL;i++,hechos++){
      // al salteado: los repartos parecidos vienen seguidos
      const manos=mesas[(hechos*7919)%TOTAL];
      op.forEach(o=>{
        const h=manos.map(m=>m.slice()),st={ends:e.ends?e.ends.slice():null,sequence:[]};
        h[e.yo].splice(h[e.yo].indexOf(o.x.ficha),1);
        placeOnBoard(st,o.x.ficha,o.x.lado||"D");
        const r=h[e.yo].length?playoutRandom({hands:h,ends:st.ends,current:(e.yo+1)%4,passes:0,starter:e.salidor},1.1)
          :roundScore(h.map(m=>new Set(m)),teamOf(e.yo),"domino",0,e.salidor,e.yo);
        const w=r.winTeam===null?.5:r.winTeam===teamOf(e.yo)?1:0;
        o.gana+=w;o.puntos+=r.winTeam===null?0:w?r.points:-r.points;o.dif.push(w);
      });
    }
    muestra(e,s,op,hechos,TOTAL);
    if(hechos<TOTAL)setTimeout(sigue,0);
  };
  setTimeout(sigue,30);
}
function muestra(e,s,op,n,total){
  const orden=op.slice().sort((a,b)=>b.gana-a.gana),mejor=orden[0];
  // dos jugadas van a la par si su diferencia cabe en el azar de la muestra
  const par=o=>{
    if(o===mejor)return true;
    const d=o.dif.map((w,i)=>mejor.dif[i]-w),m=d.reduce((a,b)=>a+b,0)/n,v=d.reduce((a,b)=>a+(b-m)*(b-m),0)/n;
    return m<=2*Math.sqrt(v/n);
  };
  const pares=orden.filter(par),sug=n===total?sugerirJugada(e):null,c=sug&&sug.recomendada;
  const lado=x=>x.lado?` por la ${x.lado==="I"?"izquierda":"derecha"}`:"";
  $("#anCuenta").innerHTML=n<total?`Probando repartos posibles… ${Math.round(n/total*100)}%`
    :orden.length===1?`Es la única jugada.`
    :`${pares.length>1?`Van a la par <b>${lista(pares.map(o=>o.x.ficha+(pares.filter(q=>q.x.ficha===o.x.ficha).length>1?lado(o.x):"")))}</b>: la diferencia es menor que el error de la cuenta.`:`La IA juega <b>${mejor.x.ficha}</b>${lado(mejor.x)}.`}
      ${c?`Por los criterios del Taller, Sugerir juega <b>${norma(c.ficha)}</b>${c.punta==="I"?" por la izquierda":c.punta==="D"?" por la derecha":""}${sug.pensada?" "+sug.pensada.marca+(sug.pensada.larga?" larga":""):""}.`:""}`;
  $("#anLista").innerHTML=orden.map(o=>{
    const q=Analisis.trasJugar(e,s,o.x),sig=q.pasa.find(x=>x.jugador===(e.yo+1)%4),p=o.gana/n,cp=q.pasa.find(x=>x.jugador===(e.yo+2)%4);
    const dice=(x,quien)=>x.p===1?`${quien} pasa seguro`:x.p===0?`${quien} contesta seguro`:`${quien} pasa ${pct(x.p)} de las veces`;
    return `<div class="item">${tileK(o.x.ficha,"sm")}<div>${o.x.lado?conMayuscula(lado(o.x).trim()):"De salida"}
      <small>Deja ${q.ends[0]} y ${q.ends[1]}. ${dice(sig,ROLE[sig.jugador])}; ${dice(cp,ROLE[cp.jugador])}.</small></div>
      <b class="gana">${pct(p)}<small>${Math.round(o.puntos/n)>0?"+":Math.round(o.puntos/n)<0?"−":""}${Math.abs(Math.round(o.puntos/n))} pts</small></b></div>`;}).join("")+
    `<p class="muted">Cuántas veces gana la pareja y puntos de media, en ${n} repartos posibles jugados hasta el final. La IA no ve las manos: las imagina según lo jugado, los pases y las pensadas.</p>`;
}
const norma=k=>k.split("-").sort().join("-");
return {abre,refresca,abierto};
})();
