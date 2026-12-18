const bytes=k=>Uint8Array.from(atob(window.assets[k]), c=>c.charCodeAt(0))
const blob=(k,type)=>window.visionAssets?.[k]??URL.createObjectURL(new Blob([bytes(k)],{type}))
export const sample=blob("video","video/mp4")
let model,wasm,library,heic
async function detector(still){
 if(!library){
   library=await window.loadModule(blob("module","text/javascript"))
   wasm={wasmLoaderPath:blob("loader","text/javascript"),wasmBinaryPath:blob("wasm","application/wasm")}
 }
 model?.close()
 const source=window.visionAssets?{modelAssetPath:window.visionAssets.model}:{modelAssetBuffer:bytes("model")}
 model=await library.PoseLandmarker.createFromOptions(wasm,{baseOptions:{...source,delegate:"CPU"},runningMode:still?'IMAGE':'VIDEO',numPoses:1,minPoseDetectionConfidence:.35,minPosePresenceConfidence:.35,minTrackingConfidence:.4})
 return model
}
function wait(el,name,action){
 return new Promise((ok,fail)=>{
   const clear=()=>{clearTimeout(timer);el.removeEventListener(name,done);el.removeEventListener("error",error)}
   const done=()=>{clear();ok()}
   const error=()=>{clear();fail(Error("This browser couldn't read that file. Try Safari for iPhone MOV files, or export as H.264 MP4 or JPEG."))}
   const timer=setTimeout(error,18000)
   el.addEventListener(name,done);el.addEventListener('error',error);action()
 })
}
export async function media(file){
 const still=file.type.startsWith("image/")||/\.(heif|heic|jpe?g|png|webp|avif)$/i.test(file.name)
 let url=URL.createObjectURL(file)
 const el=document.createElement(still?'img':'video')
 try{
 if(still){
   try{await wait(el,'load',()=>el.src=url)}
   catch(e){
     if(!/hei[cf]/i.test(file.name+file.type))throw e
     URL.revokeObjectURL(url)
     if(!heic){let s=document.createElement("script");s.src=blob("heic","text/javascript");await wait(s,"load",()=>document.head.appendChild(s));heic=window.HeicTo}
     url=URL.createObjectURL(await heic({blob:file,type:"image/jpeg",quality:.95}))
     await wait(el,"load",()=>el.src=url)
   }
 }else{
   el.muted=true;el.playsInline=true;el.preload="auto"
   await wait(el,"loadeddata",()=>{el.src=url;el.load()})
   if(!isFinite(el.duration)||!el.duration)throw Error("Please export this clip as a regular MP4 or MOV.")
 }
 return {url,el,still,w:el.videoWidth||el.naturalWidth,h:el.videoHeight||el.naturalHeight,d:still?0:el.duration,name:file.name}
 }catch(e){URL.revokeObjectURL(url);throw e}
}
export async function analyze(input,progress,signal){
 const {w,h,el,d,still}=input
 const tracker=await detector(still)
 const c=document.createElement("canvas"),k=Math.min(1,1000/Math.max(w,h))
 c.width=Math.round(k*w);c.height=Math.round(k*h)
 const ctx=c.getContext("2d",{willReadFrequently:true})
 const thumb=document.createElement("canvas");thumb.width=280;thumb.height=Math.min(540,Math.round(h/w*280))
 const tc=thumb.getContext('2d')
 const n=still?1:Math.max(1,Math.ceil(d*12.5)),raw=[]
 try{
 for(let i=0;i<n;i++){
   if(signal?.aborted)throw Error("Cancelled")
   let t=i*d/n
   if(i)await wait(el,"seeked",()=>el.currentTime=t)
   ctx.drawImage(el,0,0,c.width,c.height)
   const lm=(still?tracker.detect(c):tracker.detectForVideo(c,Math.round(t*1000))).landmarks[0]
   const pts=lm?.map(p=>[Math.round(p.x*w*10)/10,Math.round(p.y*h*10)/10,Math.round((p.visibility??1)*100)/100])||null
   let shot
   if(pts&&(i%Math.max(1,Math.ceil(n/500))===0||!raw.some(f=>f.shot))){tc.drawImage(c,0,0,thumb.width,thumb.height);shot=thumb.toDataURL("image/jpeg",.76)}
   raw.push({t,pts,shot})
   if(i%3===0)progress((i+1)/n,c)
 }
 if(!raw.some(f=>f.pts))throw Error("No climber found. Try a brighter shot with one full body visible.")
 return raw
 }finally{tracker.close();model=null}
}
