import React,{useEffect,useState,useRef} from 'react'
import {X,Upload,LockKeyhole,ArrowRight,FileVideo,Download,SlidersHorizontal,RotateCcw,FilePlus2} from 'lucide-react'
import {pair,evaluate,train} from './math'
import {fmt} from './view'
export function save(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export function Dialog({title,close,children,busy}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal();return()=>ref.current?.close()},[])
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current&&!busy)close()}}>
 <div className="dialogbody"><div className="row spread"><h2>{title}</h2><button aria-label="Close dialog" onClick={close}><X size={20}/></button></div>{children}</div></dialog>
}
export function Fields({data,set,still}){
 function update(k,v){set({...data,[k]:v})}
 return <>
 <div className="fields">{[['height','Height','cm',60,250],['weight','Weight','kg',10,300]].map(([k,label,units,min,max])=><label key={k}>{label}<div><input required type="number" step=".1" value={data[k]} min={min} max={max} onChange={e=>update(k,e.target.value)}/>{units}</div></label>)}</div>
 <label className="slider">Assumed vertical load on both hands <b>{data.hands}%</b><input type="range" min="0" max="100" step="1" value={data.hands} onChange={e=>update('hands',+e.target.value)}/></label>
 <p>The rest goes to the feet. This split can't be measured from a single view.</p>
 {!still&&<label className="checkbox"><input type="checkbox" checked={data.locked} onChange={e=>update("locked",e.target.checked)}/>Fixed camera, normal speed</label>}
 {!still&&<p>{data.locked?'Use torso movement for speed, power and dynamic support.':'Use static force estimates for handheld or slow-motion footage.'}</p>}
 <details><summary>Optional distance calibration</summary><p>Enter pixels per metre from a known distance on the wall at the climber’s depth. Leave blank for a height-based approximation.</p><input aria-label="Pixels per metre" placeholder="Pixels per metre" value={data.span||''} min={1} max={99999} step=".01" type="number" onChange={e=>update('span',e.target.value)}/></details>
 </>
}
export const parse=p=>({...p,weight:+p.weight,height:+p.height,span:+p.span||0})
export function Calibration({clip,frames,fit,setFit,profile}){
 const [csv,read]=useState(''),[offset,shift]=useState('0'),[tol,tolerance]=useState('40'),[error,fail]=useState(''),[result,report]=useState(null)
 const id=clip.id
 function useData(training){
   try{
    if(!csv)throw Error('Choose a CSV with synchronized sensor readings.')
    if(!isFinite(+offset)||offset==='')throw Error('Enter the time offset in seconds.')
    if(!(Number(tol)>0))throw Error('Enter a positive tolerance.')
    const pairs=pair(csv,frames,+offset)
    if(training){
     if(fit?.ids.includes(id))throw Error('This climb is already in the fit. Reset to start over.')
     if(fit&&(fit.hands!==profile.hands||fit.locked!==profile.locked))throw Error('Match the training settings before adding this climb.')
     setFit({...train(pairs,fit?.stats),ids:[...(fit?.ids||[]),id],count:pairs.length+(fit?.count||0),hands:profile.hands,locked:profile.locked})
     report(null)
    }else{
     if(fit?.ids.includes(id))throw Error('Import a different clip and its sensor CSV for an independent test.')
     report({metrics:evaluate(pairs,+tol),n:pairs.length,limit:tol})
    }
    fail('')
   }catch(e){fail(e.message)}
 }
 return <>
 <p>Pair this climb with time-synced vertical hand forces from instrumented holds. Use upward load in newtons, summed per hand, with zero for no contact.</p>
 <div className="hint"><b>{fit?'Calibration active':'Using the physics estimate'}</b>
 {fit&&<><p>Fitted to {fit.count} frames across {fit.ids.length} {fit.ids.length>1?'climbs':'climb'}. Use a separate climb to check accuracy.</p>
 {(+fit.hands!==+profile.hands||fit.locked!==profile.locked)&&<p className="error">Settings differ from training. The fit used {fit.hands}% on hands and {fit.locked?'a fixed':'a moving'} camera.</p>}
 <div className="row"><button onClick={()=>save(new Blob([JSON.stringify(fit)]),'crux-fit.json')}><Download size={15}/> Save fit</button><button onClick={()=>{setFit(null);report(null)}}><RotateCcw size={15}/>Reset</button></div></>}
 {!fit&&<label className="fileLink">Load a saved fit<input type="file" accept=".json" onChange={async e=>{
 try{let data=JSON.parse(await e.target.files[0].text());if(!Array.isArray(data.coef)||data.coef.length!==9||!data.coef.every(Number.isFinite)||!Array.isArray(data.ids)||!data.ids.every(id=>typeof id==='string')||!Array.isArray(data.stats)||data.stats.length!==9||!data.stats.every(a=>Array.isArray(a)&&a.length===10&&a.every(Number.isFinite))||!Number.isFinite(data.count)||!Number.isFinite(data.hands))throw Error();setFit(data);fail('');report(null)}catch{fail('Could not read that Crux fit.')}}
 }/></label>}</div>
 {clip.still?<p>Import a video to fit or test a calibration.</p>:<>
 <p>CSV header <code>time_s,left_n,right_n</code></p>
 <input aria-label="Sensor CSV" type="file" accept=".csv,text/csv" onChange={async e=>{read(await e.target.files[0]?.text());report(null);fail('')}}/>
 <div className="fields"><label>Video time − sensor time<div><input type="number" step=".01" value={offset} onChange={e=>{shift(e.target.value);report(null)}}/>s</div></label><label>Target error ±<div><input type="number" min="1" value={tol} onChange={e=>{tolerance(e.target.value);report(null)}}/>N</div></label></div>
 <div className="row actions"><button className="secondary" onClick={()=>useData(true)}>{fit?'Add to fit':'Fit to this climb'}</button><button className="primary" onClick={()=>useData(false)}>Test accuracy</button></div>
 {result&&<div className="hint"><b>{result.n} matched frames · {fit?'Calibrated':'Baseline'}</b>{result.metrics.map((m,i)=><p key={i}><b>{i?'Right':'Left'} hand · {fmt(m.pct)}% within ±{result.limit} N</b><br/>Mean absolute error {fmt(m.mae,1)} N · 90th percentile {fmt(m.p90,1)} N {fit&&' · Baseline MAE '+fmt(m.base,1)+' N'}</p>)}</div>}
 <p>Fit learns a correction from paired recordings. Add more climbs to refine it. Test on a new climber and route, excluding any footage used to fit. Scores cover matched, tracked frames only. Save your fit before closing.</p></>}
 {error&&<p className="error">{error}</p>}</>
}
export function Methods(){return <article>
 <h3>What the camera can see</h3><p>MediaPipe tracks one body at about 12.5 samples per second. White joints and green lines show projected pose. Dashed limbs are uncertain. A hidden limb can swap sides or be mistaken for a hold. Check the overlay before interpreting any numbers.</p>
 <h3>Scale and movement</h3><p>Scale uses a known pixels-per-metre value or assumes the shoulder-to-hip distance is 29% of height, using the 70th percentile of visible torso lengths. All angles, distances and lever arms are 2D projections. A weighted torso point (65% hips, 35% shoulders) approximates body motion. The trail follows the hips. Use the pencil to correct a joint on a paused sample. Corrections can affect nearby motion estimates and do not retrain the pose tracker.</p>
 <h3>Vertical forces and power</h3><p>For a level, fixed camera at real speed, support = mass × (9.81 + vertical acceleration). Speed uses about 0.32 s and acceleration 0.64 s. Power = support × vertical speed. Edges, tracking gaps and implausible acceleration above 9.8 m/s² use static body weight. Still images, moving cameras and slow motion use static mode. Fast impacts and falls are unreliable.</p>
 <h3>Hands and torque</h3><p>The chosen hand share is split by horizontal torso position between wrists, softened near close wrists and downweighted for fast wrists in fixed mode. No contact is verified. The external elbow moment is the vertical hand estimate times the projected horizontal wrist-to-elbow distance. It excludes sideways forces, muscular forces and limb inertia.</p>
 <p>These are scenarios. Grip strength, actual hold forces, and internal joint loads need independent measurements. Do not use the numbers to judge injury risk or equipment loads.</p>
 <h3>Calibration and privacy</h3><p>Ridge regression learns a shared adjustment in body weights from paired readings, wrist position and speed, arm angle and foot movement. Predictions are constrained to the estimated vertical support. No sensor-trained model ships with Crux. Your analysis stays in this tab.</p>
 <p>Demo footage by <a target="_blank" rel="noreferrer" href="https://www.pexels.com/video/slow-motion-video-of-a-female-climber-7591840/">Pavel Danilyuk on Pexels</a>. Slow motion with camera movement, so the demo uses static estimates and example body measurements.</p>
 <p>Built with <a target="_blank" rel="noreferrer" href="https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker">MediaPipe Pose Landmarker</a> and <a target="_blank" rel="noreferrer" href="https://github.com/hoppergee/heic-to">heic-to</a>.</p>
 <button className="fileLink" onClick={()=>save(new Blob([document.getElementById("licenses").textContent]),"Crux-licenses.txt")}>Third-party licenses</button></article>}
