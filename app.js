'use strict'
const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const kinds=['上衣','裤子','下装','连衣裙','外套','配饰','鞋履','包袋','其他'], choices=['未决定','保留','再观察','考虑转出']
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
const money=c=>'¥'+(c/100).toFixed(2).replace(/\.00$/,'')
const daily=(i,d)=>i.days.includes(d)?1+(i.extra?.[d]||0):0
const dated=i=>i.days.length+Object.values(i.extra||{}).reduce((a,b)=>a+b,0)
const total=i=>dated(i)+(i.manual||0)
function change(i,d,delta){
 const n=daily(i,d)+delta
 const extra={...i.extra}
 if(n>1)extra[d]=n-1
 else delete extra[d]
 const days=i.days.filter(x=>x!==d)
 if(n>0)days.push(d)
 return {...i,days,extra}
}
const cost=i=>i.unknown?'价格未知':total(i)?money(net(i)/total(i))+'/次':'还没穿过'
const positions=[0,0,0,0]
let outfitOrder='最近购入'
let managing=false
let items=[],page=0,date=today(),db,timer
function notify(s){clearTimeout(timer);$('#msg').textContent=s;$('#msg').hidden=false;timer=setTimeout(()=>$('#msg').hidden=true,3000)}
const openDB=indexedDB.open('yixu',1)
openDB.onupgradeneeded=()=>openDB.result.createObjectStore('closet')
openDB.onerror=()=>main.textContent='本地存储不可用，请检查 Safari 存储设置。'
openDB.onsuccess=()=>{
 db=openDB.result
 const r=db.transaction('closet').objectStore('closet').get('all')
 r.onsuccess=()=>{items=r.result||[];render();inferColors()}
 r.onerror=()=>main.textContent='读取失败，请重试。'
}
function save(next,message='已保存到本机',after,undo=false){
 if(main.inert)return
 const previous=items,y=scrollY
 main.inert=modal.inert=true
 const t=db.transaction('closet','readwrite')
 t.oncomplete=()=>{
  main.inert=modal.inert=false;items=next;modal.close()
  selected.clear();render();scrollTo(0,y);notify(message);inferColors()
  if(undo){
   const button=document.createElement('button')
   button.textContent='撤销'
   button.onclick=()=>{if(items===next)save(previous,'已撤销')}
   $('#msg').append(button)
   clearTimeout(timer);timer=setTimeout(()=>{$('#msg').hidden=true;button.remove()},10000)
  }
  if(after)after()
 }
 t.onabort=()=>{main.inert=modal.inert=false;alert('未保存，请检查本机剩余空间。')}
 t.objectStore('closet').put(next,'all')
}
const icons=['M3 21V3H21V21ZM12 3V21M9 10V14M15 10V14','M3 6H21V21H3ZM7 3V8M17 3V8M3 11H21M8 16L11 18L16 14','M4 20V12M12 20V4M20 20V8','M4 4H16L20 8V21H4ZM8 4V10H16V4M8 20V14H16V20']
const options=(a,v)=>a.map(x=>'<option '+(v===x?'selected':'')+'>'+x+'</option>').join('')
const image=i=>'<img loading=lazy style="object-fit:contain;background:#f2f1eb" alt="" src="'+(i.photo||'rail.svg')+'">'
// 发布时在此表首行加入版本和更新说明，最后同步发布 sw.js 中的版本号。
const releases=[
 ['1.18.1','修复衣橱与穿搭列表偶发的图片空白。缩略图生成或加载失败时保留本机照片，返回前台时重新加载未显示的图片。'],
 ['1.18.0','按主色、名称和旧照片查找颜色，支持浅灰、米白等写法。衣橱和穿搭均可点图查看详情，关闭与编辑按钮对齐。穿搭可按累计记录筛选曾经穿过或从未穿过的衣物。'],
 ['1.17.0','值得回顾按季节、使用与同类情况列出依据。鞋包和特殊用途衣物默认不作闲置判断。'],
 ['1.16.0','按本月、近 30 天、本年或全部查看利用率、消费趋势、回收与穿着排行。'],
 ['1.15.0','支持出售、赠送、淘汰归档和恢复，保留历史穿搭并计算单次净成本。'],
 ['1.14.0','旧衣可只填购入年月、留空价格。支持连续添加、多选批量整理和限时撤销。'],
 ['1.13.0','穿搭可组合搜索、只看已穿并记住排序。编辑保留筛选和位置，跨天自动切换今天。'],
 ['1.12.0','衣物卡片标题限两行，点开查看完整资料和穿着记录。新增主色建议和颜色筛选。'],
 ['1.11.0','添加与管理衣物时可一次输入 8 位购入日期，自动分隔年月日，支持恢复原日期。'],
 ['1.10.0','穿搭默认按购入日期从新到旧排列，可切换为最近穿过或最近添加。购入价格独立成行，编辑衣物保留原添加顺序。'],
 ['1.9.0','衣橱累计次数旁显示购入价。框选后可拖动原图、调整四角，确认后再裁剪。'],
 ['1.8.1','新照片恢复为 480 × 480，保留原图框选裁剪与缩放。已有照片不会自动重压。'],
 ['1.8.0','衣橱可按季节和类别组合筛选，添加衣物时预选季节，支持多选。新增原图框选裁剪，新照片保存为 720 像素方图。'],
 ['1.7.0','衣橱和穿搭统一缩略图大小与留白。自动整理纯色背景商品图，复杂照片保留完整画面，不改动已存照片。'],
 ['1.6.0','衣橱卡片只展示照片、名称和累计次数。按类别筛选，新增「裤子」。点「管理」修改资料，日常穿着统一到「穿搭」记录。'],
 ['1.5.0','穿搭日历默认收起，选日后自动收起。只有 ＋ 和 − 能调整当天次数，点图片和文字不再修改记录，记录后衣物保持原位。'],
 ['1.4.0','照片主色与类别自动命名，支持拖动裁剪、缩放和 480 像素压缩。备份页可查看照片占用并压缩历史照片。'],
 ['1.3.0','在备份页查看当前版本、检查更新和阅读更新日志。'],
 ['1.2.0','新增穿搭日历、手动调整累计次数和「今天穿了」快捷记录。'],
 ['1.1.0','优化 iPhone 布局、衣物编辑面板和页面切换。'],
 ['1.0.0','支持管理衣物、记录穿搭、分析单次成本和备份恢复。']
]
const appVersion=releases[0][0]
function versionPanel(){
 main.insertAdjacentHTML('beforeend',`<article><header><h2>衣序 v${appVersion}</h2><button id="check">检查更新</button></header>
 <div role="status" id="result" style="font-size:14px"></div>
 <details style="margin-top:12px"><summary style="cursor:pointer;padding:10px 0;border-top:1px solid #dde3dc">更新日志</summary>
 ${releases.map(([v,note])=>'<p><strong>v'+v+'</strong><br>'+note+'</p>').join('')}</details></article>`)
 const button=$('#check'),result=$('#result')
 button.onclick=async()=>{
  button.disabled=true
  result.textContent='正在检查…'
  const channel=new MessageChannel()
  let timer
  try{
   const reg=await navigator.serviceWorker.getRegistration()
   await reg.update()
   const worker=reg.installing||reg.waiting||reg.active
   const version=await new Promise((resolve,reject)=>{
    timer=setTimeout(reject,20000)
    channel.port1.onmessage=e=>resolve(e.data)
    function ask(){
     if(worker.state==='redundant')reject()
     if(worker.state==='activated')worker.postMessage('version',[channel.port2])
    }
    worker.addEventListener('statechange',ask)
    ask()
   })
   if(version===appVersion)result.textContent='已是最新版本 v'+version
   else{
    result.textContent='新版 v'+version+' 已就绪，重新打开后生效。'
    button.textContent='立即刷新'
    button.onclick=()=>location.reload()
   }
  }catch{result.textContent='暂时无法检查更新，请联网后重试。'}
  finally{clearTimeout(timer);channel.port1.close();button.disabled=false}
 }
}

