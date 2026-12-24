const fs=require('node:fs'),z=require('node:zlib'),engine=require('./engine.js')
const read=s=>fs.readFileSync(s,'utf8')
process.chdir(__dirname)
const profile=null
const previous=''
const fileKey=require('node:crypto').randomBytes(24).toString('hex')
const levels=require('./levels.cjs')
const goals=Object.fromEntries(Object.values(levels.collections).map(v=>[v.name,{kind:'collection',tiers:v.tiers}]))
for(const [key,tiers] of Object.entries(levels.slayers))goals[key[0].toUpperCase()+key.slice(1)+' Slayer']={kind:'slayer',tiers}
for(const [key,tiers] of Object.entries(levels.skills))goals[key[0]+key.slice(1).toLowerCase()]={kind:'skill',tiers}
goals['Heart of the Mountain']={kind:'skill',tiers:levels.hotm}
const snap={...engine.compact(require('./bz.json')),bin:require('./altb.json'),binTime:fs.statSync('altb.json').mtimeMs,mayor:require('./may.json').mayor.name,mayTime:fs.statSync('may.json').mtimeMs}
const seed=z.gzipSync(JSON.stringify(snap),{level:9}).toString('base64')
const cat=read('catalog.json').replaceAll('<','\\u003c')
const rep={'/*STYLE*/':read('style.css')+read('player.css')+read('goals.css')+read('volume.css'),'<!--ART-->':require('./sky.cjs'),'/*ENGINE*/':read('engine.js'),'/*CATALOG*/':cat,'/*SNAP*/':seed,'/*ICONS*/':read('icons.js'),'/*APP*/':['app.js','panels.js','player.js','goals.js','volume.js','runtime.js'].map(read).join('\n'),'LICENSE_NEU':read('license.txt')}
let html=read('template.html')
for(let [k,v] of Object.entries(rep))html=html.replace(k,()=>v)
html=html.replace('/*PLAYER_SEED*/',()=>JSON.stringify(profile).replaceAll('<','\\u003c'))
         .replace('/*GOAL_LEVELS*/',()=>JSON.stringify(goals).replaceAll('<','\\u003c'))
         .replace('/*LOCAL_KEY*/',()=>JSON.stringify(fileKey))
for(const [,s] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(s)
if(process.argv.includes('--standalone')){
 fs.writeFileSync('../SkyFlip.html',html.replace('const fileKey="'+fileKey+'"','const fileKey=null'))
 process.exit(0)
}
fs.mkdirSync('../outputs/app',{recursive:true})
const desktop=read('desktop.cjs').replace('/*LEVELS*/',()=>JSON.stringify(require('./levels.cjs')))
                                  .replace('/*LOCAL_KEY*/',()=>JSON.stringify(fileKey))
new Function(desktop)
if(desktop!==previous)fs.writeFileSync('../outputs/app/desktop.cjs',desktop)
fs.writeFileSync('../outputs/SkyFlip.cmd',read('launch.cmd').replace(/\r?\n/g,'\r\n'))
fs.writeFileSync('../outputs/SkyFlip.html',html)
console.log('File bytes',Buffer.byteLength(html),'snapshot',new Date(snap.time))
