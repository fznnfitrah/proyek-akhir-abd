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

/* ===== Peta nyata (Leaflet + ubin peta) ===== */
const $=s=>document.querySelector(s),stage=$("#stage"),panel=$("#panel");
const f=n=>n.toLocaleString("id-ID",{maximumFractionDigits:1});
const JAWA=[[-9.0,105.0],[-5.5,114.6]],ZOOM={jakarta:10.5,depok:11,malang:10.5},UP={jakarta:1,malang:1};
const WARNA={ringan:"#22c55e",sedang:"#eab308",berat:"#ef4444"};
const map=L.map("map",{zoomControl:false,zoomSnap:.25,minZoom:6.5,maxZoom:13,maxBounds:[[-12,101],[-3,118]],maxBoundsViscosity:.8}).fitBounds(JAWA);
L.control.zoom({position:"bottomright"}).addTo(map);
const gelap=matchMedia("(prefers-color-scheme: dark)").matches;
const esri=n=>`https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/{z}/{y}/{x}`;
const peta=(gelap
  ?L.layerGroup([L.tileLayer(esri("Canvas/World_Dark_Gray_Base"),{maxZoom:16,attribution:"Tiles &copy; Esri"}),L.tileLayer(esri("Canvas/World_Dark_Gray_Reference"),{maxZoom:16})])
  :L.tileLayer(esri("World_Street_Map"),{maxZoom:17,attribution:"Tiles &copy; Esri"})).addTo(map);
const topo=L.tileLayer(esri("World_Topo_Map"),{attribution:"Tiles &copy; Esri"});
const sat=L.layerGroup([L.tileLayer(esri("World_Imagery"),{attribution:"Tiles &copy; Esri"}),L.tileLayer(esri("Reference/World_Boundaries_and_Places"))]);
L.control.layers({"Peta":peta,"Topografi":topo,"Satelit":sat},null,{position:"topright"}).addTo(map);

const pin=(d,k,t)=>L.divIcon({className:"",iconSize:[0,0],html:`<div class="pin${UP[d.id]?" up":""}" style="--k:${k?`var(--${k})`:"var(--none)"}"><span class="pulse"></span><i></i><div class="tag"><b>${d.nama}</b><em>${t}</em></div></div>`});
const M=DAERAH.map((d,i)=>({
  area:L.circle([d.lat,d.lon],{radius:13000,weight:2,color:"#7a8e99",fillColor:"#7a8e99",fillOpacity:.3}).addTo(map).on("click",()=>pilih(i)),
  mk:L.marker([d.lat,d.lon],{icon:pin(d,null,"Memuat…"),title:"Buka "+d.nama}).addTo(map).on("click",()=>pilih(i))
}));
function updMarker(i){
  const d=DAERAH[i],s=S[i],ok=s.status==="ok",c=ok?WARNA[s.kelas]:"#7a8e99";
  const t=ok?(s.nilai!=null?f(s.nilai)+" µg/m³":KLS[s.kelas]):s.status==="gagal"?"Gagal":"Memuat…";
  M[i].mk.setIcon(pin(d,ok?s.kelas:null,t));
  M[i].area.setStyle({color:c,fillColor:c}).unbindTooltip().bindTooltip(`${d.nama}: ${ok?KLS[s.kelas]+" • ":""}${t}`,{sticky:true});
}

