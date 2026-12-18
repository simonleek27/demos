const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const isPhone=d=>/iphone|continuity camera/i.test(d.label)&&!/desk view/i.test(d.label)
const release=s=>s?.getTracks().forEach(t=>t.stop())
export async function cameras(){
 const list=await navigator.mediaDevices.enumerateDevices()
 return list.filter(d=>d.kind==='videoinput'&&d.deviceId&&d.label)
}
export async function requestPhone(cam,run,selected){
 const current=()=>cam.run===run
 const say=message=>{if(current())cam.emit({message})}
 let list=await cameras()
 if(!list.length&&current()){
  say('Allow camera access to identify connected cameras…')
  // Browsers hide names before permission. Release the temporary stream
  // before requesting a particular camera, including on cancel.
  const temp=await navigator.mediaDevices.getUserMedia({video:true,audio:false})
  try{if(current())list=await cameras()}finally{release(temp)}
 }
 for(let attempt=0;attempt<17&&current();attempt++){
  if(attempt)list=await cameras()
  if(!current())return
  const phone=list.find(d=>selected&&d.deviceId===selected)||list.find(isPhone)
  if(phone){
   say('Connecting to '+phone.label+'…')
   let stream
   try{
    stream=await navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:phone.deviceId}},audio:false})
    if(!current()){release(stream);return}
    const track=stream.getVideoTracks()[0]
    const actual=track?.getSettings().deviceId
    if(!track||actual&&actual!==phone.deviceId){
     release(stream)
     throw new DOMException('Wrong camera','NotReadableError')
    }
    return {stream,device:phone.deviceId,label:phone.label}
   }catch(e){
    if(!['AbortError','NotReadableError','OverconstrainedError','NotFoundError'].includes(e.name)||cam.retriedPhone)throw e
    cam.retriedPhone=true
    say('The iPhone did not start. Retrying once…')
    await delay(1050)
   }
  }else{
   say('Waiting for iPhone. Lock it and keep it still in landscape, or connect it by USB.')
   await delay(500)
  }
 }
 if(current()){
  cam.stop('Chrome can’t see the iPhone. Connect by USB, trust the Mac and lock the phone.',true)
  cam.emit({devices:list})
 }
}
