const AND=window.PartyAndroid||null;
const KLIENT_LAN=location.port==='8090'&&location.protocol==='http:';   // stránka otvorená z hotspotu iného mobilu
const WEB='https://simonek012.github.io/arduino/party/';
const rid=n=>{const a='abcdefghijkmnpqrstuvwxyz23456789',b=crypto.getRandomValues(new Uint8Array(n));return Array.from(b,x=>a[x%a.length]).join('')};
const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const nah=n=>Math.floor(Math.random()*n);
const mies=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=nah(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const uloz=(k,v)=>{try{v==null?localStorage.removeItem('party-'+k):localStorage.setItem('party-'+k,JSON.stringify(v))}catch(_){}};
const citaj=k=>{try{return JSON.parse(localStorage.getItem('party-'+k))}catch(_){return null}};
let ja=citaj('ja');if(!ja){ja=rid(12);uloz('ja',ja)}
let meno=citaj('meno')||'';

/* ================= HRA (beží len v mobile hostiteľa) ================= */
let G=null;
/* hry s kartami: ktoré druhy kariet v nich chodia */
const KARTY={pij:['kto','ab','vsetci','nikdy','uloha','reflex'],nik:['nikdy'],kzn:['kto']};
const novaHra=(typ,kod)=>({typ,kod,host:ja,faza:'lobby',hra:'pod',o:{k:1,vie:true,tema:-1},pl:[],hraju:[],kolo:0,pouz:[]});
const hrac=id=>G.pl.find(p=>p.id===id);
function pridaj(id,m){
 m=String(m||'').trim().slice(0,16)||'Hráč';let p=hrac(id);
 const ine=G.pl.filter(x=>x.id!==id).map(x=>x.meno.toLowerCase());let z=m,i=2;while(ine.includes(z.toLowerCase()))z=m+' '+i++;
 if(p){p.meno=z;p.on=true}else if(G.pl.length<20)G.pl.push({id,meno:z,body:0,on:true});
}
function start(){
 const h=G.pl.filter(p=>p.on||G.typ==='jeden').map(p=>p.id);
 if(h.length<(G.hra==='cel'?2:3))return;
 G.hraju=h;G.kolo++;G.L={i:0,vid:false};
 if(KARTY[G.hra]){G.pil={};G.d=null;G.faza='pij';karta()}
 else if(G.hra==='pod'){
  const v=[];TEMY.forEach((t,ti)=>{if(G.o.tema<0||G.o.tema===ti)t.w.forEach((_,wi)=>v.push(ti+'.'+wi))});
  let f=v.filter(x=>!G.pouz.includes(x));if(!f.length){G.pouz=G.pouz.filter(x=>!v.includes(x));f=v}
  const x=f[nah(f.length)];G.pouz.push(x);const [ti,wi]=x.split('.').map(Number),par=mies(TEMY[ti].w[wi]);
  G.p={tema:TEMY[ti].e+' '+TEMY[ti].n,slovo:par[0],ine:par[1],kto:mies(h).slice(0,Math.min(G.o.k,h.length>=5?Math.floor((h.length-1)/2):1)),zacina:h[nah(h.length)],vie:G.o.vie,hlasy:{}};
  G.faza='debata';
 }else{
  const r=mies(h),ciel={};r.forEach((id,i)=>ciel[id]=r[(i+1)%r.length]);
  G.c={ciel,post:{},rad:null,hl:{},hotovi:[],vzdali:[]};G.faza='pis';
 }
}
/* postavu uhádol, keď to potvrdí väčšina ostatných pripojených hráčov */
const trebaHl=id=>Math.floor(G.hraju.filter(i=>i!==id&&(hrac(i)||{}).on).length/2)+1;
function spocitaj(){const c=G.c,vol=()=>G.hraju.filter(i=>!c.hotovi.includes(i)&&!c.vzdali.includes(i));
 vol().forEach(i=>{const n=(c.hl[i]||[]).length;if(n&&n>=trebaHl(i))c.hotovi.push(i)});
 const z=vol().length;if(!z||(z===1&&c.hotovi.length))koniecC()}
/* ---------- Kto pije? ---------- */
function karta(){
 if(G.typ!=='jeden')G.hraju=G.pl.filter(p=>p.on).map(p=>p.id);
 if(G.hraju.length<2){G.faza='lobby';return}
 const typy=KARTY[G.hra].filter((t,_,a)=>(G.typ!=='jeden'||t!=='reflex')&&(a.length===1||!G.d||t!==G.d.typ)),typ=typy[nah(typy.length)];
 const d=G.d={typ,n:(G.d?G.d.n:0)+1,odp:{},vysl:null};G.videne=G.videne||[];
 if(typ==='reflex'){d.cakaj=2500+nah(4500);return}
 let vo=PITIE[typ].map((_,i)=>i).filter(i=>!G.videne.includes(typ+i));
 if(!vo.length){G.videne=G.videne.filter(x=>!x.startsWith(typ));vo=PITIE[typ].map((_,i)=>i)}
 const i=vo[nah(vo.length)];G.videne.push(typ+i);d.txt=PITIE[typ][i];
 if(typ==='uloha')d.kto=G.hraju[nah(G.hraju.length)];
}
function vyhodnotKartu(){
 const d=G.d,o=d.odp,v={},ids=Object.keys(o),kr=G.o.sila||1;if(d.vysl)return;let spr='';
 const poc={};ids.forEach(i=>poc[o[i]]=(poc[o[i]]||0)+1);
 if(d.typ==='kto'){const m=Math.max(0,...Object.values(poc));Object.keys(poc).filter(k=>poc[k]===m).forEach(k=>v[k]=1);d.poc=poc}
 if(d.typ==='vsetci'||d.typ==='nikdy')ids.forEach(i=>{if(o[i]==='a')v[i]=1});
 if(d.typ==='nikdy'&&ids.length>2&&Object.keys(v).length===1){v[Object.keys(v)[0]]=2;spr='Jediný človek z partie, pije dvojnásobne!'}
 if(d.typ==='ab'){const a=poc.a||0,b=poc.b||0;d.poc={a,b};
  if(a===b&&a){ids.forEach(i=>v[i]=1);spr='Nerozhodne, pijú všetci!'}else if(!a||!b)spr='Všetci rovnako, nikto nepije.';else ids.forEach(i=>{if(o[i]===(a<b?'a':'b'))v[i]=1})}
 if(d.typ==='reflex'){const ok=ids.filter(i=>o[i]<90000).sort((x,y)=>o[x]-o[y]);ids.forEach(i=>{if(o[i]>=90000)v[i]=2});if(ok.length>1)v[ok[ok.length-1]]=1;d.casy=Object.assign({},o)}
 if(d.typ==='uloha'){const x=o[d.kto];if(x)v[x==='nie'?d.kto:x]=2}
 for(const k in v){v[k]*=kr;G.pil[k]=(G.pil[k]||0)+v[k]}
 d.vysl=v;d.spr=spr;
}
const kartaHotova=()=>{const d=G.d;return d.typ==='uloha'?!!d.odp[d.kto]:G.hraju.filter(i=>(hrac(i)||{}).on).every(i=>d.odp[i]!=null)&&Object.keys(d.odp).length>0};
function dalsi(){const h=G.hraju,c=G.c,vol=h.filter(i=>!c.hotovi.includes(i)&&!c.vzdali.includes(i));
 if(G.typ!=='jeden'){spocitaj();return}
 if(!vol.length||(vol.length===1&&c.hotovi.length)){koniecC();return}
 let i=h.indexOf(c.rad);do i=(i+1)%h.length;while(!vol.includes(h[i]));c.rad=h[i]}
function koniecC(){G.c.hotovi.forEach((id,i)=>{const p=hrac(id);if(p)p.body+=Math.max(1,3-i)});G.faza='koniec'}
function skusHru(){const c=G.c;if(G.faza==='pis'&&G.hraju.every(i=>c.post[i])){G.faza='hra';if(G.typ==='jeden')c.rad=G.hraju[nah(G.hraju.length)]}}
function vyhodnot(){
 const p=G.p,n={};Object.values(p.hlasy).forEach(v=>n[v]=(n[v]||0)+1);
 const max=Math.max(0,...Object.values(n)),top=Object.keys(n).filter(k=>n[k]===max);
 p.von=top.length===1?top[0]:null;p.chyteny=!!p.von&&p.kto.includes(p.von);
 G.hraju.forEach(id=>{const h=hrac(id);if(!h)return;
  if(p.kto.includes(id)){if(!p.chyteny)h.body+=2}
  else if(p.chyteny&&(G.typ==='jeden'||p.kto.includes(p.hlasy[id])))h.body++});
 G.faza='koniec';
}
function vyhod(id){
 G.pl=G.pl.filter(p=>p.id!==id);if(!G.hraju.includes(id))return;
 const c=G.c,rad=G.hraju.slice();
 if(G.hra==='cel'&&(G.faza==='pis'||G.faza==='hra')){
  const w=Object.keys(c.ciel).find(k=>c.ciel[k]===id);if(w)c.ciel[w]=c.ciel[id];delete c.ciel[id];delete c.post[id];
  c.hotovi=c.hotovi.filter(x=>x!==id);c.vzdali=c.vzdali.filter(x=>x!==id);
  delete c.hl[id];for(const k in c.hl)c.hl[k]=c.hl[k].filter(x=>x!==id);
  if(G.faza==='hra'&&G.typ==='jeden'&&c.rad===id)dalsi();
 }
 G.hraju=rad.filter(x=>x!==id);
 if(G.hra==='cel'&&G.faza==='hra'&&G.typ!=='jeden'&&G.hraju.length>1)spocitaj();
 if(G.faza==='koniec'||G.faza==='lobby')return;
 if(G.hraju.length<2){G.faza='lobby';return}
 if(G.hra==='pod'){
  const p=G.p;p.kto=p.kto.filter(x=>x!==id);delete p.hlasy[id];for(const k in p.hlasy)if(p.hlasy[k]===id)delete p.hlasy[k];
  if(p.zacina===id)p.zacina=G.hraju[0];
  if(!p.kto.length||G.hraju.length<3)G.faza='lobby';
  else if(G.faza==='hlas'&&G.hraju.every(i=>p.hlasy[i]))vyhodnot();
 }else if(KARTY[G.hra]){const d=G.d;delete d.odp[id];for(const k in d.odp)if(d.odp[k]===id)delete d.odp[k];if(!d.vysl){if(d.kto===id)karta();else if(kartaHotova())vyhodnotKartu()}}
 else skusHru();
}
/* m={a,v}; kto = hráč, od ktorého to prišlo */
function akcia(kto,m){
 const h=kto===G.host,v=m.v,hra=G.hraju.includes(kto);
 switch(m.a){
 case'meno':pridaj(kto,v);break;
 case'tu':{const p=hrac(kto);if(p)p.on=true;break}
 case'odist':vyhod(kto);break;
 case'typ':if(h&&G.faza==='lobby')G.hra=v==='cel'||KARTY[v]?v:'pod';break;
 case'k':if(h)G.o.k=+v;break;
 case'sila':if(h)G.o.sila=+v===2?2:1;break;
 case'dalsia':if(G.faza==='pij'&&(hra||h)&&+v===G.d.n&&(G.d.vysl||h||G.typ==='jeden'))karta();break;
 case'odp':{const d=G.d;if(G.faza!=='pij'||G.typ==='jeden'||!hra||d.vysl)break;
  const ok=d.typ==='kto'?G.hraju.includes(v):d.typ==='uloha'?kto===d.kto&&v!==kto&&(v==='nie'||G.hraju.includes(v)):d.typ==='reflex'?Number.isFinite(+v)&&+v>=0:v==='a'||v==='b';
  if(!ok||(d.typ==='reflex'&&d.odp[kto]!=null))break;d.odp[kto]=d.typ==='reflex'?Math.min(99999,Math.round(+v)):v;if(kartaHotova())vyhodnotKartu();break}
 case'vie':if(h)G.o.vie=v==='1';break;
 case'tema':if(h)G.o.tema=+v;break;
 case'start':if(h&&(G.faza==='lobby'||G.faza==='koniec'))start();break;
 case'dopite':if(h&&G.faza==='pij')G.faza='koniec';break;
 case'lobby':if(h)G.faza='lobby';break;
 case'vyhod':if(h&&v!==G.host)vyhod(v);break;
 case'hlasovat':if(h&&G.faza==='debata')G.faza='hlas';break;
 case'hlas':if(G.faza==='hlas'&&hra&&v!==kto&&G.hraju.includes(v)){G.p.hlasy[kto]=v;if(G.hraju.every(i=>G.p.hlasy[i]))vyhodnot()}break;
 case'spolu':if(h&&G.typ==='jeden'){G.p.hlasy={x:v};vyhodnot()}break;
 case'ukonci':if(h){if(G.faza==='hlas')vyhodnot();else if(G.faza==='hra')koniecC();else if(G.faza==='pij')vyhodnotKartu()}break;
 case'post':{const c=G.c,t=String(v||'').trim().slice(0,40);if(G.faza==='pis'&&hra&&t){c.post[c.ciel[kto]]=t;skusHru()}break}
 case'uhadol':{const c=G.c;if(G.faza!=='hra'||G.typ==='jeden'||!hra||v===kto||!G.hraju.includes(v)||c.hotovi.includes(v)||c.vzdali.includes(v))break;
  const l=c.hl[v]=c.hl[v]||[],x=l.indexOf(kto);x<0?l.push(kto):l.splice(x,1);spocitaj();break}
 case'vzdat':if(G.faza==='hra'&&hra&&!G.c.hotovi.includes(kto)&&!G.c.vzdali.includes(kto)){G.c.vzdali.push(kto);dalsi()}break;
 case'nie':case'mam':if(G.typ==='jeden'&&G.faza==='hra'&&kto===G.c.rad){if(m.a==='mam')G.c.hotovi.push(kto);dalsi()}break;
 }
}
/* čo smie vidieť daný hráč: vlastná postava ani podvodník sa mu do mobilu vôbec nepošlú */
function pohlad(id){
 const s={kod:G.kod,typ:G.typ,faza:G.faza,hra:G.hra,o:G.o,host:G.host,kolo:G.kolo,hraju:G.hraju,ja:id,pl:G.pl.map(p=>({id:p.id,meno:p.meno,body:p.body,on:p.on}))};
 const hr=G.hraju.includes(id);if(G.faza==='lobby')return s;
 if(KARTY[G.hra]){const d=G.d;s.pil=G.pil;s.d={typ:d.typ,n:d.n,txt:d.txt,kto:d.kto,cakaj:d.cakaj,moj:d.odp[id]==null?null:d.odp[id],hotovi:Object.keys(d.odp),vysl:d.vysl,spr:d.spr,poc:d.poc,casy:d.casy}}
 else if(G.hra==='pod'){const p=G.p,k=p.kto.includes(id);
  s.p={tema:p.tema,zacina:p.zacina,k:p.kto.length};
  if(hr){s.p.som=k&&p.vie;s.p.slovo=k?(p.vie?null:p.ine):p.slovo}
  if(G.faza==='hlas'){s.p.moj=p.hlasy[id]||null;s.p.hotovi=Object.keys(p.hlasy)}
  if(G.faza==='koniec')Object.assign(s.p,{kto:p.kto,slovo:p.slovo,ine:p.vie?null:p.ine,hlasy:p.hlasy,von:p.von,chyteny:p.chyteny});
 }else{const c=G.c;s.c={hotovi:c.hotovi,vzdali:c.vzdali,rad:c.rad};if(G.faza==='hra'&&G.typ!=='jeden'){s.c.hl={};G.hraju.forEach(i=>s.c.hl[i]={n:(c.hl[i]||[]).length,z:trebaHl(i),moj:(c.hl[i]||[]).includes(id)})}
  if(G.faza==='pis'){s.c.pisali=G.hraju.filter(i=>c.post[c.ciel[i]]);if(hr)s.c.ciel=c.ciel[id]}
  else{s.c.post={};G.hraju.forEach(i=>{if(i!==id||G.faza==='koniec'||c.hotovi.includes(i)||c.vzdali.includes(i))s.c.post[i]=c.post[i]})}
 }
 return s;
}

/* ================= SPOJENIE ================= */
let peer=null,S=null,spoj={},rezim=null,klient=null,stav='',lan=null,adresy=[],casL=null;
function rozosli(){
 uloz('hra',G);S=pohlad(ja);
 if(G.typ==='net')for(const id in spoj)spoj[id].send({t:'state',s:pohlad(id)});
 if(G.typ==='lan')G.pl.forEach(p=>{if(p.id!==ja)AND.stav(p.id,JSON.stringify({s:pohlad(p.id)}))});
 kresli();
}
function prijmi(id,d){if(!G)return;
 if(d.t==='hello'){pridaj(id,d.meno);rozosli();return}
 if(d.t==='act'&&d.m&&hrac(id)){akcia(id,d.m);
  if(d.m.a==='odist'){if(G.typ==='lan')AND.stav(id,JSON.stringify({von:1}));else if(spoj[id])spoj[id].close()}
  rozosli()}
}
function hostuj(){
 rezim='host';
 if(G.typ==='net'){
  spoj={};peer=new Peer('host',G.kod,true);stav='Pripájam sa na internet…';
  peer.on('open',()=>{stav='';keepAwake();kresli()}).on('error',()=>{stav='Bez internetu to nejde. Skús hotspot alebo jeden mobil.';kresli()}).on('gone',()=>domov());
  peer.on('connection',c=>{spoj[c.to]=c;
   c.on('data',d=>prijmi(c.to,d));
   c.on('close',()=>{if(spoj[c.to]!==c)return;delete spoj[c.to];const p=G&&hrac(c.to);if(p){p.on=false;rozosli()}})});
 }
 if(G.typ==='lan'){
  const vid={};window.lanMsg=(id,j)=>{let d;try{d=JSON.parse(j)}catch(_){return}
   vid[id]=Date.now();
   if(d.t==='tu'){const p=G&&hrac(id);if(p&&!p.on){p.on=true;rozosli()}return}prijmi(id,d)};
  AND.server(true);
  let min=Date.now();
  casL=setInterval(()=>{let zm=false;const t=Date.now(),spal=t-min>6000;min=t;
   let a=[];try{a=JSON.parse(AND.adresy())}catch(_){}
   if(a.join()!==adresy.join()){adresy=a;zm=true}
   if(spal)G.pl.forEach(p=>vid[p.id]=t);
   G.pl.forEach(p=>{if(p.id!==ja&&p.on&&t-(vid[p.id]||0)>12000){p.on=false;zm=true}});
   if(zm)rozosli()},2000);
 }
 rozosli();
}
function pripoj(kod){
 rezim='klient';S=null;stav='Pripájam sa…';uloz('miest',KLIENT_LAN?'lan':kod);
 if(KLIENT_LAN){
  let bezi=true,chyb=0;const posli=o=>fetch('/p?id='+ja,{method:'POST',body:JSON.stringify(o)}).catch(()=>{});
  const kolo=async()=>{if(!bezi)return;
   try{const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);const r=await fetch('/s?id='+ja,{cache:'no-store',signal:c.signal});const j=await r.json();clearTimeout(t);chyb=0;
    if(!bezi)return;if(j.s){stav='';prislo(j.s)}else if(j.von){domov('Hostiteľ ťa odobral z hry.');return}else posli({t:'hello',meno})}
   catch(_){if(++chyb>2&&bezi){stav='Strácam spojenie s hotspotom, skúšam znova…';kresli()}}
   if(bezi)setTimeout(kolo,900)};
  klient={send:m=>posli({t:'act',m}),koniec(){bezi=false}};posli({t:'hello',meno,znova:1});setTimeout(kolo,300);kresli();return}
 let zije=true,pokus=0;const p=peer=new Peer(ja,kod,false);let conn=null;
 const skus=()=>{if(!zije)return;conn=p.connect('host');
  conn.on('open',()=>{stav='';pokus=0;keepAwake();conn.send({t:'hello',meno})});
  conn.on('data',d=>{if(d.t==='state'&&d.s)prislo(d.s);if(d.t==='von')domov('Hostiteľ ťa odobral z hry.')});
  conn.on('close',()=>{if(zije){stav='Obnovujem spojenie…';kresli();setTimeout(skus,800)}})};
 p.on('open',skus).on('error',e=>{if(!zije)return;stav=e.type==='peer-unavailable'?'Miestnosť '+kod+' zatiaľ nevidím. Má ju hostiteľ otvorenú?':'Nejde internet, skúšam znova…';kresli();if(e.type==='peer-unavailable')setTimeout(skus,500)});
 klient={send:m=>conn&&conn.send({t:'act',m}),koniec(){zije=false;const q=p;setTimeout(()=>q.destroy(),600)}};kresli();
}
function prislo(s){if(S&&S.kolo!==s.kolo)ukaz=false;S=s;kresli()}
function rob(a,v){const m={a,v};
 if(rezim==='host'){
  const cie=a==='vyhod'?spoj[v]:null;if(cie)cie.send({t:'von'});
  if(a==='vyhod'&&G.typ==='lan')AND.stav(v,JSON.stringify({von:1}));
  const k=G.kolo;akcia(ja,m);if(G.kolo!==k)ukaz=false;
  if(cie){delete spoj[v];setTimeout(()=>cie.close(),300)}
  rozosli();
 }else if(klient)klient.send(m);
}
function domov(spr){
 if(klient){klient.koniec();klient=null}else if(peer)peer.destroy();
 if(rezim==='host'&&G&&G.typ==='lan'){clearInterval(casL);AND.server(false)}
 peer=null;spoj={};G=null;S=null;rezim=null;stav='';sprava=typeof spr==='string'?spr:'';obr='domov';uloz('hra',null);uloz('miest',null);
 if(location.search)history.replaceState(null,'',location.pathname);kresli();
}