const tabs=DAERAH.map((d,i)=>{const b=document.createElement("button");b.textContent=d.nama;b.onclick=()=>pilih(i);$("#tabs").append(b);return b});
const tandai=()=>tabs.forEach((b,i)=>b.setAttribute("aria-current",i===cur));
let cur=-1;
function pilih(i){
  cur=i;stage.classList.add("zoomed");tandai();
  const d=DAERAH[i];map.flyTo([d.lat,d.lon],ZOOM[d.id],{duration:1.4});
  render();muatFC(i);
}
const geser=n=>pilih((cur+n+DAERAH.length)%DAERAH.length);
function kembali(){cur=-1;stage.classList.remove("zoomed");tandai();map.flyToBounds(JAWA,{duration:1.2})}
$("#prev").onclick=()=>geser(-1);$("#next").onclick=()=>geser(1);
addEventListener("keydown",e=>{if(cur<0)return;if(e.key==="ArrowLeft")geser(-1);if(e.key==="ArrowRight")geser(1);if(e.key==="Escape")kembali()});
panel.onclick=e=>{if(e.target.id==="back")kembali();if(e.target.id==="ulang")muat(cur);if(e.target.id==="fculang")muatFC(cur,true)};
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
    updMarker(i);
  }catch(e){
    s.status="gagal";s.err=e.message;
    updMarker(i);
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
      ${fcHTML()}${foot("Cuaca per "+c.time.replace("T"," ")+" WIB")}`;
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
].map(([k,t])=>`<li><i style="background:var(--${k})"></i>${t.replace(/\./g,",")}</li>`).join("");

tandai();ringkas();DAERAH.forEach((_,i)=>{updMarker(i);muat(i)});

/* ===== Angin: partikel bergerak ala Windy (grid Open-Meteo, interpolasi bilinear) ===== */
(()=>{
  const cv=$("#wind"),ctx=cv.getContext("2d"),LON=[],LAT=[],U=[],V=[],z0=map.getZoom();
  for(let o=105;o<=114;o+=1.5)LON.push(o);
  for(let a=-5.5;a>=-9.5;a-=1)LAT.push(a);
  let on=true,ready=false,last=0;
  const P=Array.from({length:700},()=>({lo:0,la:0,age:0,max:0}));
  const clear=()=>ctx.clearRect(0,0,cv.width,cv.height);
  map.on("movestart zoomstart move zoom",clear);
  const reset=p=>{const b=map.getBounds();p.lo=b.getWest()+Math.random()*(b.getEast()-b.getWest());p.la=b.getSouth()+Math.random()*(b.getNorth()-b.getSouth());p.age=0;p.max=60+Math.random()*80};
  P.forEach(p=>{reset(p);p.age=Math.random()*p.max});
  const vec=(lo,la)=>{
    const x=Math.max(0,Math.min(LON.length-1.001,(lo-105)/1.5)),y=Math.max(0,Math.min(LAT.length-1.001,(-5.5-la)));
    const i=x|0,j=y|0,fx=x-i,fy=y-j;
    const g=A=>A[j][i]*(1-fx)*(1-fy)+A[j][i+1]*fx*(1-fy)+A[j+1][i]*(1-fx)*fy+A[j+1][i+1]*fx*fy;
    return[g(U),g(V)];
  };
  const warnaAngin=s=>s<2?"rgba(190,234,255,.85)":s<5?"rgba(255,255,255,.9)":s<9?"rgba(255,240,150,.95)":"rgba(255,170,100,1)";
  function tick(t){
    requestAnimationFrame(tick);
    if(!ready||!on||document.hidden)return;
    const dt=Math.min(.05,(t-last)/1000);last=t;
    const r=Math.min(2,devicePixelRatio||1),sz=map.getSize();
    if(cv.width!==Math.round(sz.x*r)){cv.width=Math.round(sz.x*r);cv.height=Math.round(sz.y*r)}
    const k=Math.pow(2,z0-map.getZoom());
    ctx.globalCompositeOperation="destination-out";ctx.fillStyle="rgba(0,0,0,.06)";ctx.fillRect(0,0,cv.width,cv.height);
    ctx.globalCompositeOperation="source-over";ctx.lineWidth=1.3*r;ctx.lineCap="round";
    for(const p of P){
      const[u,v]=vec(p.lo,p.la),s=Math.hypot(u,v),a=map.latLngToContainerPoint([p.la,p.lo]);
      p.lo+=u*dt*.3*k;p.la+=v*dt*.3*k;p.age++;
      const b=map.latLngToContainerPoint([p.la,p.lo]);
      ctx.strokeStyle=warnaAngin(s);ctx.beginPath();ctx.moveTo(a.x*r,a.y*r);ctx.lineTo(b.x*r,b.y*r);ctx.stroke();
      if(p.age>p.max||b.x<0||b.x>sz.x||b.y<0||b.y>sz.y)reset(p);
    }
  }
  requestAnimationFrame(tick);
  $("#wtoggle").onclick=e=>{on=!on;e.currentTarget.setAttribute("aria-pressed",on);cv.style.display=on?"block":"none";$("#wlegend").style.display=on?"flex":"none";clear()};
  const lats=[],lons=[];LAT.forEach(a=>LON.forEach(o=>{lats.push(a);lons.push(o)}));
  let url=`${CONFIG.OPENMETEO_BASE}/v1/forecast?latitude=${lats}&longitude=${lons}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=Asia%2FJakarta`;
  if(CONFIG.OPENMETEO_KEY)url+=`&apikey=${CONFIG.OPENMETEO_KEY}`;
  fetch(url).then(r=>{if(!r.ok)throw 0;return r.json()}).then(js=>{
    LAT.forEach((_,j)=>{U[j]=[];V[j]=[];LON.forEach((_,i)=>{
      const c=js[j*LON.length+i].current,a=c.wind_direction_10m*Math.PI/180;
      U[j][i]=-c.wind_speed_10m*Math.sin(a);V[j][i]=-c.wind_speed_10m*Math.cos(a);
    })});
    ready=true;
  }).catch(()=>{$("#wtoggle").hidden=true;$("#wlegend").hidden=true});
})();

/* ===== Prakiraan 7 hari ===== */
const FC=DAERAH.map(()=>({status:"kosong"}));
async function muatFC(i,paksa){
  const q=FC[i];
  if(!paksa&&(q.status==="muat"||q.status==="ok"))return;
  q.status="muat";if(cur===i)render();
  try{
    if(!CONFIG.ENDPOINT)throw new Error("butuh server Python (isi CONFIG.ENDPOINT)");
    const r=await fetch(`${CONFIG.ENDPOINT}/prakiraan/${DAERAH[i].id}`);
    if(!r.ok)throw new Error("server "+r.status);
    Object.assign(q,await r.json(),{status:"ok"});
  }catch(e){q.status="gagal";q.err=e.message}
  if(cur===i)render();
}
function grafikFC(j,berantai){
  if(!j.length||j[0].nilai==null)return"";
  const mx=Math.max(MAX,...j.map(x=>x.nilai)),X=i=>i/Math.max(1,j.length-1)*700,Y=v=>112-v/mx*104;
  const pts=j.map((x,i)=>X(i).toFixed(1)+","+Y(x.nilai).toFixed(1)).join(" ");
  const gr=(v,k)=>`<line x1="0" x2="700" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--${k})" stroke-dasharray="4 4" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="chart" viewBox="0 0 700 120" preserveAspectRatio="none" role="img" aria-label="Grafik perkiraan PM2.5 per jam selama 7 hari">${gr(CONFIG.AMBANG.sedang,"sedang")}${gr(CONFIG.AMBANG.berat,"berat")}<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
    <p class="fc-note">Garis putus-putus: batas Sedang dan Berbahaya. ${berantai?"Prakiraan dihitung berantai per jam (hasil tiap jam menjadi lag jam berikutnya), jadi makin jauh harinya makin kurang pasti.":"Prakiraan memakai cuaca per jam dari Open-Meteo; makin jauh harinya, makin besar ketidakpastian cuacanya."}</p>`;
}
function fcHTML(){
  const q=FC[cur];let b;
  if(q.status==="ok"){
    const tgl=t=>new Date(t+"T00:00:00").toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short"});
    b=`<div class="days">${q.hari.map((h,n)=>`<div class="day" style="${warna(h.kelas)}"><small>${n?tgl(h.tanggal):"Hari ini"}</small><span class="badge"><i></i>${KLS[h.kelas]}</span>${h.rata!=null?`<b>${f(h.rata)}</b><small>µg/m³ rata-rata</small>`:""}<small>${f(h.suhu_min)}–${f(h.suhu_maks)} °C</small><small>Hujan ${f(h.hujan)} mm</small></div>`).join("")}</div>${grafikFC(q.jam,q.lag!=null)}`;
  }else if(q.status==="gagal"){
    b=`<p>Prakiraan gagal dimuat: ${q.err}. <button class="back" id="fculang">coba lagi</button></p>`;
  }else{
    b=`<p class="desk">Menghitung prakiraan 7 hari (pertama kali bisa beberapa detik)...</p>`;
  }
  return `<div class="fc"><h3>Prakiraan 7 hari</h3>${b}</div>`;
}