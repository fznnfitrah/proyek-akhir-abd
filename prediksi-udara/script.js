/* ===== PENGATURAN: sesuaikan dengan model Anda ===== */
const CONFIG={
  ENDPOINT:"/api",
  MODEL_URL:{},
  AMBANG:{sedang:35.5,berat:75},
  FITUR:["temperature_2m","relative_humidity_2m","precipitation","wind_speed_10m","surface_pressure"],
  OPENMETEO_BASE:"https://api.open-meteo.com",
  OPENMETEO_KEY:null
};
const DAERAH=[
  {id:"jakarta",nama:"Jakarta",lat:-6.19,lon:106.84,dy:-18,zoomW:135},
  {id:"depok",nama:"Depok",lat:-6.42,lon:106.82,dy:28,zoomW:135},
  {id:"malang",nama:"Malang",lat:-7.98,lon:112.63,dy:-18,zoomW:165}
];
const fitur=c=>CONFIG.FITUR.map(k=>c[k]);

/* ===== Model ===== */
function rfPredict(m,x){let s=0;for(const t of m.trees){let i=0;while(t.l[i]!==-1)i=x[t.f[i]]<=t.t[i]?t.l[i]:t.r[i];s+=t.v[i]}return s/m.trees.length}
const cache={};
async function hitung(d,c){
  const u=CONFIG.MODEL_URL[d.id];
  if(u){cache[u]??=fetch(u).then(r=>r.json());return{nilai:rfPredict(await cache[u],fitur(c)),demo:false}}
  return{nilai:Math.min(120,Math.max(5,25+(c.relative_humidity_2m-70)*.4-c.wind_speed_10m*1.2-c.precipitation*4)),demo:true};
}
const kelas=n=>n<CONFIG.AMBANG.sedang?"ringan":n<CONFIG.AMBANG.berat?"sedang":"berat";
const KLS={ringan:"Aman",sedang:"Sedang",berat:"Berbahaya"};
const DESK={ringan:"Udara relatif bersih dan aman untuk beraktivitas di luar ruangan.",
  sedang:"Kualitas udara sedang. Kelompok sensitif sebaiknya mengurangi aktivitas berat di luar.",
  berat:"Kualitas udara berbahaya. Kurangi aktivitas luar ruangan dan gunakan masker."};
const MAX=Math.max(120,CONFIG.AMBANG.berat*1.6);
async function cuaca(d){
  const vars=[...new Set([...CONFIG.FITUR,"temperature_2m","relative_humidity_2m","wind_speed_10m","precipitation"])].join(",");
  let url=`${CONFIG.OPENMETEO_BASE}/v1/forecast?latitude=${d.lat}&longitude=${d.lon}&current=${vars}&timezone=Asia%2FJakarta`;
  if(CONFIG.OPENMETEO_KEY)url+=`&apikey=${CONFIG.OPENMETEO_KEY}`;
  const r=await fetch(url);
  if(!r.ok)throw new Error("Open-Meteo "+r.status);
  return (await r.json()).current;
}

/* ===== Peta Wilayah Administratif Pulau Jawa ===== */
const $=s=>document.querySelector(s),svg=$("#svg"),stage=$("#stage"),panel=$("#panel"),tooltip=$("#tooltip");
const f=n=>n.toLocaleString("id-ID",{maximumFractionDigits:1});
const px=lon=>(lon-105)*100,py=lat=>(-5.6-lat)*100,FULL=[-10,-10,1000,350];
const path=P=>"M"+P.map(p=>px(p[0]).toFixed(1)+" "+py(p[1]).toFixed(1)).join("L")+"Z";