/* ================= OBRAZOVKY ================= */
let obr='domov',ukaz=false,ist='',sprava='',vstup={},stare='',plHra='pod';
const B=(a,t,c='',v='')=>`<button data-a="${a}" data-v="${esc(v)}" class="${c}">${t}</button>`;
const istB=(a,t,c='',v='')=>B(a,ist===a+v?'Naozaj? Ťukni ešte raz':t,c+(ist===a+v?' pozor':''),v)
const M=id=>{const p=S.pl.find(p=>p.id===id);return p?esc(p.meno):'?'};
const pole=(id,ph,max,x='')=>`<input id="${id}" data-i="${id}" placeholder="${esc(ph)}" maxlength="${max}" value="${esc(vstup[id]||'')}" autocomplete="off" ${x}>`;
const qr=u=>{const q=qrcode(0,'M');q.addData(u);q.make();return `<div class="qr">${q.createSvgTag({cellSize:4,margin:0,scalable:true})}</div>`};
const prep=(a,moz,vyb)=>`<div class="seg">${moz.map(([v,t])=>B(a,t,String(v)===String(vyb)?'on':'',v)).join('')}</div>`;
const NAZ={pod:'🕵️ Podvodník',cel:'🤔 Čelovka',pij:'🍻 Kto pije?',nik:'🙊 Nikdy som',kzn:'👉 Kto z nás'};
const PRAV={pod:'Všetci dostanú rovnaké slovo, podvodník nie. Každý povie k slovu jednu vec a potom hlasujete, kto klame.',cel:'Každý vymyslí postavu niekomu inému. Ty vidíš postavy všetkých okrem svojej a otázkami na áno alebo nie zisťuješ, kto si.',pij:'Na všetkých mobiloch sa ukáže rovnaká karta: tajné hlasovanie, menšina pije, reflexy alebo úloha. Appka povie, kto pije a koľko dúškov. Funguje to aj s nealkom.',nik:'Ukáže sa veta „Nikdy som…“. Kto to už urobil, prizná sa a pije. Kto to jediný urobil, pije dvojnásobne.',kzn:'Všetci naraz tajne hlasujú, na koho veta sedí najviac. Kto dostane najviac hlasov, pije.'};
function vDomov(){
 const menoP=`<label>Tvoje meno</label>${pole('meno','Napr. Simon',16)}`;
 if(KLIENT_LAN)return `<h1>Párty hry</h1>${sprava?`<div class="info">${esc(sprava)}</div>`:''}${menoP}${B('lanpripoj','Pripojiť sa k hre','hl')}`;
 if(obr==='pripoj')return `${B('spat','‹ Späť','link')}<h2>Pripojiť sa k hre</h2>${menoP}<label>Kód miestnosti</label>${pole('kod','ABCD',4,'class="kod" autocapitalize="characters"')}${B('pripoj','Pripojiť sa','hl')}<p class="m">Pri hre cez hotspot kód netreba. Pripoj sa na Wi-Fi hostiteľa a naskenuj QR kód z jeho mobilu.</p>`;
 if(obr==='zaloz')return `${B('spat','‹ Späť','link')}<h2>${NAZ[plHra]}</h2><p>${PRAV[plHra]}</p>${menoP}
 ${B('nova','🌐 Každý na svojom mobile<small>Cez internet, stačia mobilné dáta</small>','hl','net')}
 ${AND?B('nova','📶 Každý na svojom mobile bez internetu<small>Ty zapneš hotspot, ostatní sa pripoja k tebe</small>','hl z','lan'):`<div class="info">📶 Bez internetu na viacerých mobiloch: hru musí založiť <b>Android appka</b>. Ostatným stačí prehliadač, aj na iPhone.${/Android/i.test(navigator.userAgent)?`<a class="btn" href="Party-hry.apk" download>Stiahnuť Android appku</a>`:''}</div>`}
 ${B('nova','📱 Všetci na jednom mobile<small>Mobil si podávate, internet netreba</small>','hl f','jeden')}`;
 return `<h1>Párty hry</h1>${sprava?`<div class="info">${esc(sprava)}</div>`:''}${B('vyber','<i>🕵️</i><span>Podvodník<small>Jeden z vás nepozná slovo. Kto to je?</small></span>','karta a','pod')}${B('vyber','<i>🤔</i><span>Čelovka<small>Všetci vedia, kto si. Len ty nie.</small></span>','karta b','cel')}${B('vyber','<i>🍻</i><span>Kto pije?<small>Hlasujte, plňte úlohy a buďte rýchli.</small></span>','karta p','pij')}${B('vyber','<i>🙊</i><span>Nikdy som<small>Kto to už urobil, prizná sa.</small></span>','karta n','nik')}${B('vyber','<i>👉</i><span>Kto z nás<small>Tajne hlasujte, na koho to sedí.</small></span>','karta k','kzn')}${B('kpripoj','Pripojiť sa kódom','hl t')}`;
}
function vLobby(){const host=rezim==='host',jeden=S.typ==='jeden',min=S.hra==='cel'?2:3,n=S.pl.filter(p=>p.on||jeden).length;
 let h=`<h2>${jeden?'Kto hrá?':'Miestnosť'}</h2>`;
 if(S.typ==='net')h+=`<div class="box c"><small>Kód</small><div class="velkod">${S.kod}</div>${qr(WEB+'?m='+S.kod)}${B('zdielaj','Poslať odkaz','t')}</div>`;
 if(S.typ==='lan'&&host){const u=adresy[0]&&'http://'+adresy[0]+':8090';
  h+=`<div class="box"><b>1. Zapni na tomto mobile hotspot</b>${B('hotspot','Otvoriť nastavenia hotspotu','t')}<b>2. Ostatní sa pripoja na tvoju Wi-Fi</b><p class="m">Keď mobil napíše, že sieť nemá internet, dajte zostať pripojený.</p><b>3. Naskenujú kód alebo napíšu adresu do prehliadača</b>${u?`<div class="c">${qr(u)}<div class="adr">${u}</div>${adresy.length>1?`<p class="m">Ak nejde, skúste: ${adresy.slice(1).map(a=>'http://'+a+':8090').join(', ')}</p>`:''}</div>`:'<p class="m">Čakám na zapnutie hotspotu…</p>'}</div>`}
 h+=`<div class="hraci">${S.pl.map(p=>`<div class="hr ${p.on||jeden?'':'off'}"><b>${esc(p.meno)}</b><span>${p.body} b.</span>${host&&p.id!==S.host?istB('vyhod','✕','x',p.id):''}</div>`).join('')}</div>`;
 if(jeden)h+=`<div class="riad">${pole('novy','Meno ďalšieho hráča',16)}${B('pridaj','Pridať','t')}</div>`;
 if(host){h+=`<div class="viac">${prep('typ',Object.entries(NAZ),S.hra)}</div>`+`<p class="m">${PRAV[S.hra]}</p>`;
  if(KARTY[S.hra])h+=`<label>Koľko sa pije</label>${prep('sila',[[1,'Pohoda, 1 až 2 dúšky'],[2,'Silvester, dvojnásobok']],S.o.sila||1)}`;
  if(S.hra==='pod')h+=`<label>Vidí podvodník, že je mimo?</label>${prep('vie',[['1','Áno, vidí PODVODNÍK'],['0','Nie, dostane len podobné slovo']],S.o.vie?'1':'0')}<p class="m">${S.o.vie?'Podvodník vie, že klame, a musí zapadnúť.':'Nikto nevie, či nie je podvodník práve on. Napríklad všetci majú Titanic a jeden Avatar.'}</p><label>Počet podvodníkov</label>${prep('k',[[1,'1'],[2,'2'],[3,'3']],S.o.k)}${S.o.k>1?'<p class="m">Dvaja sa dajú od 5 hráčov, traja od 7.</p>':''}<label>Téma</label><select data-s="tema"><option value="-1">🎲 Všetko</option>${TEMY.map((t,i)=>`<option value="${i}" ${S.o.tema===i?'selected':''}>${t.e} ${t.n}</option>`).join('')}</select>`;
  h+=n<min?`<button class="hl" disabled>Treba aspoň ${min} hráčov</button>`:B('start','Začať hru','hl')}
 else h+=`<div class="info">Hrá sa ${NAZ[S.hra]}. Čakáme, kým hostiteľ začne.</div>`;
 return h}
