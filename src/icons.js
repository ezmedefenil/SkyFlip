const icons={
 climb:'m4 12 8-7 8 7M4 19l8-7 8 7',
 lock:'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm1 0V7a5 5 0 0 1 10 0v3m-5 5v2',
 scan:'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4m2-4h3l2-4 3 8 2-4h2',
 chart:'M3 3v18h18M7 15l4-5 4 2 6-7',
 star:'m12 2.5 3 6.2 6.8 1-4.9 4.8 1.1 6.8-6-3.2-6 3.2 1.1-6.8-4.9-4.8 6.8-1Z',
 hammer:'m10 5 4-4 8 8-4 4zM14 10 4 20a1.5 1.5 0 0 1-2-2L12 8m0 13h10',
 refresh:'M20 11a8 8 0 0 0-14-4L3 10m0-6v6h6m-6 4a8 8 0 0 0 14 4l4-4m0 6v-6h-6',
 gear:'M10 2h4l.7 2.7 2.3 1.4 2.7-.7 2 3.4-2 2v2.6l2 1.9-2 3.4-2.7-.7-2.3 1.3L14 22h-4l-.7-2.7L7 18l-2.7.7-2-3.4 2-1.9v-2.6l-2-2 2-3.4 2.7.7 2.3-1.4zM15.4 12a3.4 3.4 0 1 0-6.8 0 3.4 3.4 0 1 0 6.8 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3h.01',
 search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
 filter:'M3 6h5m5 0h8M3 18h9m5 0h4M10.5 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5m4 12a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5',
 down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',prev:'m15 6-6 6 6 6',x:'m6 6 12 12M6 18 18 6',
 sort:'M12 3v18m-6-6 6 6 6-6',flip:'M3 8h17l-4-4M21 16H4l4 4',
 craft:'M3 7 12 2l9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5V15',
 npc:'M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 warn:'M12 3 1.5 21h21zM12 10v4m0 3h.01',
 list:'M9 5h12M3 5h1M9 12h12M3 12h1M9 19h12M3 19h1',
 bolt:'M13 2 4 14h7l-1 8 10-12h-8Z',
 bell:'M4 17h16l-2-3V9a6 6 0 1 0-12 0v5l-2 3M10 20a2 2 0 0 0 4 0',
 check:'m5 12 4 4L19 6'
}
function ico(name,size=18){return '<svg class="ic" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+(icons[name]||icons.craft)+'"/></svg>'}
// Original 14-pixel glyphs. The item palette comes from the material or commodity.
const glyphs={
 gem:['....222222','...24444332','..2443333332','.243332222321','24333221122321','23333222112221','.232322211121','..2322211112','...23221112','....222112','.....2212','......21'],
 crystal:['.......23','......2431','.....24432','....2433321','....2433321','...24333321','...24333221','..243333221','..233332211','..23332211','..2332211','..23211','..211','.11'],
 book:['........22','......22442','....22333442','..22333333442','.233333333322','1233334432211','1123443221441','1412322144431','144121444331','14441443311','.14413311','..13111','...11'],
 orb:['....222222','..2233333322','.233444433321','.234432223321','23343211123321','23332113322321','23322134422121','23222133321121','22211122211121','.221111111121','.222211112211','..1222222211','....111111'],
 ingot:['.......2222','.....2233342','...2233333342','.223333333332','2444333333221','2344433322111','2333332211121','122222111221','.111111221','..111221','...111'],
 dust:['........3','...2...342','......2321..2','....2..21','..2332...21','...21..23321','.....2343332','...2344332332','..233333233321','.2322332233221','12332223222211','.122222221111','...1111111'],
 cube:['......43','....443333','..4433333333','44333333333322','23433333332221','23243333222221','22324422221221','23233321222211','22323321221221','23232321222211','..2233212211','....222111','......11'],
 leaf:['..........33','.......33332','.....3334332','....34343321','...343433321','..233433321','..233322221','.233321211','.2322111','.2211','21'],
 blade:['...........44','..........443','.........4432','........4432','.......4432','..2...4432','..32.4432','...32432','....322','...21232','..21..232','.21....21','21']
}
const artCache=new Map()
function itemIcon(id){
 if(artCache.has(id))return artCache.get(id)
 const k=id+' '+(CAT.meta[id]?.[2]||'')
 const match=r=>r.test(k)
 const kind=match(/ENCHANTMENT|BOOK|SCROLL/)?'book':match(/SHARD|FRAGMENT|CRYSTAL/)?'crystal':match(/GEM|DIAMOND|EMERALD|RUBY|JADE/)?'gem':match(/POWDER|DUST|SUGAR|SEED|BAIT|BLAZE/)?'dust':match(/SWORD|DAGGER|BLADE/)?'blade':match(/INGOT|BRICK|FLESH|FISH/)?'ingot':match(/WOOD|BLOCK|STONE|LOG|SAND|DIRT|ICE|ORE|CHEST|CLAY/)?'cube':match(/CARROT|WHEAT|POTATO|FLOWER|LOTUS|LEAVES|PLANT|CACTUS/)?'leaf':'orb'
 const hue=match(/GOLD|CITRINE|WHEAT|YELLOW|BREAD|HONEY/)?44:match(/BLAZE|AMBER|CARROT|MOLTEN|ORANGE|FIRE/)?22:match(/RUBY|LIVID|REDSTONE|NETHER|RED_|CRIMSON|FLESH|JASPER/)?353:match(/BOOK|ENCHANTMENT|AMETHYST|ONYX|END_|PURPLE/)?269:match(/DIAMOND|PRISMARINE|AQUAMARINE|ICE|SHELLWISE/)?181:match(/EMERALD|CACTUS|JADE|GREEN|PERIDOT/)?143:match(/SAPPHIRE|LAPIS|BLUE/)?217:[150,181,311,29,207,348,45,258,107,222][[...id].reduce((n,x)=>n+x.charCodeAt(0),0)%10]
 const sat=match(/IRON|SNOW|SILVER|BONE|WHITE|COAL/)?12:78
 let g='<svg class="pixel" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">'
 const grid=glyphs[kind]
 for(let i=1;i<=4;i++){
   let d=''
   grid.forEach((row,y)=>{for(let x=0;x<row.length;x++)if(+row[x]===i)d+='M'+(x+1)+' '+(y+Math.floor((16-grid.length)/2))+'h1v1h-1Z'})
   g+='<path fill="hsl('+(hue+(i-2)*5)+' '+sat+'% '+[0,29,48,66,88][i]+'%)" d="'+d+'"/>'
 }
 g+='</svg>';artCache.set(id,g);return g
}
