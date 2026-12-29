const $=id=>document.getElementById(id);
const P=[["নিজের মতো","","",""],["টেলিটক চাকরির ছবি",300,300,100],["টেলিটক চাকরির সই",300,80,60],["পাসপোর্ট সাইজ প্রিন্ট (৩৫×৪৫ মিমি)",413,531,""],["স্ট্যাম্প সাইজ (২০×২৫ মিমি)",236,295,""],["শুধু ১০০ KB-এর নিচে","","",100]];
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
let files=[],src=null,original=null,out=null,timer,run=0;
P.forEach((p,i)=>$("preset").add(new Option(p[0],i)));
const saved=JSON.parse(store.get("size")||"null");
if(saved){$("preset").add(new Option("আমার সেভ করা মাপ","my"),0);}
function setSize(a){[$("w").value,$("h").value,$("kb").value]=a;}
$("preset").onchange=e=>{const v=e.target.value;setSize(v==="my"?saved:P[v].slice(1));$("clean").checked=v==="2";render()};
if(saved){$("preset").value="my";setSize(saved)}
$("save").onclick=()=>{store.set("size",JSON.stringify([$("w").value,$("h").value,$("kb").value]));say("মাপ সেভ হয়েছে।")};
const say=t=>$("msg").textContent=t;

const load=f=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error("ছবিটি খোলা যায়নি"));i.src=URL.createObjectURL(f)});
const canvas=(w,h)=>Object.assign(document.createElement("canvas"),{width:w,height:h});
const blobOf=(c,t,q)=>new Promise(ok=>c.toBlob(ok,t,q));

function draw(img){
 let W=+$("w").value,H=+$("h").value;const iw=img.width,ih=img.height;
 if(!W&&!H){W=iw;H=ih}else if(!W)W=Math.round(H*iw/ih);else if(!H)H=Math.round(W*ih/iw);
 const c=canvas(W,H),g=c.getContext("2d"),s=Math.max(W/iw,H/ih)*$("zoom").value/100,sw=W/s,sh=H/s;
 g.fillStyle="#fff";g.fillRect(0,0,W,H);
 g.drawImage(img,(iw-sw)*$("x").value/100,(ih-sh)*$("y").value/100,sw,sh,0,0,W,H);
 if($("clean").checked){const d=g.getImageData(0,0,W,H),a=d.data;let sum=0;
  for(let i=0;i<a.length;i+=4)sum+=a[i]*.3+a[i+1]*.59+a[i+2]*.11;
  const cut=sum/(a.length/4)*.85;
  for(let i=0;i<a.length;i+=4)if(a[i]*.3+a[i+1]*.59+a[i+2]*.11>cut)a[i]=a[i+1]=a[i+2]=255;
  g.putImageData(d,0,0)}
 return c;
}
async function encode(c){
 const t=$("fmt").value,max=$("kb").value*1024;let q=$("q").value/100,b=await blobOf(c,t,q);
 if(!max)return b;
 while(b.size>max&&t!=="image/png"&&q>.15){q-=.05;b=await blobOf(c,t,q)}
 const fixed=$("w").value||$("h").value;
 while(b.size>max&&!fixed&&c.width>50){const n=canvas(Math.round(c.width*.85),Math.round(c.height*.85));n.getContext("2d").drawImage(c,0,0,n.width,n.height);c=n;b=await blobOf(c,t,q)}
 return b;
}
async function render(){
 if(!src)return;const me=++run;
 const b=await encode(draw(src));if(me!==run)return;
 out=b;$("after").src=URL.createObjectURL(b);$("after").hidden=false;
 const max=$("kb").value*1024;
 say(`নতুন সাইজ ${(b.size/1024).toFixed(1)} KB`+(max&&b.size>max?"। সীমার বেশি: ফরম্যাট JPG করুন।":""));
}
async function pick(list){
 files=[...list].filter(f=>f.type.startsWith("image/"));if(!files.length)return;
 try{original=src=await load(files[0]);$("before").src=src.src;$("before").hidden=false;$("bg").checked=false;render()}catch(e){say(e.message)}
}
$("files").onchange=e=>pick(e.target.files);
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files)};
["w","h","kb","fmt","q","zoom","x","y","clean"].forEach(id=>$(id).addEventListener("input",()=>{clearTimeout(timer);timer=setTimeout(render,200)}));