const slovo=p=>p.som?`<div class="slovo zle">PODVODNÍK<small>Slovo nepoznáš. Tvár sa, že áno.</small></div>`:`<div class="slovo">${esc(p.slovo)}</div>`;
const pata=()=>`<div class="pata">${rezim==='host'?istB('lobby','Ukončiť kolo','link'):''}</div>`;
function podaj(id,t){return `<div class="stred"><p>Podaj mobil hráčovi</p><div class="slovo">${M(id)}</div>${B('som',t||'Som to ja, ukáž','hl')}</div>`}
function vPod(){const p=S.p,host=rezim==='host',jeden=S.typ==='jeden';
 if(S.faza==='debata'){
  if(jeden&&G.L.i<S.hraju.length){const id=S.hraju[G.L.i];if(!G.L.vid)return podaj(id)+pata();
   const q=pohlad(id).p;return `<div class="stred"><p>${M(id)}, téma je ${esc(q.tema)}</p>${slovo(q)}${B('podane','Skryť a podať ďalej','hl')}</div>`}
  return `<div class="kolo">Kolo ${S.kolo} · ${esc(p.tema)}</div>${jeden?'':B('ukaz',ukaz?slovo(p)+'<small>Ťukni a skryje sa</small>':'<div class="slovo">👆</div><small>Ťukni a uvidíš svoje slovo</small>','tajne')}
  <div class="info">Začína <b>${M(p.zacina)}</b>. Každý povie k slovu jednu vec, pokojne aj dve kolá. ${p.k>1?`Podvodníci sú ${p.k}.`:''}</div>
  ${host?(jeden?`<label>Kto je podľa vás podvodník?</label><div class="mriez">${S.hraju.map(i=>istB('spolu',M(i),'',i)).join('')}</div>`:B('hlasovat','Ide sa hlasovať','hl')):'<p class="m">Hlasovanie spustí hostiteľ.</p>'}${pata()}`}
 if(S.faza==='hlas')return `<h2>Kto je podvodník?</h2><div class="mriez">${S.hraju.filter(i=>i!==ja).map(i=>B('hlas',M(i),p.moj===i?'on':'',i)).join('')}</div><p class="m">Hlasovalo ${p.hotovi.length} z ${S.hraju.length}. Čakáme na: ${S.hraju.filter(i=>!p.hotovi.includes(i)).map(M).join(', ')}</p>${host?istB('ukonci','Ukončiť hlasovanie','t'):''}${pata()}`;
 return `<div class="vysl ${p.chyteny?'ok':'zle'}"><h2>${p.chyteny?'Podvodník je chytený!':'Podvodník vyhral!'}</h2><p>${p.kto.length>1?'Podvodníci boli':'Podvodník bol'}</p><div class="slovo">${p.kto.map(M).join(', ')}</div></div>
 <div class="info">Slovo bolo <b>${esc(p.slovo)}</b>${p.ine?`, podvodník mal <b>${esc(p.ine)}</b>`:''}.${p.von?` Najviac hlasov: <b>${M(p.von)}</b>.`:' Hlasy boli nerozhodne.'}</div>
 ${jeden?'':`<div class="hraci">${S.hraju.map(i=>`<div class="hr"><b>${M(i)}</b><span>${p.hlasy[i]?'hlas pre '+M(p.hlasy[i]):'nehlasoval/a'}</span></div>`).join('')}</div>`}${zaver()}`}
