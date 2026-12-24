'use strict';
const $=id=>document.getElementById(id), fmt=(x,d=2)=>Number.isFinite(x)?x.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—'
const esc=t=>String(t??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]))
const short=x=>!Number.isFinite(x)?'—':Math.abs(x)>=1e9?fmt(x/1e9,2)+' млрд':Math.abs(x)>=1e6?fmt(x/1e6,2)+' млн':Math.abs(x)>=1e4?fmt(x/1e3,1)+' тыс.':fmt(x)
const localTime=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})
const localDate=t=>new Date(t).toLocaleDateString('ru-RU')
const pct=x=>fmt(x,2)+'%', plus=x=>(x>0?'+':'')+fmt(x)
const clean=v=>String(v).replace(/\s/g,'').replace(',','.').toLowerCase().replace(/[kк]$/, 'e3').replace(/[mм]$/,'e6').replace(/b$/,'e9')
function get(key,fallback){try{return JSON.parse(localStorage.getItem('sf3.'+key))??fallback}catch{return fallback}}
function put(key,v){try{localStorage.setItem('sf3.'+key,JSON.stringify(v));return true}catch{return false}}
const roman=['','I','II','III','IV','V','VI','VII','VIII','IX','X']
function nameOf(k){
 const title=CAT.meta[k]?.[0]
 if(title&&title!=='Enchanted Book'&&title!=='Attribute Shard')return title
 let word=k.replace(/^ENCHANTMENT_/,'').replace(/^SHARD_(.*)/,'$1_SHARD').replace(/_/g,' ').toLowerCase().replace(/\b\w/g,m=>m.toUpperCase())
 return k.startsWith('ENCHANTMENT_')?word.replace(/ (\d+)$/,(_,n)=>' '+(roman[n]||n)):word
}
const norm=s=>String(s).toLowerCase().replace(/[_\s:'’\-.]/g,'')
let cfg={...defaults,...get('cfg',{})}, favs=new Set(get('fav',[])), limits=get('limits',{})
let mode='scan',tab='all',page=0,selected='',sort='gain',desc=true,filtered=[],chosen,per=16,db,historyData=[],updated=0
let data={p:{},time:0,bin:{},binTime:0,mayor:'',mayTime:0}, model={all:[],prices:[],dark:[]}, c=rates(cfg)
let loading=false, live=false, netErr='', binErr=false, mayorErr=false, lastAttempt=0, timer, editKind=''
const sections={scan:['Сканер','Сканер флипов','scan'],market:['Все цены','Цены на Bazaar','chart'],dark:['Dark Auction','Тёмный аукцион','hammer'],fav:['Избранное','Избранные предметы','star']}
const kinds={all:['Все','all'],flip:['Базар','flip'],craft:['Крафт','craft'],npc:['NPC','npc'],ah:['Крафт → AH','hammer']}
const optionModes={mixed:'Ордера для флипа, остальное сразу',instant:'Только мгновенные сделки',orders:'Ордера на покупку и продажу',bid:'Покупка ордером, продажа сразу',offer:'Покупка сразу, продажа оффером'}
const filterKeys=['minimum','roi','vol','mode','hideRisk','openCrafts','myCrafts']
const isMobile=()=>matchMedia('(max-width:930px)').matches

const favBtn=k=>`<button class="fav ${favs.has(k)?'yes':''}" data-star="${esc(k)}" title="${favs.has(k)?'Убрать из избранного':'В избранное'}" aria-pressed="${favs.has(k)}" aria-label="Избранное · ${esc(nameOf(k))}">${ico('star',17)}</button>`
const pill=(kind,txt)=>`<span class="pill ${kind}">${ico(kinds[kind]?.[1]||'list',14)}${txt||kinds[kind]?.[0]}</span>`
const copyBtn=(t,label='Скопировать')=>`<button class="copy" data-copy="${esc(t)}" aria-label="${esc(label)}" title="${esc(label)}">${ico('copy',14)}</button>`
const bazCmd=id=>'/bz '+nameOf(id)
const rowPair=(a,b)=>`<div class="pair"><span>${a}</span><b>${b}</b></div>`
const note=(txt,alert=false)=>`<div class="note ${alert?'caution':''}">${ico(alert?'warn':'help',15)}<span>${txt}</span></div>`
const step=(n,title,body)=>`<div class="step"><span class="num">${n}</span><div><h3>${title}</h3>${body}</div></div>`
const action=(id,label,icon='',cls='btn')=>`<button type="button" class="${cls}" data-action="${id}">${icon?ico(icon,16):''}${label}</button>`
function toast(t){
 const box=$('goals').open?$('goalsToast'):$('toast')
 for(const el of [$('toast'),$('goalsToast')])el.classList.remove('show')
 box.textContent=t;box.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>box.classList.remove('show'),2800)
}
function save(){put('cfg',cfg)}
function recalc(){c=rates(cfg,data.mayor);model=compute(data,c,CAT);render()}
const pinnedDeals=new Map(get('pinnedDeals',[])), mutedDeals=new Map(get('mutedDeals',[]))
const routeCache=new WeakMap()
function routeId(x){
 if(!routeCache.has(x)){
   const f=x.formula,steps=f?.steps|| (f?[f]:[])
   routeCache.set(x,JSON.stringify([x.kind,x.dest,x.id,steps.map(r=>[r.id,r.n,Object.entries(r.input||{}).sort()]),[...(f?.binInputs||[])].sort()]))
 }
 return routeCache.get(x)
}
function routeLabel(x){
 return (x.usesBin?'BIN + крафт':x.formula?.steps?'Цепочка':x.formula?'Крафт':'Базар')+' → '+({bz:'Базар',npc:'NPC',ah:'AH'})[x.dest]
}
function dealButtons(x){
 const k=routeId(x),on=pinnedDeals.has(k),hide=mutedDeals.has(k)
 const star=on?'Убрать флип из избранного':'В избранные флипы',label=hide?'Вернуть в сканер':'Скрыть флип'
 return '<div class="dealActions"><button class="fav '+(on?'yes':'')+'" data-pin="'+esc(k)+'" title="'+star+'" aria-label="'+star+'" aria-pressed="'+on+'">'+ico('star',16)+'</button><button class="muteDeal" data-mute="'+esc(k)+'" title="'+label+'" aria-label="'+label+'">'+(hide?'↶':ico('x',14))+'</button></div>'
}
function drawPins(){
 const scan=mode==='scan',rail=$('flipRail'),hidden=$('mutedBtn'),extra=$('missingDeals')
 hidden.hidden=!scan
 hidden.setAttribute('aria-pressed',String(tab==='hidden'))
 hidden.textContent='Скрытые'+(mutedDeals.size?' · '+mutedDeals.size:'')
 rail.hidden=!scan;rail.parentElement.classList.toggle('withPins',scan)
 extra.innerHTML=''
 if(!scan)return
 const current=new Map(model.all.map(x=>[routeId(x),x]))
 const list=[]
 for(const [k,v] of pinnedDeals){
   if(mutedDeals.has(k))continue
   const x=current.get(k),label=esc(nameOf(v.id)),attr=esc(k)
   const allowed=x&&(!cfg.myCrafts||!x.formula||canCraft(x.formula,activeProfile()))&&(!cfg.openCrafts||!x.formula||(x.formula.steps||[x.formula]).every(p=>p.access==='open'))&&meetsThresholds(x)&&(!cfg.hideRisk||!x.reason.length)
   list.push('<div class="pinEntry"><button data-jump="'+attr+'" '+(!x?'disabled':'')+' title="'+label+' · '+esc(v.note)+'"><b>'+label+'</b><small>'+esc(v.label)+'</small>'+(x?'<strong class="green">+'+short(x.gain)+'</strong> · '+pct(x.roi):'Нет расчёта')+(x&&!allowed?'<small>Вне фильтров</small>':'')+'</button><button class="fav yes" data-pin="'+attr+'" title="Убрать из избранного" aria-label="Убрать '+label+'">'+ico('star',15)+'</button></div>')
 }
 const top=rail.scrollTop
 rail.innerHTML='<div class="pinTitle">'+ico('star',15)+' Избранные <span>'+list.length+'</span></div>'+(list.join('')||'<p>Нажмите ☆ у флипа, чтобы сохранить его здесь.</p>')
 rail.scrollTop=top
 if(tab==='hidden')for(const [k,v] of mutedDeals){
   if(!current.has(k)&&norm(nameOf(v.id)+' '+v.id).includes(norm($('search').value)))
     extra.insertAdjacentHTML('beforeend','<div class="spread">'+esc(nameOf(v.id)+' · '+v.label)+' · Нет расчёта <button class="link" data-mute="'+esc(k)+'">Вернуть</button></div>')
 }
}
function manageDeal(d){
 const k=d.pin||d.mute||d.jump,x=model.all.find(r=>routeId(r)===k)
 if(d.jump){
   if(!x)return
   selected=x.key;focusDeal(x);render()
   $('details').scrollTop=0
   if(isMobile())document.body.classList.add('detailOpen')
   return
 }
 const set=d.pin?pinnedDeals:mutedDeals
 if(set.has(k))set.delete(k)
 else if(x)set.set(k,{id:x.id,label:routeLabel(x),note:x.ins.map(i=>nameOf(i.id)).join(', ')})
 if(!put(d.pin?'pinnedDeals':'mutedDeals',[...set]))toast('Не удалось сохранить в браузере')
 else if(d.mute)toast(set.has(k)?'Флип перенесён в «Скрытые»':'Флип возвращён в сканер')
 if(d.mute){selected='';document.body.classList.remove('detailOpen')}
 render()
}

function nav(){
 drawProfile()
 $('nav').innerHTML=Object.entries(sections).map(([k,[n,,g]])=>`<button data-nav="${k}" class="${mode===k?'on':''}" ${mode===k?'aria-current="page"':''}>${ico(g,17)}${n}${k==='fav'&&favs.size?'<b>'+favs.size+'</b>':''}</button>`).join('')
 $('heading').textContent=sections[mode][1]
 $('tabs').innerHTML=mode==='scan'?Object.entries({...kinds,now:['Сразу','bolt']}).map(([k,[n,g]])=>`<button data-tab="${k}" class="${(tab===k&&!(k==='all'&&cfg.mode==='instant'))||(k==='now'&&cfg.mode==='instant')?'on':''}" aria-pressed="${k==='now'?cfg.mode==='instant':tab===k&&!(k==='all'&&cfg.mode==='instant')}">${ico(g,17)}${n}</button>`).join(''):mode==='dark'?'<span class="mut" id="darktime"></span>':`<span class="mut">${mode==='fav'?'Ценовые оповещения работают при открытой странице':'Мгновенные цены за 1 шт. до комиссии'}</span>`
 $('baseBtn').hidden=mode!=='scan'
 $('baseBtn').setAttribute('aria-pressed',String(tab==='base'))
 $('chainBtn').hidden=mode!=='scan'
 $('chainBtn').setAttribute('aria-pressed',String(tab==='chain'))
 $('chainNote').hidden=!['base','chain'].includes(tab)||mode!=='scan'
 $('filterBtn').hidden=mode!=='scan'&&mode!=='dark'
 const relevant=mode==='dark'?['minimum','roi']:filterKeys
 let changed=relevant.filter(k=>!(['chain','base'].includes(tab)&&k==='hideRisk')&&cfg[k]!==defaults[k]&&!(k==='mode'&&cfg.mode==='instant'))
 $('filterN').hidden=!changed.length
 $('filterN').textContent=changed.length
 const chips={mode:optionModes[cfg.mode],minimum:'Прибыль от '+fmt(cfg.minimum),vol:'Объём от '+fmt(cfg.vol),roi:'ROI от '+pct(cfg.roi),hideRisk:'С повышенным риском',openCrafts:'Без требований к крафту'}
 chips.myCrafts='Мои крафты'
 $('chips').innerHTML=mode==='scan'||mode==='dark'?changed.map(k=>`<button class="chip" data-clear="${k}">${chips[k]} ${ico('x',13)}</button>`).join(''):''
}
function meets(k){const s=limits[k],p=data.p[k];return !!(s&&p&&((s.under&&ask(p)&&ask(p)<=s.under)||(s.over&&bid(p)>=s.over)))}
function meetsThresholds(x){return x.gain>=cfg.minimum&&x.roi>=cfg.roi&&x.flow>=cfg.vol}
let focusedDeal=null,restoredView=null,viewReady=false
function focusDeal(x){
 focusedDeal=mode==='scan'&&x?{route:routeId(x),id:x.id,label:routeLabel(x),steps:(x.formula?.steps||(x.formula?[x.formula]:[])).map(p=>({id:p.id,input:p.input}))}:null
}
function saveView(){
 if(!viewReady)return
 const panel=$('details')
 const state={mode,tab,page,sort,desc,selected,focus:focusedDeal,query:$('search').value,min:$('minBought').value,risk:$('chainRisk').checked,
   open:[...panel.querySelectorAll('details')].map(d=>d.open),scroll:panel.scrollTop,y:scrollY,mobile:document.body.classList.contains('detailOpen')}
 try{sessionStorage.setItem('sf3.view',JSON.stringify(state))}catch{}
}
function restoreView(){
 let s
 try{s=JSON.parse(sessionStorage.getItem('sf3.view'))}catch{}
 if(!s||!Object.hasOwn(sections,s.mode))return
 mode=s.mode;tab=s.tab;page=s.page;sort=s.sort;desc=s.desc;selected=s.selected;focusedDeal=s.focus
 $('search').value=s.query;$('minBought').value=s.min;$('chainRisk').checked=s.risk
 restoredView=s
}
function missingPlan(panel){
 const {id,label,steps}=focusedDeal
 panel.innerHTML='<div class="heading spread"><h2>План сделки</h2>'+action('dismiss',ico('x',18),'','icon mobileOnly')+'</div><div class="inside"><h3>'+esc(nameOf(id))+'</h3><small>'+esc(label)+'</small><p class="gold">Сейчас нет актуального расчёта. Проверьте цены и бюджет. Выбор сохранён.</p>'+steps.map(p=>'<h4>'+esc(nameOf(p.id))+' · один крафт</h4>'+Object.entries(p.input).map(([k,n])=>esc(nameOf(k))+' × '+fmt(n)).join('<br>')).join('')+'</div>'
}
window.addEventListener('pagehide',saveView)
function render(){
 nav()
 drawPins()
 let needle=norm($('search').value)
 let base=mode==='scan'?model.all.filter(x=>tab==='hidden'?mutedDeals.has(routeId(x)):!mutedDeals.has(routeId(x))&&
   (tab==='base'?x.usesBin:tab==='chain'?!!x.formula?.steps:tab==='all'?x.kind!=='ah':x.kind===tab)&&
   (!cfg.openCrafts||!x.formula||(x.formula.steps||[x.formula]).every(part=>part.access==='open'))&&
   (!cfg.myCrafts||!x.formula||canCraft(x.formula,activeProfile()))&&
   meetsThresholds(x)&&(!x.reason.length||(['chain','base'].includes(tab)?$('chainRisk').checked:!cfg.hideRisk))
 ):mode==='dark'?model.dark:mode==='fav'?model.prices.filter(x=>favs.has(x.id)):model.prices
 const matches=k=>norm(k).includes(needle)||norm(nameOf(k)).includes(needle)
 filtered=base.filter(x=>!needle||matches(x.id)||x.ins?.some(y=>matches(y.id))||x.formula?.steps?.some(y=>matches(y.id)))
 const combined=mode==='scan'&&sort==='combined'
 $('combined').hidden=mode!=='scan'
 $('combined').setAttribute('aria-pressed',String(combined))
 $('combinedInfo').hidden=!combined
 $('buyRange').textContent=purchasePeriod==='day'?'за день':'за неделю'
 purchaseCandidates=combined?filtered:[]
 const minimumBought=Number($('minBought').value)
 if(combined&&minimumBought>0)filtered=filtered.filter(x=>purchaseCount(x.id)>=minimumBought)
 const compare=(a,b)=>{
   if(sort==='buys')return comparePurchases(a,b,desc)
   let l=sort==='name'?nameOf(a.id):a[sort],r=sort==='name'?nameOf(b.id):b[sort]
   if(l==null||r==null)return (l==null)-(r==null)
   return (desc?-1:1)*(typeof l==='string'?l.localeCompare(r):l-r)
 }
 filtered.sort(combined?combinedRanks(filtered):compare)
 page=Math.max(0,Math.min(page,Math.ceil(filtered.length/per)-1))
 if(!selected||mode!=='scan')focusedDeal=null
 const target=focusedDeal&&model.all.find(x=>routeId(x)===focusedDeal.route)
 if(focusedDeal)selected=target?.key||'pending'
 const kept=filtered.findIndex(x=>x.key===selected)
 if(kept>=0)page=Math.floor(kept/per)
 let arr=filtered.slice(page*per,page*per+per)
 chosen=focusedDeal?target:arr.find(x=>x.key===selected)||arr[0]
 if(!focusedDeal&&document.body.classList.contains('detailOpen')&&selected!==chosen?.key)document.body.classList.remove('detailOpen')
 selected=chosen?.key||(focusedDeal?'pending':'')
 const stat=`<b>${fmt(model.prices.length)}</b> на Bazaar<span class="sep">·</span>`
 $('subtitle').innerHTML=mode==='scan'?stat+`${tab==='hidden'?'Скрытые с расчётом':'Выгодных сделок'} <b>${fmt(filtered.length)}</b>`:mode==='dark'?'Предел ставки по цене перепродажи':mode==='fav'?`В списке <b>${favs.size}</b><span class="sep">·</span>Оповещений <b>${Object.keys(limits).length}</b>`:stat+`Найдено <b>${fmt(filtered.length)}</b>`
 let cols=mode==='scan'?[['name','Предмет'],['kind','Способ',1],['spent','Вложение',1],['gain','Прибыль'],['roi','ROI']]:mode==='dark'?[['name','Предмет'],['start','Старт',1],['ref','Цена рынка',1],['net','Чистыми'],['ceiling','Ставка до']]:[['name','Предмет'],['ask','Купить'],['bid','Продать'],['npc','NPC',1]]
 $('thead').innerHTML='<tr><th>'+(mode==='dark'?'':ico('star',14))+'</th>'+cols.map(([k,n,minor])=>`<th class="${minor?'minor':''}" ${sort===k?'aria-sort="'+(desc?'descending':'ascending')+'"':''}><button class="${sort===k||combined&&k==='gain'?'active':''}" data-sort="${k}">${n} ${sort===k?'<span class="'+(desc?'':'up')+'" style="display:inline-block">'+ico('sort',14)+'</span>':''}</button></th>`).join('')+'<th class="volumeCell" '+(sort==='buys'?'aria-sort="'+(desc?'descending':'ascending')+'"':'')+' title="Куплено штук готового предмета. На Bazaar за день показано среднее за неделю.">' + ('<button data-sort="buys" class="'+(sort==='buys'||combined?'active':'')+'">Куплено'+(sort==='buys'?(desc?' ↓':' ↑'):'')+'</button>') + '</th></tr>'
 $('rows').innerHTML=arr.map((x,i)=>{
   const id=x.id, title=esc(nameOf(id)), risk=x.reason?.length
   let sub=mode==='scan'&&x.usesBin?'BIN → крафт → '+(x.dest==='ah'?'BIN':x.dest==='npc'?'NPC':'Bazaar'):mode==='scan'?(x.formula?.steps?'Шагов '+x.formula.steps.length+' · ':fmt(x.qty)+' шт. · ')+(x.dest==='npc'?'к NPC':x.dest==='ah'?'BIN':x.listed?'оффер':x.ordered?'ордер':'сразу'):mode==='dark'?(x.bz?'Bazaar':x.ref?'Auction House':'Нет цены'):meets(id)?'<span class="green">Цель достигнута</span>':limits[id]?ico('bell',12)+' Цена отслеживается':esc(id)
   const money=(v,cls='',precision=false)=>`<td class="${cls}" title="${fmt(v)}">${v==null?'—':(precision&&v<1e5?fmt(v):short(v))}</td>`
   const result=mode==='scan'?`<td class="minor">${pill(x.kind,x.kind==='ah'?'AH':null)}</td>${money(x.spent,'minor')}<td class="pos strong" title="+${fmt(x.gain)}">+${short(x.gain)}</td><td class="pos">${pct(x.roi)}</td>`:mode==='dark'?money(x.start,'minor')+money(x.ref,'minor')+money(x.net)+money(x.ceiling,x.ceiling>=x.start?'green':'mut'):money(x.ask||null,'',true)+money(x.bid||null,'',true)+money(x.npc||null,'minor',true)
   return `<tr data-row="${i}" tabindex="0" aria-selected="${x.key===selected}" class="${x.key===selected?'chosen':''}"><td>${mode==='scan'?dealButtons(x):mode==='dark'||!data.p[id]?'':favBtn(id)}</td><td><div class="item">${itemIcon(id)}<div class="txt" title="${title} · ${esc(id)}"><span>${risk?'<i class="gold">'+ico('warn',14)+'</i> ':''}${title}</span><small>${sub}</small></div></div></td>${result}<td class="volumeCell">${volumeMark(id)}</td></tr>`
 }).join('')
 $('empty').hidden=!!arr.length
 if(!arr.length)$('empty').innerHTML=combined&&minimumBought>0&&purchaseCandidates.length?'Пока нет сделок с таким числом покупок. Попробуйте снизить минимум.':mode==='scan'&&tab==='hidden'?($('missingDeals').children.length?'':needle?'Нет совпадений':'Скрытых флипов пока нет'):!data.time?'<h2>Загружаю рынок…</h2>':mode==='fav'&&!favs.size?ico('star',28)+'<h2>Список пока пуст</h2>Нажмите звёздочку рядом с предметом на Bazaar.'+action('prices','Открыть все цены'):'<h2>Нет совпадений</h2>'+(needle?'Измените запрос или проверьте английское название.':tab==='flip'&&cfg.mode==='instant'?'Для прямого флипа на Bazaar нужны ордера.':tab==='ah'?'Для BIN нужны данные AH и режим с ожиданием продажи.':'Измените бюджет или параметры поиска.')+action('reset','Сбросить фильтры')
 const total=Math.ceil(filtered.length/per)
 let first=Math.max(0,Math.min(total-5,page-2))
 $('pager').innerHTML=arr.length?`<span>${fmt(page*per+1)}–${fmt(page*per+arr.length)} из ${fmt(filtered.length)}</span><div class="pages"><button data-page="${page-1}" ${page?'':'disabled'} aria-label="Назад">${ico('prev',16)}</button>${Array.from({length:Math.min(total,5)},(_,i)=>`<button data-page="${first+i}" class="${first+i===page?'on':''}">${first+i+1}</button>`).join('')}<button data-page="${page+1}" ${page+1>=total?'disabled':''} aria-label="Далее">${ico('next',16)}</button></div>`:''
 details();status();paintVolumes();saveView()
 if($('goals').open)drawGoals()
}
function identity(x){return `<div class="identity">${itemIcon(x.id)}<div><b>${esc(nameOf(x.id))}</b><small>${mode==='scan'?fmt(x.qty)+' шт. · '+(x.kind==='ah'?'Крафт → AH':x.kind==='npc'?'Базар → NPC':x.kind==='craft'?'Крафт → '+(x.dest==='npc'?'NPC':'Базар'):'Базар → Базар'):esc(x.id)}</small></div>${mode==='scan'?dealButtons(x):!data.p[x.id]||mode==='dark'?'':favBtn(x.id)}</div>`}
function details(){
 const x=chosen, panel=$('details')
 if(!x&&focusedDeal)return missingPlan(panel)
 if(!x){panel.innerHTML='<div class="none">'+ico('scan',30)+'<h2>Нет предмета</h2>Выберите строку, чтобы увидеть расчёт.</div>';return}
 const head=mode==='scan'?'План сделки':mode==='dark'?'Расчёт ставки':'Карточка предмета'
 const expanded=sameKey=>sameKey?[...panel.querySelectorAll('details')].map(z=>z.open):[]
 const opened=expanded(panel.dataset.prev===selected)
 const editing=document.activeElement?.id==='yourBid', pos=editing?document.activeElement.selectionStart:0
 const previous=panel.querySelector('#yourBid')?.value
 const same=panel.dataset.prev===selected
 const scroll=panel.scrollTop
 panel.innerHTML=`<div class="heading spread"><h2>${head}</h2>${mode==='scan'?pill(x.kind,x.kind==='ah'?'AH':null):''}${action('dismiss',ico('x',18),'','icon mobileOnly')}</div><div class="inside">${identity(x)}${mode==='scan'?plan(x):mode==='dark'?darkPanel(x):pricePanel(x)}</div>`
 panel.querySelectorAll('details').forEach((det,i)=>det.open=!!opened[i])
 if($('yourBid')){if(previous&&same)$('yourBid').value=previous;if(editing&&same){$('yourBid').focus({preventScroll:true});$('yourBid').setSelectionRange(pos,pos)}calcBid()}
 if(focusedDeal&&!filtered.includes(x))panel.querySelector('.inside').insertAdjacentHTML('afterbegin','<p class="gold">Выбранный флип сейчас вне фильтров.</p>')
 if(same)panel.scrollTop=scroll
 panel.dataset.prev=selected
}
function plan(x,previewOnly=false){
 const {id,qty,ordered,listed,dest,formula:r,ins,spent,cost,post,claim,gross,gain}=x
 const ah=dest==='ah',npc=dest==='npc', needsWait=ordered||listed||ah
 const sell=npc?'Продать NPC':ah?'Выставить BIN':listed?'Создать Sell Offer':'Продать сразу'
 const firstBz=ins.find(y=>!y.bin)
 const binCost=ins.filter(y=>y.bin).reduce((n,y)=>n+y.n*y.price,0)
 const oneIns=ins.map(y=>{
   if(y.bin)return '<p><span class="gold">AH · BIN</span> '+esc(nameOf(y.id))+' <b>'+fmt(y.n)+' × '+fmt(y.price)+'</b> '+copyBtn(nameOf(y.id),'Скопировать название для AH')+'</p>'
   const n=x.parts?x.parts.need[y.id]:x.t*y.n, price=ordered?y.price:fill(y.p.asks,n)/n
   return `<p>${x.usesBin?'<span class="green">Bazaar</span> ':''}${r?esc(nameOf(y.id))+' ':''}<b>${fmt(n)} × ${fmt(price,3)}</b> ${copyBtn(r?bazCmd(y.id):String(Math.round(price*1000)/1000),r?'Скопировать '+bazCmd(y.id):'Скопировать цену за штуку')}</p>`
 }).join('')
 const markers=['#61d9fa','#ffd277','#d19bff','#78ebae','#ff827d','#e3e9a3','#e5add2','#94a1ff','#f9af75']
 const marker=k=>ins.length<2?'':'<span class="gemMarker" style="color:'+markers[ins.findIndex(x=>x.id===k)]+'">●</span>'
 const accessLabel=r&&!r.steps?craftLabel(r):''
 const recipe=r?.steps?chainPlan(x):r?step(2,'Скрафтить '+fmt(qty)+' шт.',`<p>${fmt(x.t)} раз × ${fmt(r.n)} шт.</p><small>${accessLabel}</small>
 <details><summary>Показать рецепт на 1 крафт</summary><div class="matrix">${r.grid.map(z=>z?`<div title="${esc(nameOf(z[0]))} × ${z[1]}">${marker(z[0])}${itemIcon(z[0])}<b>${z[1]}</b></div>`:'<div></div>').join('')}</div><small>${ins.map(y=>marker(y.id)+esc(nameOf(y.id))+' × '+y.n).join('<br>')}</small></details>`):''
 const unit=gross/qty,breakeven=cost/(1-c.rate)/qty
 const unwind=listed?fill(data.p[id].bids,qty):null
 const flowStats=listed||ordered?rowPair('Объём за 7 дн.¹',fmt(x.flow)+' шт.')+'<small>¹ По наименее активной стороне сделки</small>':''
 const exit=listed?rowPair('Если продать сразу',unwind===null?'Нет объёма':plus(unwind*(1-c.rate)-spent)):''
 return `<div class="total"><small>Чистая прибыль за партию</small><div class="spread"><strong>+${fmt(gain)}</strong><b>${pct(x.roi)}</b></div></div>
 <div class="steps">${step(1,x.usesBin?(ordered?'Купить по BIN и выставить Buy Order':'Купить ингредиенты'):ordered?'Создать Buy Order':r?'Купить ингредиенты сразу':'Купить сразу',oneIns+(x.usesBin?'<small>Сверьте минимальный BIN, количество и свойства основы перед покупкой. Ставки не учитываются.</small>':'')+'<small>'+(!firstBz?'':ordered?'Цена за штуку выше лучшего ордера на 0,1':'Средняя цена с учётом объёма')+'</small>')}${recipe}${step(r?.steps?r.steps.length+2:r?3:2,sell,`<p><b>${fmt(qty)} × ${fmt(unit,3)}</b> ${npc?'':copyBtn(ah?nameOf(id):String(Math.round(unit*1000)/1000),ah?'Скопировать название':'Скопировать цену за штуку')}</p><small>${listed?'На 0,1 ниже текущего предложения':npc?'По фиксированной цене торговца':ah?'Ниже минимального BIN на '+pct(c.margin):'Средняя цена по ордерам на покупку'}</small>`)}</div>
 <div class="breakdown">${(x.usesBin?rowPair('Основа · BIN',fmt(binCost))+(firstBz?rowPair('Материалы · Bazaar',fmt(cost-binCost)):''):rowPair('Покупка',fmt(cost)))}${post?rowPair('Публикация BIN','−'+fmt(post)):''}${rowPair('Выручка',fmt(gross))}${rowPair(npc?'Комиссия NPC':ah?'Сбор при получении':'Налог '+pct(c.rate*100),claim?'−'+fmt(claim):'0')}${dest==='bz'?rowPair('Без убытка за 1 шт.',fmt(Math.ceil(breakeven*10)/10)):''}</div>
 ${exit||flowStats?'<details class="metrics"><summary>Оборот и риски</summary>'+exit+flowStats+'</details>':''}${previewOnly?'':'<div class="footActions"><button class="btn primary" data-copy="'+esc(firstBz?bazCmd(firstBz.id):nameOf(ins[0].id))+'">'+ico('copy',16)+(firstBz?' Копировать /bz':' Название для AH')+'</button>'+action('size','Размер партии','','btn')+'</div>'}
 ${x.reason.map(z=>note(z,true)).join('')}${note(ah?'BIN — цена предложения. Сверьте продажи, улучшения и срок размещения на AH.':needsWait?'Исполнение ордеров может занять время. Проверьте цены перед сделкой.':'Цены могут измениться до покупки. Сверьте итог в окне подтверждения.')}
 ${npc?note('Учитывается остаток лимита NPC из настроек.'):''}`
}


function chainPlan(x){
 return x.formula.steps.map((part,i)=>{
   const runs=x.parts.runs[i]
   const items=Object.entries(part.input).map(([k,n])=>esc(nameOf(k))+' × '+fmt(n*runs)).join('<br>')
   const grid=part.grid.map(cell=>cell?'<div title="'+esc(nameOf(cell[0]))+' × '+cell[1]+'">'+itemIcon(cell[0])+'<b>'+cell[1]+'</b></div>':'<div></div>').join('')
   return step(i+2,'Скрафтить '+esc(nameOf(part.id))+' × '+fmt(runs*part.n),
    '<p>'+items+'</p><small>'+craftLabel(part)+'</small><details><summary>Рецепт на 1 крафт · '+fmt(runs)+' раз</summary><div class="matrix">'+grid+'</div><small>Выход за раз · '+part.n+' шт.</small></details>')
 }).join('')
}

