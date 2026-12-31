/* Spojenie cez verejné MQTT servery: funguje aj na mobilných dátach, kde priame WebRTC neprejde.
   Píše sa naraz na tri servery, stačí aby šiel jeden. Tretí ide cez bežný port 443, ktorý púšťajú aj školské a firemné siete. Obsah je šifrovaný kľúčom z kódu hry. */
const BROKERS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt','wss://public.cloud.shiftr.io'];
const SUB=window.crypto&&crypto.subtle,KS=window.KSIFRA;
const sifruj=async(k,iv,d)=>SUB?new Uint8Array(await SUB.encrypt({name:'AES-GCM',iv},k,d)):KS.zas(k,iv,d);
const desifruj=async(k,iv,d)=>SUB?SUB.decrypt({name:'AES-GCM',iv},k,d):KS.od(k,iv,d);
class Ev{constructor(){this.h={}}on(k,f){(this.h[k]=this.h[k]||[]).push(f);return this}emit(k,v){(this.h[k]||[]).forEach(f=>f(v))}}
class Conn extends Ev{
 constructor(p,to){super();this.p=p;this.to=to;this.open=false;this.dead=false;this.seen=Date.now();this.born=Date.now();this.sess=0;this.lastSt=''}
 send(d){if(this.dead)return;if(d.t==='state')this.st=d;this.p.post(this.to,{d})}
 close(){if(this.dead)return;this.dead=true;this.open=false;if(this.p.cs[this.to]===this)delete this.p.cs[this.to];this.emit('close')}
}
class Peer extends Ev{
 constructor(id,room,host){
  super();this.id=id;this.host=host;this.sess=Date.now();this.n=0;this.cs={};this.open=false;this.destroyed=false;this.got=new Set();this.stN={};this.mq=[];
  this.start(room).catch(()=>this.emit('error',{type:'crypto'}))
 }
 async start(room){
  const e=new TextEncoder(),S=SUB;
  let bits;
  if(S){
  const base=await S.importKey('raw',e.encode(room),'PBKDF2',false,['deriveBits']);
  bits=new Uint8Array(await S.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:e.encode('party-sk-1'),iterations:100000},base,384))
  }else bits=KS.bits(e.encode(room),e.encode('party-sk-1'));
  this.key=S?await S.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']):bits.slice(0,32);
  this.top='party-sk/'+Array.from(bits.slice(32),x=>x.toString(16).padStart(2,'0')).join('')+'/';
  if(this.destroyed)return;
  BROKERS.forEach(u=>{
   const c=mqtt.connect(u,{clientId:'party'+rid(14),keepalive:15,reconnectPeriod:1500,connectTimeout:8000,clean:true,queueQoSZero:false,timerVariant:'native',...(u.includes('shiftr')?{username:'public',password:'public'}:{})});
   c.on('connect',()=>c.subscribe(this.top+this.id,err=>{
    if(err||this.destroyed)return;
    if(this.host)this.post(this.id,{claim:1});
    if(!this.open){this.open=true;this.emit('open')}
   }));
   c.on('error',()=>{});
   c.on('message',(t,b)=>this.recv(b));
   this.mq.push(c)
  });
  setTimeout(()=>{if(!this.open&&!this.destroyed)this.emit('error',{type:'blok'})},15000);
  this.tm=setInterval(()=>this.tick(),1000)
 }
 async post(to,m){
  m.from=this.id;m.sess=this.sess;m.n=++this.n;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const c=await sifruj(this.key,iv,new TextEncoder().encode(JSON.stringify(m)));
  const out=new Uint8Array(12+c.length);out.set(iv);out.set(c,12);
  this.mq.forEach(q=>{if(q.connected)q.publish(this.top+to,out)})
 }
 async recv(b){
  let m;try{b=new Uint8Array(b);m=JSON.parse(new TextDecoder().decode(await desifruj(this.key,b.slice(0,12),b.slice(12))))}catch(_){return}
  if(this.destroyed)return;
  if(m.from===this.id){if(m.claim&&m.sess>this.sess){this.destroy();this.emit('gone')}return}
  const k=m.from+m.sess+'.'+m.n;if(this.got.has(k))return;this.got.add(k);if(this.got.size>3000)this.got=new Set([...this.got].slice(-1000));
  let c=this.cs[m.from];
  if(this.host){
   if(m.ping){if(c)c.seen=Date.now();this.post(m.from,{pong:1,known:!!(c&&c.open),d:c&&c.st});return}
   if(!c){if(!m.d||m.d.t!=='hello')return;c=new Conn(this,m.from);c.open=true;this.cs[m.from]=c;this.emit('connection',c)}
   c.seen=Date.now();if(m.d)c.emit('data',m.d);return
  }
  if(!c)return;
  if(c.sess&&c.sess!==m.sess){c.close();return}
  c.seen=Date.now();
  if(!c.open){c.sess=m.sess;c.open=true;c.born=Date.now();c.emit('open');if(m.pong)return}
  if(m.pong&&!m.known&&Date.now()-c.born>7000){c.close();return}
  if(m.d){
   if(m.d.t==='state'){
    const key=m.sess,j=JSON.stringify(m.d);
    if(m.n<(this.stN[key]||0)||j===c.lastSt)return;
    this.stN[key]=m.n;c.lastSt=j
   }
   c.emit('data',m.d)
  }
 }
 tick(){
  const now=Date.now();
  if(this.lt&&now-this.lt>9000)Object.values(this.cs).forEach(c=>{if(!this.host)c.close();else c.seen=now});
  this.lt=now;
  for(const c of Object.values(this.cs)){
   if(this.host){if(now-c.seen>14000)c.close();continue}
   if(!c.open){
    if(now-c.born>10000){c.dead=true;delete this.cs[c.to];this.emit('error',{type:'peer-unavailable'});continue}
    this.post(c.to,{ping:1})
   }else{if(now-c.seen>14000){c.close();continue}if(now-(c.lp||0)>=3000){c.lp=now;this.post(c.to,{ping:1})}}
  }
 }
 connect(to){if(this.cs[to])this.cs[to].dead=true;const c=new Conn(this,to);this.cs[to]=c;this.post(to,{ping:1});return c}
 reconnect(){}
 destroy(){this.destroyed=true;this.open=false;clearInterval(this.tm);this.mq.forEach(q=>q.end(true))}
}
/* mobil sa zobudil: hneď obnov spojenie; počas hry nech displej nezhasína */
let hidAt=0,wl=null;
async function keepAwake(){try{if(peer&&!peer.destroyed&&document.visibilityState==='visible'&&navigator.wakeLock&&(!wl||wl.released))wl=await navigator.wakeLock.request('screen')}catch(_){}}
/* návrat cez tlačidlo Späť (Safari, Firefox) a zmena siete Wi-Fi/dáta: spojenia sú mŕtve, otvor nové */
const ozi=()=>{if(peer&&!peer.destroyed&&peer.mq)peer.mq.forEach(q=>{try{q.reconnect()}catch(_){}})};
window.addEventListener('pageshow',e=>{if(e.persisted)ozi()});
window.addEventListener('online',ozi);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hidAt=Date.now();return}
 if(Date.now()-hidAt>8000)ozi();
 keepAwake()
});
document.addEventListener('click',keepAwake);