function vCel(){const c=S.c,host=rezim==='host',jeden=S.typ==='jeden';
 if(S.faza==='pis'){
  let id=ja,ciel=c.ciel,hot=c.pisali.includes(ja);
  if(jeden){id=S.hraju[G.L.i];if(!G.L.vid)return podaj(id,'Som to ja')+pata();ciel=G.c.ciel[id];hot=false}
  if(!S.hraju.includes(id))return cakaj();
  const kto=S.hraju.filter(i=>!c.pisali.includes(i)).map(M).join(', ');
  if(hot&&!vstup.uprav)return `<div class="stred"><h2>Hotovo ✓</h2><p>Čakáme na: ${kto}</p>${B('uprav','Zmeniť postavu','link')}</div>${pata()}`;
  return `<div class="stred"><p>Vymysli postavu pre hráča</p><div class="slovo">${M(ciel)}</div>${pole('post','Napr. Shrek alebo niekto z partie',40)}${B('kocka','🎲 Vymysli za mňa','t')}${B('dajpost',jeden?'Uložiť a podať ďalej':'Hotovo','hl')}</div>${pata()}`}
 if(S.faza==='hra'){const r=c.rad;
  if(jeden)return `<div class="kolo">Na rade: <b>${M(r)}</b></div>${G.L.vid?`<div class="celo"><small>${M(r)} je</small><div>${esc(G.c.post[r])}</div></div><p class="m">${M(r)} drží mobil na čele a pýta sa. Ostatní odpovedajú áno alebo nie.</p>${B('jnie','Ide ďalší','hl t')}${B('jmam','Ostatní potvrdili, uhádol/la 🎉','hl')}${istB('jvzdat','Vzdáva sa','link')}`:`<div class="stred"><p>${M(r)}, prilož si mobil na čelo displejom k ostatným a nepozeraj sa.</p>${B('naceleu','Je na čele, ukázať','hl')}</div>`}${pata()}`;
  const h=S.hraju.includes(ja),hot=i=>c.hotovi.includes(i),vz=i=>c.vzdali.includes(i),hl=i=>(c.hl||{})[i]||{n:0,z:1},ty=hl(ja),ine=S.hraju.filter(i=>i!==ja);
  return `${h?`<div class="po ja"><small>${hot(ja)?'Uhádnuté 🎉 Si':vz(ja)?'Vzdané. Bol/a by si':'Ty si'}</small><b>${c.post[ja]?esc(c.post[ja]):'???'}</b>${!hot(ja)&&!vz(ja)&&ty.n?`<small>Uhádnutie potvrdili ${ty.n} z ${ty.z}</small>`:''}</div>`:'<p class="m">Pozeráš sa, zahráš si v ďalšom kole.</p>'}
  <div class="info">Pýtajte sa na áno alebo nie. Keď niekto uhádne, ostatní mu to potvrdia. Platí to, keď súhlasí väčšina.</div>
  ${ine.map(i=>`<div class="po sir"><div><small>${M(i)}${hot(i)?' ✓ uhádnuté':vz(i)?' vzdané':''}</small><b>${esc(c.post[i])}</b></div>${!h||hot(i)||vz(i)?'':B('uhadol',`${hl(i).moj?'✓ Potvrdené':'Uhádol/la'}<small>${hl(i).n} z ${hl(i).z}</small>`,hl(i).moj?'on':'t',i)}</div>`).join('')}
  ${h&&!hot(ja)&&!vz(ja)?istB('vzdat','Vzdávam sa','link'):''}${host?istB('ukonci','Ukončiť a ukázať všetko','link'):''}`}
 return `<h2>Koniec kola</h2><div class="postavy">${[...c.hotovi,...S.hraju.filter(i=>!c.hotovi.includes(i))].map(i=>`<div class="po"><small>${c.hotovi.includes(i)?(c.hotovi.indexOf(i)+1)+'. ':''}${M(i)}</small><b>${esc(c.post[i])}</b></div>`).join('')}</div>${zaver()}`}
