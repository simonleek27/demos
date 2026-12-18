import {build} from 'esbuild'
import {readFileSync as read, writeFileSync} from 'node:fs'
import {words} from 'popular-english-words'
const encode=path=>read(path).toString('base64')
const wasm='node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.'
const list=words.getMostPopular(42000).filter(w=>/^[a-z]{2,15}$/.test(w))
const result=await build({entryPoints:['app.jsx'],bundle:true,format:'iife',minify:true,write:false,target:'es2022',define:{'process.env.NODE_ENV':'"production"',LEXICON:JSON.stringify(list)}})
const font=encode('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2')
const assets=[['model','hand.task'],['wasm',wasm+'wasm'],['loader',wasm+'js']].map(([id,path])=>'<script type="application/octet-stream" id="'+id+'">'+encode(path)+'</script>').join('')
const licenses=['@fontsource-variable/dm-sans','lucide-react','react','react-dom','playwright'].map(pkg=>pkg+'\n'+read('node_modules/'+pkg+'/LICENSE','utf8')).join('\n')
writeFileSync('Tapdesk.html',`<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tapdesk — Camera keyboard</title><style>@font-face{font-family:DM;src:url(data:font/woff2;base64,${font});font-weight:100 1000; font-display:swap}${read('style.css','utf8')}</style></head>
<body><main id="root"></main>${assets}<script>${result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')}</script>
<!--
Popular English Words by Tim Koop (ISC).
MediaPipe Tasks Vision and Hand Landmarker by Google (Apache License 2.0, text below).
${licenses.replaceAll('-->','-- >')}
--></body></html>`)
