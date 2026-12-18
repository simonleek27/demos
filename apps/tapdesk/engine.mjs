export const width = 11.6
export const layout = (symbols=false) => {
 const [top, home,low] = symbols ? ['1234567890','@#$%&-+()', '!~/:;"*=_'] : ['QWERTYUIOP','ASDFGHJKL',"ZXCVBNM,."]
 return [
  [...top,['Delete',1.6]],
  [[home[0],1.3], ...home.slice(1),['Enter',2.3]],
  [['Shift',1.6],...low,['?',1]],
  [[symbols?'ABC':'123',1.6],["'",1],['Space',6],['Left',1.5],['Right',1.5]]
 ].map((row,r)=>{
  let x=0
  return row.map(k=>{
   const [key,w]=typeof k==='string'?[k,1]:k
   const item={key,x:x+w/2,y:r+0.5,w}
   x+=w
   return item
  })
 })
}
export const keys=layout().flat()
export const anchors=[{x:0,y:0},{x:width,y:0},{x:width,y:4},{x:0,y:4}]
export const initial=()=>[{x:.075,y:.87},{x:.925,y:.87},{x:.84,y:.36},{x:.16,y:.36}]
export const flip=p=>[p[3],p[2],p[1],p[0]]
export const median=nums=>[...nums].sort((a,b)=>a-b)[Math.floor(nums.length/2)]
export function move(points,corner,dx,dy){
 const limit=(v,min,max)=>Math.max(min,Math.min(max,v))
 const dragged=corner<0?points:[points[corner]]
 const clamp=(axis,v)=>limit(v,.025-Math.min(...dragged.map(p=>p[axis])),.975-Math.max(...dragged.map(p=>p[axis])))
 const x=clamp('x',dx),y=clamp('y',dy)
 const next=points.map((p,i)=>corner<0||i===corner?{x:p.x+x,y:p.y+y}:p)
 return valid(next)?next:null
}
export function resize(points,ratio){
 const avg=k=>points.reduce((n,p)=>n+p[k],0)/4
 const x=avg('x'),y=avg('y')
 const next=points.map(p=>({x:x+(p.x-x)*ratio,y:y+(p.y-y)*ratio}))
 return valid(next)?next:null
}
export function hit(p, symbols=false) {
 if(!p||!Number.isFinite(p.x+p.y)||p.x<0||p.x>width||p.y<0||p.y>4)return
 const row=layout(symbols)[Math.max(0,Math.min(3,Math.floor(p.y)))]
 return row.find(k=>p.x<k.x+k.w/2)||row.at(-1)
}
// A near miss on the outer letters can look like Backspace, Shift,
// Return or Space. Require a deliberate press farther into those controls.
export function touchKey(p,symbols,assist){
 const k=hit(p,symbols)
 if(symbols||!assist||assist==='off'||!p||!Number.isFinite(p.x+p.y)||k&&/^[A-Z]$/.test(k.key))return k
 const pad=assist==='forgiving'?.21:.12
 if(p.x < -pad||p.x>width+pad||p.y < -pad||p.y>4+pad)return k
 let best,score=Infinity
 for(const letter of keys){
  if(!/^[A-Z]$/.test(letter.key))continue
  const dx=Math.abs(p.x-letter.x),dy=Math.abs(p.y-letter.y)
  if(dx>letter.w/2+pad||dy>.5+pad)continue
  const cost=dx*dx+dy*dy
  if(cost<score){score=cost;best=letter}
 }
 return best||k
}
// Solve for a planar projective transformation from four corresponding points.
export function transform(src,dst) {
 const m=src.flatMap(({x,y},i)=>{
  const {x:u,y:v}=dst[i]
  return [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]]
 })
 for(let i=0;i<8;i++){
  let pivot=i
  for(let j=i+1;j<8;j++)if(Math.abs(m[j][i])>Math.abs(m[pivot][i]))pivot=j
  ;[m[i],m[pivot]]=[m[pivot],m[i]]
  let a=m[i][i]
  if(Math.abs(a)<1e-8)throw Error('Corners overlap')
  m[i]=m[i].map(v=>v/a)
  for(let j=0;j<8;j++)if(j!==i){
   const f=m[j][i]
   m[j]=m[j].map((v,n)=>v-f*m[i][n])
  }
 }
 const [a,b,c,d,e,f,g,h]=m.map(r=>r[8])
 return ({x,y})=>({x:(a*x+b*y+c)/(g*x+h*y+1),y:(d*x+e*y+f)/(g*x+h*y+1)})
}
export function valid(points){
 if(!Array.isArray(points)||points.length!==4||points.some(p=>!p||!Number.isFinite(p.x+p.y)||Math.min(p.x,p.y)<.015||Math.max(p.x,p.y)>.985))return false
 for(let i=0;i<4;i++){
  const a=points[i],b=points[(i+1)%4]
  if(Math.hypot(a.x-b.x,a.y-b.y)<(i%2?.13:.31))return false
 }
 const cross=points.map((a,i)=>{
  const b=points[(i+1)%4],c=points[(i+2)%4]
  return (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)
 })
 if(!cross.every(v=>v* Math.sign(cross[0])>.022))return false
 try{
  const project=transform(anchors,points)
  const distances=keys.map(k=>dist(project(k),project({...k,y:k.y+.4})))
  return Math.min(...distances)>.006 && Math.max(...distances)/Math.min(...distances)<6
 }catch{return false}
}
export const dist=(a,b,aspect=1)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)

