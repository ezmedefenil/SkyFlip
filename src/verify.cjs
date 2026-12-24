const {compact,compute,defaults,rates,ahTaxes,fill,ask,bid,darkSale}=require('./engine.js'),assert=require('assert/strict')
const cat=require('./catalog.json')
const data={...compact(require('./bz.json')),bin:require('./altb.json')}
const near=(a,b)=>assert.ok(Math.abs(a-b)<0.00001,a+' vs '+b)
assert.equal(fill([[5,2],[10,4]],4),30)
assert.equal(fill([[5,2],[10,4]],7),null)
const simple=(asks,bids)=>({asks,bids,sells:1e9,buys:1e9})
const rec={id:'OUT',input:{IN:2,ADD:1},n:3}
const fixture={p:{IN:simple([[2,4],[5,4]],[[1,20]]),ADD:simple([[1,2],[4,5]],[]),OUT:simple([[12,30]],[[5,6],[1,50]])},bin:{}}
const tiny={recipes:[rec],meta:{IN:['Input',3]},dark:[]}
const run=(budget,limit=100,npcCap=999)=>compute(fixture,rates({...defaults,budget,limit,npcCap}),tiny).all
const craft=run(500).find(x=>x.kind==='craft')
assert.equal(craft.t,2)
near(craft.gain,30*.9875-10)
assert.equal(run(9).find(x=>x.kind==='craft').qty,3)
assert.equal(run(500,2).filter(x=>x.kind==='craft').length,0)
assert.equal(run(500).find(x=>x.kind==='npc').qty,4)
assert.equal(run(500,100,10).find(x=>x.kind==='npc').qty,3)
assert.equal(run(1).length,0)
const flip=run(50).find(x=>x.id==='OUT'&&x.kind==='flip')
near(flip.cost,5.1*9);near(flip.gain,11.9*9*.9875-5.1*9)
near(ahTaxes(1000500,rates(defaults)).claim,500)
near(ahTaxes(2000000,rates(defaults,'Derpy')).claim,80000)
near(ahTaxes(150000000,rates(defaults)).post,3751200)
const c=rates({...defaults,roi:15,budget:1e9})
const da=darkSale('ENDER_ARTIFACT',data,c)
assert.ok((da.net-da.ceiling)/(da.ceiling+da.post)>=.15)
assert.ok((da.net-da.ceiling-1)/(da.ceiling+da.post+1)<.15)
let total=0
for(const mode of ['mixed','instant','orders','bid','offer'])for(const budget of [1e5,1e7,1e9]){
 const c=rates({...defaults,budget,mode},budget===1e9?'Derpy':'Paul')
 const {prices,all,dark}=compute(data,c,cat)
 assert.equal(prices.length,Object.keys(require('./bz.json').products).length)
 assert.equal(new Set(all.map(x=>x.key)).size,all.length)
 for(const x of all){
  total++
  assert.ok(x.spent<=budget+1e-6&&x.qty<=c.limit&&x.qty>0&&x.gain>0)
  assert.ok(x.roi>0&&Number.isFinite(x.roi))
  near(x.gross-x.post-x.cost-x.claim,x.gain)
  if(x.dest==='npc'){near(x.claim,0);assert.ok(x.gross<=c.npcCap+.001)}
  if(x.dest==='bz')near(x.claim,x.gross*c.rate)
  if(x.formula)assert.equal(x.qty,x.t*x.formula.n)
  if(mode==='instant')assert.ok(!x.ordered&&!x.listed&&x.kind!=='ah')
 }
 for(const d of dark)if(d.ceiling)assert.ok(d.ceiling<=d.net&&d.ceiling+d.post<=budget)
}
console.log('PASS · simulation and fee checks +',total,'computed deals, 15 mode/budget combinations.')

const binRecipe={id:'UPGRADE',n:1,input:{BASE:1,IN:2},binInputs:['BASE']}
const viaBin=(base=1000,budget=100000,mode='mixed')=>compute({...fixture,bin:{BASE:base,UPGRADE:30000}},rates({...defaults,budget,mode}),{meta:{},recipes:[binRecipe],dark:[]}).all.find(x=>x.id==='UPGRADE')
assert.equal(viaBin().cost,1004)
assert.equal(viaBin().gross,28500)
assert.equal(viaBin().gain,28500-1004-285-1200)
assert.equal(viaBin().t,1)
assert.equal(viaBin(0),undefined)
assert.equal(viaBin(-5),undefined)
assert.equal(viaBin(NaN),undefined)
assert.equal(viaBin(1000,2488),undefined)
assert.equal(viaBin(1000,100000,'instant'),undefined)
console.log('PASS · BIN purchase, sale margin, fees, missing and invalid prices')
