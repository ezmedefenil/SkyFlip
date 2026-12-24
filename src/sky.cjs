// Original pixel landscape, 3px grid. All scenery is embedded.
let seed=42,rand=()=>((seed=seed*16807%2147483647)/2147483647)
let a='<svg viewBox="0 0 380 60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#192745"/><stop offset=".54" stop-color="#344785"/><stop offset="1" stop-color="#9676ac"/></linearGradient><linearGradient id="edge"><stop stop-color="#151d2e"/><stop offset=".31" stop-color="#151d2e" stop-opacity=".94"/><stop offset=".52" stop-color="#151d2e" stop-opacity=".08"/><stop offset=".73" stop-color="#151d2e" stop-opacity=".05"/><stop offset=".9" stop-color="#151d2e" stop-opacity=".91"/><stop offset="1" stop-color="#151d2e"/></linearGradient></defs>'
const rect=(x,y,w,h,col,o=1)=>{a+='<path opacity="'+o+'" fill="'+col+'" d="M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z"/>'}
rect(0,0,380,60,'url(#sky)')
for(let i=0;i<75;i++){
 let x=135+Math.floor(rand()*180),y=Math.floor(rand()*35);rect(x,y,.55,.55,'#c7dcff',.38+rand()*.6)
}
for(let [x,y] of [[219,12],[250,7],[187,23],[278,21],[166,14],[212,32],[254,25]]){
 rect(x-1,y,3,1,'#dff9ff',.8);rect(x,y-1,1,3,'#dff9ff',.9)
}
for(let [x,y,n] of [[183,11,3],[140,30,5],[233,19,2],[267,30,5],[172,44,4],[200,51,7],[243,43,6],[285,14,4],[158,22,2],[289,54,4],[202,26,2]]){
 rect(x,y,n*9,1,'#97adff',.23);rect(x+n*2,y-2,n*5,2,'#c6d5ff',.22);rect(x+n*3,y-4,n*2,2,'#ccceff',.27);rect(x+n*9+2,y,4,1,'#ccceff',.28)
}
function island(x,y,w,distant){
 a+='<g transform="translate('+x+' '+y+')" opacity="'+(distant?.49:1)+'">'
 for(let i=0;i<w;i+=2){
  const h=Math.max(2,Math.round((1-Math.abs(i/w-.5)*1.85)*w*.51+rand()*4))
  rect(i,0,2,h,i<w*.53?'#58436c':'#352e59');rect(i,0,2,Math.floor(h*rand()),i<w*.53?'#92617e':'#493660')
  rect(i,0,2,2+Math.floor(rand()*3),'#206158');rect(i,-1,2,1+Math.floor(rand()*2),'#48c497')
  if(rand()<.32)rect(i,-2,1,1,'#7edb93')
  if(rand()<.17)rect(i,h+2,1,1,'#473669')
 }
 rect(0,-1,w,1,'#90eead')
 a+='</g>'
}
function tree(x,y,h){
 rect(x,y-h,2,h,'#483957')
 for(let i=0;i<3;i++){
   let w=h-i*2,top=y-h-i*3
   rect(x-Math.floor(w/2)+1,top,w,4,'#125765')
   rect(x-Math.floor(w/2),top-1,w-1,3,'#238b7c')
   rect(x-Math.floor(w/2)+1,top-2,w-2,2,'#42c797')
 }
 rect(x,y-h-9,2,2,'#7ee7aa')
}
island(156,34,14,true);island(272,25,18,true);island(210,44,10,true);island(184,29,20,false);tree(193,29,6)
island(250,48,18,false);tree(261,48,6)
island(220,33,34,false)
for(let i=0;i<3;i++)rect(225+i*2,32,2,34,['#79f7eb','#52cde0','#3587bf'][i],.82)
tree(247,32,9);tree(243,32,6)
rect(231,23,10,9,'#f7c083');rect(238,23,4,9,'#b7686d');rect(233,27,3,5,'#653e51');rect(239,26,2,2,'#ffe786')
rect(239,16,2,6,'#8b526c');rect(239,15,3,1,'#ffb28d')
for(let j=0;j<6;j++){rect(229+j,23-j,15-j*2,1,'#9c445c');rect(229+j,22-j,8-j,1,'#fc8d6d');rect(236+j,18+j,2,1,'#ca5862')}
rect(234,22,2,2,'#fff19e');rect(236,10,2,7,'#45416a');rect(238,10,5,2,'#69f5b7');rect(241,12,3,1,'#4dd7b3')
rect(0,0,380,60,'url(#edge)')
module.exports=a+'</svg>'