const WILAYAH=[
  {id:"banten",nama:"Banten",stasiun:null,poly:[[105.2,-6.8],[105.35,-6.2],[106.0,-5.9],[106.45,-6.0],[106.58,-6.15],[106.50,-6.42],[106.35,-6.65],[106.3,-7.0],[105.7,-6.8]]},
  {id:"jakarta",nama:"DKI Jakarta",stasiun:0,poly:[[106.45,-6.0],[106.8,-6.1],[107.02,-6.05],[107.00,-6.32],[106.66,-6.32],[106.58,-6.15]]},
  {id:"depok",nama:"Kota Depok",stasiun:1,poly:[[106.66,-6.32],[107.00,-6.32],[106.98,-6.54],[106.62,-6.52],[106.50,-6.42],[106.58,-6.15]]},
  {id:"jabar_barat",nama:"Bogor & Sukabumi",stasiun:null,poly:[[106.35,-6.65],[106.50,-6.42],[106.62,-6.52],[106.98,-6.54],[107.15,-6.85],[107.0,-7.4],[106.5,-7.35],[106.3,-7.0]]},
  {id:"jabar_utara",nama:"Karawang & Subang",stasiun:null,poly:[[107.02,-6.05],[107.3,-5.95],[107.9,-6.2],[107.82,-6.65],[107.15,-6.85],[106.98,-6.54],[107.00,-6.32]]},
  {id:"jabar_timur",nama:"Bandung & Cirebon",stasiun:null,poly:[[107.9,-6.2],[108.3,-6.3],[108.6,-6.75],[108.55,-7.25],[108.4,-7.75],[107.7,-7.45],[107.0,-7.4],[107.15,-6.85],[107.82,-6.65]]},
  {id:"jateng_barat",nama:"Banyumas & Pekalongan",stasiun:null,poly:[[108.6,-6.75],[109.1,-6.85],[109.7,-6.85],[109.75,-7.35],[109.5,-7.75],[108.9,-7.7],[108.4,-7.75],[108.55,-7.25]]},
  {id:"jateng_tengah",nama:"Semarang & Kedu",stasiun:null,poly:[[109.7,-6.85],[110.4,-6.95],[110.7,-6.5],[111.15,-6.62],[110.95,-7.28],[110.45,-7.55],[109.75,-7.35]]},
  {id:"diy",nama:"DI Yogyakarta",stasiun:null,poly:[[109.75,-7.35],[110.45,-7.55],[110.6,-8.2],[110.1,-8.0],[109.5,-7.75]]},
  {id:"jateng_timur",nama:"Solo & Pati",stasiun:null,poly:[[111.15,-6.62],[111.4,-6.7],[111.48,-7.35],[111.1,-8.25],[110.6,-8.2],[110.45,-7.55],[110.95,-7.28]]},
  {id:"jatim_barat",nama:"Madiun & Kediri",stasiun:null,poly:[[111.4,-6.7],[112.0,-6.9],[112.28,-7.45],[112.18,-8.32],[111.8,-8.3],[111.1,-8.25],[111.48,-7.35]]},
  {id:"malang",nama:"Malang Raya",stasiun:2,poly:[[112.28,-7.45],[112.92,-7.52],[113.02,-8.36],[112.6,-8.4],[112.18,-8.32]]},
  {id:"jatim_timur",nama:"Surabaya & Tapal Kuda",stasiun:null,poly:[[112.0,-6.9],[112.6,-7.15],[112.75,-7.25],[113.2,-7.7],[114.0,-7.75],[114.4,-8.2],[114.45,-8.7],[114.0,-8.7],[113.4,-8.4],[113.02,-8.36],[112.92,-7.52],[112.28,-7.45]]},
  {id:"madura",nama:"Pulau Madura",stasiun:null,poly:[[112.75,-7.05],[113.3,-6.9],[113.9,-7.0],[114.15,-7.12],[113.6,-7.22],[112.95,-7.15]]}
];

const NS="http://www.w3.org/2000/svg";
const el=(t,a={},p=svg)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);p.append(e);return e};

svg.innerHTML=`<defs>
  <filter id="glow" x="-15%" y="-15%" width="130%" height="130%">
    <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#041018" flood-opacity="0.35"/>
  </filter>
</defs>`;

let g="";for(let lo=105;lo<=115;lo++)g+=`M${px(lo)} -10V340`;for(let la=-6;la>=-9;la--)g+=`M-10 ${py(la)}H990`;
el("path",{class:"grat",d:g});

// Siluet luar satu lapis agar bayangan tidak menumpuk antar-poligon
const layerBayangan=el("g",{class:"map-shadow",filter:"url(#glow)"});
WILAYAH.forEach(w=>el("path",{class:"shadow-shape",d:path(w.poly)},layerBayangan));

