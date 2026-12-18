// Rebuild the Pages version from each standalone app. The camera and import
// tools fetch their large models on demand. No user media leaves the browser.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { ok } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const descriptions = {
  Tapdesk: 'Turn your desk into a camera keyboard, or try typing with the on-screen keys.',
  Crux: 'Replay a climb, inspect a body map and step through the moves frame by frame.',
  Overtone: 'Sing with live harmonies or try the demo vocal with a built-in backing track.'
}
for (const [title, description] of Object.entries(descriptions)) {
  const name = title.toLowerCase()
  const cwd = 'apps/' + name
  const out = 'docs/' + name
  mkdirSync(out, { recursive:true })
  const run = (...args) => execFileSync('npm', args, {cwd, stdio:'inherit'})
  if (!existsSync(cwd+'/node_modules')) run(existsSync(cwd+'/package-lock.json') ? 'ci' : 'install')
  run('run','build')
  let html = readFileSync(cwd+'/'+title+'.html','utf8')
  const paths = {}
  function asset(key, data) {
    const file = {model:'model.task', wasm:'vision.wasm', loader:'loader.js',video:'sample.mp4',
      module:'vision.js',heic:'heic.js'}[key]
    ok(file && data)
    writeFileSync(out+'/'+file, Buffer.from(data, 'base64'))
    paths[key]='./'+file
  }
  if (name==='tapdesk') {
    html = html.replace(/<script type="application\/octet-stream" id="(\w+)">([^<]+)<\/script>/g,
      (_, key, data) => { asset(key,data); return '' })
    ok(Object.keys(paths).length===3)
  } else if (name==='crux') {
    html = html.replace(/window\.assets=([^;]+);/, (_, json) => {
      for (const [key,data] of Object.entries(JSON.parse(json))) asset(key,data)
      return ''
    })
    ok(Object.keys(paths).length===6)
  }
  const header = '<meta name="description" content="'+description+'"><link rel="icon" href="../mark.svg">'+
    (paths.model ? '<script>window.visionAssets='+JSON.stringify(paths)+'</script>' : '')
  writeFileSync(out+'/index.html', html.replace('</head>',()=>header+'</head>'))
}
