import {keys,anchors,transform,valid,layout,Tracker,hit} from './engine.mjs'
import assert from 'node:assert/strict'
for(const sym of [true,false]){
 const list=layout(sym).flat()
 assert.equal(new Set(list.map(k=>k.key)).size,list.length)
 for(const target of list)assert.equal(hit(target,sym).key,target.key)
}
for(const coords of [[[.2,.25],[.8,.22],[.9,.8],[.1,.82]],[[.08,.77],[.92,.8],[.84,.23],[.16,.22]]]){
 const points=coords.map(([x,y])=>({x,y}))
 assert(valid(points))
 assert(!valid([points[1],points[0],...points.slice(2)]))
 const map=transform(points,anchors),project=transform(anchors,points)
 for(const k of keys)assert.equal(hit(map(project(k))).key,k.key)
}
function test(mode,sequence,expected,index=8){
 const tracker=new Tracker(),all=[]
 for(let i=0;i<sequence.length;i++){
  const [x,y,gap=.3]=sequence[i]
  const hand=Array.from({length:21},()=>({x:.5,y:.65}))
  hand[5]={x:.40,y:.55};hand[17]={x:.6,y:.55};if(mode==='pinch')hand[4]={x:x-gap,y}
  hand[index]={x,y}
  const value=tracker.step([hand],i*40,1,v=>({x:v.x*11.6,y:v.y*4}),{mode,dwell:350,sensitivity:55},false)
  if(value.key)all.push(value.key)
 }
 assert.deepEqual(all,expected)
}
const down=[[.4,.33],[.4,.35],[.4,.382],[.4,.38],[.4,.338],[.4,.31]]
test('tap',down,['G'])
test('tap',[...down,...down],['G','G'])
test('all',down,['G'],12)
test('tap',Array.from({length:100},(_,i)=>[.4,.32+.005*Math.sin(i)]),[])
test('tap',Array.from({length:20},(_,i)=>[i*.04,.32+.025*Math.sin(i)]),[])
test('hold',Array(32).fill([.4,.32]),['G'])
test('pinch',[[.4,.33],[.4,.33,.15],[.4,.33,.03],[.4,.33,.02]],['G'])
console.log('PASS geometry, keys, jitter rejection, taps, repeats, pinch and hold')
import {learn,initial,move,resize,flip} from './engine.mjs'
const desk=initial()
assert(valid(desk))
assert(valid(move(desk,0,.03,.01)))
assert(valid(resize(desk,1.08)))
assert(valid(flip(desk)))
assert(!hit({x:-.01,y:.7}))
const profile=learn([.61,.62,.56,.58,.61,-.3].map(dx=>({dx,dy:-.15,score:.23})))
assert(profile.x>.45&&profile.x<.6)
assert.equal(hit({x:4.41-profile.x,y:1.35-profile.y}).key,'F')
assert.equal(hit({x:4.41,y:1.35}).key,'G')
const tracker=new Tracker()
const outputs=[]
for(const [i,z] of [-.13,-.11,-.08,-.09,-.13,-.14].entries()){
 const h=Array.from({length:21},()=>({x:.5,y:.65,z:0}))
 h[5]={x:.40,y:.55,z:0};h[17]={x:.6,y:.55,z:0}
 h[8]={x:.4,y:.36,z}
 const out=tracker.step([h],40*i,1,v=>({x:v.x*11.6,y:v.y*4}),{mode:'tap',angle:'overhead',sensitivity:55},false)
 if(out.key)outputs.push(out.key)
}
assert.deepEqual(outputs,['G'])
console.log('PASS overhead depth tap, corner drag, resizing, orientation, outlier and neighbor correction')
import {touchKey} from './engine.mjs'
for(const k of keys)assert.equal(touchKey(k,false,'forgiving').key,k.key)
assert.equal(touchKey({x:10.08,y:.53},false,'balanced').key,'P')
assert.equal(touchKey({x:10.08,y:.53},false,'off').key,'Delete')
assert.equal(touchKey({x:10.3,y:.53},false,'forgiving').key,'Delete')
assert.equal(touchKey({x:4,y:3.09},false,'balanced').key,'C')
assert.equal(touchKey({x:4,y:3.3},false,'forgiving').key,'Space')
console.log('PASS extra margin for letter keys next to editing controls')