// Two samples at each target separate a persistent aiming bias from jitter.
export const lesson=['F','F','J','J','V','V']
export function learn(samples) {
 const x=median(samples.map(p=>p.dx)),y=median(samples.map(p=>p.dy))
 const cluster=samples.filter(p=>Math.hypot(p.dx-x,p.dy-y)<.54)
 if(cluster.length<4||Math.hypot(x,y)>.88)return null
 const mean=k=>cluster.reduce((v,p)=>v+p[k],0)/cluster.length
 return {x:mean('dx')*.85,y:mean('dy')*.85,threshold:Math.min(.20,Math.max(.065,median(cluster.map(p=>p.score))*.55))}
}
export class Tracker {
 constructor(){this.tracks=[];this.last=-Infinity}
 step(hands,t,aspect,map,settings,symbols){
  const remaining=this.tracks.filter(s=>t-s.t<220), tracks=[], dots=[], candidates=[]
  for(const hand of hands){
   const wrist=hand[0],scale=Math.max(.07,dist(hand[5],hand[17],aspect),dist(wrist,hand[9],aspect)*.82)
   const prev=remaining.sort((a,b)=>dist(wrist,a.wrist,aspect)-dist(wrist,b.wrist,aspect))[0]
   const old=prev && dist(prev.wrist,wrist,aspect)<scale*.78 ? remaining.shift():null
   const track={wrist,t,fingers:{}}
   tracks.push(track)
   const mode=settings.mode
   for(const i of mode==='all'?[4,8,12,16,20]:[8]){
    const tip=hand[i],base=hand[i-3], board=map(tip)
    const s=track.fingers[i]=old?.fingers[i]||{hist:[],ready:true}
    const target=touchKey(board,symbols,settings.assist)
    const dot={...tip,key:target?.key,progress:0}
    dots.push(dot)
    if(mode==='hold'){
     if(!target||target.key!==s.key){
      s.key=target?.key;s.since=t;s.origin=board;s.ready=true
     }else if(s.ready){
      if(dist(board,s.origin)>.38){s.origin=board;s.since=t}
      dot.progress=Math.min(1,(t-s.since)/settings.dwell)
      if(dot.progress===1){candidates.push({target,score:1,board});s.ready=false}
     }
     continue
    }
    if(mode==='pinch'){
     const gap=dist(tip,hand[4],aspect)/scale
     if(gap>.52){s.open=true;s.aim=target}
     if(s.open&&gap<.28){s.open=false;if(s.aim||target)candidates.push({target:s.aim||target,score:1,board})}
     continue
    }
    const sample={t,tip,base,board,target}
    const threshold=(settings.threshold??(.205-settings.sensitivity*.00155))*(i===4?.85:1)
    // A palm moving across the desk should contribute much less than a finger stroke.
    const overhead=settings.angle==='overhead'
    // MediaPipe z is measured in image-width units. In an overhead view
    // pressing down takes the tip farther from the lens relative to its MCP.
    const depth=f=>((f.tip.z||0)-(f.base.z||0))*aspect
    const motion=(a,b)=>overhead?(depth(a)-depth(b))/scale:((a.tip.y-b.tip.y)-.70*(a.base.y-b.base.y))/scale
    const lateral=(a,b)=>Math.abs(a.tip.x-b.tip.x)*aspect/scale
    s.hist=s.hist.filter(f=>t-f.t<260)
    s.hist.push(sample)
    if(s.peak){
     const peak=s.peak
     if(t-s.down>385||lateral(peak,sample)>.4){
      s.peak=null;s.hist=[sample];continue
     }
     if(motion(sample,peak)>0){
      s.peak=sample;s.score=Math.max(s.score,motion(sample,s.start))
     }else if(motion(peak,sample)>threshold*.45 && t-peak.t<=240){
      // Use the center of the contact frames. A single noisy frame near a
      // key boundary should not override the rest of the contact.
      const close=s.hist.filter(f=>Math.abs(f.t-peak.t)<92&&Math.abs(motion(peak,f))<threshold*.36&&dist(peak.board,f.board)<.42)
      const point=close.length?{x:median(close.map(f=>f.board.x)),y:median(close.map(f=>f.board.y))}:peak.board
      const key=touchKey(point,symbols,settings.assist)
      const moved=lateral(s.start,peak)
      if(key&&(!overhead||dist(s.start.board,peak.board)<.72)&&moved<.34&&lateral(peak,sample)<.28&&Math.abs(s.start.board.x-peak.board.x)<.72)
       candidates.push({target:key,score:s.score,board:point})
      s.lock=t+100;s.hist=[sample];s.peak=null
     }
    }else if(!(t<s.lock)){
     let best=0,start
     for(const a of s.hist){
      if(t-a.t>200||a===sample)continue
      const dx=lateral(sample,a),drop=overhead?motion(sample,a):(tip.y-a.tip.y)/scale
      const score=motion(sample,a)-dx*.55
      if(drop>threshold*.62&&drop<1.18&&dx<.34&&score>best){best=score;start=a}
     }
     if(best>threshold){s.peak=sample;s.start=start;s.score=best;s.down=t}
    }
   }
  }
  // Keep a short history across a single low-confidence camera frame.
  this.tracks=[...tracks,...remaining.filter(old=>t-old.t<115&&!tracks.some(now=>dist(now.wrist,old.wrist,aspect)<.16))].slice(0,2)
  if(candidates.length&&t-this.last>145){
   this.last=t
   const winner=candidates.sort((a,b)=>b.score-a.score)[0]
   return {dots,key:winner.target.key,stroke:winner}
  }
  return {dots}
 }
}
