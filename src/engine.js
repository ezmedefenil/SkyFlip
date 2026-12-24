'use strict';
const defaults={budget:10000000,limit:2240,share:1,tax:1.25,derpy:'auto',npcCap:10000000,ahFee:1200,margin:5,minimum:0,roi:0,vol:0,mode:'mixed',hideRisk:true,openCrafts:false,myCrafts:false,auto:true}
function book(arr,asc){
  return (arr||[]).filter(l=>l.pricePerUnit>0&&Number.isFinite(l.pricePerUnit)&&Number.isSafeInteger(l.amount)&&l.amount>0)
    .map(l=>[l.pricePerUnit,l.amount]).sort((a,b)=>asc?a[0]-b[0]:b[0]-a[0])
}
function compact(raw){
  if(!raw.success||!raw.products||!Number.isFinite(raw.lastUpdated))throw Error('API Bazaar')
  const p={}
  for(const [key,v] of Object.entries(raw.products)){
    if(!/^[A-Z0-9_:.;-]+$/i.test(key))continue
    const q=v.quick_status||{}
    // Hypixel names the sides after the taker's action. buy_summary = instant buy.
    p[key]={asks:book(v.buy_summary,true),bids:book(v.sell_summary,false),
      buys:+q.buyMovingWeek||0,sells:+q.sellMovingWeek||0,meanA:+q.buyPrice||0,meanB:+q.sellPrice||0}
  }
  return {p,time:raw.lastUpdated}
}
const ask=p=>p?.asks[0]?.[0]||0, bid=p=>p?.bids[0]?.[0]||0
const round1=x=>Math.round(x*10)/10
const orderPrice=p=>bid(p)>0?round1(bid(p)+.1):0
const offerPrice=p=>ask(p)>0?round1(ask(p)-.1):0
function fill(rows,qty){
  let sum=0
  for(const [price,n] of rows){
    const take=Math.min(n,qty)
    sum+=take*price
    qty-=take
    if(qty<=0)return sum
  }
  return null
}
function ahTaxes(gross,c){
  const post=Math.ceil(gross*(gross>=1e8?.025:gross>=1e7?.02:.01))+c.ahFee
  const claim=Math.ceil(Math.max(0,Math.min(gross-1e6,gross*.01*c.mult)))
  return {post,claim}
}
function rates(cfg,mayor){
  const mult=(cfg.derpy==='yes'||(cfg.derpy==='auto'&&mayor==='Derpy'))?4:1
  return {...cfg,mult,rate:cfg.tax*.01*mult}
}
function darkSale(id,market,c){
  const p=market.p[id], bz=!!p
  const ref=bz?bid(p):Number(market.bin[id])||0
  if(!ref)return {id,bz}
  const gross=bz?ref:Math.floor(ref*(1-c.margin/100))
  const tax=bz?{post:0,claim:gross*c.rate}:ahTaxes(gross,c)
  const net=gross-tax.post-tax.claim
  const ceiling=Math.max(0,Math.floor(Math.min(net-c.minimum,(net-tax.post*c.roi/100)/(1+c.roi/100),c.budget-tax.post)))
  return {id,bz,ref,gross,net,ceiling,...tax}
}
function materials(r,t,fractional=false){
 const need={[r.id]:t*r.n},runs=[]
 for(let i=r.steps.length-1;i>=0;i--){
   const part=r.steps[i],n=fractional?need[part.id]/part.n:Math.ceil(need[part.id]/part.n)
   delete need[part.id];runs[i]=n
   for(const [k,qty] of Object.entries(part.input))need[k]=(need[k]||0)+qty*n
 }
 return {need,runs}
}
function compute(market,c,cat){
  const {p,bin}=market, all=[], prices=[], dark=[],keys=Object.keys(p)
  const npc=k=>cat.meta[k]?.[1]||0
  const onlyNow=c.mode==='instant', makeOrder=['orders','bid'].includes(c.mode), makeOffer=['orders','offer'].includes(c.mode)
  function evaluate(id,kind,formula,dest,ordered,listed,idx){
    const out=formula?.n||1, product=p[id]
    if(dest==='ah'&&(!bin[id]||onlyNow))return
    const trading=dest==='bz', viaAH=dest==='ah', viaNPC=dest==='npc'
    const ref=trading?(listed?offerPrice(product):bid(product)):viaNPC?npc(id):Math.floor(+bin[id]*(1-c.margin/100))
    if(!Number.isFinite(ref)||ref<=0)return
    if(listed&&(ref<=bid(product)||!product.buys))return
    const chain=formula?.steps,rounded=chain?.slice(0,-1).some(r=>r.n>1)
    const usesBin=!!formula?.binInputs?.length
    const ins=Object.entries(chain?materials(formula,1).need:formula?.input||{[id]:1}).map(([k,n])=>formula?.binInputs?.includes(k)?{id:k,n,bin:true,price:bin[k]}:{id:k,n,p:p[k],price:ordered?orderPrice(p[k]):ask(p[k])})
    if(ins.some(x=>x.bin?(!Number.isFinite(x.price)||x.price<=0):!x.price||!x.p||(ordered&&(!x.p.sells||(ask(x.p)&&x.price>=ask(x.p))))))return
    const reason=new Set()
    let max=Math.floor(c.limit/out)
    let flow=trading?Math.floor((listed?product.buys:product.sells)/out):Infinity
    const quota=(week,n)=>Math.max(1,Math.floor(week/7*(c.share/100)/n))
    if(usesBin&&!ins.some(x=>!x.bin))ordered=false
    if(viaAH||usesBin)max=Math.min(max,1)
    if(viaNPC)max=Math.min(max,Math.floor(c.npcCap/ref/out))
    if(listed){
      max=Math.min(max,quota(product.buys,out),Math.floor(1e9/ref/out),cat.meta[id]?.[3]?Math.floor(256/out):71680)
      if(product.buys<70*out)reason.add('Мало мгновенных покупок')
      if(product.meanA&&Math.abs(ask(product)/product.meanA-1)>.25)reason.add('Цена продажи отклоняется от средней по верхним 2% заявок')
    }
    for(const x of ins){
      if(x.bin){
        x.cap=x.n
        if(x.n>1)reason.add('Нужно несколько экземпляров. Проверьте наличие по минимальному BIN')
        continue
      }
      const w=ordered?x.p.sells:x.p.buys
      flow=Math.min(flow,Math.floor(w/x.n))
      x.cap=71680
      if(ordered){
        x.cap=Math.min(quota(w,x.n)*x.n,cat.meta[x.id]?.[3]?256:71680)
        if(rounded)x.cap=Math.min(Math.max(x.n,Math.floor(w/7*c.share/100)),cat.meta[x.id]?.[3]?256:71680)
        if(w<70*x.n)reason.add('Мало мгновенных продаж в ордера')
        if(x.p.meanB&&Math.abs(bid(x.p)/x.p.meanB-1)>.25)reason.add('Цена покупки отклоняется от средней по верхним 2% заявок')
      }
    }
    if(max<1)return
    if(!rounded)for(const x of ins)max=Math.min(max,Math.floor(x.cap/x.n))
    if(max<1)return
    if(rounded&&max>1){
      const ideal=materials(formula,1,true).need
      const floorCost=ins.reduce((v,x)=>v+ideal[x.id]*x.price,0)
      if(floorCost>=ref*out*(trading?1-c.rate:1)+1e-7)return
      if(floorCost>0)max=Math.min(max,Math.floor((c.budget+1e-6)/floorCost))
    }
    const batch=t=>{
      const parts=chain?materials(formula,t):null
      let cost=0
      for(const x of ins){
        const amount=parts?parts.need[x.id]:x.n*t
        if(amount>x.cap)return null
        const z=x.bin||ordered?x.price*amount:fill(x.p.asks,amount)
        if(z==null)return null
        cost+=z
      }
      const qty=out*t
      const gross=trading&&!listed?fill(product.bids,qty):ref*qty
      if(gross==null)return null
      const {post,claim}=viaAH?ahTaxes(gross,c):{post:0,claim:trading?gross*c.rate:0}
      const spent=cost+post, gain=gross-spent-claim
      if(spent>c.budget+.000001)return null
      return {parts,cost,spent,gross,claim,post,gain,qty,t,roi:gain/spent*100}
    }
    // Increasing asks and decreasing bids give nonincreasing marginal profit.
    let best=batch(1)
    if(!best)return
    if(rounded)for(let i=2;i<=max;i++){const next=batch(i);if(!next)break;if(next.gain>best.gain)best=next}
    if(best.gain<=.000001)return
    let hi=rounded?best.t:max
    while(best.t<hi){
      const mid=Math.floor((best.t+hi+1)/2)
      const cur=batch(mid)
      if(cur&&cur.gain>(mid===best.t+1?best:batch(mid-1)).gain+.000001)best=cur
      else hi=mid-1
    }
    if((listed||ordered)&&best.roi>80)reason.add('Разница цен больше 80%. Проверьте спрос и очередь')
    if(viaAH&&best.roi>150)reason.add('Высокая наценка BIN. Проверьте реальные продажи')
    all.push({key:kind+'-'+dest+'-'+id+'-'+idx,id,kind,dest,formula,ins,ordered,listed,usesBin,flow:Number.isFinite(flow)?flow*out:0,reason:[...reason],...best})
  }
  for(const id of keys){
    const q=p[id],a=ask(q),b=bid(q)
    prices.push({id,key:id,ask:a,bid:b,npc:npc(id),flow:q.buys+q.sells,buys:q.buys,sells:q.sells,spread:a&&b?a-b:null})
    if(!onlyNow&&a&&b&&offerPrice(q)>orderPrice(q))evaluate(id,'flip',null,'bz',true,true,0)
    if(npc(id))evaluate(id,'npc',null,'npc',makeOrder,false,0)
  }
  cat.recipes.forEach((r,i)=>{
    if(p[r.id])evaluate(r.id,'craft',r,'bz',makeOrder,makeOffer,i)
    else if(bin[r.id])evaluate(r.id,'ah',r,'ah',makeOrder,false,i)
    if(npc(r.id))evaluate(r.id,'craft',r,'npc',makeOrder,false,i)
  })
  for(const d of cat.dark)dark.push({...d,key:d.id,...darkSale(d.id,market,c)})
  return {all,prices,dark}
}
if(typeof module!=='undefined')module.exports={materials,compact,compute,defaults,fill,rates,ahTaxes,ask,bid,darkSale}

