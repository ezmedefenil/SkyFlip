function darkPanel(x){
 if(!x.ref)return note('Нет надёжной цены перепродажи. Предельную ставку рассчитать нельзя.',true)
 const ok=x.ceiling>=x.start
 return `<div class="total"><small>Максимальная ставка с учётом бюджета</small><div class="spread"><strong>${ok?fmt(x.ceiling):'Пропустить лот'}</strong></div></div>
 <div class="breakdown">${rowPair('Стартовая ставка',fmt(x.start))}${rowPair(x.bz?'Продажа сразу':'Минимальный BIN',fmt(x.ref))}${x.bz?'':rowPair('Продажа с запасом '+pct(c.margin),fmt(x.gross))}
 ${rowPair('Сумма комиссий',fmt(x.post+x.claim))}${rowPair('После комиссий',fmt(x.net))}</div>
 <label class="field">Ставка в вашем лобби<input inputmode="numeric" id="yourBid" placeholder="Введите ставку, монет" maxlength="16"></label>
 <div class="breakdown" id="bidResult"></div>${note('Введите ставку вручную. В API нет торгов вашего лобби. Лимит учитывает бюджет, комиссии и выбранную цель прибыли. Выбирайте доступный шаг ниже лимита.')}
 ${x.bz?'':note('BIN не гарантирует продажу. Сверьте характеристики лота, уровень и улучшения.',true)}`
}
function calcBid(){
 const x=chosen,v=Number(clean($('yourBid').value))
 $('bidResult').innerHTML=!(v>0&&Number.isFinite(v))?rowPair('Прибыль при вашей ставке','—'):rowPair('Прибыль при вашей ставке',`<span class="${x.net>=v?'green':'neg'}">${plus(x.net-v)}</span>`)+(v<x.start?note('Меньше стартовой ставки',true):v>x.ceiling?note('Выше расчётного лимита',true):'')
}
function graph(k){
 const pts=historyData.map(v=>[v.time,...(v.rows[k]||[0,0])]).filter(x=>x[1]&&x[2])
 if(pts.length<2)return '<div class="chart"><h3>История цены</h3><small>График появится после двух разных снимков рынка. Оставьте страницу открытой.</small></div>'
 let min=Math.min(...pts.flatMap(x=>x.slice(1))),max=Math.max(...pts.flatMap(x=>x.slice(1))),t0=pts[0][0],t1=pts.at(-1)[0]
 let lines=[1,2].map(i=>`<polyline fill="none" stroke="${i===1?'#8dbaff':'#53e5b0'}" stroke-width="2" points="${pts.map(r=>(5+(r[0]-t0)/(t1-t0)*290)+','+(78-(r[i]-min)/(max-min||1)*67)).join(' ')}"/>`).join('')
 return `<div class="chart"><h3>История цены</h3><div class="legend"><span style="color:var(--blue)">Покупка</span><span class="green">Продажа</span></div><svg viewBox="0 0 300 90" preserveAspectRatio="none" aria-label="График цен">${lines}</svg><div class="legend mut"><span>${localTime(t0)}</span><span>${short(min)} – ${short(max)}</span><span>${localTime(t1)}</span></div></div>`
}
function pricePanel(x){
 const p=data.p[x.id], l=limits[x.id]
 const depth=(label,rows)=>`<details><summary>${label}</summary>${rows.slice(0,8).map(([v,n])=>rowPair(fmt(n)+' шт.',fmt(v))).join('')||'<small>Нет заявок</small>'}</details>`
 return `<div class="breakdown">${rowPair('Купить сразу',x.ask?fmt(x.ask):'—')}${rowPair('Продать сразу',x.bid?fmt(x.bid):'—')}${rowPair('Продать после налога',x.bid?fmt(x.bid*(1-c.rate)):'—')}${rowPair('Продать NPC',x.npc?fmt(x.npc):'—')}${rowPair('Куплено за 7 дней',fmt(x.buys))}${rowPair('Продано за 7 дней',fmt(x.sells))}</div>
 ${depth('Предложения продавцов',p.asks)}${depth('Ордера покупателей',p.bids)}
 ${graph(x.id)}
 ${l?'<div class="breakdown">'+(l.under?rowPair('Купить не дороже',fmt(l.under)):'')+(l.over?rowPair('Продать от',fmt(l.over)):'')+'</div>':''}
 <div class="footActions"><button class="btn primary" data-copy="${esc(bazCmd(x.id))}">${ico('copy',16)} Копировать /bz</button>${action('target','Цена','bell')}</div>
 ${action('find','Флипы с этим предметом →','','link')}`
}
function input(key,title,value,min=0,max=1e12,s='any',help=''){
 return `<label class="field">${title}<input type="number" lang="en" name="${key}" min="${min}" max="${max}" step="${s}" value="${value}" required>${help?'<small>'+help+'</small>':''}</label>`
}
function select(key,title,obj){return `<label class="field">${title}<select name="${key}">${Object.entries(obj).map(([k,n])=>`<option value="${k}" ${cfg[key]===k?'selected':''}>${n}</option>`).join('')}</select></label>`}
const check=(k,label)=>`<label class="toggle"><input type="checkbox" name="${k}" ${cfg[k]?'checked':''}>${label}</label>`
const dual=(a,b)=>'<div class="dual">'+a+b+'</div>'
let editID
function edit(kind){
 editKind=kind;editID=chosen?.id
 const isHelp=kind==='help',target=kind==='target',prefs=kind==='settings'||kind==='size'
 $('modalTitle').textContent=isHelp?'Как работает SkyFlip':target?'Оповещение о цене':prefs?'Настройки':'Фильтры'
 let body=''
 if(kind==='filters'){
  body=dual(input('minimum','Прибыль от, монет',cfg.minimum),input('roi','ROI от, %',cfg.roi))
  if(mode!=='dark'){
   const mine=activeProfile()?check('myCrafts','Мои крафты · '+esc(account.name)+' / '+esc(activeProfile().title)):action('profile','Загрузить мои крафты по нику','npc','btn')
   body+='<div class="accessOptions">'+mine+check('openCrafts','Без требований к крафту')+'<small>«Мои крафты» учитывает открытые уровни. Оба фильтра скрывают непроверенные рецепты и сохраняют прямые сделки.</small></div>'
  }
  if(mode!=='dark')body+=select('mode','Режим сделок',optionModes)+note('Прямой флип требует Buy Order и Sell Offer. Режим «Только мгновенные» исключает его и AH. Остальные режимы меняют закупку для NPC и крафта, а также продажу крафта на Bazaar.')+input('vol','Минимальный объём за неделю, шт.',cfg.vol,0,1e12,1,'Для крафта берём наименьший объём среди ингредиентов и результата в пересчёте на готовые предметы. У AH и NPC учитываем только закупку.')+check('hideRisk','Скрыть сделки повышенного риска')
  else body+=note('Лимит ставки оставляет указанную прибыль и учитывает бюджет. Слишком дорогие лоты отмечаются как недоступные.')
 }else if(prefs){
  body=dual(input('limit','Партия до, шт.',cfg.limit,1,71680,1),input('share','Доля оборота, %',cfg.share,.01,100))+
   note('Для каждой стороны с ожиданием берём эту долю среднего дневного оборота за 7 дней, минимум одну единицу. Закупка может требовать нескольких операций.')+
   dual(input('tax','Налог Bazaar, %',cfg.tax,0,25),select('derpy','Налоги Derpy ×4',{auto:'Авто',yes:'Включить',no:'Выключить'}))+
   input('npcCap','Остаток дневного лимита NPC, монет',cfg.npcCap,0,1e12,1,'Для одной сделки. Введите остаток вручную, после продаж он не списывается автоматически.')+
   dual(input('margin','Скидка от BIN, %',cfg.margin,0,99),input('ahFee','За срок BIN, монет',cfg.ahFee,0,1e8,1))+
   note('Плата за срок размещения — оценка. Сверьте её в окне Auction House.')+check('auto','Проверять цены каждую минуту')+action('help','О расчётах и источниках','','link')
 }else if(target){
  const z=limits[editID]||{}
  body='<h3>'+esc(nameOf(editID))+'</h3>'+input('under','Купить сразу по цене не выше',z.under||0)+input('over','Продать сразу по цене не ниже',z.over||0)+note('За штуку до комиссий. Ноль отключает условие. Уведомление появится на странице при обновлении цен. Сохранение добавляет предмет в избранное.')
 }else{
  body=`<div><h3>С чего начать</h3><p>Укажите баланс в монетах. Выберите строку и сверяйте каждый шаг в игре. Значения рассчитаны для одной партии. Бюджет не распределяется между строками. Кнопка /bz копирует команду для поиска, сделки выполняете вы.</p></div>
  <div><h3>Базар</h3><p>Ставим Buy Order на 0,1 монеты выше лучшей заявки покупателя. После получения выставляем Sell Offer на 0,1 ниже продавцов. Из выручки вычитаем налог, по умолчанию 1,25%. При Derpy повышаем налог в 4 раза. Цены и очереди могут меняться. ROI — отношение чистой прибыли к вложению.</p></div>
  <div><h3>Крафт и NPC</h3><p>В разделе «Основа с AH» готовые компоненты покупаются по минимальному BIN без ставок. Для одного расчёта берём один крафт. Если нужно несколько копий основы, цена каждой оценивается по минимуму. Учитываются требования только выполняемых этапов. При продаже на AH применяется скидка из настроек и комиссии. Ингредиенты с Bazaar покупаем напрямую. Для каждой стадии проверяем условия и округляем число крафтов вверх. Остатки не считаем доходом. Выход и требования зависят от рецепта. Фильтр «Без требований к крафту» оставляет обычные рецепты и те, для которых в базе и вики не указаны условия разблокировки. Рецепты с неизвестными требованиями скрываются. Уровень вашего профиля и условия использования готового предмета не учитываются. Крафт учитывает продажу на Bazaar или NPC. «NPC» показывает прямую перепродажу торговцу. В режиме моментальных покупок и продаж учитывается доступный объём по разным ценам. Размер партии ограничен бюджетом и прибыльностью следующей операции.</p></div>
  <div><h3>Мои крафты</h3><p>Нажмите на ник или «Профиль», выберите остров и нажмите «Показать мои крафты». SkyFlip сверяет коллекции, Slayer и навыки с требованиями рецептов и пропускает непроверенные условия. Для смены ника и обновления уровней нужен запущенный SkyFlip.cmd. Нажмите «Обновить» в окне профиля, затем примените результат. Цены обновляются отдельно. Источники прогресса — Mojang и <a href="https://github.com/tianiste/SkyProgression-API" target="_blank" rel="noopener noreferrer">SkyProgression</a>.</p><p>Кнопка «Забыть профиль» удаляет выбор и уровни из этого браузера. ${bundledPlayer?'В этой копии HTML есть исходный снимок с ником и уровнями. Он останется в файле, даже если вы очистите данные браузера.':''}</p></div>
  <div><h3>Что прокачать</h3><p>Во вкладке «Прокачать» сравнивайте прибыльные рецепты с уровнями профиля. Стрелка ведёт от текущего уровня к нужному. Порог показывает общий объём коллекции или опыта с нуля. Выберите «Меньше уровней», чтобы сначала увидеть ближайшие цели. Раскройте карточку для расчёта и других крафтов, которые откроются по пути.</p><p>«Доступно» показывает открытые рецепты, «Без крафта» — прямые сделки. Для каждого предмета показан лучший вариант по выбранной сортировке. Панель учитывает бюджет, режим сделок, комиссии и фильтр риска. Поиск и ограничения на крафт из основной таблицы не применяются. Пороги прибыли, ROI и объёма можно включить отдельно. За время прокачки цены могут измениться.</p></div>
  <div><h3>Куплено</h3><p>Столбец показывает количество штук готового предмета. Для Bazaar используем только покупки за неделю (buyMovingWeek), за день — среднее за неделю со знаком ≈. Для AH суммируем почасовой объём покупок за выбранный период по данным <a href="https://sky.coflnet.com" target="_blank" rel="noopener noreferrer">Coflnet</a>. Данные AH сохраняются на 15 минут. Прочерк означает отсутствие данных. Для NPC показан спрос на рынке, покупки торговца не учитываются.</p></div><div><h3>Риск</h3><p>Фильтр скрывает ордера с малым объёмом, отклонением цены более 25% от сводной цены Hypixel или ROI выше 80%, а также крафты на AH с ROI выше 150%. Редкие предметы могут долго не продаваться. Недельные объёмы в API приблизительные. Не вкладывайте весь баланс, пока не проверите сделку на маленькой партии.</p></div>
  <div><h3>Auction House и Dark Auction</h3><p>Крафт → AH вынесен из вкладки «Все». Считаем один крафт и продажу одним лотом со скидкой от минимального BIN. Учитываем 1%, 2% или 2,5% за выставление, плату за срок и сбор при получении до 1% свыше миллиона. В Dark Auction для книг используем моментальную продажу на Bazaar. Остальные позиции оцениваем по BIN, если есть цена. Для Midas и питомцев особенно важны характеристики.</p></div>
  <div><h3>Данные и приватность</h3><p>Цены запрашиваются при открытии и раз в минуту. Время снимка задаёт сервер. Автообновление может приостанавливаться в фоновой вкладке. Последние снимки, фильтры и избранное хранятся в браузере. Если запрос не прошёл, появится предупреждение. Рецепты NEU встроены на ${localDate(CAT.asof)}. Вход в аккаунт не нужен.</p></div>
  <div><h3>Источники</h3><p>${[['https://api.hypixel.net/','Hypixel Public API'],['https://github.com/NotEnoughUpdates/NotEnoughUpdates-REPO','NotEnoughUpdates (MIT)'],['https://lb.tricked.dev/lowestbins','Tricked · Lowest BIN'],['https://api.hypixel.net/v2/resources/skyblock/collections','Коллекции Hypixel'],['https://hypixelskyblock.minecraft.wiki/w/Crafting','Рецепты SkyBlock Wiki'],['https://hypixelskyblock.minecraft.wiki/w/Bazaar','Bazaar'],['https://hypixelskyblock.minecraft.wiki/w/Auction_House','Auction House'],['https://hypixelskyblock.minecraft.wiki/w/Dark_Auction','Dark Auction']].map(([url,n])=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+n+'</a>').join(' · ')}</p></div>`
 }
 $('fields').innerHTML=body
 $('modalButtons').innerHTML=isHelp?action('close','Понятно','','btn primary'):action('defaults',target?'Убрать оповещение':'Сбросить')+'<button type="submit" class="btn primary">Применить</button>'
 if(!$('modal').open)$('modal').showModal()
 $('modal').scrollTop=0
}
function applyForm(reset){
 if(editKind==='help')return $('modal').close()
 let val={}
 for(let el of $('editor').elements)if(el.name)val[el.name]=el.type==='checkbox'?el.checked:el.type==='number'?el.valueAsNumber:el.value
 if(editKind==='target'){
   if(reset||(!val.under&&!val.over))delete limits[editID]
   else{limits[editID]=val;favs.add(editID)}
   put('limits',limits);put('fav',[...favs])
 }else{
   for(const k of Object.keys(val))cfg[k]=reset?defaults[k]:val[k]
   save();page=0;selected=''
 }
 $('modal').close();recalc()
}