// মানুষ আলাদা করা (MediaPipe)
const MP="https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/";
let seg,done;
async function mask(img){
 if(!seg){await new Promise((ok,no)=>{const s=document.createElement("script");s.src=MP+"selfie_segmentation.js";s.onload=ok;s.onerror=()=>no(new Error("net"));document.head.append(s)});
  seg=new SelfieSegmentation({locateFile:f=>MP+f});seg.setOptions({modelSelection:0});seg.onResults(r=>done(r.segmentationMask))}
 return new Promise((ok,no)=>{done=ok;seg.send({image:img}).catch(no)});
}
async function background(){
 if(!original)return;
 if(!$("bg").checked){src=original;return render()}
 say("ব্যাকগ্রাউন্ড বদলানো হচ্ছে...");
 try{const m=await mask(original),c=canvas(original.width,original.height),g=c.getContext("2d");
  g.drawImage(m,0,0,c.width,c.height);g.globalCompositeOperation="source-in";g.drawImage(original,0,0);
  g.globalCompositeOperation="destination-over";g.fillStyle=$("color").value;g.fillRect(0,0,c.width,c.height);
  src=c;render()}catch(e){seg=null;$("bg").checked=false;say("লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।")}
}
$("bg").onchange=$("color").onchange=background;
$("auto").onclick=async()=>{
 if(!original)return say("আগে ছবি বাছুন।");say("মুখ খোঁজা হচ্ছে...");
 try{const m=await mask(original),c=canvas(200,Math.round(200*original.height/original.width)),g=c.getContext("2d");
  g.drawImage(m,0,0,c.width,c.height);const a=g.getImageData(0,0,c.width,c.height).data;
  let top=-1,sx=0,n=0;const on=(x,y)=>a[(y*c.width+x)*4]>128;
  for(let y=0;y<c.height;y++){for(let x=0;x<c.width;x++)if(on(x,y)){if(top<0)top=y;if(y<top+c.height*.25){sx+=x;n++}}}
  if(!n)return say("মানুষ পাওয়া যায়নি।");
  const iw=original.width,ih=original.height,W=+$("w").value||iw,H=+$("h").value||ih;
  $("zoom").value=130;const s=Math.max(W/iw,H/ih)*1.3,sw=W/s,sh=H/s,k=iw/c.width;
  const pct=(v,room)=>room>0?Math.min(100,Math.max(0,v/room*100)):50;
  $("x").value=pct(sx/n*k-sw/2,iw-sw);$("y").value=pct(top*k-sh*.1,ih-sh);render()
 }catch(e){seg=null;say("লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।")}
};

function save(b,name){const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;a.click()}
const ext=b=>b.type.split("/")[1].replace("jpeg","jpg");
$("dl").onclick=()=>out?save(out,"chobighor."+ext(out)):say("আগে ছবি বাছুন।");
$("all").onclick=async()=>{let i=0;for(const f of files){try{const b=await encode(draw(await load(f)));save(b,`chobighor-${++i}.${ext(b)}`);await new Promise(r=>setTimeout(r,400))}catch(e){say(e.message)}}};
$("share").onclick=async()=>{if(!out)return say("আগে ছবি বাছুন।");const f=new File([out],"chobighor."+ext(out),{type:out.type});
 if(navigator.canShare&&navigator.canShare({files:[f]}))try{await navigator.share({files:[f]})}catch(e){}else say("এই ব্রাউজারে শেয়ার হয় না, ডাউনলোড করুন।")};

// পিডিএফ
const psay=t=>$("pmsg").textContent=t;
const pdfBlob=async d=>new Blob([await d.save()],{type:"application/pdf"});
$("merge").onclick=async()=>{const list=[...$("pfiles").files];if(!list.length)return psay("আগে ফাইল বাছুন।");psay("বানানো হচ্ছে...");
 try{const d=await PDFLib.PDFDocument.create();
  for(const f of list){
   if(f.type==="application/pdf"){const s=await PDFLib.PDFDocument.load(await f.arrayBuffer());(await d.copyPages(s,s.getPageIndices())).forEach(p=>d.addPage(p))}
   else{const i=await load(f),c=canvas(i.width,i.height),g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0);
    const j=await d.embedJpg(await(await blobOf(c,"image/jpeg",.9)).arrayBuffer()),w=595,h=w*i.height/i.width;d.addPage([w,h]).drawImage(j,{x:0,y:0,width:w,height:h})}}
  const b=await pdfBlob(d);save(b,"chobighor.pdf");psay(`তৈরি হয়েছে, ${(b.size/1024).toFixed(0)} KB`)
 }catch(e){psay("হয়নি। পাসওয়ার্ড দেওয়া বা নষ্ট ফাইল কিনা দেখুন।")}};
$("shrink").onclick=async()=>{const f=[...$("pfiles").files].find(f=>f.type==="application/pdf");if(!f)return psay("একটি পিডিএফ বাছুন।");psay("ছোট করা হচ্ছে...");
 try{pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const s=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise,d=await PDFLib.PDFDocument.create();
  for(let n=1;n<=s.numPages;n++){const p=await s.getPage(n),v=p.getViewport({scale:1.3}),c=canvas(v.width,v.height);
   await p.render({canvasContext:c.getContext("2d"),viewport:v}).promise;
   const j=await d.embedJpg(await(await blobOf(c,"image/jpeg",.6)).arrayBuffer()),w=v.width/1.3,h=v.height/1.3;d.addPage([w,h]).drawImage(j,{x:0,y:0,width:w,height:h})}
  const b=await pdfBlob(d);if(b.size>=f.size)return psay("এই ফাইল আর ছোট হচ্ছে না।");
  save(b,"chobighor-small.pdf");psay(`${(f.size/1024).toFixed(0)} KB থেকে ${(b.size/1024).toFixed(0)} KB`)
 }catch(e){psay("হয়নি। ফাইলটি দেখে আবার চেষ্টা করুন।")}};

document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{document.querySelectorAll("nav button").forEach(x=>{x.classList.toggle("on",x===b);$(x.dataset.tab).hidden=x!==b})});
if(store.get("dark"))document.documentElement.classList.add("dark");
$("theme").onclick=()=>store.set("dark",document.documentElement.classList.toggle("dark")?"1":"");
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");
