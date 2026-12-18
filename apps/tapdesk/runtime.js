import {requestPhone} from './phone-connect'
import {Tracker,anchors,transform,valid,layout,dist,initial,flip,move,resize,keys,lesson,learn,touchKey} from './engine.mjs'
import {getModel,paint} from './vision.js'
export class Camera {
 phase='off';points=[];seen=0;run=0;last=0;tracker=new Tracker();armed=false;lastTime=-1
 constructor(update,press){this.update=update;this.press=press}
 emit(extra={}){this.update({phase:this.phase,points:this.points,seen:this.seen,armed:this.armed,step:this.samples?.length||0,profile:this.profile,...extra})}
 async refresh(){
  const run=this.run
  const devices=await navigator.mediaDevices.enumerateDevices().catch(()=>[])
  if(run===this.run)this.emit({devices:devices.filter(d=>d.kind==='videoinput')})
 }
 stop(message='',phoneError=false){
  clearTimeout(this.connectTimer);clearInterval(this.frameWatch)
  this.run++
  cancelAnimationFrame(this.frame)
  if(this.videoFrame!=null)this.video?.cancelVideoFrameCallback?.(this.videoFrame)
  this.stream?.getTracks().forEach(t=>t.stop())
  this.stream=null
  if(this.video)this.video.srcObject=null
  this.phase='off';this.seen=0;this.armed=false;this.emit({message,phoneError,source:'',stalled:false,devices:[],fps:0,windowFeed:false,zoomRange:null,zoomMessage:''})
 }
 async start(strict=false,windowFeed=false,supplied=null,phoneOnly=false){
  this.stop()
  const run=this.run
  this.phase='loading';this.emit({message:windowFeed?'Choose the Desk View window…':'Waiting for camera access…'})
  if(!navigator.mediaDevices?.getUserMedia)return this.stop('Open Tapdesk in Chrome or on localhost to use your camera.')
  let stage='camera'
  try{
   const video={width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}
   if(this.settings.device)video.deviceId=strict?{exact:this.settings.device}:{ideal:this.settings.device}
   let source
   if(phoneOnly){
    this.retriedPhone=false
    this.connectTimer=setTimeout(()=>{if(run===this.run)this.stop('iPhone timed out. Connect by USB, lock the phone, then retry.',true)},26000)
    source=await requestPhone(this,run,typeof phoneOnly==='string'?phoneOnly:null)
    if(!source)return
   }
   const stream=source?.stream||supplied||(windowFeed?await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'window',frameRate:{ideal:30}},audio:false,monitorTypeSurfaces:'exclude',selfBrowserSurface:'exclude'}):await navigator.mediaDevices.getUserMedia({video,audio:false}))
   if(run!==this.run){stream.getTracks().forEach(t=>t.stop());return}
   this.stream=stream;this.frames=0;this.rateStart=0;this.inputSize=720
   const track=stream.getVideoTracks()[0]
   if(windowFeed&&track.getSettings().displaySurface!=='window')return this.stop('Choose only the preview window. Full screens and tabs are not accepted.')
   track.onended=()=>{if(run===this.run)this.stop('Camera disconnected. Reconnect and try again.',!!phoneOnly)}
   if(phoneOnly){
    clearTimeout(this.connectTimer)
    this.emit({message:'Waiting for video from '+source.label+'…'})
    this.connectTimer=setTimeout(()=>{if(run===this.run)this.stop('iPhone selected, but no video arrived. Lock the phone or tap Resume on its screen.',true)},11000)
   }
   this.video.srcObject=stream
   await this.video.play()
   if(phoneOnly&&run===this.run){
    const time=this.video.currentTime
    while(run===this.run&&(track.muted||!this.video.videoWidth||this.video.currentTime<=time))await new Promise(r=>setTimeout(r,90))
    if(run===this.run)clearTimeout(this.connectTimer)
   }
   if(run!==this.run)return
   this.emit({message:'Loading hand tracking…'})
   stage='model'
   const model=await getModel()
   if(run!==this.run)return
   this.model=model
   const devices=await navigator.mediaDevices.enumerateDevices().catch(()=>[])
   if(run!==this.run)return
   this.device=windowFeed?'deskViewWindow':source?.device||track.getSettings().deviceId||track.label
   if(phoneOnly){
    let last=this.video.currentTime,seen=performance.now(),paused=false
    this.frameWatch=setInterval(()=>{
     if(run!==this.run||document.hidden)return
     if(!track.muted&&this.video.currentTime>last){last=this.video.currentTime;seen=performance.now()}
     const stalled=performance.now()-seen>3500
     if(stalled!==paused){
      paused=stalled
      if(stalled&&this.phase==='live')this.mode('paused')
      this.emit({stalled})
     }
    },850)
   }
   this.emit({source:source?.label||''})
   const range=track.getCapabilities?.().zoom
   this.emit({windowFeed,zoomRange:range?.max>range?.min?range:null,zoomMessage:''})
   this.emit({devices:devices.filter(d=>d.kind==='videoinput'),device:this.device,message:''})
   this.reset()
   this.schedule()
  }catch(e){
   if(run!==this.run)return
   console.error(e)
   if(phoneOnly&&stage==='camera'){
    const reason={NotAllowedError:'Allow camera access in Chrome and macOS Privacy & Security.',NotReadableError:'Chrome found the phone but could not start it. Close other camera apps and try USB.',NotFoundError:'Chrome found no camera. Reconnect the phone by USB.',OverconstrainedError:'The iPhone left the camera list. Lock the phone and retry.',AbortError:'The phone connection was interrupted. Retry with USB.'}
    this.stop(reason[e.name]||'Could not start iPhone video. Try the USB preview option.',true)
    return
   }
   this.stop(windowFeed&&stage==='camera'?'Preview unavailable. Allow Chrome to share just the chosen preview window.':stage==='model'?'Hand tracking could not start. Enable hardware acceleration and reopen in Chrome.':e.name==='NotAllowedError'?'Camera access is blocked. Allow it in your browser and Mac camera settings, then retry.':e.name==='OverconstrainedError'?'Selected camera unavailable. Reconnect it or retry with the default camera.':e.name==='NotFoundError'?'No camera found. Connect a camera and retry.':'Camera unavailable. Close other camera apps and retry.')
  }
 }

 async widest(){
  const run=this.run
  let track=this.stream?.getVideoTracks()[0]
  if(!track)return
  let extra
  try{
   let range=track.getCapabilities?.().zoom
   if(!range?.max&&navigator.mediaDevices.getSupportedConstraints?.().zoom&&track.getSettings().deviceId){
    extra=await navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:track.getSettings().deviceId},zoom:true},audio:false})
    if(this.run!==run)return
    track=extra.getVideoTracks()[0]
    range=track.getCapabilities?.().zoom
   }
   if(!range||!(range.max>range.min))return this.emit({zoomMessage:'Chrome has no zoom control for this camera. Try the Mac Video menu or Desk View.'})
   await track.applyConstraints({advanced:[{zoom:range.min}]})
   if(this.run!==run)return
   if(Math.abs(track.getSettings().zoom-range.min)>.001||!Number.isFinite(track.getSettings().zoom))throw Error('Zoom unavailable')
   if(extra){const stream=extra;extra=null;await this.start(false,false,stream);if(this.stream!==stream)return}
   this.reset(true)
   this.emit({zoomMessage:'Widest available zoom applied. Align your keyboard again.'})
  }catch{if(this.run===run)this.emit({zoomMessage:'Zoom unavailable. Use the Mac Video menu instead.'})}
  finally{extra?.getTracks().forEach(t=>t.stop())}
 }
 storage(){return 'td.map2.'+[this.device,this.video.videoWidth,this.video.videoHeight,this.settings.angle,this.settings.rotate,this.settings.mirror].join('.')}
 reset(fresh=false){
  let stored
  if(!fresh)try{stored=JSON.parse(localStorage.getItem(this.storage()))}catch{}
  const saved=valid(stored?.points)
  const overhead=this.settings.angle==='overhead'
  const points=saved?stored.points:overhead?[{x:.08,y:.19},{x:.92,y:.19},{x:.92,y:.84},{x:.08,y:.84}]:initial()
  this.profile=saved?stored.profile:null
  this.hover=null;this.phase='setup';this.samples=[];this.armed=false;this.still=null;this.lastTime=-1;this.mark=null
  this.place(points,true)
  this.emit({message:saved?'Restored your last placement. Check it before typing.':'',hover:[]})
 }
 save(){
  try{localStorage.setItem(this.storage(),JSON.stringify({points:this.points,profile:this.profile}))}catch{}
 }
 place(points,keep=false){
  if(!points||!valid(points)){this.emit({message:'Keep the corners inside the frame and spread them farther apart.'});return}
  if(!keep)this.profile=null
  this.points=points;this.map=transform(points,anchors);this.emit({message:''})
 }
 drag(points,index,x,y){this.place(move(points,index,x,y))}
 scale(r){this.place(resize(this.points,r))}
 flip(){this.place(flip(this.points))}
 arm(){
  this.armed=!this.armed;this.still=null;this.edge=null;this.mark=null;this.emit({message:'',edge:false})
 }
 fit(dots,t){
  if(dots.length!==2){this.still=null;return}
  const pair=[...dots].sort((a,b)=>a.x-b.x)
  if(pair[1].x-pair[0].x<.31||pair.some(p=>p.x<.02||p.x>.98||p.y<.02||p.y>.98)){
   this.still=null;return
  }
  if(this.edge&&Math.abs(pair[0].y-this.edge[0].y)<.13){this.still=null;return}
  if(!this.still||pair.some((p,i)=>dist(p,this.still.pair[i],1.6)>.035)){
   this.still={t,pair:pair.map(({x,y})=>({x,y}))}
  }
  const f=Math.min(1,(t-this.still.t)/900)
  pair.forEach((p,i)=>{
   p.progress=f
   const q=this.still.pair[i];q.x=.8*q.x+.2*p.x;q.y=.8*q.y+.2*p.y
  })
  if(f<1)return
  const edge=this.still.pair;this.still=null
  if(!this.edge){this.edge=edge;this.emit({edge:true});return}
  const points=[...this.edge,edge[1],edge[0]]
  if(!valid(points)){this.emit({message:'Move both fingers farther from the first edge.'});return}
  this.armed=false;this.edge=null;this.place(points);this.emit({edge:false,message:'Fitted to your hands. Fine-tune the corners if needed.'})
 }
 mode(phase){
  this.hover=null;this.phase=phase;this.tracker=new Tracker();this.ready=performance.now()+550;this.armed=false;this.edge=null;this.mark=null
  if(phase==='train')this.samples=[]
  if(phase==='practice'||phase==='live')this.save()
  this.emit({hover:[],message:'',edge:false})
 }
 record(stroke,t){
  const goal=keys.find(k=>k.key===lesson[this.samples.length])
  const p=stroke.board
  if(dist(goal,p)>1.3){this.emit({message:'That tap was far from the target. Try again or adjust the keyboard.'});return}
  this.samples.push({dx:p.x-goal.x,dy:p.y-goal.y,score:stroke.score})
  this.ready=t+450;this.tracker=new Tracker()
  if(this.samples.length===lesson.length){
   const profile=learn(this.samples)
   if(profile)this.profile=profile
   this.mode('practice')
   this.emit({message:profile?'Tap correction applied. Check a few more keys.':'Taps varied too much to apply a correction. Try again more slowly.'})
  }else this.emit({message:''})
 }
 schedule(){
  if(this.video.requestVideoFrameCallback)this.videoFrame=this.video.requestVideoFrameCallback(this.loop)
  else this.frame=requestAnimationFrame(this.loop)
 }
 loop=(t,meta)=>{
  if(!this.stream)return
  try{
   this.schedule()
   if(this.video.readyState>=2&&(meta||this.video.currentTime!==this.lastTime)){
    this.lastTime=this.video.currentTime
    if(!this.blocked&&this.phase!=='paused')this.process(performance.now())
    else{this.frames=0;this.rateStart=0;this.canvas.getContext('2d').clearRect(0,0,this.canvas.width,this.canvas.height);this.still=null}
   }
  }catch(e){console.error(e);this.stop('Tracking stopped. Restart the camera to try again.')}
 }
 process(t){
  const {video,settings,canvas}=this
  if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){
   const changed=canvas.width!==300&&this.phase!=='setup'
   canvas.width=video.videoWidth;canvas.height=video.videoHeight
   this.emit()
   if(changed){this.reset(true);this.emit({message:'Framing changed. Check the keyboard placement again.'});return}
  }
  const aspect=canvas.width/canvas.height
  const input=this.input??=document.createElement('canvas')
  if(!this.rateStart)this.rateStart=t
  this.frames++
  if(t-this.rateStart>1600){
   const fps=Math.round(1000*this.frames/(t-this.rateStart))
   if(fps<16)this.inputSize=544
   this.emit({fps});this.frames=0;this.rateStart=t
  }
  const inputWidth=Math.min(this.inputSize,canvas.width)
  if(input.width!==inputWidth||input.height!==Math.round(inputWidth/aspect)){
   input.width=inputWidth;input.height=Math.round(inputWidth/aspect)
  }
  const ctx=input.getContext('2d')
  if(settings.rotate)ctx.setTransform(-1,0,0,-1,input.width,input.height)
  else ctx.resetTransform()
  ctx.drawImage(video,0,0,input.width,input.height)
  const hands=this.model.detectForVideo(input,performance.now()).landmarks.map(h=>h.map(({x,y,z})=>({x:settings.mirror?1-x:x,y,z})))
  if(hands.length!==this.seen){this.seen=hands.length;this.emit()}

  let dots=[]
  const training=this.phase==='train',setup=this.phase==='setup'
  const tap=settings.mode==='tap'
  const correction=(!training&&tap)?this.profile:null
  const adjust=p=>{
   const b=this.map(p)
   return correction?{x:b.x-correction.x,y:b.y-correction.y}:b
  }
  if(setup){
   dots=hands.map(h=>({...h[8],key:touchKey(adjust(h[8]),this.symbols,settings.assist)?.key}))
   if(this.armed)this.fit(dots,t)
  }else if(['live','practice','train'].includes(this.phase)&&!this.blocked&&t>this.ready){
   const options={...settings,threshold:training?.061:correction?Math.max(.05,correction.threshold+(55-settings.sensitivity)*.00155):undefined}
   const result=this.tracker.step(hands,t,aspect,adjust,options,this.symbols)
   dots=result.dots
   const hover=[...new Set(dots.map(d=>d.key).filter(Boolean))]
   if(result.key){
    this.mark={until:t+470,key:result.key,point:result.stroke.board}
    if(training)this.record(result.stroke,t)
    else this.press(result.key,this.phase==='practice',result.stroke.board)
   }
   if(this.hover!==hover.join('|')){this.hover=hover.join('|');this.emit({hover})}
  }else this.hover=null
  paint(canvas,hands,dots,this.points,true,(this.phase!=='live'||settings.overlay),layout(this.symbols).flat(),
   {edge:this.edge,mark:this.mark?.until>t?this.mark:null,goal:training?lesson[this.samples.length]:null,placing:setup,armed:this.armed})
 }
}
