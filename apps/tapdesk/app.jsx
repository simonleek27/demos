import React,{useEffect,useRef,useState,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Settings2,RefreshCw,Smartphone,Laptop,Move,Minus,Plus,RotateCw,BookOpen,Volume2,VolumeX,Video,VideoOff,Maximize2,Minimize2,Pause,Play,Copy,Check,Undo2,Redo2,Download,Trash2,Keyboard,ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Delete,CornerDownLeft,ArrowBigUp,ArrowLeft,ArrowRight,FileText,LockKeyhole,ScanLine,X,MousePointerClick,Hand,Timer,RotateCcw,MoveRight,LoaderCircle,CircleHelp,SlidersHorizontal,SwitchCamera,Dot} from 'lucide-react'
import {Art,Mark} from './Art'
import {layout,lesson} from './engine.mjs'
import {lookup} from './words'
import {Camera} from './runtime'
const modes={tap:['Desk tap',MousePointerClick,'Lift and tap with either index finger, then lift again.'],all:['All fingers',Hand,'Experimental. Tap one finger at a time and keep the others still.'],pinch:['Pinch',ScanLine,'Point with an index finger and pinch your thumb to it. Open to reset.'],hold:['Hover',Timer,'Hold an index finger still over a key. Move away to repeat.']}
const labels={Delete:<Delete/>,Enter:<><span>Return</span><CornerDownLeft/></>,Left:<ArrowLeft/>,Right:<ArrowRight/>,Shift:<><ArrowBigUp/><span>Shift</span></>,Space:'Space'}
const defaults={assist:'balanced',angle:"laptop",rotate:false,sound:true,mirror:true,overlay:true,mode:'tap',sensitivity:55,dwell:750,caps:true,suggest:true}
function load(key,def){try{return JSON.parse(localStorage.getItem('td.'+key))??def}catch{return def}}
function save(key,v){try{localStorage.setItem('td.'+key,JSON.stringify(v));return true}catch{return false}}
function Icon({label,children,...rest}){return <button className="icon" title={label} aria-label={label} {...rest}>{children}</button>}
function Switch({label,value,onChange}){return <button type="button" className="setting" role="switch" aria-checked={value} onClick={()=>onChange(!value)}>{label}<i className={'toggle '+(value?'yes':'')}/></button>}
let audio
function unlock(){try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}}
function click(){
 try{
  if(!audio||audio.state!=='running')return
  const o=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  o.frequency.setValueAtTime(810,t);o.frequency.exponentialRampToValueAtTime(340,t+.035)
  gain.gain.setValueAtTime(.055,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.055)
  o.connect(gain);gain.connect(audio.destination);o.start();o.stop(t+.06)
 }catch{}
}
function Sources({state,change,cam,settings}){
 return <div className="sources">
 <div className="sourceLine"><select aria-label="Camera source" value={state.device||''} onChange={e=>change('device',e.target.value)}>{state.windowFeed&&<option value="deskViewWindow">Shared preview window</option>}{state.devices?.filter(d=>d.deviceId).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||'Camera '+(i+1)}</option>)}</select>
 <Icon label="Refresh cameras" onClick={()=>cam.refresh()}><RefreshCw/></Icon></div>
 <div className="seg">{['laptop','overhead'].map((a,i)=><button aria-pressed={a===settings.angle} key={a} onClick={()=>change('angle',a)}>{i?<><Smartphone/>Overhead</>:<><Laptop/>Laptop</>}</button>)}</div>
 </div>
}
function Setup({cam,state,go,settings,trial,change,show}){
 const practice=state.phase==='practice',train=state.phase==='train',overhead=settings.angle==='overhead'
 const tap=settings.mode==='tap'
 const adjust=()=>go('setup')
 return <aside className="setup">
 <div className="eyebrow">{practice?'03   /   PRACTICE':train?'02   /   TAP TRAINING':'01   /   DESK SETUP'}</div>
 {practice?<><h2>Try a few keys</h2>
 <p>{modes[settings.mode][2]} The gold dot marks the registered tap. Your draft stays untouched.</p>
 {state.fps>0&&state.fps<13&&tap&&<p className="notice">Slow tracking. Pause briefly on each tap, improve the lighting or try Hover.</p>}
 <div className="trial">{trial?'Last key · '+trial:'Waiting for a key…'}</div>
 {state.message&&<p className="notice">{state.message}</p>}
 <Mode settings={settings} change={change}/>
 <Tune settings={settings} change={change}/>
 {overhead&&tap&&<p>Fingertip depth is estimated. If taps are inconsistent, try Pinch or Hover.</p>}
 <button className="primary" onClick={()=>go('live')}>Start typing <MoveRight/></button>
 {tap&&<button className="ghost" onClick={()=>go('train')}><ScanLine/>Train taps</button>}
 <button onClick={adjust}><Move/> Adjust keyboard</button></>:train?<><h2>Tap the highlighted key</h2>
 <div className="lesson">{lesson.map((k,i)=><b key={i} className={state.step===i?'now':i<state.step?'finished':''}>{i<state.step?<Check/>:k}</b>)}</div>
 <p>Tap the center of <strong>{lesson[state.step]}</strong> with one index finger, then lift. Wait for the next prompt. Aim for the same spot both times.</p>
 <p>These six taps measure consistent misses and tune sensitivity. They won’t enter text.</p>
 {state.message&&<p className="notice">{state.message}</p>}
 <TuneHint/>
 <button className="ghost" onClick={()=>go('practice')}>Skip to practice</button>
 <button onClick={adjust}>Adjust keyboard</button></>:state.armed?<><h2>{state.edge?'Mark the near edge':'Mark the far edge'}</h2>
 <p>{state.edge?'Move both fingers to the corners closest to your body, on the spacebar side.':'Place both index fingertips on the two outer corners farthest from your body, on the Q row.'}</p>
 <p>Keep both hands visible and hold still until both rings fill.</p>
 <div className="trial">{state.seen===2?'Spread fingers to keyboard width':'Show both hands'}</div>
 {state.message&&<p>{state.message}</p>}
 <button onClick={()=>cam.arm()}>Cancel fitting</button></>:<>
 <h2>Place your keyboard</h2>
 <Sources {...{state,change,cam,settings}}/>
 {!state.windowFeed&&<button className="phoneLink" onClick={()=>show('wide')}><Maximize2/> Wider view &amp; Desk View</button>}
 <p>{state.windowFeed?'Keep the preview window open and its zoom fixed while typing.':overhead?'Mount the phone in landscape with its rear camera facing down. Keep the spacebar nearest your body.':'Tilt the camera down. The Q row goes nearest the laptop, usually lower in the video.'}</p>
 <p><strong>Drag the keyboard</strong> to move it. Pull the green corners to match the desk angle.</p>
 <div className="line adjust"><Icon label="Smaller keyboard" onClick={()=>cam.scale(.92)}><Minus/></Icon><Icon label="Larger keyboard" onClick={()=>cam.scale(1.08)}><Plus/></Icon>
 <button onClick={()=>cam.flip()}>Flip rows</button>
 <Icon label="Rotate camera 180 degrees" onClick={()=>change('rotate',!settings.rotate)}><RotateCw/></Icon>
 <Icon label="Reset placement" onClick={()=>cam.reset(true)}><RotateCcw/></Icon></div>
 {state.message&&<p className="notice">{state.message}</p>}
 <button className="ghost" onClick={()=>cam.arm()}><Hand/> Fit to my hands</button>
 <button className="primary" onClick={()=>go(tap?'train':'practice')}>{tap?'Train taps':'Practice'} <MoveRight/></button>
 {tap&&<button className="skip" onClick={()=>go('practice')}>Skip to practice</button>}
 <button className="phoneLink" onClick={()=>show('phone')}><Smartphone/> Connect an iPhone</button>
 </>}
 </aside>
}
function TuneHint(){
 return <p className="notice">If the counter doesn’t move, lift a little higher or try Pinch in practice.</p>
}
function Handles({cam,state}){
 const drag=useRef()
 function down(e){
  e.preventDefault()
  const el=e.currentTarget
  el.setPointerCapture(e.pointerId)
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,r:el.getBoundingClientRect(),points:cam.points,index:Number(e.target.dataset.index??-1)}
 }
 function move(e){
  const d=drag.current
  if(!d||d.id!==e.pointerId)return
  cam.drag(d.points,d.index,(e.clientX-d.x)/d.r.width,(e.clientY-d.y)/d.r.height)
 }
 return <div className="handles" onPointerDown={down} onPointerMove={move} onLostPointerCapture={()=>drag.current=null}>
 {state.points.map(({x,y},i)=><button key={i} aria-label={'Corner '+(i+1)} data-index={i} style={{left:x*100+'%',top:y*100+'%'}} onKeyDown={e=>{
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault();cam.drag(cam.points,i,({ArrowLeft:-.005,ArrowRight:.005})[e.key]||0,({ArrowUp:-.005,ArrowDown:.005})[e.key]||0)
 }}/>)}</div>
}
function Mode({settings,change}){
 const [title,I]=modes[settings.mode]
 return <label className="select"><I/>{title}<ChevronDown/><select aria-label="Typing mode" value={settings.mode} onChange={e=>change('mode',e.target.value)}>{Object.entries(modes).map(([v,[s]])=><option key={v} value={v}>{s}</option>)}</select></label>
}
function Tune({settings:s,change}){
 const hold=s.mode==='hold'
 if(s.mode==='pinch')return null
 return <label className="tune">{hold?'Hover time':'Tap sensitivity'} <b>{hold?s.dwell+' ms':s.sensitivity+'%'}</b><input type="range" min={hold?350:0} max={hold?1600:100} step={hold?50:1} value={hold?s.dwell:s.sensitivity} onChange={e=>change(hold?'dwell':'sensitivity',+e.target.value)}/></label>
}
function Modal({title,close,children}){
 const ref=useRef()
 useEffect(()=>{const d=ref.current;d.showModal();return ()=>d.close()},[])
 return <dialog ref={ref} aria-label={title} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}><div className="modal"><div className="line"><h2>{title}</h2><Icon label="Close" onClick={close}><X/></Icon></div>{children}</div></dialog>
}
function App(){
 const [s,setS]=useState(()=>({...defaults,...load('prefs',{})})),[state,update]=useState({phase:'off',points:[],hover:[]})
 const [modal,show]=useState(''),[zoom,setZoom]=useState(false),[trial,setTrial]=useState('')
 const [text,setText]=useState(()=>load('draft','')),[pos,setPos]=useState(text.length),[stored,setStored]=useState(true)
 const [symbols,setSymbols]=useState(false),[shift,setShift]=useState(null),[lit,light]=useState(''),[toast,notify]=useState(''),[copied,mark]=useState(false)
 const [,refresh]=useState(0),editor=useRef(),timers=useRef({}),past=useRef([]),future=useRef([]),pending=useRef(),last=useRef({text,a:pos,b:pos})
 const [cam]=useState(()=>new Camera(p=>update(o=>({...o,...p}))))
 const phase=state.phase,off=phase==='off',loading=phase==='loading',live=phase==='live',setup=['setup','practice','train'].includes(phase),active=!off&&!loading
 const big=active&&(setup||zoom)
 const caps=shift??(s.caps&&/(?:^|[.!?]\s+|\n)\s*$/.test(text.slice(0,pos)))
 const trace=useRef(null),[fixed,setFixed]=useState(null)
 const prediction=(s.suggest||s.assist!=='off')?lookup(text,pos,trace.current,s.assist):{hints:[]}
 const hints=s.suggest?prediction.hints:[]
 const canRevert=fixed&&fixed.text===text&&fixed.pos===pos
 function revert(){if(canRevert){replace(fixed.raw,fixed.start,fixed.pos);setFixed(null)}}
 function deskView(){
  const next={...s,angle:'overhead',mirror:false,rotate:false}
  unlock();show('');setS(next);cam.settings=next;setTrial('');setZoom(false);setSymbols(false)
  cam.start(false,true)
 }
 function change(k,v){
  const next={...s,[k]:v}
  if(k==='angle'){next.mirror=v==='laptop';next.rotate=false}
  if(k==='device'){
   const label=state.devices.find(d=>d.deviceId===v)?.label||''
   if(/iphone|continuity camera/i.test(label)&&!/desk view/i.test(label)){phone(v);return}
   if(/iphone|desk view|facetime|built.in/i.test(label)){
    next.angle=/iphone|desk view/i.test(label)?'overhead':'laptop';next.mirror=next.angle==='laptop';next.rotate=false
   }
  }
  setS(next);cam.settings=next;save('prefs',next)
  if(k==='sound'&&v){unlock();click()}
  if(k==='mode'){setTrial('');cam.mode(cam.phase==='train'?'practice':cam.phase)}
  if(['angle','mirror','rotate'].includes(k)&&active){show('');setTrial('');cam.reset()}
  if(k==='device'&&active){setTrial('');show('');cam.start(true)}
 }
 function flash(msg){notify(msg);clearTimeout(timers.current.toast);timers.current.toast=setTimeout(()=>{notify('');mark(false)},2200)}
 function go(p){setTrial('');setZoom(false);cam.mode(p)}
 async function phone(device=true){
  unlock();show('');setTrial('');setZoom(false);setSymbols(false)
  const next={...s,angle:'overhead',mirror:false,rotate:false}
  setS(next);cam.settings=next
  await cam.start(false,false,null,device)
  if(cam.phase==='setup'&&cam.stream){
   const config={...cam.settings,device:cam.device}
   setS(config);cam.settings=config;save('prefs',config)
  }
 }
 function start(){
  unlock();setTrial('');show('');setZoom(false);setSymbols(false)
  const next={...s,device:'',angle:'laptop',mirror:true,rotate:false}
  setS(next);cam.settings=next;cam.start()
 }
 function snap(){const e=editor.current;return {text:e.value,a:e.selectionStart,b:e.selectionEnd}}
 function remember(o){
  past.current.push(o);if(past.current.length>150)past.current.shift()
  future.current=[];refresh(v=>v+1)
 }
 function commit(o){
  pending.current=o;last.current=o;setText(o.text);setPos(o.a);refresh(v=>v+1)
 }
 function replace(value,a,b,keep=false){
  if(!keep){trace.current=null;setFixed(null)}
  const o=snap();a??=o.a;b??=o.b
  const next=o.text.slice(0,a)+value+o.text.slice(b)
  if(next!==o.text)remember(o)
  commit({text:next,a:a+value.length,b:a+value.length})
 }
 function undo(redo=false){
  trace.current=null;setFixed(null)
  const src=redo?future:past,dst=redo?past:future
  if(!src.current.length)return
  dst.current.push(snap());commit(src.current.pop())
 }
 function press(k,practice=false,point=null){
  if(s.sound)click()
  light(k);clearTimeout(timers.current.key);timers.current.key=setTimeout(()=>light(''),165)
  if(practice){setTrial(k);return}
  let {a,b,text:t}=snap()
  if(k==='Shift'){setShift(!caps);return}
  if(k==='123'||k==='ABC'){setSymbols(!symbols);return}
  const before=Array.from(t.slice(0,a)).at(-1)?.length||0,after=Array.from(t.slice(b))[0]?.length||0
  if(k==='Left'||k==='Right'){
   trace.current=null;setFixed(null)
   const x=k==='Left'?a-(a===b?before:0):b+(a===b?after:0)
   commit({text:t,a:x,b:x});return
  }
  if(k==='Delete'&&canRevert){revert();return}
  if(k==='Delete'){replace('',a===b?a-before:a,b);return}
  let v=k==='Space'?' ':k==='Enter'?'\n':caps?k:k.toLowerCase()
  if(/[,.!?]/.test(v)&&a===b&&t[a-1]===' ')a--
  if(a===b&&/^[a-z]$/i.test(v)){
   const old=trace.current
   const current=old&&old.start+old.raw.length===a&&t.slice(old.start,a)===old.raw?old:{start:a,raw:'',points:[]}
   trace.current={start:current.start,raw:current.raw+v,points:[...current.points,point]}
   setFixed(null);replace(v,a,b,true)
  }else if(a===b&&/[ .,!?\n]/.test(v)&&s.assist!=='off'&&a===pos&&prediction.correction){
   const {raw,correction,start}=prediction
   const next=correction+v
   const original=t.slice(0,a)+v+t.slice(b)
   replace(next,start,b)
   // Undo first restores the literal taps and the word boundary.
   remember({text:original,a:a+1,b:a+1})
   setFixed({raw:raw+v,label:raw,word:correction,start,pos:start+next.length,text:t.slice(0,start)+next+t.slice(b)})
  }else replace(v,a,b)
  setShift(null)
 }
 cam.press=press;cam.settings=s;cam.symbols=symbols;cam.blocked=!!modal
 useLayoutEffect(()=>{
  if(!pending.current)return
  const {a,b}=pending.current;pending.current=null
  const el=editor.current;el.setSelectionRange(a,b)
  if(!big&&!modal)el.focus({preventScroll:true})
  if(b===el.value.length)el.scrollTop=el.scrollHeight
 })
 useEffect(()=>{editor.current.setSelectionRange(text.length,text.length)
  function hide(){if(document.hidden&&cam.phase==='live')cam.mode('paused')}
  const refreshDevices=()=>{if(cam.stream)cam.refresh()}
  navigator.mediaDevices?.addEventListener?.('devicechange',refreshDevices)
  const release=()=>cam.stop()
  window.addEventListener('pagehide',release);document.addEventListener('visibilitychange',hide)
  return ()=>{navigator.mediaDevices?.removeEventListener?.('devicechange',refreshDevices);window.removeEventListener('pagehide',release);document.removeEventListener('visibilitychange',hide)}
 },[])
 useEffect(()=>{setStored(save('draft',text))},[text])
 useEffect(()=>{
  function key(e){
   if(modal)return
   if(e.key==='Escape'){if(setup)cam.stop();else if(zoom)setZoom(false);else if(live)go('paused');return}
   if(setup||e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo(e.shiftKey);return}
   if(e.key==='Backspace'&&canRevert){e.preventDefault();revert();return}
   if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
   if(e.target!==editor.current&&e.key.length===1&&!(e.key===' '&&e.target.tagName==='BUTTON')){
    e.preventDefault();replace(e.key)
   }
   const k=({Backspace:'Delete',Enter:'Enter',' ':'Space',ArrowLeft:'Left',ArrowRight:'Right'})[e.key]||e.key.toUpperCase()
   light(k);clearTimeout(timers.current.key);timers.current.key=setTimeout(()=>light(''),145)
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 async function copy(){
  try{await navigator.clipboard.writeText(text);mark(true);flash('Copied to clipboard')}
  catch{editor.current.select();if(document.execCommand('copy'))flash('Copied to clipboard');else flash('Text selected. Press ⌘C to copy.')}
 }
 function download(){
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='Tapdesk.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 const count=text.trim()?text.trim().split(/\s+/).length:0
 const status=off?'Camera off':loading?'Starting':phase==='paused'?'Paused':state.seen?state.seen+' hand'+(state.seen>1?'s':'')+' detected':'Looking for hands'
 return <>
 <header inert={big?'':undefined}><div className="brand"><Mark/>Tapdesk</div><nav>
 <button onClick={()=>show('guide')}><CircleHelp/>How to use</button><i className="sep"/>
 <Icon label={s.sound?'Mute sound':'Enable sound'} onClick={()=>change('sound',!s.sound)}>{s.sound?<Volume2/>:<VolumeX/>}</Icon>
 <Icon label="Settings" onClick={()=>show('settings')}><Settings2/></Icon></nav></header>
 <section className="workspace">
 <div className="camSlot">
 <div className={'camContainer '+(big?'big ':'')+(setup?'settingUp':'')}>
 <div className={'camera '+(active?'active':'')}>
 <div className="camTop"><div className="status"><i className={active&&phase!=='paused'?'on':''}/>{state.source?'iPhone · ':''}{status}{active&&phase!=='paused'&&state.fps>0?' · '+state.fps+' fps':''}</div>
 <div className="line">
 {active&&<Icon label="Camera settings" onClick={()=>show('settings')}><Settings2/></Icon>}
 {active&&!setup&&<Icon label={zoom?'Shrink camera':'Expand camera'} onClick={()=>setZoom(!zoom)}>{zoom?<Minimize2/>:<Maximize2/>}</Icon>}
 {active&&<Icon label="Stop camera" onClick={()=>cam.stop()}>{setup?<X/>:<VideoOff/>}</Icon>}
 {!active&&<Icon label="Camera setup guide" onClick={()=>show('guide')}><ScanLine/></Icon>}
 </div></div>
 <div className="livebox" style={{'--ratio':(cam.video?.videoWidth||16)/(cam.video?.videoHeight||9)}}>
 <video muted playsInline ref={e=>cam.video=e} style={{transform:(s.mirror?'scaleX(-1) ':'')+(s.rotate?'rotate(180deg)':'')}}/>
 <canvas ref={e=>cam.canvas=e}/>
 {phase==='setup'&&!state.armed&&<Handles cam={cam} state={state}/>}</div>
 {active&&state.stalled&&<div className="stalled"><strong>iPhone video paused</strong><p>Lock the phone or tap Resume on its screen. Keep it still.</p><button className="primary" onClick={()=>phone()}>Reconnect iPhone</button></div>}
 {!active&&<div className={loading?"idle":"idle withPhone"}>
 {!state.message&&!loading?<Art/>:<div className="error">{loading?<LoaderCircle className="spin"/>:<VideoOff/>}{state.message}</div>}
 <button className="primary start" onClick={loading?()=>cam.stop():state.phoneError?()=>phone():start}>{loading?<><X/> Cancel</>:<><Video/> {state.phoneError?'Retry iPhone':state.message?'Retry camera':'Start camera'}</>}</button>
 {!loading&&(state.phoneError?<div className="line"><button className="iphone" onClick={()=>show('usb')}><Smartphone/> USB alternative</button><button className="iphone" onClick={start}>Use Mac webcam</button></div>:<button className="iphone" onClick={()=>show('phone')}><Smartphone/> Use iPhone camera</button>)}
 </div>}
 {active&&!setup&&<div className="controls">
 <button onClick={()=>go(live?'paused':'live')}>{live?<><Pause/> Pause</>:<><Play/> Resume</>}</button>
 <button onClick={()=>{setSymbols(false);go('setup')}}><ScanLine/> Adjust</button>
 </div>}
 </div>
 {setup&&<Setup {...{state,cam,go,settings:s,trial,change,show}}/>}
 </div></div>
 <article inert={big?'':undefined} className="draft card">
 <div className="line"><h1><FileText/> Draft</h1>
 <div className="line actions">
 <Icon label="Undo" disabled={!past.current.length} onClick={()=>undo()}><Undo2/></Icon>
 <Icon label="Redo" disabled={!future.current.length} onClick={()=>undo(true)}><Redo2/></Icon><i className="sep"/>
 <Icon label="Clear draft" disabled={!text} onClick={()=>show('clear')}><Trash2/></Icon></div></div>
 <div className={'paper '+(!text?'empty':'')}>
 <textarea aria-label="Draft" placeholder="Your text will appear here…" spellCheck value={text} ref={editor} onSelect={e=>{setPos(e.target.selectionStart);last.current=snap()}} onBeforeInput={()=>last.current=snap()} onChange={e=>{
   trace.current=null;setFixed(null);remember(last.current);last.current=snap();setText(e.target.value);setPos(e.target.selectionStart)
 }}/></div>
 <div className="line foot"><small data-words={count+(count===1?" word":" words")}>{count} {count===1?'word':'words'} <b>·</b> {Array.from(text).length} <span>{Array.from(text).length===1?'character':'characters'}</span></small>
 <div className="line"><Icon label="Download text" disabled={!text} onClick={download}><Download/></Icon>
 <button className="black" disabled={!text} onClick={copy}>{copied?<Check/>:<Copy/>}{copied?'Copied':'Copy text'}</button></div></div>
 </article>
 </section>
 <section inert={big?'':undefined} className="board card">
 <div className="line boardHead"><h1><Keyboard/>Keyboard</h1>
  {canRevert?<button className="restore" title="Restore original taps" onClick={revert}><Undo2/>{fixed.label} → {fixed.word}</button>:hints.length>0&&<div className="suggestions">{hints.map(({label,start,end})=><button key={label} onClick={()=>replace(label+' ',start,end)}>{label}</button>)}</div>}
 <div className="line"><Mode settings={s} change={change}/><i className="sep"/><Icon label="Typing settings" onClick={()=>show('settings')}><SlidersHorizontal/></Icon></div></div>
 <div className="rows">{layout(symbols).map((row,i)=><div className="row" key={i}>{row.map(({key:k,w})=><div key={k} style={{flex:w}}><button aria-label={k} onMouseDown={e=>e.preventDefault()} onClick={()=>{unlock();press(k)}} className={[(k.length>1&&k!=='Space')?'special':'',lit===k?'pressed':'',k==='Shift'&&caps?'caps':'',live&&state.hover?.includes(k)?'hovered':'',k==='F'||k==='J'?'home':'',k==='Space'?'space':''].join(' ')}>{labels[k]||k}</button></div>)}</div>)}</div>
 </section>
 <footer><span><LockKeyhole/> Your camera feed stays on this device</span><span>{!stored?'Draft storage unavailable':live?modes[s.mode][2]:<><MousePointerClick/> Click any key to type</>}</span></footer>
 {toast&&<div className="toast" role="status">{toast}</div>}
 {modal==='clear'&&<Modal title="Clear your draft?" close={()=>show('')}><p>You can undo this until you close the page.</p><div className="line"><button onClick={()=>show('')}>Cancel</button><button className="black" onClick={()=>{replace('',0,text.length);show('')}}>Clear draft</button></div></Modal>}
 {modal==='wide'&&<Modal title="Wider view & Desk View" close={()=>show('')}>
 <p>With a compatible iPhone active, open the Mac Video menu, turn off Center Stage and hover over the preview. Choose 0.5× if available and drag the frame toward the desk.</p>
 {active&&!state.windowFeed&&<><button className="ghost full" onClick={()=>cam.widest()}>Try widest camera zoom</button>
 <p className="zoomInfo">{state.zoomMessage||'Chrome may request zoom access. Changing zoom resets placement.'}</p></>}
 <h3>Use Apple Desk View</h3>
 <p>In the Mac Video menu, choose Desk View. Frame the desk and click Start Desk View. Then select only the Desk View window in Chrome’s sharing dialog.</p>
 <p>The selected window is processed locally without audio. Keep it open while typing. This replaces the camera feed.</p>
 <a className="help" href="https://support.apple.com/en-us/121541" target="_blank" rel="noreferrer">Apple Desk View instructions ↗</a>
 <button className="black full" onClick={deskView}>Choose Desk View window</button></Modal>}
 {modal==='usb'&&<Modal title="Use a USB preview" close={()=>show('')}>
 <p>Use QuickTime to mirror the iPhone screen over a cable. This lets you bypass Continuity Camera.</p>
 {[
 ['Connect and unlock','Use a data cable and tap Trust if asked. Keep the iPhone unlocked for this method.'],
 ['Open the preview','On your Mac, open QuickTime Player → File → New Movie Recording. In the menu beside Record, select the connected iPhone screen. Leave Record untouched.'],
 ['Show your desk','Open Camera on the iPhone and turn it sideways. Choose 0.5× if available. Check that QuickTime shows the desk.'],
 ['Choose only QuickTime','Select its preview window below. Tapdesk processes that entire window locally, including visible notifications. Hide notifications and keep Camera open.']
 ].map(([title,desc],i)=><div className="tip" key={title}><b>{i+1}</b><div><strong>{title}</strong><p>{desc}</p></div></div>)}
 <button className="black full" onClick={deskView}>Choose QuickTime window</button></Modal>}
 {modal==='phone'&&<Modal title="Use your iPhone" close={()=>show('')}>
 <p>Connect through Apple Continuity Camera. Tapdesk will use the rear camera for an overhead view.</p>
 {[
 ['Connect to this Mac','Use the same Apple Account with Wi-Fi and Bluetooth on. In iPhone Settings → General → AirPlay & Continuity, enable Continuity Camera.'],
 ['Mount the phone','Lock it and position it securely in landscape above the desk, rear cameras facing down. Turn off Center Stage so the framing stays fixed.'],
 ['Choose the camera','Allow camera access. Chrome may briefly open its default camera to identify the devices. If your iPhone is missing, connect with USB, trust the Mac, then lock the phone.']
 ].map(([title,desc],i)=><div className="tip" key={title}><b>{i+1}</b><div><strong>{title}</strong><p>{desc}</p></div></div>)}
 <a className="help" href="https://support.apple.com/en-us/102546" target="_blank" rel="noreferrer">Apple setup and compatibility ↗</a>
 <button className="black full" onClick={()=>phone()}><Smartphone/> Find iPhone camera</button>
 <button className="ghost full" onClick={()=>show('usb')}>Use USB preview instead</button>
 <button className="phoneLink full" onClick={()=>show('wide')}>Wider view &amp; Desk View</button></Modal>}
 {modal==='guide'&&<Modal title="How to use Tapdesk" close={()=>show('')}>
 {[
 ['Aim at the desk','Allow camera access. Tilt your webcam down so both hands and the desk fill the frame. Use a slightly angled view so finger lifts are visible.'],
 ['Map the keyboard','Drag the green corners or use Fit to my hands. Keep the spacebar nearest your body. Train taps to measure any consistent offset.'],
 ['Tap to type','Start slowly with one index finger at a time. Lift a few centimeters and tap, then lift again. Use the live overlay to aim. Pause with Esc before moving your hands away.'],
 ['Check a correction','Tap Space to check a word. Tap the correction or Backspace to restore your spelling. Settings lets you adjust English tap correction. Drafts are saved in this browser when available.']
 ].map(([title,desc],i)=><div className="tip" key={title}><b>{i+1}</b><div><strong>{title}</strong><p>{desc}</p></div></div>)}
 <button className="black full" onClick={()=>show('')}>Got it</button></Modal>}
 {modal==='settings'&&<Modal title="Settings" close={()=>show('')}>
 <div className="line"><strong>Typing mode</strong><Mode settings={s} change={change}/></div>
 <p>{modes[s.mode][2]}</p><Tune settings={s} change={change}/>
 <label className="device">English tap correction<select aria-label="English tap correction" value={s.assist} onChange={e=>change('assist',e.target.value)}><option value="off">Off</option><option value="balanced">Balanced</option><option value="forgiving">More forgiving</option></select></label>
 <p>Checks camera and on-screen words on Space, Return or punctuation. Tap the correction or press Backspace to restore your spelling.</p>
 {active&&<Sources {...{state,change,cam,settings:s}}/>}
 {Object.entries({mirror:'Mirror camera'+(active?' (restarts setup)':''),overlay:'Keyboard overlay',sound:'Key sounds',caps:'Auto-capitalize sentences',suggest:'English word suggestions'}).map(([k,label])=><Switch key={k} label={label} value={s[k]} onChange={v=>change(k,v)}/>)}
 <button className="black full" onClick={()=>show('')}>Done</button></Modal>}
 </>
}
createRoot(document.getElementById('root')).render(<App/>)