const colors=['黑色','白色','灰色','浅灰色','深灰色','米色','棕色','红色','粉色','橙色','黄色','绿色','青色','蓝色','深蓝色','紫色','多色','其他']
// 兼容旧衣物的简写。名称可含多个颜色，主色仍保留用户的选择。
const colorWords=[
 ['浅灰色',/浅灰|淡灰|银灰|花灰/],['深灰色',/深灰|炭灰|碳灰|铁灰/],
 ['深蓝色',/深蓝|藏青|藏蓝|海军蓝/],['白色',/白色|米白|奶白|乳白|纯白|象牙白|雪白|本白|白底|白衬衫|白T|黑白/i],
 ['米色',/米色|米白|米黄|米杏/],['黑色',/黑色|纯黑|黑白|黑底|黑T/i],
 ['棕色',/棕色|咖啡色|褐色|深棕|浅棕/],['蓝色',/浅蓝|天蓝|湖蓝|牛仔蓝/],
 ['粉色',/淡粉|浅粉|藕粉/]
]
const namesByItem=new WeakMap(),photoColors=new WeakMap()
function titleColors(name){
 const all=colorWords.filter(([,re])=>re.test(name)).map(([c])=>c)
 for(const c of colors)if(c!=='其他'&&name.includes(c)&&!all.includes(c))all.push(c)
 return all
}
function namedColors(i){
 if(!namesByItem.has(i))namesByItem.set(i,titleColors(i.name))
 return namesByItem.get(i)
}
const markedColor=i=>i.color&&i.color!=='未标注'?i.color:''
const colorOf=i=>markedColor(i)||namedColors(i)[0]||photoColors.get(i)||'未标注'
function hasColor(i,c){
 const primary=colorOf(i)
 if(primary===c||namedColors(i).includes(c))return true
 if(c==='灰色')return primary.endsWith('灰色')||namedColors(i).some(v=>v.endsWith('灰色'))
 return c==='蓝色'&&(primary==='深蓝色'||namedColors(i).includes('深蓝色'))
}
// 逐张处理未标色的旧照片，只在内存中缓存结果，不写入衣橱或备份。
let readingColors=false
async function inferColors(){
 if(readingColors)return
 readingColors=true
 let changed=false
 try{
  let list
  do{
   list=items
   for(const i of list){
    if(list!==items)break
    if(!i.photo||markedColor(i)||namedColors(i).length||photoColors.has(i))continue
    let c='未标注'
    try{c=sampleColor(await decodePhoto(i.photo))}catch{}
    photoColors.set(i,c)
    changed=true
    const label=$('#detailColor')
    if(label?.dataset.item===i.id)label.textContent=c
   }
  }while(list!==items)
 }finally{readingColors=false}
 if(changed&&page<2&&$('section')&&(filters[page].color!=='全部颜色'||filters[page].query))grid()
}
const lastDay=i=>i.days.reduce((a,d)=>a>d?a:d,'')
const shownDate=i=>i.monthOnly?i.bought.slice(0,7):i.bought
const priceText=i=>i.unknown?'价格未知':money(i.price)
const net=i=>i.price-(i.archive?.income||0)
const light=i=>['包袋','鞋履'].includes(i.kind)||i.special
const dayDiff=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
const blankFilter=()=>({query:'',kind:'全部类别',season:'全部季节',color:'全部颜色',wear:'不限次数'})
const filters=[blankFilter(),blankFilter()]
const orders=['最近购入','最近穿过','最近添加']
let archived=false,selectingItems=false,shown=[],clockDay=today()
const selected=new Set()
try{const v=localStorage.getItem('yixu-order');if(orders.includes(v))outfitOrder=v}catch{}
document.head.insertAdjacentHTML('beforeend',`<style>
.caption{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;height:3.1em;line-height:1.55;margin-bottom:3px}
.tools,.pair,.filters,.ticks{display:flex;align-items:center;gap:8px;margin:10px 0}
.tools input,.pair select,.filters select,.tools select{flex:1;min-width:0;margin:0;padding:10px 8px}
.tools button,.pair button,.filters select,.ticks button,.tiny{font-size:14px;padding:8px}
.pair>*{flex:1}.pair button[aria-pressed=true],.ticks button[aria-pressed=true]{background:#194e40;color:white}
.ticks label{display:flex;align-items:center;gap:6px;min-height:44px}
input[type=checkbox]{width:20px;min-height:20px;margin:0;accent-color:#194e40}
#found{margin:6px 0 12px;display:flex;justify-content:space-between;align-items:center}
.textBtn{background:none;font-size:14px;padding:0 4px;color:#216452}
#manageBar{position:sticky;top:0;z-index:1;background:#faf9f4;padding:4px 0}
#msg:has(button){pointer-events:auto}
#msg button{margin-left:10px;color:#193f36;background:white;padding:6px 12px}
#msg:has(button){padding:5px 7px 5px 14px}
#wearFilter{flex:0 0 7.4em;font-size:15px}
.sheet>header:first-child{display:grid;grid-template-columns:68px minmax(0,1fr) 68px;gap:6px;padding-block:12px}
.sheet>header h2{margin:0;text-align:center;outline:none}
.sheet>header button,.sheet>header #cancel{display:inline-flex;align-items:center;justify-content:center;width:68px;height:44px;min-height:44px;padding:0;border-radius:14px;line-height:1.25;appearance:none}
.sheet>header #cancel{background:#eef2ed;color:#194e40}
.sheet>header button:focus-visible{outline:2px solid #317260;outline-offset:2px}
.sheet{overflow-wrap:anywhere}.sheet .photoView{display:block;width:65%;padding:0;margin:auto;background:none}
.sheet .photoView img{width:100%;display:block;border-radius:16px}
.sheet .photoView[aria-expanded=true]{width:100%}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;background:#edf2ed;padding:14px;border-radius:16px}
.facts strong{display:block;font-size:17px}
details summary{cursor:pointer;padding:11px 0}
.line{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #eeeee6;overflow-wrap:anywhere}
.line strong{text-align:right}
.row span{min-width:0}.row small{display:block}
.grid>p{grid-column:1/-1;text-align:center}
.stats b{font-size:clamp(15px,4.6vw,20px)}
@media(max-width:360px){.filters{gap:4px}.filters select{padding-inline:3px}.tools{gap:4px}}
</style>`)
function facts(pairs){
 return '<div class="facts">'+pairs.map(([label,v])=>'<div><small>'+label+'</small><strong>'+v+'</strong></div>').join('')+'</div>'
}
function sheet(title,content,action=''){
 modal.innerHTML='<form class="sheet"><header><button type="button" id="cancel">关闭</button><h2 tabindex="-1" autofocus>'+title+'</h2>'+action+'</header>'+content+'</form>'
 $('#cancel').onclick=()=>modal.close()
 if(!modal.open)modal.showModal()
 $('.sheet>header h2').focus({preventScroll:true})
 modal.scrollTop=0
}
function detail(i){
 const a=i.archive,days=[...i.days].sort().reverse(),month=today().slice(0,7)
 const held=a?.date||today()
 const months=(+held.slice(0,4)-Number(i.bought.slice(0,4)))*12+Number(held.slice(5,7))-Number(i.bought.slice(5,7))
 const info=[i.kind,'<span id="detailColor" data-item="'+i.id+'">'+colorOf(i)+'</span>',i.seasons?.join('')||'季节未标注',i.choice,i.special?'特殊用途':''].filter(Boolean).join(' · ')
 sheet('衣物详情',`<button class="photoView" type="button" aria-label="切换大图" aria-expanded="false">${image(i)}</button>
 <h2>${esc(i.name)}</h2><p>${info}</p>
 ${facts([['购入价格',priceText(i)],['购入日期',shownDate(i)],['持有时长',i.monthOnly?'约 '+months+' 个月':dayDiff(held,i.bought)+' 天'],['累计穿着',total(i)+' 次'],[a?'单次净成本':'单次成本',cost(i)],['本月日历',days.filter(d=>d.startsWith(month)).reduce((n,d)=>n+daily(i,d),0)+' 次']])}
 <p>最近穿着　${lastDay(i)||'暂无日期'}</p>
 <details><summary>穿着记录 · 日历 ${dated(i)} 次，手动 ${i.manual||0} 次</summary>
 ${days.map(d=>'<div class="line">'+d+'<strong>'+daily(i,d)+' 次</strong></div>').join('')||'<p>暂无日历记录</p>'}</details>
 ${a?'<p>'+a.type+' · '+a.date+' · 回收 '+money(a.income)+'<br>'+esc(a.reason)+'</p>':''}
 <button type="button" id="archiveAction">${a?'恢复到衣橱':'归档衣物'}</button>`,
 '<button type="button" class="primary" id="edit">编辑</button>')
 $('.photoView').onclick=e=>{const b=e.currentTarget;b.setAttribute('aria-expanded',b.getAttribute('aria-expanded')!=='true')}
 $('#edit').onclick=()=>editor(i)
 $('#archiveAction').onclick=()=>archiveItems([i],!!a)
}
function wardrobe(){
 const live=items.filter(i=>!i.archive),tracked=live.filter(i=>!light(i))
 main.insertAdjacentHTML('beforeend',`<div class="stats"><div><small>在用衣物</small><b>${live.length} 件</b></div><div><small>已知购入额</small><b>${money(items.reduce((n,i)=>n+i.price,0))}</b></div><div><small>日常未穿</small><b>${tracked.filter(i=>!total(i)).length} 件</b></div></div>`)
 if(!items.length){
  main.insertAdjacentHTML('beforeend','<div class="empty"><img src="rail.svg" alt="衣架上的三件衣物"><h2>从最常穿的那件开始</h2><p>记下价格，每穿一次，看看单次成本的变化。</p><button class="primary" id="first">添加第一件衣物</button></div>')
  return
 }
 if(items.length>live.length||archived){
  main.insertAdjacentHTML('beforeend','<div class="pair"><button id="live" aria-pressed="'+!archived+'">在用 '+live.length+'</button><button id="past" aria-pressed="'+archived+'">已归档 '+(items.length-live.length)+'</button></div>')
  $('#live').onclick=$('#past').onclick=e=>{archived=e.currentTarget.id==='past';endManage();render()}
 }
 finder()
}
function endManage(){managing=selectingItems=false;selected.clear()}
function finder(){
 const f=filters[page]
 main.insertAdjacentHTML('beforeend',`<div class="tools"><input id="find" type="search" aria-label="搜索衣物" placeholder="${page?'搜索衣物':'搜款式、颜色或类别'}" value="${esc(f.query)}">
 ${page?'<select id="wearFilter" aria-label="按累计穿着次数筛选">'+options(['不限次数','曾经穿过','从未穿过'],f.wear)+'</select>':'<button id="manage">'+(managing?'完成':'管理')+'</button>'}</div>
 <div class="filters"><select id="category" aria-label="筛选衣物类别">${options(['全部类别',...kinds],f.kind)}</select>
 <select id="season" aria-label="筛选季节">${options(['全部季节',...seasons,'未标注'],f.season)}</select>
 <select id="colorFilter" aria-label="筛选颜色">${options(['全部颜色',...colors,'未标注'],f.color)}</select></div>
 <div id="found"><small aria-live="polite"></small><button id="clear" class="textBtn">清空筛选</button></div>
 ${managing?'<div class="tools" id="manageBar"><button id="multi">'+(selectingItems?'取消多选':'多选')+'</button>'+(selectingItems?'<button id="all">全选结果</button><button class="primary" id="batch">批量设置</button>':'<small>点图片查看，点名称编辑</small>')+'</div>':''}
 <section class="grid"></section>`)
 $('#find').oninput=e=>{f.query=e.target.value;grid()}
 $('#category').onchange=e=>{f.kind=e.target.value;grid()}
 $('#season').onchange=e=>{f.season=e.target.value;grid()}
 $('#colorFilter').onchange=e=>{f.color=e.target.value;grid()}
 $('#clear').onclick=()=>{filters[page]=blankFilter();selected.clear();render()}
 if(page)$('#wearFilter').onchange=e=>{f.wear=e.target.value;grid()}
 else $('#manage').onclick=()=>{if(managing)endManage();else managing=true;render()}
 if(managing)$('#multi').onclick=()=>{selectingItems=!selectingItems;selected.clear();render()}
 if(selectingItems){
  $('#all').onclick=()=>{if(selected.size===shown.length)selected.clear();else shown.forEach(i=>selected.add(i.id));grid()}
  $('#batch').onclick=()=>batch(shown.filter(i=>selected.has(i.id)))
 }
 grid()
}
function matches(i,f){
 if(f.kind!=='全部类别'&&i.kind!==f.kind)return false
 if(f.season!=='全部季节'&&(f.season==='未标注'?i.seasons?.length:!i.seasons?.includes(f.season)))return false
 if(f.color!=='全部颜色'&&!hasColor(i,f.color))return false
 if(f.wear==='曾经穿过'&&!total(i))return false
 if(f.wear==='从未穿过'&&total(i))return false
 const text=[i.kind,i.name,colorOf(i),...namedColors(i),...(i.seasons||[])].join(' ').toLowerCase()
 return f.query.trim().toLowerCase().split(/\s+/).every(t=>text.includes(t))
}
function rollover(){
 const now=today()
 if(now===clockDay)return
 if(date===clockDay)date=now
 clockDay=now
 if(db&&!modal.open&&page!==3)render()
}
function resume(){
 rollover()
 if(page<2&&$('section')&&[...document.querySelectorAll('.card img')].some(img=>img.hasAttribute('src')&&!img.naturalWidth))grid()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()})