const dus=n=>n+(n===1?' dúšok':n<5?' dúšky':' dúškov');
let refl={n:0},reflT;
function vPij(){const d=S.d,host=rezim==='host',jeden=S.typ==='jeden',on=S.hraju.filter(i=>(S.pl.find(p=>p.id===i)||{}).on);
 if(S.faza==='koniec'){const z=S.pl.slice().sort((a,b)=>(S.pil[b.id]||0)-(S.pil[a.id]||0));
  return `<h2>Dopité!</h2>${jeden?'':`<div class="hraci">${z.map((p,i)=>`<div class="hr"><b>${i===0&&S.pil[p.id]?'👑 ':''}${esc(p.meno)}</b><span>${dus(S.pil[p.id]||0)}</span></div>`).join('')}</div>`}<div class="info">Dajte si všetci pohár vody.</div>${host?B('start','Hrať znova','hl')+B('lobby','Zmeniť hru alebo hráčov','hl t'):''}`}
 const kon=host?istB('dopite','Skončiť hru','link'):'',ot=(m,t)=>`<div class="kolo">${m}</div><div class="otaz">${t}</div>`;
 const hl=d.typ==='kto'?ot('Kto z nás',`Kto z nás ${esc(d.txt)}?`):d.typ==='ab'?ot('Menšina pije','Čo by si si vybral/a?'):d.typ==='vsetci'?ot('Priznaj sa',`Pije každý, kto ${esc(d.txt)}.`):d.typ==='nikdy'?ot('Nikdy som',`Nikdy som ${esc(d.txt)}.`):d.typ==='uloha'?ot('Úloha pre hráča '+M(d.kto),esc(d.txt)):ot('Reflexy','Ťukni, keď tlačidlo zozelenie. Najpomalší pije, kto ťukne skôr, pije dvojnásobne.');
 if(jeden){const t={kto:'Na tri naraz ukážte prstom. Na koho ukazuje najviac ľudí, ten pije.',ab:'Na tri zdvihnite ľavú ruku za prvé, pravú za druhé. Menšina pije.',vsetci:'Buďte úprimní.',nikdy:'Kto to už urobil, pije.',uloha:'Splní a určí, kto pije dva dúšky. Nesplní a pije ich sám.'}[d.typ];
  return `<div class="stred">${hl}${d.typ==='ab'?`<div class="mriez"><div class="info"><b>${esc(d.txt[0])}</b></div><div class="info"><b>${esc(d.txt[1])}</b></div></div>`:''}<p class="m">${t}</p>${B('dalsia','Ďalšia karta','hl',d.n)}</div>${kon}`}
 if(d.vysl){const p=Object.keys(d.vysl),ja1=d.vysl[ja];
  let det='';
  if(d.typ==='kto')det=Object.keys(d.poc).sort((a,b)=>d.poc[b]-d.poc[a]).map(i=>`<div class="hr"><b>${M(i)}</b><span>hlasy: ${d.poc[i]}</span></div>`).join('');
  if(d.typ==='ab')det=['a','b'].map((k,i)=>`<div class="hr"><b>${esc(d.txt[i])}</b><span>hlasy: ${d.poc[k]}</span></div>`).join('');
  if(d.typ==='reflex')det=Object.keys(d.casy).sort((a,b)=>d.casy[a]-d.casy[b]).map(i=>`<div class="hr"><b>${M(i)}</b><span>${d.casy[i]>=90000?'priskoro!':(d.casy[i]/1000).toFixed(2).replace('.',',')+' s'}</span></div>`).join('');
  return `${hl}<div class="vysl ${ja1?'zle':'ok'}">${d.spr?`<p>${d.spr}</p>`:''}<h2>${ja1?'Piješ '+dus(ja1)+'! 🍻':p.length?'Ty nepiješ':'Nikto nepije'}</h2>${p.length?`<p>Pije: ${p.map(i=>M(i)+' ('+d.vysl[i]+')').join(', ')}</p>`:''}</div>${det?`<div class="hraci">${det}</div>`:''}${B('dalsia','Ďalšia karta','hl',d.n)}${kon}`}
 let t='';
 if(d.typ==='kto')t=`<div class="mriez">${S.hraju.map(i=>B('odp',M(i),d.moj===i?'on':'',i)).join('')}</div>`;
 if(d.typ==='ab')t=['a','b'].map((k,i)=>B('odp',esc(d.txt[i]),'velke '+(d.moj===k?'on':''),k)).join('');
 if(d.typ==='vsetci')t=`<div class="mriez">${B('odp','🍺 Pijem','velke '+(d.moj==='a'?'on':''),'a')}${B('odp','😇 Ja nie','velke '+(d.moj==='b'?'on':''),'b')}</div>`;
 if(d.typ==='nikdy')t=`<div class="mriez">${B('odp','🍺 Ja už áno','velke '+(d.moj==='a'?'on':''),'a')}${B('odp','🙊 Nikdy','velke '+(d.moj==='b'?'on':''),'b')}</div>`;
 if(d.typ==='uloha')t=d.kto===ja?`<label>Splnené! ${dus(2*(S.o.sila||1))} pije:</label><div class="mriez">${S.hraju.filter(i=>i!==ja).map(i=>B('odp',M(i),'',i)).join('')}</div>${B('odp','Nesplnené, pijem ja','hl','nie')}`:`<div class="info">Keď to ${M(d.kto)} splní, vyberie, kto pije. Inak pije sám hráč.</div>`;
 if(d.typ==='reflex'){
  if(refl.n!==d.n){refl={n:d.n,od:0};clearTimeout(reflT);const n=d.n;reflT=setTimeout(()=>{if(refl.n===n&&refl.od===0&&S&&S.d&&S.d.n===n){refl.od=1;kresli();requestAnimationFrame(()=>{refl.od=performance.now()})}},d.cakaj)}
  t=d.moj!=null?`<div class="reflex hot">${d.moj>=90000?'Priskoro! 🙈':(d.moj/1000).toFixed(2).replace('.',',')+' s'}</div>`:B('reflex',refl.od?'TERAZ!':'Čakaj…','reflex '+(refl.od?'teraz':''));
 }
 const ch=on.filter(i=>!d.hotovi.includes(i));
 return `${hl}${t}${d.typ!=='uloha'?`<p class="m">${ch.length?'Čakáme na: '+ch.map(M).join(', '):''}</p>`:''}<div class="pata">${host?(d.typ==='uloha'?istB('dalsia','Preskočiť kartu','link',d.n):istB('ukonci','Nečakať na ostatných','link')):''}${kon}</div>`}
