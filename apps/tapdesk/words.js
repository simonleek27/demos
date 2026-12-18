import {keys} from './engine.mjs'
const pos=Object.fromEntries(keys.map(k=>[k.key.toLowerCase(),k]))
const phrases=`hello world|hello there|hi there|thank you so much|good morning|good evening|good night|good afternoon|good luck|good job|great work|great idea|how are you doing today|how is it going|what are you doing|what is your name|what time is it|what do you think|where are you|where is the|who are you|nice to meet you|see you soon|see you later|see you tomorrow|love you|happy birthday|happy new year|have a nice day|have a great day|can you help me|can you make me an app|can we meet tomorrow|please let me know|please call me|let me know when|i am typing on my desk|i want to|i need to|i would like to|i think that|i am trying to|i have a|i love this|i like this|i will be there|i am going to|thank you for your help|thanks for the|this is a test|this is my first sentence|this works really well|this is working|it is not working|how does this work|the quick brown fox jumps over the lazy dog|the cat sat on the mat|on the way home|my name is|a lot of|in the morning|at the moment|to the store|of the day|as soon as possible|looking forward to seeing you|at home|on my way|let us know|a physical keyboard|the wrong key|the right key|my fingers|my camera|virtual keyboard|the keyboard|i can type|a new message|one more time|would you like to|how do i|we should go|are you there|i am fine|how was your day`
const common=`hello world the a an i to and you it is that of in for me this what how are thanks good have can be we at there do my your want no yes please like so on today time when where why who typing type keyboard keys key camera desk laptop phone tap typing word words text letter letters sentence sentences message test testing example trying tried try tap taps fingers hand hands work works working make help app use using well really nice love happy friend friends everyone people first home later tomorrow day night morning afternoon evening meeting call see think sure need better correct wrong right great quick brown fox jumps over lazy dog cat write writing name here going just new small big hard very much thing things another again welcome together back know get got now has had with from about then also could should would will say something someone anyone anything everything nothing more miss missing mistakes hitting hello hey bye hi okay cool amazing lunch dinner coffee water school office computer music food code happy sorry done look come free ready fine wait around over down under open close after before into some other every feel last next year week yesterday always mind email your their them they all good easy project problem without physical virtual tapdesk screen angle ultra wide update software connect connected move place better accurate accuracy automatically autocorrect learning learn sentence neighboring neighbouring leniency robust video browser device change give possible`.split(' ')
const context=new Set(),follow=new Map()
for(const phrase of phrases.split('|')){
 const parts=phrase.split(' ')
 common.push(...parts)
 for(let i=1;i<parts.length;i++){
  context.add(parts[i-1]+' '+parts[i])
  for(let n=1;n<=Math.min(i,4);n++){
   const fragment=parts.slice(i-n,i).join(' ')
   const choices=follow.get(fragment)||new Set()
   choices.add(parts[i]);follow.set(fragment,choices)
  }
 }
}
const vocabulary=[...new Set([...common,...LEXICON])]
const rank=new Map(vocabulary.map((w,i)=>[w,i]))
const preferred=new Set(common)
const root={next:[]}
for(const w of vocabulary){
 let node=root
 for(const ch of w){
  let child=node.next.find(n=>n.ch===ch)
  if(!child){child={ch,next:[]};node.next.push(child)}
  node=child
 }
 node.word=w
}
const alphabet='abcdefghijklmnopqrstuvwxyz'
const priority=w=>preferred.has(w)?0:.12+Math.log(1+rank.get(w)/300)*.17
function substitution(a,b,point){
 if(a===b)return 0
 const start=pos[a],end=pos[b]
 if(!start||!end)return 4
 const d=Math.hypot(start.x-end.x,start.y-end.y)
 if(d>1.68)return 2.45
 if(!point)return .85+(d-1)*.52
 const delta=Math.hypot(point.x-end.x,point.y-end.y)-Math.hypot(point.x-start.x,point.y-start.y)
 return Math.max(.18,.26+.68*delta+.28*(d-1))
}
// Traverse the spelling trie with a weighted edit distance. Keep only the
// branches that could still explain the observed taps. Rows are reused by depth.
function candidates(input,taps,prev){
 const n=input.length,limit=n<4?1.38:n<6?2.19:3.05
 const rows=Array.from({length:20},()=>new Float32Array(n+1))
 const costs=Array.from(alphabet,b=>Float32Array.from(input,(a,i)=>substitution(a,b,taps[i])))
 const skip=Array.from(input,(a,i)=>input[i-1]===a?.62:1.27)
 const found=[]
 for(let i=1;i<=n;i++)rows[0][i]=rows[0][i-1]+skip[i-1]
 function visit(node,d,parent){
  const c=node.ch,row=rows[d],above=rows[d-1],cost=costs[c.charCodeAt(0)-97]
  const insert=c===parent?.65:1.25
  let low=row[0]=above[0]+insert
  for(let i=1;i<=n;i++){
   let amount=Math.min(above[i-1]+cost[i-1],row[i-1]+skip[i-1],above[i]+insert)
   if(d>1&&i>1&&c===input[i-2]&&parent===input[i-1])amount=Math.min(amount,rows[d-2][i-2]+.69)
   row[i]=amount;low=Math.min(low,amount)
  }
  if(node.word&&row[n]<=limit){
   const w=node.word,fit=context.has(prev+' '+w)
   found.push({w,dist:row[n],score:row[n]+priority(w)-(fit?.84:0),fit})
  }
  if(low<=limit&&d<Math.min(n+3,18))for(const child of node.next)visit(child,d+1,c)
 }
 for(const child of root.next)visit(child,1,'')
 return found.sort((a,b)=>a.score-b.score)
}
function casing(w,raw){return raw[0]===raw[0].toUpperCase()?w[0].toUpperCase()+w.slice(1):w}
let memo
export function decode(raw,taps=[],previous='',level='balanced'){
 const input=raw.toLowerCase(),prev=previous.toLowerCase()
 if(!/^[a-z]{1,16}$/.test(input))return {hints:[]}
 const id=input+'|'+prev+'|'+JSON.stringify(taps)
 if(memo?.id!==id){
  const choices=input.length>=3?candidates(input,taps,prev):[]
  const next=[]
  for(const w of vocabulary)if(w!==input&&w.startsWith(input)){
   next.push(w)
   if(next.length===15)break
  }
  memo={id,choices,next}
 }
 const {choices,next}=memo
 const alternatives=choices.filter(t=>t.w!==input)
 const top=alternatives[0],margin=(alternatives[1]?.score??5)-(top?.score||0)
 const proposals=alternatives.map(t=>[t.w,t.score])
 for(const w of next)proposals.push([w,.62+priority(w)+.09*(w.length-input.length)-(context.has(prev+' '+w)?.64:0)])
 const hints=[...new Set(proposals.sort((a,b)=>a[1]-b[1]).map(([w])=>casing(w,raw)))].slice(0,3)
 if(!top||level==='off'||/[A-Z]/.test(raw.slice(1)))return {hints}
 const generous=level==='forgiving',n=input.length
 const cap=(n<=3?1.27:n===4?1.32:n<=6?1.93:2.48)+(generous?.44:0)
 const known=rank.has(input)
 const convincing=top.fit||preferred.has(top.w)||rank.get(top.w)<2800
 const exact=choices.find(t=>t.w===input)
 const threshold=generous?.055:top.w.length<input.length?.24:.19
 // Keep valid words and uncertain names literal. Context can break a tie
 // against a rare word when the taps favor a familiar phrase.
 const allowKnown=!known||(rank.get(input)>10000&&preferred.has(top.w)&&top.dist<.72&&margin>.3)||(!preferred.has(input)&&top.fit&&exact&&exact.score-top.score>.22&&top.dist<1.17)
 const change=allowKnown&&n>=3&&top.w.length>=Math.max(2,n-(n>=6?2:1))&&top.dist<=cap&&
  (margin>=threshold||top.fit&&margin>.01)&&
  (convincing||n>=5&&margin>.36&&top.dist<=1.36)&&
  (n>3||top.fit||margin>.28&&preferred.has(top.w))
 return {hints,correction:change?casing(top.w,raw):null}
}
export function lookup(text,pos,trace,level){
 const prefix=text.slice(0,pos)
 if(prefix.endsWith(' ')&&!/[a-z0-9_@]/i.test(text[pos]||'')){
  const tokens=prefix.toLowerCase().trimEnd().split(/\s+/).slice(-4)
  for(let i=0;i<tokens.length;i++){
   const found=follow.get(tokens.slice(i).join(' '))
   if(found)return {hints:[...found].slice(0,3).map(w=>({label:w==='i'?'I':w,start:pos,end:pos}))}
  }
  return {hints:[]}
 }
 const match=prefix.match(/(?:^|[\s(“"])([a-z]{1,16})( ?)$/i)
 if(!match||/[a-z0-9_@]/i.test(text[pos]||''))return {hints:[]}
 const [,raw,space]=match,start=pos-raw.length-space.length
 const prev=text.slice(0,start).trimEnd().match(/[a-z]+$/i)?.[0]||''
 const usable=trace?.start===start&&trace.raw===raw&&!space
 const result=decode(raw,usable?trace.points:[],prev,level)
 return {start,raw,correction:usable?result.correction:null,hints:result.hints.map(label=>({label,start,end:pos}))}
}