const layerWilayah=el("g",{class:"regions"});
const layerMarker=el("g",{class:"markers"});

const W=WILAYAH.map(w=>{
  const hasStation=w.stasiun!==null;
  const poly=el("path",{
    class:"region "+(hasStation?"has-station":"neutral"),
    d:path(w.poly),
    tabindex:hasStation?0:-1,
    role:hasStation?"button":"img",
    "aria-label":hasStation?`${w.nama} — Klik untuk detail kualitas udara`:`${w.nama} — Tidak ada stasiun pemantauan`
  },layerWilayah);

  const showTip=e=>{
    const rect=stage.getBoundingClientRect();
    const x=Math.min(rect.width-210,Math.max(12,e.clientX-rect.left+14));
    const y=Math.min(rect.height-76,Math.max(12,e.clientY-rect.top-12));
    tooltip.style.left=x+"px";
    tooltip.style.top=y+"px";
    if(hasStation){
      const s=S[w.stasiun];
      const stText=s.status==="ok"?`${KLS[s.kelas]} • ${f(s.nilai)} µg/m³`:(s.status==="gagal"?"Gagal memuat":"Memuat data...");
      tooltip.innerHTML=`<strong>${w.nama}</strong><span class="tip-badge ${s.kelas||""}">${stText}</span>`;
    }else{
      tooltip.innerHTML=`<strong>${w.nama}</strong><span class="tip-badge neutral">Wilayah Non-Stasiun</span>`;
    }
    tooltip.hidden=false;
  };
  const hideTip=()=>{tooltip.hidden=true};

  poly.addEventListener("mousemove",showTip);
  poly.addEventListener("mouseleave",hideTip);
  if(hasStation){
    poly.addEventListener("click",()=>pilih(w.stasiun));
    poly.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pilih(w.stasiun)}});
  }
  return{...w,poly};
});

const M=DAERAH.map((d,i)=>{
  const gr=el("g",{class:"mk",tabindex:0,role:"button","aria-label":"Buka "+d.nama},layerMarker);
  const ring2=el("circle",{class:"ring ring-delay",cx:px(d.lon),cy:py(d.lat)},gr);
  const ring=el("circle",{class:"ring",cx:px(d.lon),cy:py(d.lat)},gr);
  const c=el("circle",{class:"dot",cx:px(d.lon),cy:py(d.lat)},gr);
  const t=el("text",{class:"mk-label",x:px(d.lon)},gr);
  const sub=el("text",{class:"mk-val",x:px(d.lon)},gr);
  t.textContent=d.nama;
  sub.textContent="...";

  gr.onclick=()=>pilih(i);
  gr.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pilih(i)}};
  gr.addEventListener("mouseenter",()=>{
    const wObj=W.find(w=>w.stasiun===i);
    if(wObj)wObj.poly.classList.add("is-hovered");
  });
  gr.addEventListener("mouseleave",()=>{
    const wObj=W.find(w=>w.stasiun===i);
    if(wObj)wObj.poly.classList.remove("is-hovered");
    tooltip.hidden=true;
  });
  gr.addEventListener("mousemove",e=>{
    const rect=stage.getBoundingClientRect();
    tooltip.style.left=Math.min(rect.width-210,Math.max(12,e.clientX-rect.left+14))+"px";
    tooltip.style.top=Math.min(rect.height-76,Math.max(12,e.clientY-rect.top-12))+"px";
    const s=S[i];
    const stText=s.status==="ok"?`${KLS[s.kelas]} • ${f(s.nilai)} µg/m³`:(s.status==="gagal"?"Gagal memuat":"Memuat data...");
    tooltip.innerHTML=`<strong>${d.nama}</strong><span class="tip-badge ${s.kelas||""}">${stText}</span>`;
    tooltip.hidden=false;
  });

  return{gr,ring,ring2,c,t,sub,d};
});

const tabs=DAERAH.map((d,i)=>{const b=document.createElement("button");b.textContent=d.nama;b.onclick=()=>pilih(i);$("#tabs").append(b);return b});
const tandai=()=>tabs.forEach((b,i)=>b.setAttribute("aria-current",i===cur));

