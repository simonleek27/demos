import React from 'react'
export function Mark(){
 return <svg width="37" height="37" viewBox="0 0 40 40" fill="none" aria-hidden="true">
 <rect x="1" y="1" width="38" height="38" rx="11" fill="#20241f"/>
 <g fill="#c1fb72" transform="skewX(-11) translate(4 0)"><rect x="8" y="16" width="6" height="13" rx="3"/><rect x="17" y="9" width="6" height="20" rx="3"/><rect x="26" y="12" width="6" height="13" rx="3"/></g></svg>
}
function Palm(){
 const joints=[
 [[109,187],[63,115],[46,94],[37,75],[32,57]],
 [[109,187],[91,99],[79,66],[74,47],[71,28]],
 [[109,187],[121,92],[118,56],[117,34],[117,14]],
 [[109,187],[150,98],[155,64],[160,46],[163,29]],
 [[109,187],[158,154],[179,138],[199,119],[220,111]]
 ]
 return <g>
 <path d="M66 207 Q67 192 60 175 Q48 154 46 126 Q44 105 33 91 L22 61 C18 45 34 39 42 53 L69 97 Q75 101 73 91 L60 33 C55 13 77 9 82 24 L103 84 Q107 89 107 81 L106 17 C106 -2 127 -3 129 16 L133 82 Q134 91 139 83 L152 27 C157 10 177 15 175 32 L168 97 Q166 115 173 121 Q177 123 181 119 Q197 101 213 100 C231 95 240 115 222 122 Q206 130 192 154 Q181 174 158 187 Q148 194 147 207" fill="url(#skin)" stroke="#afc7bc" strokeOpacity=".65" strokeWidth="1.25"/>
 <g fill="none" stroke="#99b89c" strokeOpacity=".28" strokeWidth=".8">
 {joints.map((line,i)=><g key={i}>{line.slice(1).map(([x,y],j)=>{
 const prev=line[j],next=line[j+2]||[x,y],angle=Math.atan2(next[1]-prev[1],next[0]-prev[0])*180/Math.PI
 return <g key={j} transform={`translate(${x} ${y}) rotate(${angle})`}><ellipse rx={j===0?6:3} ry={j===0?14:9}/><path d="M-6 -9 Q0 -11 6 -9 M-6 9 Q0 11 6 9"/></g>})}</g>)}
 <path d="M63 115L91 99 121 92 150 98 158 154 63 115 121 92 109 187 150 98 91 99 158 154 M60 175L91 99 M60 175L158 154 147 207 M66 207L120 92 M150 98L147 207 M63 115L147 207 M63 115L66 207"/>
 </g>
 <g fill="none" stroke="#bdfa78" strokeOpacity=".74" strokeLinejoin="round" strokeWidth="1.35">
 {joints.map((line,i)=><polyline key={i} points={line.map(p=>p.join(',')).join(' ')}/>)}<path d="M63 115L91 99 121 92 150 98 158 154"/>
 </g>
 {joints.map((line,i)=><g key={i}>{line.map(([x,y],j)=><g key={j} transform={`translate(${x} ${y})`}>{j===4?<><circle r="23" fill="url(#glow)"/><circle r="10" stroke="#c1ff7f" strokeOpacity=".64" fill="none"/><circle r="5" fill="#c0ff70"/></>:<circle r={j===0?4:2.7} stroke="#d4ffa9" fill="#a6e866" strokeWidth=".7"/>}</g>)}</g>)}
 </g>
}
export function Art(){
 return <svg className="art" viewBox="-8 -10 510 226" fill="none" aria-hidden="true">
 <defs>
 <radialGradient id="glow"><stop stopColor="#b5ff60" stopOpacity=".5"/><stop offset="1" stopColor="#b5ff60" stopOpacity="0"/></radialGradient>
 <linearGradient id="skin" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#8cae95" stopOpacity=".21"/><stop offset="1" stopColor="#bdedbf" stopOpacity=".045"/></linearGradient>
 </defs>
 <g transform="rotate(8 120 108) translate(2 2)"><Palm/></g>
 <g transform="translate(494 0) scale(-1 1) rotate(8 120 108) translate(2 2)"><Palm/></g>
 </svg>
}
