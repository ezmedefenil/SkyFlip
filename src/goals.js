// Use the same recipes, order book, taxes and player checks as the main scanner.
const goalLevels=/*GOAL_LEVELS*/
const goalUI={group:'locked',count:10,expanded:'',unverified:false}
const goalGroupLabels={locked:'Прокачать',ready:'Доступно',direct:'Без крафта'}
function goalFor(x,p){
 const r=x.formula
 if(r?.steps){
   const rules=r.steps.map(part=>({...goalFor({formula:part},p),part})).filter(a=>a.kind!=='open')
   if(!rules.length)return {group:'ready',kind:'open'}
   const unique=new Map()
   for(const a of rules){
     const k=a.name||a.part.id
     if(!unique.has(k)||a.tier>unique.get(k).tier)unique.set(k,a)
   }
   const all=[...unique.values()],missing=all.filter(v=>v.group!=='ready')
   const list=missing.length?missing:all
   const main=list.find(v=>v.group==='unknown')||list[0]
   return {...main,list,gap:list.every(v=>v.gap!==null&&v.gap!==undefined)?list.reduce((n,a)=>n+a.gap,0):null}
 }
 if(!r)return {group:'direct',kind:'direct'}
 if(r.access==='open')return {group:'ready',kind:'open'}
 const gate=gates.get(r),meta=gate&&goalLevels[gate.name]
 if(!meta||r.access!=='locked'||!Number.isFinite(meta.tiers[gate.tier-1]))return {group:'unknown',kind:'other'}
 const {name,tier}=gate,kind=meta.kind
 const current=unlockedLevel(gate,p)
 const earned=kind==='slayer'?Math.max(current||0,p?.earned[name]||0):current
 const gap=current===null?null:Math.max(0,tier-earned)
 const group=canCraft(r,p)?'ready':p&&current===null?'unknown':'locked'
 return {name,tier,current,earned,kind,group,gap,threshold:meta.tiers[tier-1]}
}
function goalRanking(deals,profile,options){
 const best=new Map(),unknown=new Map()
 const compare=(a,b)=>(options.sort==='buys'?comparePurchases(a.deal,b.deal,true):0)||(options.sort==='gap'?(a.goal.gap??Infinity)-(b.goal.gap??Infinity):0)||
   (options.sort==='roi'?b.deal.roi-a.deal.roi:0)||b.deal.gain-a.deal.gain||a.deal.spent-b.deal.spent||
   a.deal.key.localeCompare(b.deal.key)
 for(const deal of deals){
   if((options.market!=='all'&&deal.dest!==options.market)||(cfg.hideRisk&&deal.reason.length))continue
   if(options.limits&&!meetsThresholds(deal))continue
   const goal=goalFor(deal,profile)
   if(options.kind!=='all'&&goal.kind!==options.kind&&!goal.list?.some(a=>a.kind===options.kind))continue
   const list=goal.group==='unknown'&&options.group==='locked'?unknown:goal.group===options.group?best:null
   if(!list)continue
   // One result per output, even if the same item has several recipes or sale routes.
   const row={deal,goal},prev=list.get(deal.id)
   if(!prev||compare(row,prev)<0)list.set(deal.id,row)
 }
 return {rows:[...best.values()].sort(compare),unverified:[...unknown.values()].sort(compare)}
}
function goalLine({deal:x,goal:g}){
 if(g.list)return g.list.map(a=>goalLine({goal:a,deal:{formula:a.part}})).join('')
 if(g.group==='direct')return ''
 if(g.kind==='open')return '<div class="goalPass">'+ico('check',15)+' Без требований к крафту</div>'
 if(g.kind==='other')return '<div class="goalUnknown">'+ico('help',15)+' '+esc(x.formula.req||'Условия рецепта неизвестны')+' · проверь в игре</div>'
 const label=(g.kind==='collection'?'Коллекция · ':g.kind==='skill'?'Навык · ':'')+esc(x.formula.req)
 if(g.group==='ready')return '<div class="goalPass">'+ico('check',15)+' '+label+'<span>У тебя '+g.current+'</span></div>'
 const threshold='Порог '+fmt(g.threshold,0)+(g.kind==='collection'?' шт.':' XP')
 const claim=g.kind==='slayer'&&g.current!==null&&g.earned>g.current
 const hint=g.current===null?'Уровень неизвестен':claim&&!g.gap?'Забери награду Slayer':
   'Ещё '+g.gap+' ур.'+(claim?' · есть награды':'')
 const progress=g.current===null?'':`<span class="goalLevels">${g.current} <span>→</span> ${g.tier}</span>`
 return `<div class="goalNeed"><div class="spread"><b>${ico(g.current===null?'help':'lock',14)} ${label}</b>${progress}</div>
  <div class="spread"><small>${hint}</small><small>${threshold}</small></div></div>`
}
function otherUnlocks(row,rows){
 if(row.goal.list?.length>1||row.goal.group!=='locked'||row.goal.current===null)return ''
 const related=rows.filter(r=>r.deal.id!==row.deal.id&&!(r.goal.list?.length>1)&&r.goal.name===row.goal.name&&r.goal.tier<=row.goal.tier)
 if(!related.length)return ''
 return `<details class="goalRelated"><summary>Что ещё откроется · ${related.length}</summary>
   ${related.map(r=>`<button class="spread" data-related="${esc(r.deal.key)}"><span>${esc(nameOf(r.deal.id))}<small>${esc(r.deal.formula.req)}</small></span><b class="green">+${short(r.deal.gain)}</b>${ico('next',14)}</button>`).join('')}
   <small>Прибыль каждой сделки рассчитана отдельно на весь бюджет.</small></details>`
}
function goalCard(row,index,rows){
 const {deal:x,goal:g}=row
 const open=goalUI.expanded===x.key
 const route=x.dest==='ah'?'Аукцион · BIN':x.dest==='npc'?'NPC':x.listed?'Bazaar · оффер':'Bazaar · сразу'
 const rank=index==null?'?':index+1
 const heading=esc(nameOf(x.id))
 const planId='goalPlan-'+esc(x.key)
 return `<article class="goalCard${open?' expanded':''}">
  <button class="goalSummary" data-deal="${esc(x.key)}" aria-expanded="${open}" ${open?'aria-controls="'+planId+'"':''}>
    <div class="goalTop">
     <span class="goalRank">${rank}</span>${itemIcon(x.id)}
     <div class="goalProduct"><strong>${heading}</strong><small>${fmt(x.qty,0)} шт. → ${x.usesBin?'из BIN → ':''}${route}</small></div>
     <div class="goalGain"><strong title="+${fmt(x.gain)}">+${short(x.gain)}</strong><small>ROI ${pct(x.roi)}</small></div>
    </div>
    ${goalLine(row)}
    <div class="goalPurchases">Куплено · ${volumeMark(x.id)}</div><div class="goalBottom"><span title="Вложение ${fmt(x.spent)}">Вложение ${short(x.spent)}</span>
     ${x.reason.length?'<span class="gold">'+ico('warn',14)+' Риск</span>':''}
     <span>${open?'Свернуть':g.group==='direct'?'План сделки':'Расчёт и рецепт'} ${ico('down',14)}</span></div>
  </button>
  ${open?'<div class="goalPlan" id="'+planId+'">'+otherUnlocks(row,rows)+plan(x,true)+'</div>':''}
 </article>`
}
function goalOptions(){
 const group=goalUI.group,hasPlayer=!!activeProfile()
 const allowGap=group==='locked'&&hasPlayer
 const sort=$('goalsSort'),kind=$('goalsKind'),market=$('goalsMarket')
 sort.querySelector('[value=gap]').disabled=!allowGap
 if(!allowGap&&sort.value==='gap')sort.value='gain'
 kind.hidden=group==='direct'
 kind.querySelector('[value=open]').disabled=group!=='ready'
 if(group!=='ready'&&kind.value==='open')kind.value='all'
 const allowAH=group!=='direct'&&cfg.mode!=='instant'
 market.querySelector('[value=ah]').disabled=!allowAH
 if(!allowAH&&market.value==='ah')market.value='all'
 return {group,sort:sort.value,market:market.value,kind:kind.hidden?'all':kind.value,limits:$('goalsLimits').checked}
}
function goalNotes(p,options){
 const hints=[]
 if(!live||netErr||!data.time||Date.now()-data.time>420000||data.time-Date.now()>90000)hints.push('Цены из сохранённого снимка. Сверь их в игре.')
 if(options.group!=='direct'&&options.market!=='bz'&&options.market!=='npc'&&cfg.mode!=='instant'&&
   (binErr||!data.binTime||Date.now()-data.binTime>600000))hints.push('Цены BIN могли устареть.')
 if(p&&['ironman','island','bingo','stranded'].includes(p.mode))hints.push('В режиме '+esc(p.mode)+' торговля ограничена. Цены приведены для сравнения.')
 if(options.group!=='direct'){
   if(!p)hints.push('Выбери профиль выше, чтобы сравнить требования со своими уровнями.')
   else if(p.collections==='hidden')hints.push('Коллекции скрыты. Такие рецепты вынесены в «Проверить в игре».')
   else if(p.coOp&&p.collections==='counts')hints.push('Учтён только личный вклад в коллекции кооператива.')
 }
 return hints.map(t=>note(t,true)).join('')
}
function drawGoals(reset=false){
 const p=activeProfile(),options=goalOptions(),body=$('goalsBody')
 const {rows,unverified}=goalRanking(model.all,p,options)
 goalVolumeIds=options.sort==='buys'?[...rows,...unverified].map(r=>r.deal.id):[]
 const first=rows.slice(0,goalUI.count)
 const wasOpen=body.querySelector('.goalCard.expanded')
 const oldY=wasOpen?.getBoundingClientRect().top
 const openDetails=[...(wasOpen?.querySelectorAll('details')||[])].filter(d=>d.open).map(d=>d.className)
 const focus=document.activeElement?.dataset?.deal
 const oldScroll=body.scrollTop
 const dropped=goalUI.expanded&&!first.some(r=>r.deal.key===goalUI.expanded)&&!unverified.some(r=>r.deal.key===goalUI.expanded)
 if(dropped)goalUI.expanded=''
 $('goalsPlayer').innerHTML=ico('npc',14)+' '+(p?esc(p.title):'Выбрать профиль')+' '+ico('down',13)
 $('goalsPlayer').title=p?account.name+' · '+p.title:'Мой профиль SkyBlock'
 $('goalsBudget').textContent='Бюджет '+short(cfg.budget)
 for(const button of $('goalsTabs').children){
   const key=button.dataset.group
   button.setAttribute('aria-pressed',String(key===options.group))
   button.textContent=!p&&key==='locked'?'Условия':goalGroupLabels[key]
 }
 const limits=[cfg.vol?'объём от '+short(cfg.vol):'',cfg.minimum?'прибыль от '+short(cfg.minimum):'',cfg.roi?'ROI от '+pct(cfg.roi):''].filter(Boolean)
 $('goalsLimitLabel').hidden=!limits.length
 $('goalsLimitText').textContent='Как в сканере · '+limits.join(' · ')
 $('goalsNotice').innerHTML=goalNotes(p,options)+(dropped?note('После обновления цен выбранная сделка вышла из списка.',true):'')
 $('goalsCount').textContent='Предметов · '+fmt(rows.length,0)
 const empty=options.limits&&limits.length?'Попробуй отключить пороги сканера.':'Попробуй другой рынок, вид требования или бюджет.'
 $('goalsRows').innerHTML=first.length?first.map((r,i)=>goalCard(r,i,rows)).join(''):`<div class="goalEmpty">${ico('scan',24)}<h3>Нет подходящих сделок</h3><small>${empty}</small></div>`
 $('goalsMore').hidden=rows.length<=first.length
 $('goalsMore').textContent='Показать ещё '+Math.min(10,rows.length-first.length)
 $('goalsUnknown').innerHTML=unverified.length?`<button class="spread" id="goalVerify" aria-expanded="${goalUI.unverified}">Проверить в игре · ${unverified.length} ${ico('down',16)}</button>`+
    (goalUI.unverified?'<small>Условие или уровень не удалось подтвердить.</small>'+unverified.map(r=>goalCard(r,null)).join(''):''):''
 const ah=rows.some(r=>r.deal.dest==='ah')||unverified.some(r=>r.deal.dest==='ah')
 $('goalsFooter').textContent=(data.time?'Цены '+localTime(data.time)+' · ':'')+optionModes[cfg.mode]+
   (ah?'. BIN — цена предложения.':'.')+(cfg.hideRisk?' Повышенный риск скрыт.':'')
 paintVolumes()
 const expanded=body.querySelector('.goalCard.expanded')
 if(expanded&&wasOpen&&expanded.querySelector('button').dataset.deal===wasOpen.querySelector('button').dataset.deal){
   expanded.querySelectorAll('details').forEach(d=>d.open=openDetails.includes(d.className))
 }
 body.scrollTop=reset?0:oldScroll
 if(!reset&&expanded&&wasOpen&&oldY!==undefined)body.scrollTop+=expanded.getBoundingClientRect().top-oldY
 if(focus)Array.from(body.querySelectorAll('[data-deal]')).find(b=>b.dataset.deal===focus)?.focus({preventScroll:true})
}
function restartGoals(){
 goalUI.count=10;goalUI.expanded='';goalUI.unverified=false
 drawGoals(true)
}
function initGoals(){
 const dialog=$('goals')
 $('goalsBtn').onclick=()=>{
   dialog.showModal()
   restartGoals()
 }
 $('goalsClose').onclick=()=>dialog.close()
 dialog.addEventListener('click',e=>{
   if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()
 })
 $('goalsPlayer').onclick=()=>{dialog.close();openPlayer()}
 $('goalsTabs').onclick=e=>{
   const group=e.target.dataset.group
   if(!group||group===goalUI.group)return
   goalUI.group=group
   $('goalsKind').value='all'
   restartGoals()
 }
 for(const id of ['goalsSort','goalsMarket','goalsKind','goalsLimits'])$(id).onchange=restartGoals
 $('goalsBody').onclick=e=>{
   const btn=e.target.closest('button')
   if(!btn)return
   if(btn.id==='goalsMore'){
     const previous=goalUI.count
     goalUI.count+=10;drawGoals()
     $('goalsRows').children[previous]?.querySelector('button')?.focus({preventScroll:true})
   }else if(btn.id==='goalVerify'){
     goalUI.unverified=!goalUI.unverified;goalUI.expanded=''
     drawGoals()
     $('goalVerify')?.focus({preventScroll:true})
   }else if(btn.dataset.deal||btn.dataset.related){
     const key=btn.dataset.deal||btn.dataset.related
     if(btn.dataset.related){
       const index=goalRanking(model.all,activeProfile(),goalOptions()).rows.findIndex(r=>r.deal.key===key)
       if(index<0)return
       goalUI.count=Math.max(goalUI.count,10*Math.ceil((index+1)/10))
     }
     goalUI.expanded=goalUI.expanded===key?'':key
     drawGoals()
     const selectedCard=dialog.querySelector('.goalCard.expanded')
     if(selectedCard){
       const body=$('goalsBody')
       selectedCard.querySelector('.goalSummary').focus({preventScroll:true})
       if(matchMedia('(max-height:540px)').matches)selectedCard.scrollIntoView({block:'start'})
       else body.scrollTop+=selectedCard.getBoundingClientRect().top-body.getBoundingClientRect().top-8
     }
   }
 }
}
