import assert from 'node:assert/strict'
import {compute, highlights, pair, train, evaluate} from './src/math.js'
import raw from './example.json' with {type:'json'}
const clip={w:1088,h:612,raw}
const profile={weight:70,height:175,hands:55,locked:false}
const frames=compute(clip,profile)
assert.equal(highlights(frames).length,6)
for(const f of frames){
 assert(Math.abs(f.load-686.7)<1e-6)
 if(f.force[0]!=null)assert(Math.abs(f.force[0]+f.force[1]-f.load*.55)<1e-6)
}
const flat=compute({...clip,raw:raw.slice(0,30).map(f=>({...raw[120],t:f.t}))},{...profile,locked:true})
assert(Math.abs(flat[12].acc)<1e-6)
assert.equal(flat[12].power,0)
const csv='time_s,left_n,right_n\n'+frames.map(f=>[f.t,150,90].join(',')).join('\n')
const pairs=pair(csv,frames,0)
const fit=train(pairs),twice=train(pairs,fit.stats)
assert(fit.coef.every((c,i)=>Math.abs(c-twice.coef[i])<1e-6))
const errors=evaluate(pair(csv,compute(clip,profile,fit),0),40)
assert(errors.every(m=>m.mae<m.base))
assert.throws(()=>pair('invalid',frames,0))
console.log('Passed math and synthetic calibration checks. These do not validate real forces.')