let cur=-1,vb=FULL.slice(),raf;
function apply(){
  svg.setAttribute("viewBox",vb.join(" "));
  const k=vb[2]/1000;
  M.forEach(({ring,ring2,c,t,sub,d})=>{
    c.setAttribute("r",7.5*k);c.style.strokeWidth=2.5*k+"px";
    ring.setAttribute("r",7.5*k);ring.style.strokeWidth=2*k+"px";
    ring2.setAttribute("r",7.5*k);ring2.style.strokeWidth=1.5*k+"px";
    t.style.fontSize=13.5*k+"px";t.style.strokeWidth=4*k+"px";t.setAttribute("y",py(d.lat)+d.dy*k);
    sub.style.fontSize=10.5*k+"px";sub.style.strokeWidth=3*k+"px";sub.setAttribute("y",py(d.lat)+(d.dy+(d.dy>0?13:-13))*k);
  });
}
function goVB(to){
  cancelAnimationFrame(raf);
  const from=vb.slice(),t0=performance.now(),ms=matchMedia("(prefers-reduced-motion: reduce)").matches?1:850;
  const step=n=>{let p=Math.min(1,(n-t0)/ms);p=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;vb=from.map((v,i)=>v+(to[i]-v)*p);apply();if(p<1)raf=requestAnimationFrame(step)};
  raf=requestAnimationFrame(step);
}
const box=i=>{const d=DAERAH[i],w=d.zoomW||145,h=w*.35;return[px(d.lon)-w/2,py(d.lat)-h/2,w,h]};
function pilih(i){
  cur=i;
  stage.classList.add("zoomed");
  W.forEach(w=>w.poly.classList.toggle("is-active",w.stasiun===i));
  M.forEach((m,idx)=>m.gr.classList.toggle("is-active",idx===i));
  tandai();goVB(box(i));render();
}
const geser=n=>pilih((cur+n+DAERAH.length)%DAERAH.length);
function kembali(){
  cur=-1;
  stage.classList.remove("zoomed");
  W.forEach(w=>w.poly.classList.remove("is-active"));
  M.forEach(m=>m.gr.classList.remove("is-active"));
  tandai();goVB(FULL);
}
$("#prev").onclick=()=>geser(-1);$("#next").onclick=()=>geser(1);
addEventListener("keydown",e=>{if(cur<0)return;if(e.key==="ArrowLeft")geser(-1);if(e.key==="ArrowRight")geser(1);if(e.key==="Escape")kembali()});
panel.onclick=e=>{if(e.target.id==="back")kembali();if(e.target.id==="ulang")muat(cur)};
$("#summary").onclick=e=>{const b=e.target.closest(".sum");if(b)pilih(+b.dataset.i)};