window.addEventListener('pageshow',e=>{if(e.persisted)resume();else rollover()})
setInterval(rollover,60000)
const fullDate=d=>d.length===7?d+'-01':d
function sampleColor(img){
 const tile=document.createElement('canvas')
 tile.width=tile.height=48
 const c=tile.getContext('2d'),w=img.naturalWidth||img.width,h=img.naturalHeight||img.height
 c.drawImage(img,w/4,h/4,w/2,h/2,0,0,48,48)
 const rgb=c.getImageData(0,0,48,48).data,votes={}
 for(let j=0;j<rgb.length;j+=4){
  const key=colorName(rgb[j],rgb[j+1],rgb[j+2])
  votes[key]=(votes[key]||0)+1
 }
 return Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0]
}
function updateGroup(group,patch,message){
 const set=new Set(group)
 save(items.map(i=>set.has(i)?patch(i):i),message,endManageAndRefresh,true)
}
function endManageAndRefresh(){endManage();render()}
function batch(group){
 const n=group.length
 const field=(id,title,values)=>'<label>'+title+'<select id="'+id+'">'+options(['不修改',...values])+'</select></label>'
 sheet('已选 '+n+' 件',field('bulkKind','类别',kinds)+field('bulkColor','主色',[...colors,'未标注'])+field('bulkChoice','去留',choices)+field('bulkSeason','适穿季节',['追加','替换'])+
 '<div class="ticks" id="values" hidden style="display:none">'+seasons.map(s=>'<button type="button" aria-pressed="false">'+s+'</button>').join('')+'</div><p id="seasonNote"></p><button type="button" id="bulkArchive">'+(archived?'恢复到衣橱':'批量归档')+'</button>','<button class="primary">应用</button>')
 const buttons=[...modal.querySelectorAll('#values button')]
 buttons.forEach(b=>b.onclick=()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true'))
 $('#bulkSeason').onchange=e=>{
  $('#values').hidden=!e.target.selectedIndex
  $('#values').style.display=e.target.selectedIndex?'flex':'none'
  $('#seasonNote').textContent=e.target.value==='替换'?'不选季节将清空原季节':''
 }
 $('#bulkArchive').onclick=()=>archiveItems(group,archived)
 $('form').onsubmit=e=>{
  e.preventDefault()
  const changes={},notes=[]
  for(const [id,k,title] of [['#bulkKind','kind','类别'],['#bulkColor','color','颜色'],['#bulkChoice','choice','去留']]){
   if($(id).selectedIndex){changes[k]=$(id).value;notes.push(title+'改为'+changes[k])}
  }
  const action=$('#bulkSeason').selectedIndex,values=buttons.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.textContent)
  if(action===1&&!values.length)return alert('请选择要追加的季节')
  if(action)notes.push(values.length?$('#bulkSeason').value+'季节 '+values.join(''):'清空季节')
  if(!notes.length)return alert('请先选择要修改的内容')
  if(!confirm('确定修改 '+n+' 件衣物？\n'+notes.join('，')))return
  updateGroup(group,i=>{
   const next={...i,...changes}
   if(action)next.seasons=action===1?[...new Set([...(i.seasons||[]),...values])]:values
   return next
  },'已更新 '+n+' 件')
 }
}
const exits=['已出售','已赠送','已淘汰']
function validArchive(i){
 const a=i.archive
 return a&&exits.includes(a.type)&&validDate(a.date)&&a.date>=i.bought&&a.date>=lastDay(i)&&
 typeof a.reason==='string'&&a.reason.length<=120&&Number.isSafeInteger(a.income)&&a.income>=0&&a.income<=99999999900
}
function archiveItems(group,restoreGroup){
 const n=group.length
 if(restoreGroup){
  if(confirm('恢复 '+n+' 件到在用衣橱？将取消归档及对应的回收金额，穿搭记录保留。')){
   updateGroup(group,({archive,...i})=>i,'已恢复 '+n+' 件')
  }
  return
 }
 const start=group.reduce((a,i)=>[a,i.bought,lastDay(i)].sort().pop(),'')
 sheet('归档 '+n+' 件',`<p>归档后从日常列表隐藏，保留历史穿搭与消费记录，可随时恢复。</p>
 <label>方式<select id="exitType">${options(exits)}</select></label>
 <label>归档日期<input type="date" required id="exitDate" min="${start}" max="${today()}" value="${today()}"></label>
 <small>不能早于购入或最近穿着日期 ${start}</small>
 <label style="display:block;margin-top:14px">原因（可选）<input id="reason" maxlength="120"></label>
 <label>每件回收金额（元）<input type="number" inputmode="decimal" id="income" min="0" max="999999999" step="0.01" placeholder="0"></label>`,
 '<button class="primary">归档</button>')
 $('form').onsubmit=e=>{
  e.preventDefault()
  const archive={type:$('#exitType').value,date:$('#exitDate').value,reason:$('#reason').value.trim(),income:Math.round(Number($('#income').value)*100)}
  if(!group.every(i=>validArchive({...i,archive})))return alert('请检查归档日期与金额')
  if(confirm('确认归档 '+n+' 件，合计回收 '+money(archive.income*n)+'？'))updateGroup(group,i=>({...i,archive}),'已归档 '+n+' 件')
 }
}
let range='本月',includeLight=false
const ranges=['本月','近 30 天','本年','全部']
const shiftDay=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const seasonOf=d=>['冬','春','夏','秋'][Math.floor((Number(d.slice(5,7))%12)/3)]
const sum=(list,fn)=>list.reduce((s,i)=>s+fn(i),0)
const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—'
const line=(a,b)=>'<div class="line"><span>'+a+'</span><strong>'+b+'</strong></div>'
function periodData(list,now,period){
 const start={'本月':now.slice(0,7)+'-01','近 30 天':shiftDay(now,-29),'本年':now.slice(0,4)+'-01','全部':''}[period]
 const uses=new Map(list.map(i=>[i,start?sum(i.days,d=>d>=start&&d<=now?daily(i,d):0):total(i)]))
 const wear=i=>uses.get(i)
 const purchases=list.filter(i=>i.bought>=start&&i.bought<=now)
 const priced=purchases.filter(i=>!i.unknown)
 const recovered=sum(list,i=>i.archive&&i.archive.date>=start&&i.archive.date<=now?i.archive.income:0)
 const spent=sum(priced,i=>i.price)
 const active=list.filter(i=>!i.archive&&!light(i))
 const worn=list.filter(wear).sort((a,b)=>wear(b)-wear(a))
 return {start,wear,purchases,priced,recovered,spent,active,worn}
}
function analysis(){
 const now=today(),season=seasonOf(now)
 const {start,wear,purchases,priced,recovered,spent,active,worn}=periodData(items,now,range)
 const add=html=>main.insertAdjacentHTML('beforeend',html)
 add('<div class="pair">'+ranges.map(r=>'<button data-range="'+r+'" aria-pressed="'+(range===r)+'">'+r+'</button>').join('')+'</div>')
 main.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>{range=b.dataset.range;render()})
 if(!items.length)return add('<article><h2>还没有衣物</h2><p>录入衣物后就能查看购入支出和穿着情况。</p></article>')
 const count=a=>a.filter(wear).length
 function usageRow(label,a){return line(label,count(a)+' / '+a.length+' 件 · '+pct(count(a),a.length))}
 const current=active.filter(i=>i.seasons?.includes(season))
 const calendarDays=new Set(items.flatMap(i=>i.days).filter(d=>d>=start))
 add(`<article><h2>衣橱利用率</h2><p>${start?start+' 至 '+now+'，仅计日历':'全部历史，含手动次数'} · 记录 ${calendarDays.size} 天</p>
 ${facts([['在用衣物利用率',pct(count(active),active.length)],['已穿 / 未穿',count(active)+' / '+(active.length-count(active))+' 件']])}
 ${usageRow('全部常规衣物',active)}${usageRow('当季 · '+season+'装',current)}
 <details><summary>按类别看利用率</summary>${kinds.map(k=>{const a=active.filter(i=>i.kind===k);return a.length?usageRow(k,a):''}).join('')}</details>
 <small>所选时段穿过的件数 ÷ 当前在用件数。鞋包、特殊用途和已归档衣物不计入利用率。当季仅统计已标注的衣物。</small></article>`)
 const unknown=purchases.length-priced.length
 const uncertain=items.filter(i=>i.monthOnly&&i.bought<start&&i.bought.slice(0,7)===start.slice(0,7)).length
 const groups=kinds.map(k=>[k,purchases.filter(i=>i.kind===k)]).filter(([,a])=>a.length)
 groups.sort((a,b)=>sum(b[1],i=>i.price)-sum(a[1],i=>i.price))
 const months=new Map()
 for(const i of purchases){
  const m=i.bought.slice(0,7)
  if(!months.has(m))months.set(m,[])
  months.get(m).push(i)
 }
 const byMonth=[...months].sort((a,b)=>b[0].localeCompare(a[0]))
 const high=Math.max(1,...byMonth.map(([,a])=>sum(a,i=>i.price)))
 const spendRow=(k,a,trend)=>{
  const amount=sum(a,i=>i.price),label=a.every(i=>i.unknown)?'价格未知':money(amount)
  return line(k+' · '+a.length+' 件',label+(trend?'':' · '+pct(amount,spent)))+(trend?'<progress max="'+high+'" value="'+amount+'"></progress>':'')
 }
 add(`<article><h2>消费分析</h2><p>按购入日期统计，包含鞋包和归档衣物。</p>
 ${facts([['购入件数',purchases.length+' 件'],['已知购入额',money(spent)],['已知均价',priced.length?money(spent/priced.length):'—'],['新购至今未穿',money(sum(priced.filter(i=>!total(i)),i=>i.price))],['同期回收',money(recovered)],['净支出（已知）',money(spent-recovered)]])}
 ${unknown?'<p>'+unknown+' 件价格未知，仅计件数。</p>':''}
 ${uncertain?'<p>起始月有 '+uncertain+' 件只记了年月，无法确定是否在范围内，未计入购入统计。</p>':''}
 ${purchases.length?'<details><summary>类别占比</summary>'+groups.map(([k,a])=>spendRow(k,a,false)).join('')+'</details><details><summary>每月购入趋势</summary>'+byMonth.map(([k,a])=>spendRow(k,a,true)).join('')+'</details>':'<p>这段时间没有购入记录。</p>'}</article>`)
 function rank(title,list,subtitle,value){
  const rows=list.map(i=>'<button class="row" data-id="'+i.id+'">'+image(i)+'<span>'+esc(i.name)+'<small>'+i.kind+' · '+priceText(i)+'</small></span><strong>'+value(i)+'</strong></button>')
  add('<article><h2>'+title+'</h2><p>'+subtitle+'</p>'+rows.slice(0,5).join('')+(rows.length>5?'<details><summary>其余 '+(rows.length-5)+' 件</summary>'+rows.slice(5).join('')+'</details>':'')+'</article>')
 }
 rank('穿得最多',worn,worn.length?'按所选时段的穿着次数排序':'这段时间还没有穿着记录。',i=>wear(i)+' 次')
 const cheap=worn.filter(i=>!i.unknown).sort((a,b)=>net(a)/total(a)-net(b)/total(b))
 if(cheap.length)rank('单次成本最低',cheap,'时段内穿过的衣物，按累计净成本 ÷ 累计次数排序。',cost)
 review(now,add)
}
function reviewList(list,now,include){
 const pool=list.filter(i=>!i.archive&&(include||!light(i)))
 const start=shiftDay(now,-89),season=seasonOf(now)
 const dates=new Set(list.flatMap(i=>i.days).filter(d=>d>=start&&d<=now))
 const peers=new Map()
 for(const i of pool){
  if(!peers.has(i.kind))peers.set(i.kind,[])
  peers.get(i.kind).push(i)
 }
 const suggestions=[]
 for(const i of pool){
  const group=peers.get(i.kind),n=total(i),reasons=[]
  const similar=group.filter(x=>colorOf(x)===colorOf(i)).length
  if(colorOf(i)!=='未标注'&&similar>=3)reasons.push('已有 '+similar+' 件'+colorOf(i)+i.kind+'，购买前可对照')
  const first=i.added||[...i.days].sort()[0]
  const from=first&&[start,i.bought,first].sort().pop()
  const coverage=from?[...dates].filter(d=>d>=from).length:0
  const enough=coverage>=10&&dayDiff(now,from)>=30
  const inSeason=!i.seasons?.length||i.seasons.includes(season)
  const idle=!i.days.some(d=>d>=start)
  if(inSeason){
   if(!n)reasons.push(enough?'观察期内没有穿着记录':'尚无穿着记录，观察不足，可先补录')
   if(enough){
    if(idle&&i.seasons?.includes(season)&&[...dates].filter(d=>d>=from&&seasonOf(d)===season).length>=10)reasons.push('适合当季，近 90 天内观察期未记录穿着')
    if(n>=10&&idle&&i.days.length)reasons.push('累计穿过 '+n+' 次，近 90 天没有日历记录')
    const known=group.filter(x=>!x.unknown)
    const average=known.length>=3?sum(known,x=>x.price)/known.length:null
    if(!i.unknown&&average&&i.price>average*1.5&&n<=2)reasons.push('购入价高于同类均价 '+money(average)+' 的 1.5 倍，累计 '+n+' 次')
    const used=known.filter(x=>total(x)>0)
    const avgCost=used.length>=3?sum(used,x=>x.price/total(x))/used.length:null
    if(!i.unknown&&avgCost&&n&&i.price/n>avgCost*2)reasons.push('单次成本高于同类均值 '+money(avgCost)+' 的 2 倍')
   }
  }
  if(reasons.length)suggestions.push({i,reasons})
 }
 return {suggestions,coverage:dates.size}
}
function review(now,add){
 const {suggestions,coverage}=reviewList(items,now,includeLight)
 const rows=suggestions.map(({i,reasons})=>'<button data-id="'+i.id+'" class="row">'+image(i)+'<span>'+esc(i.name)+'<small>'+reasons.join('。')+'</small><small>'+i.choice+' · '+priceText(i)+' · '+total(i)+' 次</small></span></button>')
 add(`<article><h2>值得回顾 · ${rows.length} 件</h2>
 <p>独立查看近 90 天，共记录 ${coverage} 天。点开详情后可编辑去留。</p>
 <div class="ticks"><label><input type="checkbox" id="include" ${includeLight?'checked':''}>包含鞋包和特殊用途</label></div>
 <details><summary>为什么会推荐这些衣物？</summary><p>同色同类有 3 件起提示对照。换季时只回顾当季和季节未标注的衣物。观察从录入日开始，旧版以首次穿着日估算。至少观察 30 天且有 10 天穿搭记录后，再比较使用频率和同类成本。同类均值至少取 3 件。已归档衣物不参与。</p></details>
 ${rows.slice(0,5).join('')||'<p>暂无需要回顾的衣物。</p>'}
 ${rows.length>5?'<details><summary>其余 '+(rows.length-5)+' 件</summary>'+rows.slice(5).join('')+'</details>':''}</article>`)
 $('#include').onchange=e=>{const y=scrollY;includeLight=e.target.checked;render();scrollTo(0,y)}
}

