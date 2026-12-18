import React,{useEffect,useRef,useState,useMemo} from "react"
import {Pencil,Undo2,Activity,Layers,Maximize2,Minimize2,Pause,Play,StepBack,StepForward,Info,Check,ChartNoAxesCombined,MessageSquareText,ChevronDown,Camera,Scan,Focus} from "lucide-react"
import {clamp,each} from './math'
export const fmt=(v,n=0)=>v==null||!isFinite(v)?'—':v.toFixed(n)
export const time=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+(Math.floor(t*10+.00001)%600/10).toFixed(1).padStart(4,'0')
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]]
const joints=[11,12,13,14,15,16,23,24,25,26,27,28,31,32]
const lime='#d3ff55'
export function overlay(c,clip,frames,ix,layers){
 const {w,h}=clip,f=frames[ix],p=f.p
 c.save();c.scale(c.canvas.width/w,c.canvas.height/h)
 const s=Math.max(w,h)/1050
 function line(points,color,width=2,dash=[]){
   c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
   c.setLineDash(dash);c.lineWidth=width*s;c.strokeStyle=color;c.stroke();c.setLineDash([])
 }
 function dot([x,y],radius,fill,outline,sw=1.5){
   c.beginPath();c.arc(x,y,radius*s,0,Math.PI*2);c.fillStyle=fill;c.fill()
   if(outline){c.strokeStyle=outline;c.lineWidth=s*sw;c.stroke()}
 }
 if(p){
 c.lineCap="round";c.lineJoin="round"
 if(layers.path){
   let trail=[]
   for(const a of frames.slice(Math.max(0,ix-44),ix+1)){if(a.ok)trail.push(a.hip);else trail=[]}
   if(trail.length>1)line(trail,'#fff',2.4,[3*s,5*s])
 }
 if(layers.pose){
   c.shadowColor='#080c11a0';c.shadowBlur=s*3
   for(const [a,b] of edges){
     if(p[a][2]<.24||p[b][2]<.24)continue
     const clear=f.good(a)&&f.good(b)
     line([p[a],p[b]],clear?lime:'#ffffff85',clear?3:2,clear?[]:[4*s,5*s])
   }
   for(const i of joints)if(f.good(i))dot(p[i],i>28?3.5:5.1,'white','#233322',1.8)
   c.shadowBlur=0
   if(f.ok){dot(f.hip,9,'#171c24bb',lime,2);dot(f.hip,3.8,lime)}
 }
 const boxes=[]
 function tag(pos,sign,label,value,offset,accent){
   const size=Math.min(s*(window.innerWidth<710?1.55:1),w/440),W=114*size,H=38*size
   let x=clamp(pos[0]+sign*78*size-(sign<0?W:0),7*size,w-W-7*size),y=clamp(pos[1]+offset*size-H/2,H*.25,h-H*1.35)
   for(let b of boxes)if(Math.abs(x-b[0])<W&&Math.abs(y-b[1])<H*1.15)y=clamp(b[1]+H*1.22,0,h-H)
   boxes.push([x,y])
   const endX=x+(sign<0?W:0)
   line([pos,[endX-sign*16*size,y+H/2],[endX,y+H/2]],'#ffffffdf',1.35)
   dot(pos,5.3,accent,'#141921',1.4)
   c.beginPath();c.roundRect(x,y,W,H,7*size);c.fillStyle='#101621ed';c.fill()
   c.textBaseline='middle';c.fillStyle=accent;c.font='800 '+13*size+'px Manrope';c.textAlign='left';c.fillText(label,x+11*size,y+H*.5)
   c.font='500 '+16*size+'px Plex';c.fillStyle='white';c.textAlign='right';c.fillText(value,x+W-10*size,y+H*.52)
 }
 if(layers.force&&f.force[0]!=null)each.forEach(k=>tag(p[15+k],(p[15][0]<=p[16][0])===(k===0)?-1:1,k?'RH':'LH',fmt(f.force[k])+' N',k?-26:-38,k?'#78e6de':'#9cbcff'))
 if(layers.torque)each.forEach(k=>{if(f.torque[k]!=null)tag(p[13+k],(p[13][0]<=p[14][0])===(k===0)?-1:1,k?'R':'L',fmt(f.torque[k],1)+' Nm',55,lime)})
 if(layers.body&&f.ok&&(f.vel!=null||f.reach!=null))tag(f.hip,f.hip[0]>w*.72?-1:1,f.vel==null?'SPAN':'V',f.vel==null?fmt(f.reach*100)+' cm':fmt(f.vel,2)+' m/s',44,lime)
 }
 c.restore()
}
export function Player({clip,frames,ix,t,setT,seek,player,layers,setLayers,marks,correct,download}){
 const wrap=useRef(),canvas=useRef(),[play,setPlay]=useState(false),[rate,setRate]=useState(1),[menu,setMenu]=useState(false),[full,setFull]=useState(false)
 const {url,still,w,h,d}=clip,f=frames[ix]
 const [edit,setEdit]=useState(false),drag=useRef(null)
 const factor=Math.min(1,2100/Math.max(w,h))
 function point(e){
   const b=e.currentTarget.getBoundingClientRect()
   return [clamp((e.clientX-b.left)*w/b.width,0,w),clamp((e.clientY-b.top)*h/b.height,0,h)]
 }
 function pick(e){
   if(!edit||!f.p)return
   const [x,y]=point(e)
   const dist=j=>Math.hypot(f.p[j][0]-x,f.p[j][1]-y)
   const j=joints.slice().sort((a,b)=>dist(a)-dist(b))[0]
   if(dist(j)>Math.max(w,h)*.055)return
   e.currentTarget.setPointerCapture(e.pointerId);drag.current=j
 }
 function drop(e){
   if(drag.current!=null){correct(drag.current,point(e));drag.current=null}
 }
 function redraw(){
   const c=canvas.current.getContext("2d");c.clearRect(0,0,w,h)
   overlay(c,clip,frames,ix,edit?{pose:true}:layers)
   if(edit&&f.p)for(const j of joints){
     c.beginPath();c.arc(f.p[j][0]*factor,f.p[j][1]*factor,Math.max(w,h)*factor*.009,0,Math.PI*2);c.fillStyle="#345fff";c.fill();c.strokeStyle="white";c.lineWidth=2;c.stroke()
   }
 }
 function move(e){if(drag.current!=null){
    const j=drag.current,p=f.p.slice();p[j]=[...point(e),1]
    const a=frames.slice();a[ix]={...f,p};const c=canvas.current.getContext('2d');c.clearRect(0,0,w,h);overlay(c,clip,a,ix,{pose:true})
 }}
 useEffect(()=>{setEdit(false)},[url])

 useEffect(()=>{const v=player.current;if(v&&!still){v.playbackRate=rate;v.currentTime=t}setPlay(false)},[url])
 useEffect(()=>{let id;const step=()=>{if(player.current)setT(player.current.currentTime);id=requestAnimationFrame(step)};if(play)step();return()=>cancelAnimationFrame(id)},[play])
 useEffect(()=>{redraw();document.fonts.ready.then(()=>{if(canvas.current)redraw()})},[ix,frames,layers,edit])
 useEffect(()=>{window.addEventListener("resize",redraw);return()=>window.removeEventListener("resize",redraw)},[ix,frames,layers,edit])
 function toggle(){const v=player.current;if(still||!v)return;setEdit(false);v.paused?v.play().catch(()=>{}):v.pause()}
 useEffect(()=>{
   function key(e){
    if(document.querySelector('dialog[open]')||e.target.matches('input,button,select,textarea'))return
    if(e.code==='Escape'){setFull(false);setMenu(false);setEdit(false)}
    if(still)return
    if(e.code==='Space'){e.preventDefault();toggle()}
    if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(player.current.currentTime+(e.code==='ArrowRight'?.08:-.08))}
   }
   window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[clip])
 const options={pose:'Body map',force:'Hand estimates',torque:'Elbow torque',body:f.vel==null?'Hand span':'Torso speed',path:'Hip trail'}
 return <div ref={wrap} className={'player '+(full?'expanded':'')}>
 <div className="screen" onClick={()=>menu?setMenu(false):!edit&&toggle()}>
 <div className="media" style={{aspectRatio:w+'/'+h,width:'min(100%, var(--height) * '+w/h+')'}}>
 {still?<img src={url} ref={player}/>:<video muted playsInline src={url} ref={player} onPlay={()=>setPlay(true)} onPause={e=>{setPlay(false);setT(e.target.currentTime)}}/>}
 <canvas ref={canvas} style={edit?{touchAction:'none',cursor:'crosshair'}:{}} onPointerDown={pick} onPointerMove={move} onPointerUp={drop} onPointerCancel={()=>{drag.current=null;redraw()}} width={Math.round(w*factor)} height={Math.round(h*factor)}/>
 </div></div>
 <div className="tools row"><span className="status row"><i className={f.quality?'':'warn'}/>{edit?'Drag a joint':clip.raw[ix].edited?.length?'Edited':f.quality?'Tracking':f.p?'Partial tracking':'Pose lost'}</span>
 <div className="row">{edit&&<button className="glass" disabled={!clip.raw[ix].edited?.length} title="Reset this pose" onClick={()=>correct(null)}><Undo2 size={16}/> Reset</button>}
 <button title="Correct joints" disabled={!f.p&&!edit} className="glass" onClick={()=>{if(!still)player.current.pause();setMenu(false);setEdit(!edit)}}>{edit?'Done':<Pencil size={15}/>}</button>
 {!edit&&<><button title="Save annotated frame" className="glass" onClick={download}><Camera size={17}/></button>
 <button className="glass" onClick={()=>setMenu(!menu)}><Layers size={16}/> Overlays <ChevronDown size={14}/></button></>}</div></div>
 {menu&&<div className="pop">{Object.keys(options).filter(k=>!still||k!=='path').map(k=><button key={k} onClick={()=>setLayers({...layers,[k]:!layers[k]})}><span className={layers[k]?'checked':''}>{layers[k]&&<Check size={12}/>}</span>{options[k]}</button>)}</div>}
 <div className="bar">{!still&&<>
 <div className="timeline"><div className="rail" style={{'--progress':100*t/d+'%'}}/>{marks.map(m=><b key={m.t} style={{left:m.t/d*100+'%'}}/>)}<input aria-label="Seek" type="range" min="0" max={d} value={t} step=".001" onChange={e=>seek(+e.target.value)}/></div>
 <button aria-label={play?'Pause':'Play'} onClick={toggle}>{play?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
 <button aria-label="Previous sample" onClick={()=>seek(t-.08)}><StepBack size={17} fill="currentColor"/></button>
 <button aria-label="Next sample" onClick={()=>seek(t+.08)}><StepForward size={17} fill="currentColor"/></button>
 <span className="time">{time(t)} <em>/ {time(d)}</em></span>
 <label className="speed">{rate}× <ChevronDown size={13}/><select aria-label="Playback speed" value={rate} onChange={e=>{setRate(+e.target.value);player.current.playbackRate=+e.target.value}}>{[.25,.5,.75,1,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select></label></>}
 {still&&<span className="time" style={{flex:1}}>Single pose</span>}<button aria-label="Expand viewer" onClick={()=>setFull(!full)}>{full?<Minimize2/>:<Maximize2/>}</button></div>
 </div>
}
function Graph({frames,ix,seek}){
 const {paths,max}=useMemo(()=>{
   const max=Math.max(1,...frames.slice(0,40000).flatMap(f=>f.force||[]))*1.12
   return {max,paths:each.map(k=>frames.map((f,i)=>f.force?.[k]==null?'':((frames[i-1]?.force?.[k]!=null?'L':'M')+(i*320/(frames.length-1)).toFixed(2)+','+(70-f.force[k]*68/max).toFixed(2))).join(' '))}
 },[frames])
 const x=ix*320/(frames.length-1)
 return <svg className="graph" viewBox="0 0 320 76" preserveAspectRatio="none" onClick={e=>seek(frames.at(-1).t*(e.clientX-e.currentTarget.getBoundingClientRect().left)/e.currentTarget.clientWidth)}>
 {[10,40,70].map(y=><path key={y} d={'M0 '+y+'h320'} stroke="#dfe4ee" strokeDasharray="3 4"/>)}
 <path d={'M'+x+' 0v76'} stroke="#949eaf" strokeWidth="1.25"/>
 {paths.map((d,k)=><g key={k} color={k?'#099f94':'#3862ff'}><path d={d} fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="2"/>{frames[ix].force?.[k]!=null&&<circle cx={x} cy={70-frames[ix].force[k]*68/max} r="4" fill="currentColor" stroke="white" strokeWidth="1.5"/>}</g>)}
 </svg>
}
export function Metrics({frames,ix,seek,show,clip,profile,fit}){
 const f=frames[ix],pair=(name,values,unit)=><div className="metric"><span>{name}</span>{each.map(k=><b key={k}>{fmt(values?.[k],unit==='Nm'?1:0)} <small>{unit}</small></b>)}</div>
 return <aside><div className="card stats">
 <div className="row spread"><h2><Activity/>Live metrics</h2><button className="quiet" onClick={()=>show('methods')}>Estimates <Info size={15}/></button></div>
 <div className="handrow">{each.map(k=><div key={k}><span><i className={k?'teal':'blue'}/>{k?'Right':'Left'} hand</span><strong>{fmt(f.force?.[k])} <small>N</small></strong></div>)}</div>
 {!clip.still&&frames.length>1&&<Graph frames={frames} ix={ix} seek={seek}/>}
 {pair('Elbow torque',f.torque,'Nm')}{pair('Elbow angle',f.arms,'°')}{pair('Knee angle',f.knees,'°')}
 <div className="more"><div>Vertical support<b>{fmt(f.load)} N</b></div><div>{f.power==null?'Hand span':'Vertical power'}<b>{f.power==null?(f.reach==null?'—':fmt(f.reach*100)+' cm'):fmt(f.power)+' W'}</b></div></div>
 <button className="assumptions" onClick={()=>show('profile')}>{fit?'Calibrated':profile.hands+'% on hands'} · {f.acc!=null?'Dynamic estimate':'Static estimate'} <ChevronDown size={14}/></button>
 </div>
 <div className="card note"><div className="row spread"><h3><MessageSquareText size={17}/>Movement notes</h3><code>{time(f.t)}</code></div>
 <h2>{f.title||'Looking for a pose'}</h2><p>{f.text||'Try another point in the clip where the full body is visible.'}</p></div></aside>
}

export function Summary({frames,seek}){
 const valid=frames.filter(f=>f.ok),both=valid.filter(f=>f.arms.every(x=>x!=null))
 const spans=valid.filter(f=>f.reach!=null)
 const peak=spans.reduce((a,f)=>!a||f.reach>a.reach?f:a,null)
 const extended=both.filter(f=>Math.max(...f.arms)>=155)
 const bent=both.filter(f=>Math.max(...f.arms)<110)
 const moving=valid.filter(f=>f.vel!=null)
 const quick=moving.filter(f=>f.vel>.45)
 const steady=moving.filter(f=>f.vel<.1)
 const ratio=(n,a)=>Math.round(n.length/a.length*100)+'%'
 const lead=extended.length>both.length/2?'Frequent straight-arm positions':bent.length>both.length/3?'Frequent bent-arm positions':'Mixed arm positions'
 return <details className="summary card"><summary>Movement style and tracking quality</summary>
 {both.length>0&&<p><b>{lead}.</b> At least one elbow opens to 155° or more in {ratio(extended,both)} of samples with both arms visible. Both elbows stay under 110° in {ratio(bent,both)}. Compare straight arms during pauses with bent arms during pulls.</p>}
 {moving.length>0&&<p><b>Pace.</b> In samples with usable motion, the torso moves below 0.10 m/s for {ratio(steady,moving)} and above 0.45 m/s for {ratio(quick,moving)}. Replay the faster sections to see which limb initiates the move.</p>}
 {peak&&<button onClick={()=>{seek(peak.t);document.querySelector('.player').scrollIntoView({block:'center',behavior:'smooth'})}}>Widest hand span · {fmt(100*peak.reach)} cm at {time(peak.t)}</button>}
 <p><b>Coverage.</b> The tracker found both arms and legs clearly in {ratio(valid.filter(f=>f.quality),frames)} of samples. Check hidden limbs and side swaps with the pencil tool. Percentages describe projected poses in this clip.</p>
 </details>
}
