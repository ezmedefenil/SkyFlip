function status(){
 const now=Date.now(),age=(now-data.time)/1000,old=age>420||age< -90, offline=!live||old||!!netErr
 const refresh=document.querySelector('[data-action=refresh]')
 refresh.classList.toggle('spin',loading)
 refresh.disabled=loading
 $('status').innerHTML=`<i class="dot ${offline?'old':''}"></i>${loading?'Обновление…':offline?'Снимок': 'Обновлено'} ${!loading&&data.time?localTime(data.time):''}`
 const alerts=[]
 if(data.time&&loading&&offline)alerts.push('Обновляю цены. Пока показан сохранённый снимок от '+localDate(data.time)+' '+localTime(data.time)+'.')
 if(data.time&&!loading&&offline)alerts.push((old?'Цены устарели. ':'Нет связи с Bazaar. ')+'Показан сохранённый снимок от '+localDate(data.time)+' '+localTime(data.time)+'. Не используйте его для сделки без проверки в игре.'+(netErr?' '+esc(netErr):''))
 if(!data.time&&netErr)alerts.push('Нет данных Bazaar. Проверьте подключение к сети. '+esc(netErr))
 if((tab==='ah'||tab==='base'||tab==='chain'||mode==='dark')&&(binErr||now-data.binTime>6e5)&&!loading)alerts.push('Данные минимального BIN не обновились. Оценки AH могут быть устаревшими.')
 if(cfg.derpy==='auto'&&mayorErr&&live)alerts.push('Не удалось обновить сведения о мэре. Проверьте налоги Derpy в настройках.')
 if(c.mult===4)alerts.push('Учитываются повышенные налоги Derpy ×4.')
 if(Object.keys(limits).some(meets)&&live&&!old)alerts.push('Цена достигнута · '+Object.keys(limits).filter(meets).map(k=>esc(nameOf(k))).join(', ')+' '+action('favorites','В избранное','','link'))
 const markup=alerts.map(t=>`<div class="notice">${ico('warn',16)}<span>${t}</span></div>`).join('')
 if($('alerts').innerHTML!==markup)$('alerts').innerHTML=markup
 if($('goals').open){
   const stale=offline+'-'+(binErr||now-data.binTime>600000)
   if($('goals').dataset.stale!==stale){
     $('goals').dataset.stale=stale
     $('goalsNotice').innerHTML=goalNotes(activeProfile(),goalOptions())
   }
 }
 const wait=Math.max(0,60-Math.floor((now-lastAttempt)/1000))
 $('stamp').textContent=(data.time?'Bazaar · '+localDate(data.time)+' '+localTime(data.time)+'   /   ':'')+(cfg.auto?'Проверка через '+wait+' с':'Автообновление выключено')+'   /   Налог '+pct(c.rate*100)+(tab==='ah'||tab==='base'||mode==='dark'?'   /   BIN загружен '+(data.binTime?localTime(data.binTime):'—'):'')
 if($('darktime')){
   let t=new Date();t.setMinutes(55,0,0);if(+t<now)t.setHours(t.getHours()+1)
   const secs=Math.ceil((+t-now)/1000)
   $('darktime').textContent='До появления Сириуса ≈ '+Math.floor(secs/60)+' мин '+secs%60+' с'
 }
}
async function openDB(){
 try{
   db=await new Promise((yes,no)=>{
     let req=indexedDB.open('SkyFlipCache3',1)
     req.onupgradeneeded=()=>req.result.createObjectStore('cache')
     req.onsuccess=()=>yes(req.result)
     req.onerror=req.onblocked=no
   })
   let saved=await new Promise((yes,no)=>{
     let req=db.transaction('cache').objectStore('cache').get('last')
     req.onsuccess=()=>yes(req.result);req.onerror=no
   })
   if(saved?.data?.time){historyData=saved.historyData||[];return saved.data}
 }catch{}
}
function cache(){
 if(!db||!data.time)return
 try{db.transaction('cache','readwrite').objectStore('cache').put({data,historyData},'last')}catch{}
}
function record(){
 if(!data.time||historyData.at(-1)?.time>=data.time)return
 let rows={}
 for(let [k,p] of Object.entries(data.p))rows[k]=[ask(p),bid(p)]
 historyData.push({time:data.time,rows})
 historyData=historyData.filter(x=>data.time-x.time<86400000).slice(-72)
}
async function refresh(force=false){
 if(loading)return
 if(Date.now()-lastAttempt<60000&&!netErr){if(force)toast('Следующая проверка через '+Math.ceil((60000-Date.now()+lastAttempt)/1000)+' с');return}
 lastAttempt=Date.now();loading=true;status()
 const url='https://api.hypixel.net/v2/'
 async function read(u){
   const r=await fetch(u,{credentials:'omit',signal:AbortSignal.timeout(18000),cache:'no-store'})
   if(!r.ok)throw Error('HTTP '+r.status)
   return r.json()
 }
 const updateBaz=read(url+'skyblock/bazaar').then(raw=>{
   const newer=compact(raw)
   if(Object.keys(newer.p).length<100)throw Error('Мало цен в ответе')
   if(newer.time>=data.time||!live)Object.assign(data,newer)
   netErr='';live=true;record();recalc()
 }).catch(e=>{netErr=e.message.startsWith('HTTP')?e.message:'Не удалось получить свежие цены.'})
 const updateBin=read('https://lb.tricked.dev/lowestbins').then(b=>{
   if(Object.keys(b||{}).length<1000)throw Error('BIN')
   data.bin=Object.fromEntries(Object.entries(b).filter(([k,v])=>Number.isFinite(v)&&v>0))
   data.binTime=Date.now();binErr=false
 }).catch(()=>{binErr=true})
 const updateMayor=(force||Date.now()-data.mayTime>6e5||!data.mayTime)?read(url+'resources/skyblock/election').then(m=>{
   if(!m.mayor?.name)throw Error('Мэр')
   data.mayor=m.mayor.name;data.mayTime=Date.now();mayorErr=false
 }).catch(()=>{mayorErr=true}):null
 const updateItems=(!updated||Date.now()-updated>6*3600000)?read(url+'resources/skyblock/items').then(raw=>{
   if(!raw.success||!Array.isArray(raw.items)||raw.items.length<100)return
   for(let it of raw.items){
     if(!/^[A-Z0-9_:.-]+$/.test(it.id)||!it.name||it.id.startsWith('ENCHANTMENT_'))continue
     CAT.meta[it.id]=[String(it.name).replace(/\u00a7./g,''),Number(it.npc_sell_price)||0,it.material,it.unstackable?1:0]
   }
   updated=Date.now()
 }).catch(()=>{}):null
 await Promise.allSettled([updateBaz,updateBin,updateMayor,updateItems])
 loading=false;cache();recalc()
 if(force)toast(netErr?'Показаны последние доступные данные':'Проверка завершена')
}
function switchView(k,needle=''){
 mode=k;tab='all';page=0;selected='';sort=mode==='scan'?'gain':mode==='dark'?'ceiling':'buys';desc=true;$('search').value=needle
 document.body.classList.remove('detailOpen');render()
}
function setBudget(v){
 let n=Math.floor(Number(clean(v)))
 if(Number.isFinite(n)&&n>=1&&n<=1e12){
   cfg.budget=n;save();page=0;selected='';recalc()
 }else if(v)toast('Укажите бюджет от 1 до 1 трлн монет')
 $('budget').value=fmt(cfg.budget,0)
}
function presets(open){
 $('presets').hidden=!open;document.querySelector('[data-action=presets]').setAttribute('aria-expanded',String(open))
}
async function clipboard(t){
 try{await navigator.clipboard.writeText(t);toast('Скопировано · '+t)}
 catch{
  const box=document.createElement('textarea');box.value=t;document.body.appendChild(box);box.select()
  if(document.execCommand('copy'))toast('Скопировано · '+t)
  else prompt('Скопируйте вручную',t)
  box.remove()
 }
}
function activateRow(i){
 chosen=filtered[page*per+i];if(!chosen)return
 selected=chosen.key;focusDeal(chosen)
 document.querySelectorAll('[data-row]').forEach(r=>{const active=+r.dataset.row===i;r.classList.toggle('chosen',active);r.setAttribute('aria-selected',active)})
 details();$('details').scrollTop=0
 if(isMobile())document.body.classList.add('detailOpen')
 saveView()
}
document.addEventListener('click',e=>{
 let btn=e.target.closest('button'),d=btn?.dataset||{},act=d.action
 if(act!=='presets')presets(false)
 if(document.body.classList.contains('detailOpen')&&!e.target.closest('#details,dialog')&&!$('modal').open){document.body.classList.remove('detailOpen');return}
 if(d.pin||d.mute||d.jump)return manageDeal(d)
 if(d.nav)return switchView(d.nav)
 if(d.tab){
   page=0;selected=''
   if(['chain','base'].includes(d.tab)&&tab===d.tab)tab='all'
   else if(d.tab==='now'){cfg.mode=cfg.mode==='instant'?'mixed':'instant';tab='all'}
   else{tab=d.tab;if(['all','flip','ah','base'].includes(tab)&&cfg.mode==='instant')cfg.mode='mixed'}
   save();recalc();return
 }
 if(d.budget)return setBudget(d.budget)
 if(d.copy)return clipboard(d.copy)
 if(act==='profile'){if($('modal').open)$('modal').close();openPlayer();return}
 if(d.star){
   if(favs.has(d.star)){favs.delete(d.star);delete limits[d.star];put('limits',limits);toast('Убрано из избранного')}
   else{favs.add(d.star);toast('Добавлено в избранное')}
   put('fav',[...favs]);render();return
 }
 if(d.page!=null){page=Number(d.page);selected='';render();if($('thead').getBoundingClientRect().top<0)document.querySelector('.bar').scrollIntoView({block:'start'});return}
 if(d.sort==='combined'){
   sort=sort==='combined'?'gain':'combined'
   desc=true;selected='';page=0;render();return
 }
 if(d.sort){desc=d.sort===sort?!desc:!['name','kind'].includes(d.sort);sort=d.sort;selected='';page=0;render();return}
 if(d.clear){cfg[d.clear]=defaults[d.clear];save();page=0;selected='';recalc();return}
 if(!btn&&e.target.closest('[data-row]'))return activateRow(+e.target.closest('[data-row]').dataset.row)
 if(['target','filters','help','settings','size'].includes(act))return edit(act)
 if(act==='dismiss')document.body.classList.remove('detailOpen')
 if(act==='refresh')refresh(true)
 if(act==='presets')presets($('presets').hidden)
 if(act==='close')$('modal').close()
 if(act==='defaults')applyForm(true)
 if(act==='prices')switchView('market')
 if(act==='favorites')switchView('fav')
 if(act==='find')switchView('scan',chosen.id)
 if(act==='reset'){for(const k of filterKeys)cfg[k]=defaults[k];$('search').value='';save();page=0;selected='';recalc()}
})
$('editor').addEventListener('submit',e=>{e.preventDefault();applyForm(false)})
$('budget').addEventListener('change',e=>setBudget(e.target.value))
$('budget').addEventListener('focus',e=>e.target.select())
$('budget').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()})
$('minBought').addEventListener('input',()=>{page=0;selected='';render()})
$('search').addEventListener('input',()=>{page=0;selected='';render()})
$('details').addEventListener('input',e=>{if(e.target.id==='yourBid')calcBid()})
document.addEventListener('keydown',e=>{
 if($('modal').open||$('playerModal').open||$('goals').open)return
 if(e.key==='Escape'){document.body.classList.remove('detailOpen');presets(false)}
 if(e.key==='/'&&!e.target.matches('input,select')){e.preventDefault();$('search').focus()}
 if(e.key==='Enter'&&e.target.dataset.row!==undefined)activateRow(+e.target.dataset.row)
})
async function boot(){
 initPlayer()
 initGoals()
 initVolumes()
 restoreView()
 $('chainRisk').onchange=()=>{selected='';page=0;render()}
 document.querySelectorAll('[data-ico]').forEach(n=>n.innerHTML=ico(n.dataset.ico))
 $('budget').value=fmt(cfg.budget,0)
 $('presets').innerHTML=[100000,500000,1e6,5e6,1e7,25e6,5e7,1e8,1e9].map(v=>`<button data-budget="${v}">${fmt(v)}</button>`).join('')
 nav()
 const saved=await Promise.race([openDB(),new Promise(resolve=>setTimeout(resolve,800))])
 try{
   const gz=Uint8Array.from(atob(SNAP),v=>v.charCodeAt(0))
   const stream=new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))
   const seed=await new Response(stream).json()
   data=saved?.time>seed.time?saved:seed
 }catch{if(saved)data=saved}
 if(data.mayTime&&Date.now()-data.mayTime>6e5)data.mayTime=0
 viewReady=true
 loading=true;recalc();loading=false
 if(restoredView){
   const s=restoredView;restoredView=null
   if(isMobile()&&s.mobile)document.body.classList.add('detailOpen')
   $('details').querySelectorAll('details').forEach((el,i)=>el.open=!!s.open[i])
   $('details').scrollTop=s.scroll
   window.scrollTo(0,s.y)
   saveView()
 }
 refresh()
 setInterval(()=>{status();if(cfg.auto&&Date.now()-lastAttempt>=60000)refresh()},1000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&cfg.auto)refresh()})
}
boot()