function render(monthView){
 nearCards?.disconnect()
 $('nav').innerHTML=['衣橱','穿搭','分析','备份'].map((s,j)=>'<button class="'+(j===page?'on':'')+'" data-tab="'+j+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[j]+'"/></svg>'+s+'</button>').join('')
 const title=['我的衣橱','穿搭日历','衣橱分析','备份与恢复'][page]
 main.innerHTML='<header><h1>'+title+'</h1>'+(page===0?'<button class="primary" id="add">＋ 添加衣物</button>':'')+'</header>'
 if(page===0)wardrobe()
 else if(page===1){
  calendar(monthView,!!monthView)
  finder()
 }else if(page===2){
  analysis()
 }else{
 main.insertAdjacentHTML('beforeend','<article><h2>导出完整备份</h2><p>本机共 '+summary(items)+'。备份包含照片、价格、颜色、季节、去留、归档和穿搭日期及手动次数。文件未加密，请保存到「文件」中妥善保管。</p><button class="primary" id="export">保存备份文件</button></article><article><h2>从文件恢复</h2><p>确认后将替换当前衣橱，建议先导出备份。</p><label>选择衣序 JSON 备份<input type="file" id="restore" accept=".json,application/json"></label></article><p>衣物只存于当前设备。请先在 Safari 中分享 → 添加到主屏幕，再从图标打开并录入。浏览器与主屏幕的数据可能分开，换设备或清除数据前请备份。</p>')
 $('#restore').onchange=restore
 storagePanel()
 versionPanel()
 }
}
function calendar(view=date,expanded=false){
 const [year,month]=view.split('-').map(Number)
 const pad=n=>String(n).padStart(2,'0')
 const start=new Date(year,month-1,1).getDay()
 const count=new Date(year,month,0).getDate()
 const prefix=view.slice(0,7)
 const marked=new Set(items.flatMap(i=>i.days))
 const offset=n=>{
  const d=new Date(year,month-1+n,1)
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-01'
 }
 let cells=Array.from('一二三四五六日',x=>'<small>'+x+'</small>').join('')+'<span></span>'.repeat((start+6)%7)
 for(let j=1;j<=count;j++){
  const key=prefix+'-'+pad(j)
  cells+='<button data-day="'+key+'" aria-label="'+key+(marked.has(key)?' 有穿搭':'')+'" aria-pressed="'+(key===date)+'" class="'+(marked.has(key)?'marked':'')+'" '+(key>today()?'disabled':'')+'>'+j+'</button>'
 }
 const worn=items.filter(i=>daily(i,date))
 const label=date===today()?'今天 · '+date.slice(5).replace('-',' 月 ')+' 日':date
 main.insertAdjacentHTML('beforeend',`<article class="month">
 <header><strong>${label} · 已穿 ${worn.length} 件</strong>
 <button id="toggleMonth" style="width:auto;padding:0 10px;font-size:14px" aria-controls="dates" aria-expanded="false">展开日历</button></header>
 <div id="dates" hidden>
 <header style="margin-top:12px"><button aria-label="上个月" data-month="${offset(-1)}">‹</button>
 <strong>${year} 年 ${month} 月</strong>
 <button aria-label="下个月" data-month="${offset(1)}" ${offset(1)>today()?'disabled':''}>›</button>
 <button data-day="${today()}">今天</button></header><div class="week">${cells}</div></div></article>
 <p>点 ＋ 记录一次，点 − 撤销一次，自动保存。</p>
 <label style="display:flex;align-items:center;gap:12px;margin-bottom:14px">穿搭排序<select id="outfitOrder" style="flex:1;margin:0">${options(['最近购入','最近穿过','最近添加'],outfitOrder)}</select></label>
`)
 $('#outfitOrder').onchange=e=>{outfitOrder=e.target.value;try{localStorage.setItem('yixu-order',outfitOrder)}catch{}grid()}
 const toggle=$('#toggleMonth'),dates=$('#dates')
 toggle.onclick=()=>{
  dates.hidden=!dates.hidden
  toggle.setAttribute('aria-expanded',String(!dates.hidden))
  toggle.textContent=dates.hidden?'展开日历':'收起日历'
 }
 if(expanded)toggle.click()

}
// 只生成显示用缩略图。先跳过旧版补边，再从四周寻找连通的纯色背景。
const previews=new WeakMap()
// 本机照片先显示。只有能解码且包含图像内容的缩略图才替换它。
function showPhoto(img,item){
 const original=item.photo
 const cached=previews.get(item)
 img.onerror=()=>{
  img.onerror=img.onload=null
  previews.delete(item)
  img.src=original
 }
 if(!cached)img.onload=async()=>{
  img.onload=null
  if(!img.isConnected)return
  try{
   const url=thumbnail(img)
   if(!url.startsWith('data:image/jpeg;base64,'))return
   const preview=await decodePhoto(url)
   if(!img.isConnected||!hasContent(preview))return
   previews.set(item,url)
   img.src=url
  }catch{
   // 画布资源不足或解码失败时，原照片仍可用。
  }
 }
 img.src=cached||original
}
function hasContent(img){
 const probe=document.createElement('canvas')
 probe.width=probe.height=32
 const ctx=probe.getContext('2d')
 ctx.drawImage(img,0,0,32,32)
 const p=ctx.getImageData(0,0,32,32).data
 for(let i=4;i<p.length;i+=4){
  if(p[i+3]&&Math.max(Math.abs(p[i]-p[0]),Math.abs(p[i+1]-p[1]),Math.abs(p[i+2]-p[2]))>8)return true
 }
 return false
}
const nearCards=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting||!target.isConnected)continue
  nearCards.unobserve(target)
  showPhoto(target,shown[Number(target.dataset.index)])
 }
},{rootMargin:'600px 0px'})
function thumbnail(img){
 const canvas=document.createElement('canvas'),out=document.createElement('canvas')
 try{return drawThumbnail(img,canvas,out)}
 finally{canvas.width=out.width=0}
}
function drawThumbnail(img,canvas,out){
 const s=400,bg='#f2f1eb'
 canvas.width=canvas.height=s
 const ctx=canvas.getContext('2d')
 const scale=s/Math.max(img.naturalWidth,img.naturalHeight)
 const w=Math.round(img.naturalWidth*scale),h=Math.round(img.naturalHeight*scale)
 ctx.fillStyle=bg;ctx.fillRect(0,0,s,s)
 ctx.drawImage(img,Math.floor((s-w)/2),Math.floor((s-h)/2),w,h)
 const frame=ctx.getImageData(0,0,s,s),p=frame.data
 const near=(i,c,t)=>Math.max(Math.abs(p[i*4]-c[0]),Math.abs(p[i*4+1]-c[1]),Math.abs(p[i*4+2]-c[2]))<=t
 const paper=[242,241,235]
 let l=0,r=s-1,u=0,b=s-1
 const blank=(start,step)=>{
  for(let j=6;j<s-6;j+=3)if(!near(start+j*step,paper,5))return false
  return true
 }
 while(l<s/2&&blank(l,s))l++
 while(r>s/2&&blank(r,s))r--
 while(u<s/2&&blank(u*s,1))u++
 while(b>s/2&&blank(b*s,1))b--
 const width=r-l+1,height=b-u+1
 const corners=[u*s+l,u*s+r,b*s+l,b*s+r]
 const color=p.slice(4*corners[0],4*corners[0]+3)
 if(corners.every(i=>near(i,color,14))&&width>30&&height>30){
  const queue=new Int32Array(s*s)
  let end=0
  function add(i){
   if(p[i*4+3]&&near(i,color,17)){
    p[i*4+3]=0
    queue[end++]=i
   }
  }
  for(let x=l;x<=r;x++){add(u*s+x);add(b*s+x)}
  for(let y=u;y<=b;y++){add(y*s+l);add(y*s+r)}
  for(let j=0;j<end;j++){
   const i=queue[j]
   if(i%s>l)add(i-1)
   if(i%s<r)add(i+1)
   if(i>=(u+1)*s)add(i-s)
   if(i<b*s)add(i+s)
  }
  let x0=s,y0=s,x1=0,y1=0
  for(let y=u;y<=b;y++)for(let x=l;x<=r;x++)if(p[4*(y*s+x)+3]){
   x0=Math.min(x0,x);x1=Math.max(x1,x)
   y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  // 边缘有主体或前景过少时保留完整照片，避免误裁。
  if(x0>l&&x1<r&&y0>u&&y1<b&&end<width*height*.95){
   l=x0;r=x1;u=y0;b=y1
   ctx.putImageData(frame,0,0)
  }
 }
 out.width=out.height=s
 const dest=out.getContext('2d')
 dest.fillStyle=bg;dest.fillRect(0,0,s,s)
 const a=r-l+1,d=b-u+1,k=s*.84/Math.max(a,d)
 dest.drawImage(canvas,l,u,a,d,(s-a*k)/2,(s-d*k)/2,a*k,d*k)
 return out.toDataURL('image/jpeg',.9)
}
function grid(){
 nearCards?.disconnect()
 const base=items.filter(i=>page===1?i.bought<=date&&(!i.archive||date<i.archive.date||daily(i,date)):!!i.archive===archived)
 const list=base.filter(i=>matches(i,filters[page]))
 shown=list
 const lifetime=page===1&&filters[1].wear!=='不限次数'
 $('#found small').textContent=(lifetime?'按累计次数 · ':'')+'显示 '+list.length+' / '+base.length+' 件'
 $('#clear').hidden=JSON.stringify(filters[page])===JSON.stringify(blankFilter())
 if(selectingItems){
  const visible=new Set(list.map(i=>i.id))
  for(const id of selected)if(!visible.has(id))selected.delete(id)
  $('#batch').disabled=!selected.size
  $('#batch').textContent='批量设置 '+selected.size
  $('#all').textContent=selected.size&&selected.size===list.length?'取消全选':'全选结果'
 }
 if(page===1&&outfitOrder==='最近购入')list.sort((a,b)=>b.bought.localeCompare(a.bought))
 if(page===1&&outfitOrder==='最近穿过'){
  const last=new Map(list.map(i=>[i,i.days.reduce((latest,d)=>d>latest?d:latest,'')]))
  list.sort((a,b)=>last.get(b).localeCompare(last.get(a)))
 }
 $('section').innerHTML=list.map(i=>{
 const key=' data-id="'+i.id+'"'
 const content='<img style="background:#f2f1eb;object-fit:contain" alt="" '+(i.photo?'':'src="rail.svg"')+'><span class="caption">'+esc(i.name)+'</span><small>累计 '+total(i)+' 次'+(page===0?' · '+priceText(i):'')
 if(page===0){
  const on=selected.has(i.id)
  const card='<button class="card '+(on?'active':'')+'"'+key+(selectingItems?' aria-pressed="'+on+'"':'')+'>'+content+'</small>'+(i.archive?'<br><small>'+i.archive.type+' · '+i.archive.date+'</small>':'')+'</button>'
  return '<div class="piece">'+card+'</div>'
 }
 const n=daily(i,date)
 const info='<button class="card '+(n?'active':'')+'"'+key+'>'+content+' · '+cost(i)+'</small></button>'
 const controls=
 '<div class="step"><button aria-label="当天减一次"'+key+' data-step="-1" '+(!n?'disabled':'')+'>−</button><strong>'+n+' 次</strong><button aria-label="当天加一次"'+key+' data-step="1" '+(i.archive&&date>=i.archive.date?'disabled':'')+'>＋</button></div>'
 return '<div class="piece">'+info+controls+'</div>'
 }).join('')||'<p>'+(!base.length?(page?'当天没有可选衣物，请检查购入和归档日期。':archived?'暂无归档衣物':'暂无在用衣物'):'没有符合条件的衣物，请清空筛选重试。')+'</p>'
 if(list.some(i=>i.photo))$('section').querySelectorAll('.card img').forEach((img,j)=>{
  const item=list[j]
  if(!item.photo)return
  if(!nearCards||list.length<=20)return showPhoto(img,item)
  img.dataset.index=j
  nearCards.observe(img)
 })
}
document.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.tab){
  const next=+b.dataset.tab
  if(page!==next){
   positions[page]=scrollY
   endManage()
   page=next
   render()
   scrollTo(0,positions[page])
  }else scrollTo(0,0)
 }
 if(b.id==='add'||b.id==='first')editor()
 if(b.id==='export')backup()
 if(b.dataset.month){render(b.dataset.month);return}
 if(b.dataset.day){date=b.dataset.day;render();return}
 if(b.dataset.id){
  const i=items.find(x=>x.id===b.dataset.id)
  if(!i)return
  if(page===0&&selectingItems){
   if(selected.has(i.id))selected.delete(i.id)
   else selected.add(i.id)
   b.classList.toggle('active',selected.has(i.id))
   b.setAttribute('aria-pressed',selected.has(i.id))
   $('#batch').disabled=!selected.size
   $('#batch').textContent='批量设置 '+selected.size
   $('#all').textContent=selected.size===shown.length?'取消全选':'全选结果'
   return
  }
  if(page===0&&managing&&!e.target.closest('img'))return editor(i)
  if(page===2||page===0||b.classList.contains('card'))return detail(i)
  if(page!==1||!['1','-1'].includes(b.dataset.step))return
  if(clockDay!==today()&&date===clockDay){rollover();notify('已切换到今天，请重新确认');return}
  if(i.archive&&date>=i.archive.date&&b.dataset.step==='1')return notify('已归档，仅可撤销这天的记录')
  const updated=change(i,date,Number(b.dataset.step))
  save(items.map(x=>x===i?updated:x),'当日 '+daily(updated,date)+' 次 · 累计 '+total(updated)+' 次')
 }
}
const size=n=>n>=1048576?(n/1048576).toFixed(2)+' MB':(n/1024).toFixed(1)+' KB'
const usage=list=>list.reduce((n,i)=>n+i.photo.length,0)
async function decodePhoto(src){
 const img=new Image()
 img.src=src
 await img.decode()
 return img
}
function jpeg(canvas){
 const data=canvas.toDataURL('image/jpeg',.74)
 if(!data.startsWith('data:image/jpeg;base64,'))throw Error()
 return data
}
function storagePanel(){
 const before=usage(items)
 main.insertAdjacentHTML('beforeend',`<article><h2>照片占用 · 约 ${size(before)}</h2>
 <p>按本机照片编码大小估算。压缩只处理长边超过 480 像素的照片，保留原比例，跳过体积未变小的照片。</p>
 <p>压缩会降低画质，请先在上方保存完整备份。手机相册不受影响。</p>
 <button id="shrink" ${before?'':'disabled'}>压缩历史照片</button></article>`)
 $('#shrink').onclick=async()=>{
  modal.innerHTML='<h2>压缩历史照片</h2><p id="progress">计算中…</p><header><button id="stop">取消</button><button class="primary" id="apply" hidden>确认替换</button></header>'
  modal.style.padding='22px 22px calc(22px + env(safe-area-inset-bottom))'
  modal.showModal()
  modal.onclose=()=>{modal.style.padding='';modal.onclose=null}
  const progress=$('#progress'),next=items.slice(),canvas=document.createElement('canvas')
  $('#stop').onclick=()=>modal.close()
  let changed=0
  try{
   for(const [j,i] of items.entries()){
    if(!i.photo)continue
    progress.textContent='正在检查 '+(j+1)+' / '+items.length
    const img=await decodePhoto(i.photo)
    if(!modal.open||!progress.isConnected)return
    const scale=480/Math.max(img.width,img.height)
    if(scale>=1)continue
    canvas.width=Math.max(1,Math.round(img.width*scale))
    canvas.height=Math.max(1,Math.round(img.height*scale))
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    const photo=jpeg(canvas)
    if(photo.length<i.photo.length){next[j]={...i,photo};changed++}
   }
   if(!changed){progress.textContent='没有需要压缩的照片。';return}
   const after=usage(next)
   progress.textContent=changed+' 张可压缩。照片总量从 '+size(before)+' 降至 '+size(after)+'，预计节省 '+size(before-after)+'。请确认已备份，替换后须用备份恢复原图。'
   $('#apply').hidden=false
   $('#apply').onclick=()=>save(next,'已压缩 '+changed+' 张，节省 '+size(before-after))
  }catch{progress.textContent='照片读取失败，未替换任何照片。'}
 }
}
function colorName(r,g,b){
 const v=Math.max(r,g,b),d=v-Math.min(r,g,b)
 if(v<46)return '黑色'
 if(d<20)return v>231?'白色':v>156?'浅灰色':v<98?'深灰色':'灰色'
 const h=((v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360
 if(h<16||h>=340)return v>185&&d/v<0.55?'粉色':'红色'
 if(h<55&&d/v<0.32&&v>172)return '米色'
 if(h<52&&v<178)return '棕色'
 if(h<40)return '橙色'
 if(h<68)return '黄色'
 if(h<165)return '绿色'
 if(h<190)return '青色'
 if(h<256)return v<116?'深蓝色':'蓝色'
 return h<316?'紫色':'粉色'
}
const seasons=['春','夏','秋','冬']
function guessSeasons(text,kind){
 const named=seasons.filter(s=>text.includes(s))
 if(named.length)return named
 if(/羽绒|加绒|棉服|棉袄|雪地|保暖|厚款/.test(text))return ['冬']
 if(/短袖|背心|短裤|凉鞋|吊带|泳|防晒|沙滩/.test(text))return ['夏']
 if(/毛衣|羊绒|羊毛|大衣|围巾|靴/.test(text))return ['秋','冬']
 if(/卫衣|衬衫|长袖|风衣|夹克|薄款/.test(text))return ['春','秋']
 if(kind==='连衣裙')return ['春','夏','秋']
 if(kind==='外套')return ['春','秋','冬']
 if(kind==='上衣')return ['春','秋']
 return seasons
}
function seasonEditor(i){
 const group=$('#seasons'),buttons=[...group.querySelectorAll('button')]
 let manual=!!i.seasons,fileName=''
 const selected=()=>buttons.filter(b=>b.ariaPressed==='true').map(b=>b.textContent)
 function paint(values){
  for(const b of buttons){
   const on=values.includes(b.textContent)
   b.ariaPressed=String(on)
   b.className=on?'primary':''
  }
  $('#seasonHint').textContent=manual?'可多选，全部取消即为未标注':'根据名称、文件名和类别预选，可多选或取消'
 }
 function suggest(){
  if(!manual)paint(guessSeasons($('#name').value+' '+fileName,$('#kind').value))
 }
 buttons.forEach(b=>b.onclick=()=>{
  manual=true
  const current=selected(),s=b.textContent
  paint(current.includes(s)?current.filter(v=>v!==s):[...current,s])
 })
 $('#pic').addEventListener('change',e=>{fileName=e.target.files[0]?.name||'';suggest()})
 $('#name').addEventListener('input',suggest)
 $('#kind').addEventListener('change',suggest)
 if(i.seasons)paint(i.seasons)
 else suggest()
 return selected
}
function photoEditor(i){
 const field=$('#pic'),name=$('#name'),kind=$('#kind'),preview=$('.photo')
 const canvas=$('#crop'),ctx=canvas.getContext('2d'),zoom=$('#zoom'),btn=$('#save')
 let img,x=0,y=0,drag,edited=false,auto=!i.name
 const colorField=$('#color')
 let fixed=!!markedColor(i)
 colorField.onchange=()=>{
  fixed=true
  if(auto&&img)name.value=(colorField.value==='未标注'?'':colorField.value)+kind.value
 }
 function suggest(){
  if(!img||(!auto&&fixed))return
  const c=sampleColor(canvas)
  if(!fixed)colorField.value=(!auto&&titleColors(name.value)[0])||c
  if(auto)name.value=(colorField.value==='未标注'?'':colorField.value)+kind.value
 }
 if(i.photo&&!fixed&&colorOf(i)==='未标注'){
  decodePhoto(i.photo).then(pic=>{
   if(!fixed&&!img&&field.isConnected&&colorField.value==='未标注')colorField.value=sampleColor(pic)
  }).catch(()=>{})
 }
 const clip=$('#clip'),apply=$('#applyCrop')
 let box,source,view,before,selecting=false
 function mode(on){
  selecting=on;drag=box=null
  clip.textContent=on?'取消':'框选裁剪'
  btn.disabled=on;apply.hidden=!on
 }
 function corners(){
  const [l,t,w,h]=box
  return [[l,t],[l+w,t],[l,t+h],[l+w,t+h]]
 }
 function overlay(){
  $('#cropHint').textContent=!selecting?'拖动照片调整位置':box?'拖动原图，拖四角调大小，框外可重画':'拖出要保留的区域'
  apply.disabled=!box||Math.min(box[2],box[3])<24
  if(!box)return
  ctx.save()
  ctx.fillStyle='#0007';ctx.beginPath();ctx.rect(0,0,480,480);ctx.rect(...box);ctx.fill('evenodd')
  ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeRect(...box)
  ctx.fillStyle='#194e40'
  for(const [a,b] of corners()){
   ctx.beginPath();ctx.arc(a,b,10,0,Math.PI*2);ctx.fill();ctx.stroke()
  }
  ctx.restore()
 }
 function draw(){
  const [sx,sy,sw,sh]=source
  const scale=480*zoom.value/Math.max(sw,sh)
  const w=sw*scale,h=sh*scale
  const clamp=(offset,len)=>Math.max(-Math.abs(480-len)/2,Math.min(Math.abs(480-len)/2,offset))
  if(box){
   const [a,b,d,f]=box
   const bound=(offset,len,start,size)=>Math.min(start,Math.max(start+size-len,(480-len)/2+offset))-(480-len)/2
   x=bound(x,w,a,d);y=bound(y,h,b,f)
  }else{x=clamp(x,w);y=clamp(y,h)}
  view={left:(480-w)/2+x,top:(480-h)/2+y,scale}
  ctx.fillStyle='#f2f1eb';ctx.fillRect(0,0,480,480)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(img,sx,sy,sw,sh,view.left,view.top,w,h)
  if(!selecting)suggest()
  overlay()
 }
 function fit(){mode(false);x=y=0;zoom.value='1';draw()}
 function reset(){source=[0,0,img.naturalWidth,img.naturalHeight];fit()}
 clip.onclick=()=>{
  if(selecting)[x,y,zoom.value]=before
  else before=[x,y,zoom.value]
  mode(!selecting);draw()
 }
 function point(e){
  const r=canvas.getBoundingClientRect()
  return [(e.clientX-r.left)*480/r.width,(e.clientY-r.top)*480/r.height].map(v=>Math.max(0,Math.min(480,v)))
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary)return
  canvas.setPointerCapture(e.pointerId)
  const [a,b]=point(e)
  drag={a,b,x,y,pan:!selecting}
  if(!box)return
  const [l,t,w,h]=box,points=corners()
  const dist=([u,v])=>Math.hypot(u-a,v-b)
  const nearest=points.reduce((p,q)=>dist(p)<dist(q)?p:q)
  if(dist(nearest)<32){
   drag.a=2*l+w-nearest[0];drag.b=2*t+h-nearest[1]
  }else drag.pan=a>=l&&a<=l+w&&b>=t&&b<=t+h
 }
 canvas.onpointermove=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return
  const [a,b]=point(e),{a:u,b:v}=drag
  if(drag.pan){x=drag.x+a-u;y=drag.y+b-v}
  else{
   const {left,top,scale}=view
   const l=Math.max(left,Math.min(a,u)),t=Math.max(top,Math.min(b,v))
   const w=Math.min(left+source[2]*scale,Math.max(a,u))-l
   const h=Math.min(top+source[3]*scale,Math.max(b,v))-t
   if(Math.min(w,h)<24)return
   box=[l,t,w,h]
  }
  draw()
 }
 canvas.onpointerup=e=>{if(e.isPrimary)drag=null}
 apply.onclick=()=>{
  if(!box)return
  const [a,b,w,h]=box,{left,top,scale}=view
  const l=Math.max(a,left),t=Math.max(b,top)
  const width=Math.min(a+w,left+source[2]*scale)-l,height=Math.min(b+h,top+source[3]*scale)-t
  if(Math.min(width,height)<24){draw();return}
  source=[source[0]+(l-left)/scale,source[1]+(t-top)/scale,width/scale,height/scale]
  fit()
 }
 canvas.onlostpointercapture=()=>{if(drag&&selecting)draw();drag=null}
 async function load(file){
  const url=file?URL.createObjectURL(file):i.photo
  btn.disabled=field.disabled=true
  try{
   const decoded=await decodePhoto(url)
   if(!field.isConnected||!modal.open)return
   img=decoded
   preview.hidden=true;preview.style.display='none'
   $('#cropTools').hidden=false
   $('#recrop').hidden=true
   reset();edited=true
  }catch{alert('无法读取照片，请重选 JPG 或 PNG')}
  finally{if(file)URL.revokeObjectURL(url);field.value='';field.disabled=false;btn.disabled=selecting}
 }
 field.onchange=()=>{if(field.files[0])load(field.files[0])}
 $('#recrop').onclick=()=>load()
 $('#resetCrop').onclick=reset
 name.oninput=()=>{
  auto=!name.value.trim()
  if(!fixed)colorField.value=titleColors(name.value)[0]||(img?sampleColor(canvas):colorOf(i))
 }
 kind.onchange=suggest
 zoom.oninput=()=>{
  if(box)zoom.value=Math.ceil(Math.max(+zoom.value,box[2]/source[2]*Math.max(source[2],source[3])/480,box[3]/source[3]*Math.max(source[2],source[3])/480)*100)/100
  draw()
 }
 modal.onclose=()=>{img=null;modal.onclose=null}
 return ()=>edited?jpeg(canvas):i.photo
}
function purchaseDate(i){
 const field=$('#bought'),hint=$('#dateHint'),help=hint.textContent
 const first=[...i.days].sort()[0]
 function validate(){
  const d=fullDate(field.value)
  let error=''
  if(!/^\d{4}-\d\d-\d\d$/.test(d))error='请输入 6 位年月或 8 位年月日'
  else if(d.startsWith('0000')||!Number.isFinite(Date.parse(d))||!new Date(d).toISOString().startsWith(d))error='日期无效，请检查年月日'
  else if(d>today())error='购入日期不能晚于今天'
  else if(i.archive&&d>i.archive.date)error='不能晚于归档日期'
  else if(first&&d>first)error='不能晚于首次穿着日期 '+first
  field.setCustomValidity(error)
  hint.textContent=error||help
  hint.style.color=error?'#a43f26':''
 }
 field.onfocus=()=>requestAnimationFrame(()=>{if(document.activeElement===field)field.select()})
 field.oninput=()=>{
  const raw=field.value, digits=raw.replace(/\D/g,'')
  const n=raw.slice(0,field.selectionStart).replace(/\D/g,'').length
  field.value=digits.replace(/^(\d{4})(\d{2})(\d+)/,'$1-$2-$3').replace(/^(\d{4})(\d{1,2})$/,'$1-$2')
  const pos=n+Number(n>4)+Number(n>6)
  field.setSelectionRange(pos,pos)
  if(digits.length>=8)validate()
  else{field.setCustomValidity('');hint.textContent=help;hint.style.color=''}
 }
 field.onblur=field.oninvalid=validate
 $('#dateReset').onclick=()=>{field.value=shownDate(i);validate()}
 return validate
}
function editor(old,carry={}){

 const i=old||{id:crypto.randomUUID(),name:'',photo:'',bought:today(),days:[],added:today(),...carry}
 modal.innerHTML='<form><header><button type="button" id="cancel">取消</button><h2>'+(old?'衣物详情':'添加衣物')+'</h2><button class="primary" id="save">保存</button></header><img class="photo" style="object-fit:contain" src="'+(i.photo||'rail.svg')+'"><button type="button" id="recrop" '+(i.photo?'':'hidden')+'>调整已有照片</button><label>衣物照片（可选）<input id="pic" type="file" accept="image/*"></label><small>习惯系统裁剪？先在「照片」中编辑并点完成，再选图。</small><div id="cropTools" hidden><canvas aria-label="拖动调整构图" width="480" height="480" id="crop" style="display:block;width:100%;max-width:340px;margin:auto;border-radius:16px;touch-action:none"></canvas><small id="cropHint">拖动照片调整位置</small><header><button type="button" class="primary" id="applyCrop" hidden>确认裁剪</button><button type="button" id="clip">框选裁剪</button><button type="button" id="resetCrop">重置</button></header><label>缩放<input type="range" id="zoom" min="1" max="4" step="0.01" value="1" style="padding:0;accent-color:#194e40"></label><small>按画面中心主色和类别命名，可自行修改。保存为 480 × 480 缩略图。</small></div><label>名称<input required maxlength="80" id="name" placeholder="选图后自动命名，可修改" value="'+esc(i.name)+'"></label><label>类别<select id="kind">'+options(kinds,i.kind)+'</select></label><label>主色<select id="color">'+options(['未标注',...colors],colorOf(i))+'</select></label><div>适穿季节</div><div id="seasons" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0">'+seasons.map(s=>'<button type="button">'+s+'</button>').join('')+'</div><small id="seasonHint" style="display:block;margin-bottom:16px"></small><label for="price" style="display:block">购入价格（元）<input placeholder="留空表示价格未知" id="price" type="number" inputmode="decimal" min="0" max="999999999" step="0.01" value="'+(old&&!i.unknown?i.price/100:'')+'"></label><label>购入日期<input required type="text" inputmode="numeric" autocomplete="off" id="bought" placeholder="YYYY-MM-DD" aria-describedby="dateHint" style="margin-bottom:0" value="'+shownDate(i)+'"></label><div style="display:flex;align-items:center;gap:8px;margin:4px 0 12px"><small id="dateHint" style="flex:1">输入 201905 或 20190508，旧衣可只记年月</small><button type="button" id="dateReset" style="font-size:14px">'+(old?'恢复原日期':'今天')+'</button></div><div class="adjust"><strong>累计穿着次数</strong><div class="step"><button type="button" id="less" aria-label="累计减一次">−</button><input aria-label="累计穿着次数" id="times" type="number" inputmode="numeric" required min="'+dated(i)+'" max="999999999" value="'+total(i)+'"><button type="button" id="more" aria-label="累计加一次">＋</button></div><small id="detail"></small><p>可直接输入累计次数。要减少已有的日历记录，请到对应日期点减号。</p></div><label>去留<select id="choice">'+options(choices,i.choice)+'</select></label><div class="ticks"><label><input type="checkbox" id="special" '+(i.special?'checked':'')+'>特殊用途，不作闲置提醒</label></div><p>最近记录 '+([...i.days].sort().pop()||'暂无')+'</p>'+(old?'<button type="button" id="remove" style="color:#a43f26">删除衣物</button>':'<div class="ticks"><label><input type="checkbox" id="carry" '+(carry.kind?'checked':'')+'>下一件沿用类别和季节</label></div><button id="again" style="width:100%">保存并继续添加</button>')+'</form>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
 $('#cancel').onclick=()=>modal.close()
 const validateDate=purchaseDate(i)
 const times=$('#times')
 function refresh(){
  const n=times.valueAsNumber
  $('#less').disabled=!(n>dated(i))
  $('#detail').textContent=times.validity.valid?'日历 '+dated(i)+' 次 ＋ 手动 '+(n-dated(i))+' 次 · '+(!$('#price').value?'价格未知':n?money(Math.round(Number($('#price').value)*100)/n)+'/次':'还没穿过'):'累计次数不能小于日历记录的 '+dated(i)+' 次'
 }
 $('#less').onclick=()=>{times.stepDown();refresh()}
 $('#more').onclick=()=>{times.stepUp();refresh()}
 times.oninput=$('#price').oninput=refresh
 refresh()
 const getPhoto=photoEditor(i),getSeasons=seasonEditor(i)
 if(old)$('#remove').onclick=()=>{if(confirm('删除这件衣物与所有穿着记录？'))save(items.filter(x=>x!==old),'已删除衣物',null,true)}
 $('form').onsubmit=e=>{
 e.preventDefault()
 validateDate()
 if(!$('#bought').reportValidity())return
 let photo
 try{photo=getPhoto()}catch{return alert('照片处理失败，请重新选图。')}
 const name=$('#name').value.trim()
 if(!name)return alert('请输入名称')
 if($('#save').disabled)return
 const bought=$('#bought').value
 const updated={...i,manual:times.valueAsNumber-dated(i),name,photo,seasons:getSeasons(),price:Math.round(Number($('#price').value)*100),unknown:!$('#price').value,color:$('#color').value,special:$('#special').checked,kind:$('#kind').value,bought:fullDate(bought),monthOnly:bought.length===7,choice:$('#choice').value}
 const again=e.submitter?.id==='again',carryNext=again&&$('#carry').checked?{kind:updated.kind,seasons:updated.seasons}:{}
 if(!old){archived=false;endManage()}
 save(old?items.map(x=>x===old?updated:x):[updated,...items],'已保存到本机',again?()=>editor(null,carryNext):null)
 }
}
function summary(a){return a.length+' 件衣物、'+a.reduce((s,i)=>s+total(i),0)+' 次穿着、'+a.filter(i=>i.photo).length+' 张照片'}
async function backup(){
 const file=new File([JSON.stringify({format:'yixu-2',items})],'Yixu-'+today()+'.json',{type:'application/json'})
 if(navigator.canShare?.({files:[file]})){
 try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function validDate(d){return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today()&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)}
function valid(data){
 const a=data.items
 return ['yixu-1','yixu-2'].includes(data.format)&&Array.isArray(a)&&new Set(a.map(i=>i.id)).size===a.length&&a.every(i=>
 typeof i.id==='string'&&/^[a-f0-9-]{36}$/.test(i.id)&&typeof i.name==='string'&&i.name.trim()&&i.name.length<=80&&kinds.includes(i.kind)&&choices.includes(i.choice)&&Number.isSafeInteger(i.price)&&i.price>=0&&i.price<=99999999900&&validDate(i.bought)&&Array.isArray(i.days)&&new Set(i.days).size===i.days.length&&i.days.every(d=>validDate(d)&&d>=i.bought)&&
 (i.color===undefined||[...colors,'未标注'].includes(i.color))&&
 ['unknown','monthOnly','special'].every(k=>i[k]===undefined||typeof i[k]==='boolean')&&
 (!i.unknown||i.price===0)&&(!i.monthOnly||i.bought.endsWith('-01'))&&
 (i.added===undefined||validDate(i.added))&&
 (i.archive===undefined||validArchive(i))&&
 (i.seasons===undefined||Array.isArray(i.seasons)&&i.seasons.length<=4&&i.seasons.every(s=>seasons.includes(s)))&&
 (i.manual===undefined||Number.isSafeInteger(i.manual)&&i.manual>=0)&&
 (i.extra===undefined||i.extra&&typeof i.extra==='object'&&!Array.isArray(i.extra)&&Object.entries(i.extra).every(([d,v])=>i.days.includes(d)&&Number.isSafeInteger(v)&&v>0))&&Number.isSafeInteger(total(i))&&typeof i.photo==='string'&&(!i.photo||/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(i.photo)))
}
async function restore(e){
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 try{
 const data=JSON.parse(await f.text())
 if(!valid(data))throw Error()
 for(const i of data.items)if(i.photo){const img=new Image();img.src=i.photo;await img.decode()}
 if(confirm('备份含 '+summary(data.items)+'。将覆盖本机的 '+summary(items)+'，确认恢复？'))save(data.items)
 }catch{alert('备份格式或照片有误，原数据未更改。')}
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>$('#status').textContent='本机存储 · 可离线').catch(()=>$('#status').textContent='仅存本机 · 离线未就绪')
