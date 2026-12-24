const skills=require('./skills.json').skills
const collections=require('./collections.json').collections
const {slayer_xp,HOTM}=require('./leveling.json')
const bySkill={}
for(const k of ['FISHING','ENCHANTING'])bySkill[k]=skills[k].levels.map(x=>x.totalExpRequired)
module.exports={
  collections:Object.fromEntries(Object.values(collections).flatMap(g=>Object.entries(g.items).map(([k,x])=>[k,{name:x.name,tiers:x.tiers.map(v=>v.amountRequired)}]))),
  slayers:slayer_xp,skills:bySkill,hotm:HOTM.map((_,i)=>HOTM.slice(0,i+1).reduce((sum,n)=>sum+n,0))
}
