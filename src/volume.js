let purchaseCandidates=[]
function combinedRanks(rows){
 const known=rows.filter(x=>purchaseCount(x.id)>0)
 const scores=new Map()
 for(const value of [x=>x.gain,x=>purchaseCount(x.id)]){
   known.sort((a,b)=>value(b)-value(a))
   let place=0
   known.forEach((x,i)=>{
     if(i&&value(x)!==value(known[i-1]))place=i
     scores.set(x,(scores.get(x)||0)+place)
   })
 }
 return (a,b)=>{
   const left=scores.get(a)??Infinity,right=scores.get(b)??Infinity
   return left-right||b.gain-a.gain||comparePurchases(a,b,true)
 }
}
let purchasePeriod=get('purchasePeriod','day')==='week'?'week':'day'
const auctionVolumes=new Map(),volumeRequests=new Set()
let volumeBusy=0,volumePause=0
function periodControl(){
 return '<div class="periodControls" role="group" aria-label="Период покупок"><span>Куплено</span>'+['day','week'].map(k=>'<button type="button" data-period="'+k+'" aria-pressed="'+(purchasePeriod===k)+'">'+(k==='day'?'День':'Неделя')+'</button>').join('')+'</div>'
}
function showPeriod(){
 for(const el of document.querySelectorAll('[data-period]'))el.setAttribute('aria-pressed',String(el.dataset.period===purchasePeriod))
 $('periodInfo').textContent=purchasePeriod==='day'?'≈ среднее за сутки на Bazaar · AH за 24 ч':'За 7 дней · только покупки'
}
let goalVolumeIds=[],volumeTimer
function purchaseCount(id){
 return data.p[id]?data.p[id].buys/(purchasePeriod==='day'?7:1):auctionVolumes.get(purchasePeriod+'/'+id)?.value
}
function comparePurchases(a,b,descending){
 const l=purchaseCount(a.id),r=purchaseCount(b.id)
 if(l==null||r==null)return (l==null)-(r==null)
 return descending?r-l:l-r
}
function refreshPurchaseOrder(reset=false){
 volumeTimer=null
 if(sort==='buys'||sort==='combined'){
   if(reset)page=0
   if(!focusedDeal&&(reset||!document.body.classList.contains('detailOpen')))selected=''
   render()
 }
 if($('goals').open&&$('goalsSort').value==='buys')drawGoals(reset)
 paintVolumes()
}
function volumeText(id){
 const day=purchasePeriod==='day',bz=data.p[id],key=purchasePeriod+'/'+id
 const a=auctionVolumes.get(key)
 const n=purchaseCount(id)
 if(n==null)return [a?'—':'…',a?'Нет данных о покупках на AH':'Загружаю историю AH']
 const prefix=bz&&day?'≈':''
 const full=prefix+fmt(n,2)
 const title=(bz?'Bazaar · мгновенные покупки':'AH · Coflnet')+' · '+(day?(bz?'среднее за сутки':'24 ч'):'7 дней')+' · '+full+' шт.'
 return [prefix+(n>0&&n<1?fmt(n,2):n>=10000?short(n):fmt(n,0)),title]
}
function volumeMark(id){
 const [value,title]=volumeText(id)
 return '<span class="volumeMark" data-volume="'+esc(id)+'" title="'+esc(title)+'">'+value+'</span>'
}
function paintVolumes(){
 const waiting=new Set()
 for(const el of document.querySelectorAll('#rows [data-volume],#goals[open] [data-volume]')){
   const id=el.dataset.volume,key=purchasePeriod+'/'+id
   const [text,title]=volumeText(id)
   el.textContent=text;el.title=title
   if(!data.p[id]&&!volumeRequests.has(key)&&!(auctionVolumes.get(key)?.expires>Date.now()))waiting.add(id)
 }
 const queue=id=>{
   const key=purchasePeriod+'/'+id
   if(!data.p[id]&&!volumeRequests.has(key)&&!(auctionVolumes.get(key)?.expires>Date.now()))waiting.add(id)
 }
 if($('goals').open&&$('goalsSort').value==='buys')goalVolumeIds.forEach(queue)
 if(sort==='combined')purchaseCandidates.forEach(x=>queue(x.id))
 else if(sort==='buys')filtered.forEach(x=>queue(x.id))
 showPeriod()
 if(waiting.size||volumeBusy)$('periodInfo').textContent+=volumePause>Date.now()?' · AH на паузе':' · Загрузка AH…'
 if(volumePause>Date.now())return
 for(const id of waiting){
   if(volumeBusy>=2)break
   loadVolume(id,purchasePeriod)
 }
}
async function loadVolume(id,period){
 const key=period+'/'+id
 volumeRequests.add(key);volumeBusy++
 let value=null
 try{
   const res=await fetch('https://sky.coflnet.com/api/item/price/'+encodeURIComponent(id)+'/history/'+period,{credentials:'omit',signal:AbortSignal.timeout(9500)})
   if(res.status===429){
     volumePause=Date.now()+Math.max(60,Number(res.headers.get('Retry-After'))||60)*1000
     setTimeout(paintVolumes,volumePause-Date.now()+100)
   }
   if(!res.ok)throw Error()
   const history=await res.json()
   if(!Array.isArray(history)||!history.length)throw Error()
   const now=Date.parse(res.headers.get('Date'))||Date.now()
   const hours=period==='day'?24:168
   const start=Math.floor(now/3600000)*3600000-(hours-1)*3600000
   const buckets=new Map()
   for(const v of history){
     const t=Date.parse(v.time+(/Z$|[+-]\d\d:\d\d$/.test(v.time)?'':'Z'))
     if(t>=start&&t<=now&&Number.isFinite(v.volume)&&v.volume>=0)buckets.set(t,v.volume)
   }
   if(buckets.size)value=[...buckets.values()].reduce((a,b)=>a+b,0)
 }catch{}
 if(period===purchasePeriod&&!volumeTimer&&(sort==='combined'||sort==='buys'||$('goals').open&&$('goalsSort').value==='buys'))
   volumeTimer=setTimeout(refreshPurchaseOrder,1200)
 auctionVolumes.set(key,{value,expires:Date.now()+(value===null?120000:900000)})
 setTimeout(()=>{volumeRequests.delete(key);volumeBusy--;paintVolumes()},250)
}
function initVolumes(){
 $('periodBar').insertAdjacentHTML('beforeend',periodControl())
 $('goalsTabs').insertAdjacentHTML('afterend',periodControl())
 document.addEventListener('click',e=>{
   const period=e.target.closest('[data-period]')?.dataset.period
   if(!period)return
   purchasePeriod=period;put('purchasePeriod',period);clearTimeout(volumeTimer);refreshPurchaseOrder(true)
 })
 showPeriod()
}