const cakaj=()=>`<div class="stred"><h2>Kolo už beží</h2><p>Zahráš si hneď v ďalšom.</p></div>`;
const zaver=()=>`<label>Body</label><div class="hraci">${S.pl.slice().sort((a,b)=>b.body-a.body).map(p=>`<div class="hr"><b>${esc(p.meno)}</b><span>${p.body} b.</span></div>`).join('')}</div>${rezim==='host'?B('start','Ďalšie kolo','hl')+B('lobby','Zmeniť hru alebo hráčov','hl t'):'<p class="m">Ďalšie kolo spustí hostiteľ.</p>'}`;
function kresli(){
 let h;
 if(!rezim)h=vDomov();
 else if(!S)h=`<div class="stred"><div class="toc"></div><p>${esc(stav)}</p>${B('von','Zrušiť','link')}</div>`;
 else{h=`<header>${istB('von','Odísť','link')}<span>${S.typ==='net'?S.kod:''}</span></header>${stav?`<div class="info zlta">${esc(stav)}</div>`:''}`;
  const divak=S.typ!=='jeden'&&S.faza!=='lobby'&&!S.hraju.includes(ja);
  h+=S.faza==='lobby'?vLobby():divak&&(S.hra!=='cel'&&S.faza!=='koniec')?cakaj()+pata():KARTY[S.hra]?vPij():S.hra==='pod'?vPod():vCel()}
 if(h===stare)return;stare=h;
 const el=document.activeElement,fid=el&&el.id,ss=el&&el.selectionStart,y=scrollY,R=document.getElementById('app');
 R.innerHTML=h;
 if(fid&&document.getElementById(fid)&&el.tagName==='INPUT'){const n=document.getElementById(fid);n.focus();try{n.setSelectionRange(ss,ss)}catch(_){}}
 scrollTo(0,y)
}
let istT;
document.addEventListener('input',e=>{const i=e.target.dataset.i;if(i)vstup[i]=e.target.value});
document.addEventListener('change',e=>{if(e.target.dataset.s)rob(e.target.dataset.s,e.target.value)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.i){const t={novy:'pridaj',kod:'pripoj',post:'dajpost'}[e.target.dataset.i];const b=t&&document.querySelector(`[data-a="${t}"]`);if(b)b.click();else e.target.blur()}});
const ISTE=['vyhod','lobby','ukonci','vzdat','jvzdat','spolu','von','dopite'];
function mameMeno(){meno=(vstup.meno||'').trim();if(!meno){const i=document.getElementById('meno');i.focus();i.classList.add('chyba');return false}uloz('meno',meno);return true}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,v=b.dataset.v;
 const trebaIst=(a==='dalsia'&&S&&S.typ!=='jeden'&&!S.d.vysl)||(ISTE.includes(a)&&!(a==='lobby'&&S&&S.faza==='koniec')&&S);
 if(trebaIst&&ist!==a+v){ist=a+v;clearTimeout(istT);istT=setTimeout(()=>{ist='';kresli()},3000);kresli();return}
 ist='';sprava='';
 const jeden=G&&G.typ==='jeden',L=G&&G.L;
 switch(a){
 case'vyber':plHra=v;obr='zaloz';scrollTo(0,0);break;
 case'kpripoj':obr='pripoj';break;
 case'spat':obr='domov';break;
 case'nova':if(!mameMeno())return;G=novaHra(v,v==='net'?Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>'ABCDEFGHJKLMNPRSTUVXYZ'[x%22]).join(''):'');G.hra=plHra;pridaj(ja,meno);hostuj();return;
 case'pripoj':{if(!mameMeno())return;const k=(vstup.kod||'').trim().toUpperCase();if(!/^[A-Z]{4}$/.test(k)){document.getElementById('kod').classList.add('chyba');return}pripoj(k);return}
 case'lanpripoj':if(mameMeno())pripoj();return;
 case'zdielaj':{const u=WEB+'?m='+S.kod,t='Poď hrať! Kód '+S.kod;if(AND)AND.zdielaj(t+' '+u);else if(navigator.share)navigator.share({text:t,url:u}).catch(()=>{});else navigator.clipboard.writeText(u).then(()=>{b.textContent='Odkaz skopírovaný'});return}
 case'hotspot':AND.hotspot();return;
 case'pridaj':if((vstup.novy||'').trim()){pridaj(rid(8),vstup.novy);vstup.novy='';rozosli();const i=document.getElementById('novy');if(i)i.focus()}return;
 case'ukaz':ukaz=!ukaz;break;
 case'von':if(rezim==='klient'&&S)rob('odist');domov();return;
 case'som':L.vid=true;break;
 case'podane':L.i++;L.vid=false;rozosli();return;
 case'reflex':{const od=refl.od;rob('odp',od>1?Math.round(performance.now()-od):od===1?1:99999);return}
 case'uprav':vstup.uprav=1;break;
 case'kocka':vstup.post=POSTAVY[nah(POSTAVY.length)];break;
 case'dajpost':{const t=(vstup.post||'').trim();if(!t)return;vstup.post='';vstup.uprav=0;
  if(jeden){const id=S.hraju[L.i];L.i++;L.vid=false;akcia(id,{a:'post',v:t});rozosli()}else rob('post',t);return}
 case'naceleu':L.vid=true;break;
 case'jnie':case'jmam':case'jvzdat':L.vid=false;akcia(G.c.rad,{a:a.slice(1)});rozosli();return;
 case'start':vstup.post='';vstup.uprav=0;scrollTo(0,0);
 default:rob(a,v);return}
 kresli();
});
/* návrat do rozohranej hry po obnovení stránky */
vstup.meno=meno;
{const g=citaj('hra'),m=citaj('miest'),u=(new URLSearchParams(location.search).get('m')||'').toUpperCase();
 if(KLIENT_LAN){if(m&&meno)pripoj();else kresli()}
 else if(u&&!(g&&g.kod===u)){if(m===u&&meno)pripoj(u);else{obr='pripoj';vstup.kod=u;kresli()}}
 else if(g&&g.pl&&(g.typ!=='lan'||AND)){G=g;hostuj()}
 else if(m&&meno)pripoj(m);else kresli()}
if(!KLIENT_LAN&&!AND&&navigator.serviceWorker&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
