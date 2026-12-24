const desktopURL='http://127.0.0.1:37642'
const desktopMode=location.origin===desktopURL
const fileMode=location.protocol==='file:'
const fileKey=/*LOCAL_KEY*/
const bundledPlayer=/*PLAYER_SEED*/
const idPattern=/^[0-9a-f]{32}$/
const validName=s=>typeof s==='string'&&/^[a-z0-9_]{1,16}$/i.test(s)
function safeLevels(v){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Файл не содержит уровней SkyFlip.')
 return Object.fromEntries(Object.entries(v).filter(([k,n])=>/^[a-zA-Z0-9 \-]{1,52}$/.test(k)&&Number.isInteger(n)&&n>=0&&n<=100))
}
function parseAccount(a){
 if(!a||!validName(a.name)||!Number.isFinite(a.time)||a.time<1e12||a.time>Date.now()+86400000||!Array.isArray(a.profiles)||!a.profiles.length||a.profiles.length>20)
   throw Error('Нужен JSON-файл, сохранённый через «Скачать уровни» в SkyFlip.')
 const profiles=a.profiles.map(p=>{
   if(!p||typeof p.id!=='string'||!idPattern.test(p.id)||typeof p.title!=='string')throw Error('Не удалось прочитать профиль.')
   return {id:p.id,title:p.title.slice(0,40),mode:String(p.mode||'normal').slice(0,30),selected:p.selected===true,coOp:p.coOp===true,
     collections:['counts','tiers'].includes(p.collections)?p.collections:'hidden',hasSlayers:p.hasSlayers===true,
     levels:safeLevels(p.levels),slayers:safeLevels(p.slayers),earned:safeLevels(p.earned),skills:safeLevels(p.skills)}
 })
 return {name:a.name,time:a.time,profiles,choice:profiles.find(p=>p.id===a.choice)?.id||profiles.find(p=>p.selected)?.id||profiles[0].id}
}
let account=null,preview=null,searchController,fileConnected=false
try{account=parseAccount(get('profile',null))}catch{cfg.myCrafts=false}
// Activate the personal copy once. Respect later edits, other users and "Forget".
if(bundledPlayer&&!get('skipBundled',false)){
 try{
   const bundled=parseAccount(bundledPlayer)
   if(!account){
     account=bundled;cfg.myCrafts=true;cfg.openCrafts=false
     if(put('profile',account))save()
   }else if(account.name===bundled.name&&account.time<bundled.time){
     account=parseAccount({...bundled,choice:account.choice})
     put('profile',account)
   }
 }catch{}
}
if(cfg.myCrafts)cfg.openCrafts=false
if(account&&cfg.myCrafts)tab='craft'
const activeProfile=(user=account)=>user?.profiles?.find(p=>p.id===user.choice)
const unmaskRoman=s=>{
 const val={I:1,V:5,X:10,L:50}
 return [...s].reduce((sum,k,i)=>sum+(val[k]<val[s[i+1]]?-val[k]:val[k]),0)
}
const gates=new Map(CAT.recipes.flatMap(r=>r.steps||[r]).map(r=>{
 const m=/^(.+) ([IVXL]+|[0-9]+)$/.exec(r.req||'')
 return [r,m?{name:m[1],tier:Number(m[2])||unmaskRoman(m[2])}:null]
}))
function unlockedLevel(g,p){
 if(!g||!p)return null
 if(g.name.endsWith(' Slayer'))return p.hasSlayers?p.slayers[g.name]??0:null
 if(['Fishing','Enchanting','Heart of the Mountain'].includes(g.name))return p.skills[g.name]??null
 return p.collections==='hidden'?null:p.levels[g.name]??0
}
function canCraft(r,p){
 if(r.steps)return r.steps.every(part=>canCraft(part,p))
 if(r.access==='open')return true
 const g=gates.get(r)
 const level=unlockedLevel(g,p)
 return r.access==='locked'&&level!==null&&level>=g.tier
}
function craftLabel(r){
 if(r.access==='open')return '<span class="green">Без требований к крафту</span>'
 if(!r.req)return 'Требования неизвестны. Проверьте рецепт в игре.'
 const p=activeProfile(),g=gates.get(r),level=unlockedLevel(g,p)
 if(!p)return 'Требуется '+esc(r.req)
 if(level===null)return 'Требуется '+esc(r.req)+' · нет данных'
 return `<span class="${canCraft(r,p)?'green':'gold'}">${canCraft(r,p)?'Доступно':'Нужен уровень'} · ${esc(g.name)} ${level}/${g.tier}</span>`
}
function profileWarnings(p){
 const msgs=[]
 if(p.collections==='hidden')msgs.push('Коллекции не видны. В игре включите «Collections» в меню SkyBlock → Settings → API Settings, затем обновите профиль через несколько минут.')
 else if(p.collections==='counts'&&p.coOp)msgs.push('Общие уровни кооператива недоступны. Учтён только ваш личный вклад.')
 if(!p.hasSlayers)msgs.push('Данные Slayer недоступны. Рецепты с этим условием скрыты.')
 if(Object.entries(p.earned).some(([k,v])=>v>(p.slayers[k]||0)))msgs.push('Есть неполученные награды Slayer. Учтены уровни, награды которых уже забраны.')
 if(['ironman','island','bingo','stranded'].includes(p.mode))msgs.push('В этом режиме торговля ограничена. Фильтр проверяет только крафт.')
 return msgs
}
function drawProfile(){
 const p=activeProfile(),btn=$('profileBtn')
 btn.innerHTML=ico('npc',16)+'<span>'+(p?esc(account.name):'Профиль')+'</span>'
 btn.classList.toggle('linked',!!p)
 btn.title=p?account.name+' · '+p.title:'Мой профиль SkyBlock'
 const line=$('profileLine')
 line.hidden=!p||mode!=='scan'||!cfg.myCrafts||!['all','craft','ah','chain','base'].includes(tab)
 if(line.hidden)return
 const alerts=profileWarnings(p)
 const stamp=localDate(account.time)+' '+localTime(account.time)
 line.innerHTML=`<button class="profileLink" data-action="profile">${ico('npc',15)} ${esc(account.name)} · ${esc(p.title)} ${ico('down',14)}</button><span>Уровни от ${stamp}</span>${alerts.length?'<button class="gold" data-action="profile">'+ico('warn',15)+' Проверьте данные профиля</button>':''}${Date.now()-account.time>86400000?'<button class="gold" data-action="profile">Обновить уровни</button>':''}`
}
async function localPost(route,body='',signal){
 if(!desktopMode&&(!fileMode||!fileKey))throw Error('Unsupported origin')
 const response=await fetch(desktopURL+route,{method:'POST',headers:{'X-SkyFlip':fileMode?fileKey:'1','Content-Type':'text/plain'},body,signal,cache:'no-store',credentials:'omit',redirect:'error'})
 if(fileMode)fileConnected=true
 return response
}
function playerMessage(t,ok=false){
 $('playerError').classList.toggle('success',ok)
 $('playerError').textContent=t;$('playerError').hidden=!t
}
function previewPlayer(){
 const p=activeProfile(preview)
 const section=$('playerPreview')
 section.hidden=!p
 $('usePlayer').disabled=!p
 $('exportLevels').hidden=!p
 $('forgetPlayer').hidden=!account
 $('restoreBundled').hidden=!bundledPlayer||!!p
 if(!p){section.innerHTML='';return}
 const eligible=CAT.recipes.filter(r=>canCraft(r,p)).length
 const baseCount=CAT.recipes.filter(r=>r.access==='open').length
 const rows=entries=>entries.sort(([k],[l])=>k.localeCompare(l)).map(([k,n])=>rowPair(esc(k),n)).join('')
 const progress=Object.entries(p.levels).filter(([,n])=>n>0)
 const badges=Object.entries(p.slayers).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`<div>${esc(k.replace(' Slayer',''))} <b>${v}</b></div>`).join('')
 section.innerHTML=`<label class="field">Профиль SkyBlock · ${esc(preview.name)}
 <select id="profileSelect">${preview.profiles.map(v=>`<option value="${v.id}" ${v.id===p.id?'selected':''}>${esc(v.title)}${v.selected?' · активный':''}${v.coOp?' · кооп':''}${v.mode!=='normal'?' · '+esc(v.mode):''}</option>`).join('')}</select></label>
 <div class="total"><div class="spread"><span>Доступные рецепты</span><strong>${eligible} / ${CAT.recipes.length}</strong></div><small>${baseCount} без требований и ${eligible-baseCount} по вашему прогрессу</small></div>
 ${profileWarnings(p).map(w=>note(w,true)).join('')}
 ${badges?'<div><h3>Slayer</h3><div class="bossGrid">'+badges+'</div></div>':''}
 ${p.collections!=='hidden'?'<details><summary>Коллекции · '+progress.length+'</summary><div class="collList">'+rows(progress)+'</div></details>':''}
 <small>Данные от ${localDate(preview.time)} в ${localTime(preview.time)}. Повторный запрос в течение 5 минут использует сохранённый ответ. Уровни сохраняются в этом браузере после применения.</small>`
 $('profileSelect').onchange=e=>{preview.choice=e.target.value;previewPlayer()}
}
function openPlayer(){
 searchController?.abort();searchController=null
 preview=account?{...account}:null
 $('playerName').value=preview?.name||''
 $('nameForm').hidden=!desktopMode&&!fileMode
 playerMessage('');previewPlayer();togglePending(false);$('playerModal').showModal()
 $('playerModal').scrollTop=0
 if(!$('nameForm').hidden&&!account)$('playerName').focus()
}
function togglePending(flag){
 const matches=preview&&preview.name.toLowerCase()===$('playerName').value.trim().toLowerCase()
 $('lookupBtn').disabled=flag
 $('playerName').readOnly=flag
 $('importLevels').disabled=flag
 $('forgetPlayer').disabled=flag
 $('restoreBundled').disabled=flag
 $('usePlayer').disabled=flag||!matches
 $('playerPreview').hidden=!matches
 $('exportLevels').hidden=!matches
 $('lookupBtn').textContent=flag?'Ищу…':matches?'Обновить':'Загрузить'
}
async function findPlayer(e){
 e.preventDefault()
 if((!desktopMode&&!fileMode)||searchController)return
 const name=$('playerName').value.trim()
 if(!validName(name))return playerMessage('Проверьте ник Minecraft Java. Допустимы латинские буквы, цифры и подчёркивание.')
 const controller=new AbortController();searchController=controller
 togglePending(true);playerMessage('')
 try{
   const res=await localPost('/lookup',name,AbortSignal.any([controller.signal,AbortSignal.timeout(53000)]))
   const a=await res.json()
   if(controller.signal.aborted)return
   if(!res.ok){playerMessage(a.error||'Не удалось загрузить профиль.');return}
   const next=parseAccount(a)
   if(next.name.toLowerCase()!==name.toLowerCase())throw Error()
   if(preview?.name===next.name&&next.profiles.some(p=>p.id===preview.choice))next.choice=preview.choice
   preview=next
   $('playerName').value=next.name
   previewPlayer()
   playerMessage('Уровни загружены. Нажмите «Показать мои крафты», чтобы применить их.',true)
 }catch{
   if(!controller.signal.aborted){
     fileConnected=false
     const saved=preview?.name.toLowerCase()===name.toLowerCase()?'Сохранённые уровни доступны. ':''
     playerMessage(saved+'Для связи с сервером профилей запустите SkyFlip.cmd из папки с HTML и повторите запрос в этой вкладке.')
   }
 }finally{if(searchController===controller){searchController=null;togglePending(false)}}
}
function initPlayer(){
 setInterval(()=>{if(desktopMode||fileConnected)localPost('/keepalive').catch(()=>{fileConnected=false})},90000)
 $('nameForm').onsubmit=findPlayer
 $('playerName').oninput=()=>{
   togglePending(!!searchController)
   playerMessage('')
 }
 $('restoreBundled').onclick=()=>{
   preview=parseAccount(bundledPlayer)
   $('playerName').value=preview.name
   previewPlayer();togglePending(false);playerMessage('')
 }
 $('playerClose').onclick=()=>$('playerModal').close()
 $('playerModal').onclose=()=>{if($('playerModal').open)return;searchController?.abort();searchController=null;preview=null;togglePending(false)}
 $('usePlayer').onclick=()=>{
   if(searchController||!activeProfile(preview)||$('playerName').value.trim().toLowerCase()!==preview.name.toLowerCase())return
   account=preview
   const stored=put('profile',account)
   cfg.myCrafts=true;cfg.openCrafts=false;save()
   $('playerModal').close()
   const target=mode==='scan'&&tab==='ah'?'ah':'craft'
   mode='scan';tab=target;page=0;selected='';sort='gain';desc=true;$('search').value=''
   document.body.classList.remove('detailOpen')
   render()
   toast(stored?'Доступные крафты · '+account.name+' · '+activeProfile().title:'Профиль применён только на эту сессию')
 }
 $('forgetPlayer').onclick=()=>{
   account=null;cfg.myCrafts=false;put('profile',null);save()
   put('skipBundled',true)
   if(desktopMode||fileConnected)localPost('/forget').catch(()=>{})
   $('playerModal').close();render();toast('Профиль удалён из браузера')
 }
 $('exportLevels').onclick=()=>{
   if(!preview)return
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([JSON.stringify(preview)],{type:'application/json'}))
   link.download='SkyFlip-'+preview.name+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
 }
 $('importLevels').onclick=()=>$('levelFile').click()
 $('levelFile').onchange=async e=>{
   const file=e.target.files[0];e.target.value=''
   if(!file)return
   try{
     if(file.size>200000)throw Error()
     const next=parseAccount(JSON.parse(await file.text()))
     preview=next;$('playerName').value=next.name;previewPlayer();togglePending(false);playerMessage('')
   }catch{playerMessage('Выберите JSON, сохранённый кнопкой «Скачать уровни» в SkyFlip.')}
 }
 $('editor').addEventListener('change',e=>{
   const k=e.target.name
   if(e.target.checked&&(k==='openCrafts'||k==='myCrafts')){
     const other=$('editor').elements.namedItem(k==='openCrafts'?'myCrafts':'openCrafts')
     if(other)other.checked=false
   }
 })
}

