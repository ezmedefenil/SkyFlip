'use strict'
// Local SkyFlip desktop companion. No API keys or npm packages are required.
const http=require('node:http')
const {readFileSync}=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
const LEVELS=/*LEVELS*/
const fileKey=/*LOCAL_KEY*/
const root=path.resolve(__dirname,'..')
const host='127.0.0.1', port=37642, base='http://'+host+':'+port
const ign=/^[a-zA-Z0-9_]{1,16}$/
const normalize=id=>String(id||'').replaceAll('-','').toLowerCase()
const validXP=n=>Number.isFinite(n)&&n>=0
const tier=(levels,xp)=>levels.filter(value=>value<=xp).length
const mapObject=v=>v&&typeof v==='object'&&!Array.isArray(v)
function decode(p,uuid){
 const member=Object.entries(p.members||{}).find(([id])=>normalize(id)===normalize(uuid))?.[1]
 if(!member||p.deleted||member.profile?.deletion_notice||member.profile?.deleted)return null
 const pd=member.player_data||{}
 const unlocks=pd.unlocked_coll_tiers??member.unlocked_coll_tiers
 const unlocked=Array.isArray(unlocks)&&unlocks.length>0
 const collection=member.collection
 const counts=mapObject(collection)&&Object.keys(collection).length>0
 const known=unlocked||counts
 const levels={}
 // Use this member's unlocked co-op tiers first. Do not count another member's personal progress.
 if(unlocked)for(const text of unlocks){
   const hit=/^([A-Z0-9_:]+)_(\d+)$/.exec(text)
   if(!hit)continue
   const col=LEVELS.collections[hit[1]]
   if(!col||+hit[2]>100)continue
   levels[col.name]=Math.max(levels[col.name]||0,Number(hit[2]))
 }
 if(counts&&!unlocked)for(const [key,meta] of Object.entries(LEVELS.collections)){
   if(validXP(collection[key]))levels[meta.name]=tier(meta.tiers,collection[key])
 }
 const bosses=member.slayer?.slayer_bosses??member.slayer_bosses
 const slayers={},earned={}
 for(const [name,thresholds] of Object.entries(LEVELS.slayers)){
   const boss=bosses?.[name]
   if(!mapObject(boss))continue
   const key=name[0].toUpperCase()+name.slice(1)+' Slayer'
   const claims=boss.claimed_levels
   let claimed=0
   if(mapObject(claims))for(const [tag,ok] of Object.entries(claims)){
     const m=/^level_(\d+)(?:_special)?$/.exec(tag)
     if(m&&ok===true&&+m[1]<=thresholds.length)claimed=Math.max(claimed,+m[1])
   }
   const expLevel=validXP(boss.xp)?tier(thresholds,boss.xp):0
   slayers[key]=mapObject(claims)?claimed:expLevel
   earned[key]=Math.max(expLevel,claimed)
 }
 const skills={}
 for(const [name,list] of Object.entries(LEVELS.skills)){
   const xp=pd.experience?.['SKILL_'+name]
   if(validXP(xp))skills[name[0]+name.slice(1).toLowerCase()]=tier(list,xp)
 }
 const mining=member.skill_tree?.experience?.mining??member.mining_core?.experience
 if(validXP(mining))skills['Heart of the Mountain']=tier(LEVELS.hotm,mining)
 return {id:normalize(p.profile_id),title:String(p.cute_name||'SkyBlock').slice(0,40),mode:String(p.game_mode||'normal').slice(0,30),
    selected:p.selected===true,coOp:Object.keys(p.members).length>1,levels,slayers,earned,skills,
    collections:unlocked?'tiers':known?'counts':'hidden',hasSlayers:Object.keys(slayers).length>0}
}
const headers={'User-Agent':'SkyFlip/1.0 (personal desktop crafting planner)','Accept':'application/json'}
async function call(url){
 return fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(16000)})
}
async function lookup(name,request=call){
 if(!ign.test(name))throw Error('name')
 let resp
 try{resp=await request('https://api.mojang.com/users/profiles/minecraft/'+name)}catch{}
 if(!resp||resp.status>=500||[403,429].includes(resp.status))
   resp=await request('https://api.minecraftservices.com/minecraft/profile/lookup/name/'+name)
 if([204,404].includes(resp.status))throw Error('missing')
 if(resp.status===429)throw Error('rate')
 if(!resp.ok)throw Error('mojang')
 const player=await resp.json()
 const uuid=normalize(player.id)
 if(!/^[0-9a-f]{32}$/.test(uuid)||!ign.test(player.name)||player.name.toLowerCase()!==name.toLowerCase())throw Error('mojang')
 // Only the UUID goes to the public desktop API. Return only the craft-related levels.
 const profile=await request('https://api.skyprogression.dev/profile?uuid='+uuid+'&fresh=1')
 if(profile.status===429)throw Error('rate')
 if(profile.status===404)throw Error('empty')
 if(!profile.ok)throw Error('provider')
 const fetched=Date.parse(profile.headers.get('X-Fetched-At'))
 const reply=await profile.json()
 if(!reply.success)throw Error('provider')
 if(!Array.isArray(reply.profiles)||!reply.profiles.length)throw Error('empty')
 const profiles=reply.profiles.map(p=>decode(p,uuid)).filter(Boolean)
 if(!profiles.length)throw Error('empty')
 return {name:player.name,time:Number.isFinite(fetched)?fetched:Date.now(),profiles}
}
const messages={
 name:'Введите ник Minecraft из латинских букв, цифр и знака подчёркивания.',
 missing:'Такой ник не найден. Проверьте имя Minecraft Java, включая подчёркивания.',
 rate:'Сервис ограничил частоту запросов. Повторите через несколько минут.',
 mojang:'Не удалось проверить ник в Mojang. Повторите позже.',
 empty:'У игрока нет доступных профилей SkyBlock.',
 provider:'SkyProgression сейчас не может получить профиль. Повторите позже.',
 network:'Нет ответа от сервиса профилей. Проверьте интернет и повторите позже.'
}
function makeServer(fetchPlayer=lookup){
 let cached,loading=false,last=0,lastSeen=Date.now()
 const srv=http.createServer(async(req,res)=>{
   res.setHeader('Cache-Control','no-store')
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('X-Frame-Options','DENY')
   res.setHeader('Cross-Origin-Resource-Policy','same-origin')
   const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
   if(req.headers.host!==host+':'+port)return send(403,{})
   if(req.method==='GET'&&req.url==='/'){
     lastSeen=Date.now()
     try{
       const file=readFileSync(path.join(root,'SkyFlip.html'))
       res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(file)
     }catch{send(500,{error:'Missing SkyFlip.html'})}
     return
   }
   if(req.method==='GET'&&req.url==='/ready')return send(200,{app:'SkyFlipLocal1'})
   // A local HTML file has an opaque origin, shared with unrelated sandboxed pages.
   // Require the paired build's random header for every such POST. Never expose files via CORS.
   const fromFile=req.headers.origin==='null'&&['/lookup','/keepalive','/forget'].includes(req.url)
   if(fromFile&&req.method==='OPTIONS'&&req.headers['access-control-request-method']==='POST'){
     res.writeHead(204,{'Access-Control-Allow-Origin':'null','Access-Control-Allow-Methods':'POST',
       'Access-Control-Allow-Headers':'X-SkyFlip, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin'})
     res.end();return
   }
   if(req.method!=='POST')return send(403,{})
   if(fromFile){
     if(req.headers['x-skyflip']!==fileKey)return send(403,{})
     res.setHeader('Access-Control-Allow-Origin','null')
     res.setHeader('Vary','Origin')
   }else if(req.headers.origin!==base||req.headers['x-skyflip']!=='1')return send(403,{})
   lastSeen=Date.now()
   if(req.url==='/keepalive')return send(200,{ok:true})
   if(req.url==='/forget'){cached=undefined;return send(200,{ok:true})}
   if(req.url!=='/lookup')return send(404,{})
   let name=''
   for await(const chunk of req){name+=chunk.toString('utf8');if(name.length>16)return send(400,{error:messages.name})}
   if(!ign.test(name))return send(400,{error:messages.name})
   if(cached&&cached.value.name.toLowerCase()===name.toLowerCase()&&Date.now()-cached.at<300000)return send(200,cached.value)
   if(loading||Date.now()-last<2500)return send(429,{error:'Подождите пару секунд перед новым запросом.'})
   loading=true;last=Date.now()
   try{
     const value=await fetchPlayer(name)
     cached={at:Date.now(),value}
     send(200,value)
   }catch(e){send(502,{error:messages[e.message]||messages.network})}
   finally{loading=false}
 })
 srv.requestTimeout=40000
 const timer=setInterval(()=>{if(Date.now()-lastSeen>10*60*1000&&!loading)srv.close()},60000)
 timer.unref();srv.on('close',()=>clearInterval(timer))
 return srv
}
function launch(){
 const child=spawn('explorer.exe',[base+'/'],{windowsHide:true,stdio:'ignore',detached:true})
 child.on('error',()=>console.log('Open '+base+' in your browser.'))
 child.unref()
}
if(require.main===module){
 if(+process.versions.node.split('.')[0]<20){console.error('Node.js 22+ required.');process.exit(1)}
 const server=makeServer()
 server.on('error',async e=>{
   if(e.code==='EADDRINUSE')try{
     const existing=await (await fetch(base+'/ready',{signal:AbortSignal.timeout(1500),redirect:'error'})).json()
     if(existing.app==='SkyFlipLocal1'){if(!process.argv.includes('--no-open'))launch();return}
   }catch{}
   console.error('Unable to start SkyFlip at '+base+' ('+e.code+').')
   process.exitCode=1
 })
 server.listen(port,host,()=>{
   console.log('SkyFlip  '+base+'/')
   console.log('Keep this window open for profile lookups. Ctrl+C to stop.')
   if(!process.argv.includes('--no-open'))launch()
 })
}
module.exports={decode,lookup,makeServer,base,host,port}

