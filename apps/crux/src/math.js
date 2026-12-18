export const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
const angle=(a,b,c)=>Math.round(Math.acos(clamp(((a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1]))/(dist(a,b)*dist(b,c)||1),-1,1))*180/Math.PI)
const quant=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*q)]
const core=[11,12,23,24]
export const each=[0,1]
export function compute(clip,profile,fit){
 const {raw,w,h,still}=clip,{height,weight,hands,locked,span}=profile,bw=weight*9.81
 const frames=raw.map(({t,pts,shot},i)=>{
   if(!pts)return {t}
   const neighbors=raw.slice(Math.max(0,i-1),i+2).filter(f=>f.pts)
   const p=pts.map(([x,y,v],j)=>{
     const near=raw[i].edited?.includes(j)?[[x,y]]:neighbors.map(f=>f.pts[j]).filter(q=>dist(q,[x,y])<.09*Math.max(w,h))
     return [(x+avg(near.map(q=>q[0])))/2,(y+avg(near.map(q=>q[1])))/2,v]
   })
   const good=j=>p[j][2]>=.45&&p[j][0]>=0&&p[j][0]<=w&&p[j][1]>=0&&p[j][1]<=h
   const hip=mid(p[23],p[24]),chest=mid(p[11],p[12]),torso=dist(hip,chest)
   const body=each.map(k=>.65*hip[k]+.35*chest[k])
   const ok=core.every(good)&&torso>.04*Math.min(w,h)
   const arms=each.map(k=>[11+k,13+k,15+k].every(good)?angle(p[11+k],p[13+k],p[15+k]):null)
   const knees=each.map(k=>[23+k,25+k,27+k].every(good)?angle(p[23+k],p[25+k],p[27+k]):null)
   return {t,p,shot,hip,chest,body,torso,ok,good,arms,knees}
 })
 const lengths=frames.filter(f=>f.ok).map(f=>f.torso)
 const scale=span>0?1/span:height*.0029/(quant(lengths,.7)||1)
 const fixed=locked&&!still
 frames.forEach((f,i)=>{
   if(!f.p)return
   const {p,hip,body,arms,knees,ok,good}=f
   const window=(r)=>[frames[Math.max(0,i-r)],frames[Math.min(frames.length-1,i+r)]]
   const [a,b]=window(2),dt=b.t-a.t
   const motion=fixed&&dt>.07&&a.ok&&b.ok&&ok
   const speed=j=>motion&&a.good(j)&&b.good(j)?dist(a.p[j],b.p[j])*scale/dt:null
   const handspeed=each.map(k=>speed(15+k)),feet=each.map(k=>speed(27+k))
   const [u,v]=window(4)
   const change=j=>u.ok&&v.ok&&u.good(j)&&v.good(j)?Math.hypot(...each.map(k=>(v.p[j][k]-v.hip[k])-(u.p[j][k]-u.hip[k])))*scale:0
   const handChange=each.map(k=>change(15+k)),footChange=each.map(k=>change(27+k))
   Object.assign(f,{handChange,footChange})
   const dy=motion?(a.body[1]-b.body[1])*scale/dt:null
   const dx=motion?(b.body[0]-a.body[0])*scale/dt:null
   let acc=motion&&u.ok&&v.ok&&i>=4&&i<frames.length-4&&frames.slice(i-4,i+5).every(n=>n.ok)?(2*body[1]-u.body[1]-v.body[1])*scale/((v.t-u.t)/2)**2:null
   if(Math.abs(acc)>9.8)acc=null
   const load=ok?weight*(9.81+(acc??0)):null
   const stable=handspeed.map(s=>s==null?1:1/(1+(s/.36)**2))
   const both=ok&&good(15)&&good(16)
   const separation=p[16][0]-p[15][0]
   const lever=clamp((body[0]-p[15][0])*separation/(separation**2+(.26/scale)**2)+.5*(.26/scale)**2/(separation**2+(.26/scale)**2),.1,.9)
   const right=lever*stable[1]/(lever*stable[1]+(1-lever)*stable[0])
   const base=each.map(k=>both?load*hands/100*(k?right:1-right):null)
   const features=each.map(k=>[1,base[k]/bw,load/bw-1,stable[k],stable[1-k],(body[1]-p[15+k][1])*scale,Math.abs(body[0]-p[15+k][0])*scale,(arms[k]??120)/180,feet.filter(x=>x!=null&&x>.24).length/2])
   const force=each.map(k=>!both?null:fit?clamp(base[k]+bw*features[k].reduce((s,x,j)=>s+x*fit.coef[j],0),0,load):base[k])
   if(both&&force[0]+force[1]>load){const ratio=load/(force[0]+force[1]);force[0]*=ratio;force[1]*=ratio}
   const torque=each.map(k=>force[k]!=null&&good(13+k)?force[k]*Math.abs(p[13+k][0]-p[15+k][0])*scale:null)
   const vel=motion?Math.hypot(dx,dy):null
   const reach=both?dist(p[15],p[16])*scale:null
   const power=dy==null?null:load*dy
   const quality=ok&&both&&arms.every(x=>x!=null)&&knees.every(x=>x!=null)
   Object.assign(f,{dy,dx,vel,acc,load,force,torque,power,reach,quality,base,features,handspeed,feet,bw})
   const hand=handspeed[0]>handspeed[1]?0:1,foot=feet[0]>feet[1]?0:1
   const side=k=>k?'Right':'Left'
   const bent=arms[0]!=null&&(arms[1]==null||arms[0]<arms[1])?0:1
   const high=p[25][1]<p[26][1]?0:1
   const move=(title,text)=>Object.assign(f,{title,text})
   if(!ok)move('Partial view','Keep both hips and shoulders in frame to estimate loads.')
   else if(dy>.52)move('Upward drive',`The torso rises at ${dy.toFixed(2)} m/s. Replay at ½ speed to see whether the legs extend before the pull.`)
   else if(dy<-.48)move('Drop in height',`The torso drops at ${(-dy).toFixed(2)} m/s. Check the feet for a slip or a deliberate dip before the next reach.`)
   else if(handspeed[hand]>.44)move(side(hand)+' reach',`${side(hand)} wrist speed reaches ${handspeed[hand].toFixed(2)} m/s. Compare the hip position before and after the reach.`)
   else if(feet[foot]>.37)move(side(foot)+' foot shift',`The ${side(foot).toLowerCase()} ankle moves at ${feet[foot].toFixed(2)} m/s. Watch for a second adjustment before the next push.`)
   else if(Math.abs(dx)>.22)move('Hip shift',`The torso moves ${dx>0?'right':'left'} across the wall. Watch whether the hips settle before the next reach.`)
   else if(Math.max(...handChange)>.20){
     const k=handChange[0]>handChange[1]?0:1
     move(side(k)+' hand shift',`The ${side(k).toLowerCase()} wrist moves about ${Math.round(handChange[k]*100)} cm relative to the hips. Watch how the opposite arm supports the movement.`)
   }
   else if(Math.max(...footChange)>.23){
     const k=footChange[0]>footChange[1]?0:1
     move(side(k)+' foot shift',`The ${side(k).toLowerCase()} foot changes position relative to the hips. Check whether it settles before the next reach.`)
   }
   else if(both&&reach<.16&&arms.some(x=>x>145))move('Hands close together',`The wrists are about ${Math.round(reach*100)} cm apart in this view. Watch how the feet create space for the next reach.`)
   else if(knees[high]!=null&&p[25+high][1]<hip[1]+.2*f.torso)move('High step',`${side(high)} knee at ${knees[high]}°. The knee is near hip height or higher. Check how the hips line up over that foot.`)
   else if(arms[bent]!=null&&arms[bent]<110)move('Bent-arm position',`${side(bent)} elbow at ${arms[bent]}°. Look for a stance that lets you straighten that arm between pulls.`)
   else if(arms.some(x=>x>154))move('Long reach',`The ${side(arms[0]>arms[1]?0:1).toLowerCase()} arm is nearly straight. Compare your foot placement with the direction of the reach.`)
   else if(vel!=null&&vel<.10)move('Steady position','The torso is nearly still. Check whether the hands are readjusting or setting up the next move.')
   else move('Body position',`The shoulders sit ${Math.round(Math.abs(f.chest[0]-hip[0])*scale*100)} cm ${f.chest[0]>hip[0]?'right':'left'} of the hips in this view. Compare the two elbow angles.`)
 })
 return frames
}
export function highlights(frames){
 const valid=frames.filter(f=>f.ok&&f.shot),list=valid.length?valid:frames.filter(f=>f.shot)
 if(list.length<2)return list
 const first=list[0],last=list.at(-1),d=last.t-first.t,chosen=[first,last]
 const gap=Math.max(.32,d*.107)
 const peaks=[
   ['Wide reach',f=>f.reach??-Infinity],
   ['Upward drive',f=>f.dy>.15?f.dy:-Infinity],
   ['Hand transition',f=>Math.max(...f.handChange)>.1?Math.max(...f.handChange):-Infinity],
   ['Foot transition',f=>Math.max(...f.footChange)>.1?Math.max(...f.footChange):-Infinity],
   ['High step',f=>Math.max(...each.map(k=>f.knees[k]!=null?(f.hip[1]-f.p[25+k][1])/f.torso:-Infinity))],
   ['Arm bend',f=>Math.max(...f.arms.map(a=>a==null?-Infinity:180-a))],
   ['Hip position',f=>-f.hip[1]]]
 for(const [label,score] of peaks){
   let best=list.filter(f=>Number.isFinite(score(f))&&chosen.every(c=>Math.abs(c.t-f.t)>gap)).sort((a,b)=>score(b)-score(a))[0]
   if(best)chosen.push({...best,label})
   if(chosen.length>=6)break
 }
 return chosen.sort((a,b)=>a.t-b.t)
}
export function pair(text,frames,offset){
 const lines=text.trim().split(/\r?\n/)
 if(lines.shift().trim().toLowerCase().replaceAll(' ','')!=='time_s,left_n,right_n')throw Error('Use the CSV header time_s,left_n,right_n')
 const pairs=new Map(),d=frames.at(-1).t
 for(const line of lines){
   if(!line.trim())continue
   const row=line.split(',').map(s=>s.trim()?Number(s):NaN)
   if(row.length!==3||!row.every(Number.isFinite)||Math.min(...row.slice(1))<0)throw Error('Each row needs time and two non-negative loads in newtons.')
   const t=row[0]+offset
   if(t<0||t>d+.04||!d)continue
   const f=frames[Math.round(t/d*(frames.length-1))]
   if(f?.base?.[0]==null)continue
   if(!pairs.has(f))pairs.set(f,[])
   pairs.get(f).push(row.slice(1))
 }
 if(pairs.size<10)throw Error('Need at least 10 aligned frames with both wrists visible. Check the time offset.')
 return Array.from(pairs,([f,rows])=>({f,y:each.map(k=>avg(rows.map(r=>r[k])))}))
}
// Shared left/right ridge regression of the baseline residual in body weights.
export function train(pairs,previous){
 const n=9,mat=Array.from({length:n},(_,i)=>Array.from({length:n+1},(_,j)=>(i===j?pairs.length*.015:0)+(previous?.[i]?.[j]||0)))
 for(const {f,y} of pairs)for(const k of each){
   const x=f.features[k],row=x.concat((y[k]-f.base[k])/f.bw)
   mat.forEach((a,i)=>row.forEach((v,j)=>a[j]+=x[i]*v))
 }
 const stats=mat.map(row=>row.slice())
 for(let i=0;i<n;i++){
   const div=mat[i][i];mat[i]=mat[i].map(v=>v/div)
   mat.forEach((a,j)=>{if(j!==i){const m=a[i];a.forEach((_,k)=>a[k]-=m*mat[i][k])}})
 }
 return {coef:mat.map(row=>row[n]),stats}
}
export function evaluate(pairs,tol){
 return each.map(k=>{
   const err=pairs.map(({f,y})=>Math.abs(f.force[k]-y[k]))
   return {mae:avg(err),base:avg(pairs.map(({f,y})=>Math.abs(f.base[k]-y[k]))),p90:quant(err,.9),pct:100*err.filter(e=>e<=tol).length/err.length}
 })
}
