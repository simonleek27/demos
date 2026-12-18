import React,{useEffect,useRef,useState,useMemo} from "react"
import {createRoot} from "react-dom/client"
import {Upload,Download,SlidersHorizontal,BookOpen,UserRound,ScanLine,Plus,ChevronRight,Film,Camera,Trash2,LockKeyhole,ArrowRight,Image as ImageIcon,ChartSpline,FlaskConical,Info,CircleHelp,Settings2} from "lucide-react"
import {analyze,media,sample} from './tracker'
import {clamp,compute,highlights} from './math'
import {Player,Metrics,time,overlay,Summary} from './view'
import {Dialog,Methods,Fields,Calibration,parse,save} from './dialogs'
import './App.css'
const demo={name:'Overhang sequence',raw:window.example,w:1088,h:612,d:13.6,still:false,url:sample,id:'crux-example'}
const defaults={height:175,weight:70,hands:55,locked:false,span:0}
const titles={profile:'Climber & setup',import:'Import climb',methods:'How it works',calibration:'Force calibration',export:'Export analysis',busy:'Analyzing climb'}
async function fingerprint(file){
 const bytes=await file.slice(0,65536).arrayBuffer()
 let hash=2166136261;for(let x of new Uint8Array(bytes))hash=Math.imul(hash^x,16777619)
 return file.size+'-'+(hash>>>0)
}
function App(){
 const [clip,setClip]=useState(demo),[profile,setProfile]=useState(defaults),[draft,setDraft]=useState(defaults),[modal,open]=useState(''),[fit,setFit]=useState(null),[t,setT]=useState(9.6),[pins,pin]=useState([]),[file,choose]=useState(null),[error,fail]=useState(''),[progress,advance]=useState(0),[layers,setLayers]=useState({pose:true,path:true,force:true,body:true})
 const player=useRef(),abort=useRef(),preview=useRef()
 const frames=useMemo(()=>compute(clip,profile,fit),[clip,profile,fit])
 const ix=clamp(Math.round(t/(clip.d||1)*frames.length),0,frames.length-1)
 const auto=useMemo(()=>highlights(frames),[frames])
 const marks=useMemo(()=>auto.concat(pins.map(i=>({...frames[i],pin:true}))).sort((a,b)=>a.t-b.t),[auto,pins,frames])
 const current=frames[ix]
 function seek(seconds){if(clip.still)return;let s=clamp(seconds,0,clip.d);player.current.pause();player.current.currentTime=s;setT(s)}
 function show(key,local=null){if(!clip.still)player.current?.pause();setDraft(key==='import'?{...profile,locked:fit?fit.locked:true,span:0}:profile);fail('');choose(local);open(key)}
 function close(){if(modal==='busy'){abort.current?.abort();return}open('')}
 function replace(c,p,start=0){
  if(clip.url!==sample)URL.revokeObjectURL(clip.url)
  setClip(c);setT(start);pin([]);setProfile(p);open('');choose(null)
 }
 async function start(e){
   e.preventDefault()
   if(!file){fail("Choose a video or photo first.");return}
   const ac=new AbortController();abort.current=ac;open('busy');advance(0)
   let m
   try{
    m=await media(file)
    const raw=await analyze(m,(fraction,c)=>{
      advance(fraction)
      if(preview.current){const cv=preview.current;cv.width=480;cv.height=Math.min(560,480*c.height/c.width);cv.getContext('2d').drawImage(c,0,0,cv.width,cv.height)}
    },ac.signal)
    if(ac.signal.aborted)throw Error('Cancelled')
    const {w,h,url,name,d,still}=m
    replace({w,h,url,name,d,still,raw,id:await fingerprint(file)},parse(draft),raw.find(f=>f.pts)?.t||0)
   }catch(e){if(m)URL.revokeObjectURL(m.url);fail(ac.signal.aborted?'Analysis cancelled.':e.message||'Unable to decode file. Try a JPEG or H.264 video.');open('import')}
 }
 function correct(j,point){
  setClip(prev=>{
    const raw=prev.raw.slice(),frame=raw[ix]
    const pts=frame.pts.slice()
    if(j==null){
      if(!frame.original)return prev
      raw[ix]={...frame,pts:frame.original,edited:[],original:null}
    }else{
      pts[j]=[...point,1]
      raw[ix]={...frame,original:frame.original||frame.pts,pts,edited:[...new Set([...(frame.edited||[]),j])]}
    }
    return {...prev,raw}
  })
 }
 function snapshot(){
  const c=document.createElement('canvas'),s=Math.min(1,2400/Math.max(clip.w,clip.h))
  c.width=clip.w*s;c.height=clip.h*s
  const ctx=c.getContext('2d');ctx.drawImage(player.current,0,0,c.width,c.height);overlay(ctx,clip,frames,ix,layers)
  const k=c.width/960;ctx.fillStyle='#10151deb';ctx.fillRect(0,c.height-32*k,c.width,32*k);ctx.fillStyle='white';ctx.font=14*k+'px Plex'
  ctx.fillText('CRUX    '+time(t)+'    '+(fit?'CALIBRATED':profile.hands+'% HAND SHARE')+'    '+(current.acc==null?'STATIC':'DYNAMIC')+' ESTIMATES    '+profile.weight+' kg  /  '+profile.height+' cm',16*k,c.height-11*k)
  c.toBlob(b=>save(b,'Crux-'+t.toFixed(2)+'.png'))
 }
 function csv(){
  const lines=frames.map(f=>[f.t,profile.height,profile.weight,profile.hands,fit?'fit':'baseline',f.quality?'clear':f.p?'partial':'lost',f.acc==null?'static':'dynamic',f.load,...(f.force||[null,null]),...(f.torque||[null,null]),...(f.arms||[null,null]),...(f.knees||[null,null]),f.reach,f.vel,f.dy,f.power,f.title,f.text,marks.some(m=>m.t===f.t)?1:0].map(x=>typeof x==='number'?+x.toFixed(4):x?JSON.stringify(x):'').join(','))
  save(new Blob([['time_s,height_cm,mass_kg,assumed_hand_pct,model,tracking,mode,vertical_support_est_N,left_est_N,right_est_N,left_moment_est_Nm,right_moment_est_Nm,left_elbow_deg,right_elbow_deg,left_knee_deg,right_knee_deg,hand_span_m,torso_speed_m_s,vertical_velocity_m_s,vertical_power_est_W,move,note,keyframe',...lines].join('\n')],{type:'text/csv'}),'Crux-analysis.csv')
 }
 const selected=marks.find(m=>Math.abs(m.t-current.t)<.035)
 const isPhoto=file&&(/image/.test(file.type)||/\.(heic|heif|jpg|jpeg|png)$/i.test(file.name))
 return <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!modal&&e.dataTransfer.files[0])show('import',e.dataTransfer.files[0])}}>
 <header><div className="container row">
 <div className="brand"><svg viewBox="0 0 42 36" width="38" fill="currentColor"><path d="M1 31 18 2h8L9 31zM14 31 27.5 8 41 31h-9l-4.5-8-4.8 8z"/></svg>Crux</div>
 <nav className="row"><button className="active" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}><ScanLine/>Analysis</button><button onClick={()=>show('calibration')}><ChartSpline/>Calibration{fit?' •':''}</button><button onClick={()=>show('methods')}><CircleHelp/>How it works</button></nav>
 <div className="row right"><button aria-label="Climber setup" className="profile" onClick={()=>show('profile')}><UserRound size={17}/><span>{profile.height} cm <em>·</em> {profile.weight} kg</span><Settings2 size={16}/></button>
 <button className="primary" onClick={()=>show('import')}><Upload size={17}/>Import climb</button></div></div></header>
 <main className="container">
 <div className="row spread title"><div className="row"><h1>{clip.name}</h1>{clip.url===sample&&<span className="pill">Demo</span>}</div><button aria-label="Export" className="secondary" onClick={()=>show('export')}><Download size={16}/>Export</button></div>
 <section className="grid"><Player {...{clip,frames,ix,t,setT,seek,player,layers,setLayers,marks,correct,download:snapshot}}/><Metrics {...{frames,ix,seek,show,clip,profile,fit}}/></section>
 <div className="row spread keytitle"><h2><Film/>Key frames <span>{marks.length}</span></h2>
 {!clip.still&&<button disabled={(!selected?.pin&&!!selected)||!current.p} onClick={()=>pin(selected?pins.filter(i=>i!==ix):pins.concat(ix))}>{selected?.pin?<Trash2 size={16}/>:<Plus size={17}/>}{selected?.pin?'Remove frame':selected?'Frame saved':'Add frame'}</button>}</div>
 <div className="frames">{marks.map((m,i)=>{
 let shot=m.shot||frames.filter(a=>a.shot).sort((a,b)=>Math.abs(a.t-m.t)-Math.abs(b.t-m.t))[0]?.shot
 return <button className={'thumb '+(selected?.t===m.t?'selected':'')} key={m.t} onClick={()=>seek(m.t)}>
 <div><img src={shot} style={{objectPosition:'50% '+clamp((m.hip?.[1]||0)/clip.h*100,0,100)+'%'}}/><code>{time(m.t)}</code></div>
 <b>{m.pin?'Saved frame':clip.still?'Single pose':i===0?'Start position':i===marks.length-1?'Final position':m.label||m.title||'Partial pose'}</b></button>})}</div>
 {!clip.still&&<Summary frames={frames} seek={seek}/>}
 <footer className="row spread"><span className="row"><LockKeyhole size={14}/>Processed on this device</span><button onClick={()=>show('methods')}>About the estimates <Info size={14}/></button></footer>
 </main>
 {modal&&<Dialog title={titles[modal]} close={close} busy={modal==='busy'}>
 {modal==='profile'&&<form onSubmit={e=>{e.preventDefault();setProfile(parse(draft));close()}}><Fields data={draft} set={setDraft} still={clip.still}/><button className="primary wide">Apply changes</button></form>}
 {modal==='methods'&&<Methods/>}
 {modal==='calibration'&&<Calibration {...{clip,frames,fit,setFit,profile}}/>}
 {modal==='import'&&<form onSubmit={start}>
 <label className="drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files[0]);fail('')}}><input type="file" accept="image/*,video/*,.heic,.heif,.mov,.mp4,.m4v" onChange={e=>{choose(e.target.files[0]);fail('')}}/><Upload/><b>{file?.name||'Choose a file or drop it here'}</b><span>{file?'Choose a different file':'MP4, MOV, WebM · HEIC, JPEG, PNG'}</span></label>
 <p>{isPhoto?'A photo gives one pose and static estimates. For motion, choose the original video.':'Use a steady, full-body shot of one climber. AirDrop from your phone or choose a saved file. HEIC photos give one pose.'}</p>
 <Fields data={draft} set={setDraft} still={isPhoto}/>
 {error&&<p className="error">{error}</p>}
 <button className="primary wide">Analyze {isPhoto?'photo':'climb'}<ArrowRight size={17}/></button>
 {clip.url!==sample&&<button type="button" className="wide" onClick={()=>{setFit(null);replace(demo,defaults,9.6)}}>Restore demo</button>}</form>}
 {modal==='busy'&&<><canvas ref={preview} className="preview"/><progress max="1" value={progress}/><p>{progress?'Tracking joints · '+Math.round(progress*100)+'%':'Preparing local pose tracker…'} Keep this tab open.</p><button className="wide secondary" onClick={close}>Cancel analysis</button></>}
 {modal==='export'&&<><p>Save a copy of the current analysis to this device.</p>{[[Download,'Measurements and notes','CSV · All samples and key frame flags',csv],[Camera,'Current frame','PNG · Visible overlays and timestamp',snapshot],[ScanLine,'Full pose data','JSON · Landmarks, visibility and setup',()=>save(new Blob([JSON.stringify({profile,fit,width:clip.w,height:clip.h,duration:clip.d,format:"MediaPipe [x_px, y_px, visibility]",samples:frames.map(f=>({t:f.t,points:f.p}))})]),'Crux-landmarks.json')]].map(([Icon,name,detail,run])=><button key={name} className="download" onClick={()=>{run();close()}}><Icon/><div>{name}<p>{detail}</p></div><ChevronRight size={17}/></button>)}</>}
 </Dialog>}
 </div>
}
createRoot(document.getElementById('root')).render(<App/>)