/* ===== Data per daerah ===== */
const S=DAERAH.map(()=>({status:"muat"}));
async function muat(i){
  const d=DAERAH[i],s=S[i];s.status="muat";ringkas();if(cur===i)render();
  try{
    if(CONFIG.ENDPOINT){
      const r=await fetch(`${CONFIG.ENDPOINT}/prediksi/${d.id}`);
      if(!r.ok)throw new Error("server "+r.status);
      const j=await r.json();
      Object.assign(s,{c:j.cuaca,nilai:j.nilai,kelas:j.kelas,demo:false,status:"ok"});
    }else{
      const c=await cuaca(d),h=await hitung(d,c);
      Object.assign(s,h,{c,kelas:kelas(h.nilai),status:"ok"});
    }
    M[i].gr.style.setProperty("--k",`var(--${s.kelas})`);
    M[i].sub.textContent=`${f(s.nilai)} µg/m³`;
    const wObj=W.find(w=>w.stasiun===i);
    if(wObj){
      wObj.poly.style.setProperty("--region-fill",`var(--${s.kelas}-fill)`);
      wObj.poly.style.setProperty("--region-stroke",`var(--${s.kelas})`);
      wObj.poly.dataset.kelas=s.kelas;
    }
  }catch(e){
    s.status="gagal";s.err=e.message;
    M[i].sub.textContent="Gagal";
  }
  ringkas();if(cur===i)render();
}
const IC={
  suhu:'<path d="M10 4a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z"/>',
  lembap:'<path d="M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3z"/>',
  angin:'<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7"/>',
  hujan:'<path d="M7 15a4.5 4.5 0 1 1 1.4-8.8A5.5 5.5 0 0 1 19 8.5 3.3 3.3 0 0 1 18 15zM9 18l-1 3M13 18l-1 3M17 18l-1 3"/>'
};
const tile=(k,l,v)=>`<div class="tile"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg></span><div><small>${l}</small><b>${v}</b></div></div>`;
const warna=k=>`--k:var(--${k});--kb:var(--${k}-bg)`;
function render(){
  const d=DAERAH[cur],s=S[cur];
  const foot=t=>`<div class="foot"><span>${t||""}</span><button class="back" id="back">Lihat peta Jawa</button></div>`;
  let h;
  if(s.status==="ok"){
    const c=s.c,k=s.kelas;
    h=`<div style="${warna(k)}"><h2>${d.nama}</h2>
      <p class="kelas"><i></i>${KLS[k]}</p><p class="desk">${DESK[k]}</p>
      ${s.nilai!=null?`<div class="val"><b>${f(s.nilai)}</b>µg/m³ perkiraan PM2.5</div>
      <div class="bar" style="--a:${CONFIG.AMBANG.sedang/MAX*100}%;--b:${CONFIG.AMBANG.berat/MAX*100}%"><span class="pin" style="--pos:${Math.min(100,s.nilai/MAX*100)}%"></span></div>`:""}
      ${s.demo?`<p class="demo">Mode demo: angka ini dari rumus sementara, belum dari model random forest.</p>`:""}</div>
      <div class="tiles">${tile("suhu","Suhu",f(c.temperature_2m)+" °C")}${tile("lembap","Kelembapan",f(c.relative_humidity_2m)+"%")}${tile("angin","Angin",f(c.wind_speed_10m)+" km/j")}${tile("hujan","Curah hujan",f(c.precipitation)+" mm")}</div>
      ${foot("Cuaca per "+c.time.replace("T"," ")+" WIB")}`;
  }else if(s.status==="gagal"){
    h=`<div><h2>${d.nama}</h2><p>Data gagal dimuat: ${s.err}. Periksa koneksi internet, lalu <button class="back" id="ulang">muat ulang</button></p></div>${foot()}`;
  }else{
    h=`<div><h2>${d.nama}</h2><p class="desk">Memuat data cuaca...</p></div>${foot()}`;
  }
  panel.innerHTML=h;
}
function ringkas(){
  $("#summary").innerHTML=DAERAH.map((d,i)=>{
    const s=S[i];
    const b=s.status==="ok"?`<span class="badge" style="${warna(s.kelas)}"><i></i>${KLS[s.kelas]}</span>${s.nilai!=null?`<small>${f(s.nilai)} µg/m³ perkiraan PM2.5</small>`:""}`
      :`<small>${s.status==="gagal"?"Gagal dimuat":"Memuat data..."}</small>`;
    return `<button class="sum" data-i="${i}"><b>${d.nama}</b>${b}</button>`;
  }).join("");
  const ok=S.filter(s=>s.status==="ok"),demo=ok.some(s=>s.demo),st=$("#status");
  st.className="chip"+(demo?" demo":"");
  st.textContent=S.some(s=>s.status==="muat")?"Memuat data":S.some(s=>s.status==="gagal")?"Sebagian data gagal dimuat":demo?"Mode demo":"Model aktif";
}
$("#legend").innerHTML=[
  ["ringan",`Aman — di bawah ${CONFIG.AMBANG.sedang} µg/m³`],
  ["sedang",`Sedang — ${CONFIG.AMBANG.sedang} sampai ${CONFIG.AMBANG.berat} µg/m³`],
  ["berat",`Berbahaya — di atas ${CONFIG.AMBANG.berat} µg/m³`],
  ["neutral","Wilayah Non-Stasiun (Netral)"]
].map(([k,t])=>`<li><i style="background:var(--${k})"></i>${t.replace(/\./g,",")}</li>`).join("");

apply();tandai();ringkas();DAERAH.forEach((_,i)=>muat(i));