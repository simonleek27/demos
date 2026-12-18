import {HandLandmarker} from '@mediapipe/tasks-vision'
import {anchors,keys,transform} from './engine.mjs'

const bytes=id=>Uint8Array.from(atob(document.getElementById(id).textContent),c=>c.charCodeAt(0))
const url=(id,type)=>URL.createObjectURL(new Blob([bytes(id)],{type}))
let model
export async function getModel(){
 if(model)return model
 const remote=window.visionAssets
 const wasmLoaderPath=remote?.loader??url('loader','text/javascript')
 const wasmBinaryPath=remote?.wasm??url('wasm','application/wasm')
 const source=remote?{modelAssetPath:remote.model}:{modelAssetBuffer:bytes('model')}
 try{
  model=await HandLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
   baseOptions:{...source,delegate:'CPU'},
   runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.48,minHandPresenceConfidence:.46,minTrackingConfidence:.5
  })
  return model
 }finally{if(!remote){URL.revokeObjectURL(wasmLoaderPath);URL.revokeObjectURL(wasmBinaryPath)}}
}
export function paint(canvas,hands,dots,points,calibrated,overlay,active,{edge,goal,mark,placing,armed}){
 if(!canvas)return
 const c=canvas.getContext('2d'), w=canvas.width,h=canvas.height
 c.clearRect(0,0,w,h)
 const xy=p=>[p.x*w,p.y*h]
 c.lineJoin='round';c.lineWidth=w/720;c.textAlign='center';c.textBaseline='middle'
 function circle(p,r,color,arc=1){
  c.beginPath();c.arc(...xy(p),r,-Math.PI/2,2*Math.PI*arc-Math.PI/2)
  if(arc===1){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
 }
 if(calibrated&&overlay){
  const proj=transform(anchors,points)
  for(const k of active){
   const {x,y}=k,dx=k.w/2-.022,dy=.48
   const corners=[[-dx,-dy],[dx,-dy],[dx,dy],[-dx,dy]].map(([u,v])=>proj({x:x+u,y:y+v}))
   c.beginPath();corners.forEach(p=>c.lineTo(...xy(p)));c.closePath()
   const lit=dots.some(d=>d.key===k.key),confirmed=mark?.key===k.key
   const focused=goal===k.key
   c.strokeStyle=lit?'#bbff6b':'#ffffff77';c.stroke()
   c.fillStyle=focused?'#c2ff76':confirmed?'#ffd66f':lit?'#bcff7cbf':armed?'#1118162b':'#11181683';c.fill()
   const center=proj(k)
   c.fillStyle=lit||confirmed||focused?'#141c18':'white'
   const size=Math.max(11, Math.min(w*.028,Math.abs(corners[1].x-corners[0].x)*w*.51,Math.abs(corners[2].y-corners[1].y)*h*.64))
   c.font='600 '+size+'px DM'
   c.fillText(({Delete:'⌫',Enter:'↵',Left:'←',Right:'→',Shift:'⇧'})[k.key]||k.key,...xy(center))
  }
 if(mark){const p=proj(mark.point);circle(p,w*.009,'#131813');circle(p,w*.006,'#ffb631')}
  if(placing&&!armed){
   c.beginPath();points.forEach(p=>c.lineTo(...xy(p)));c.closePath()
   c.strokeStyle='#c2ff76';c.lineWidth=w*.0028;c.stroke()
  }
 }
 if(edge){c.beginPath();edge.forEach(p=>c.lineTo(...xy(p)));c.strokeStyle='#c2ff76';c.lineWidth=w*.005;c.stroke();edge.forEach(p=>circle(p,w*.011,'#c2ff76'))}
 if(!calibrated)points.forEach((p,i)=>{
  circle(p,w*.018,'#bbff70');c.fillStyle='#18261a';c.font='700 '+w*.017+'px DM';c.fillText(String(i+1),...xy(p))
 })
 c.strokeStyle='#c8ff9099'
 for(const hand of hands){
  for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]){
   c.beginPath();chain.forEach(i=>c.lineTo(...xy(hand[i])));c.stroke()
  }
  hand.forEach(p=>circle(p,w*.0025,'#dcffc6b0'))
 }
 for(const p of dots){
  circle(p,w*.011,'#16241299');circle(p,w*.007,p.key||!calibrated?'#c3ff71':'#eee')
  if(p.progress){c.lineWidth=w*.004;circle(p,w*.017,'#cbff66',Math.min(p.progress,.9999))}
 }
}
