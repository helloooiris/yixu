'use strict'
const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const kinds=['上衣','裤子','下装','连衣裙','外套','鞋履','包袋','配饰','其他'], choices=['未决定','保留','再观察','考虑转出']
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
const cost=i=>total(i)?money(i.price/total(i))+'/次':'还没穿过'
const positions=[0,0,0,0]
let outfitOrder='最近购入'
let season='全部季节'
let query='',category='全部类别',managing=false
let items=[],page=0,date=today(),db,timer
function notify(s){clearTimeout(timer);$('#msg').textContent=s;$('#msg').hidden=false;timer=setTimeout(()=>$('#msg').hidden=true,3000)}
const openDB=indexedDB.open('yixu',1)
openDB.onupgradeneeded=()=>openDB.result.createObjectStore('closet')
openDB.onerror=()=>main.textContent='本地存储不可用，请检查 Safari 存储设置。'
openDB.onsuccess=()=>{
 db=openDB.result
 const r=db.transaction('closet').objectStore('closet').get('all')
 r.onsuccess=()=>{items=r.result||[];render()}
 r.onerror=()=>main.textContent='读取失败，请重试。'
}
function save(next,message='已保存到本机'){
 main.inert=modal.inert=true
 const t=db.transaction('closet','readwrite')
 t.oncomplete=()=>{main.inert=modal.inert=false;items=next;modal.close();render();notify(message)}
 t.onabort=()=>{main.inert=modal.inert=false;alert('未保存，请检查本机剩余空间。')}
 t.objectStore('closet').put(next,'all')
}
const icons=['M3 21V3H21V21ZM12 3V21M9 10V14M15 10V14','M3 6H21V21H3ZM7 3V8M17 3V8M3 11H21M8 16L11 18L16 14','M4 20V12M12 20V4M20 20V8','M4 4H16L20 8V21H4ZM8 4V10H16V4M8 20V14H16V20']
const options=(a,v)=>a.map(x=>'<option '+(v===x?'selected':'')+'>'+x+'</option>').join('')
const image=i=>'<img style="object-fit:contain;background:#f2f1eb" alt="" src="'+(i.photo||'rail.svg')+'">'
// 发布时在此表首行加入版本和更新说明，最后同步发布 sw.js 中的版本号。
const releases=[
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

function render(monthView){
 $('nav').innerHTML=['衣橱','穿搭','分析','备份'].map((s,j)=>'<button class="'+(j===page?'on':'')+'" data-tab="'+j+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[j]+'"/></svg>'+s+'</button>').join('')
 const title=['我的衣橱','穿搭日历','衣橱分析','备份与恢复'][page]
 main.innerHTML='<header><h1>'+title+'</h1>'+(page===0?'<button class="primary" id="add">＋ 添加衣物</button>':'')+'</header>'
 if(page===0){
 main.insertAdjacentHTML('beforeend','<div class="stats"><div><small>衣物总数</small><b>'+items.length+' 件</b></div><div><small>累计购入</small><b>'+money(items.reduce((s,i)=>s+i.price,0))+'</b></div><div><small>尚未穿过</small><b>'+items.filter(i=>!total(i)).length+' 件</b></div></div>'+(items.length?'<input type="search" placeholder="买之前，搜搜款式、颜色或类别"><header style="margin-bottom:14px"><select id="category" aria-label="筛选衣物类别" style="width:auto;flex:1;margin:0">'+options(['全部类别',...kinds],category)+'</select><select id="season" aria-label="筛选季节" style="width:auto;flex:1;margin:0">'+options(['全部季节',...seasons,'未标注'],season)+'</select><button id="manage"  aria-pressed="'+managing+'">'+(managing?'完成':'管理')+'</button></header><section class="grid"></section>':'<div class="empty"><img src="rail.svg" alt="衣架上的三件衣物"><h2>从最常穿的那件开始</h2><p>记下价格，每穿一次，看看单次成本的变化。</p><button class="primary" id="first">添加第一件衣物</button></div>'))
 if(items.length){
  $('input').value=query
  $('input').oninput=grid
  $('#season').onchange=e=>{season=e.target.value;grid()}
  $('#category').onchange=e=>{category=e.target.value;grid()}
  $('#manage').onclick=e=>{
   managing=!managing
   e.currentTarget.textContent=managing?'完成':'管理'
   e.currentTarget.setAttribute('aria-pressed',managing)
   grid()
  }
  grid()
 }
 }else if(page===1){
 calendar(monthView,!!monthView)
 grid()
 }else if(page===2){
 const worn=items.filter(i=>total(i)).sort((a,b)=>total(b)-total(a))
 const low=items.filter(i=>Date.parse(today())-Date.parse(i.bought)>=30*86400000&&total(i)<2).sort((a,b)=>b.price-a.price)
 const max=worn.length?total(worn[0]):0
 function rank(title,list,note,bars=false){
 main.insertAdjacentHTML('beforeend','<article><h2>'+title+'</h2><p>'+note+'</p>'+list.map(i=>'<button class="row" data-id="'+i.id+'">'+image(i)+'<span>'+esc(i.name)+'<br><small>'+money(i.price)+' · '+i.choice+'</small>'+(bars?'<progress value="'+total(i)+'" max="'+max+'"></progress>':'')+'</span><strong>'+total(i)+' 次<br>'+cost(i)+'</strong></button>').join('')+'</article>')}
 rank('穿得最多',worn,worn.length?'按已记录的穿着次数排列':'记录穿搭日历后查看排行。',true)
 rank('可能的冲动消费',low,'购入满 30 天且穿着不足 2 次，共 '+low.length+' 件，合计 '+money(low.reduce((s,i)=>s+i.price,0))+'。请结合季节和用途判断。')
 if(worn.length)rank('单次成本最低',worn.sort((a,b)=>a.price/total(a)-b.price/total(b)),'购入价 ÷ 穿着次数')
 }else{
 main.insertAdjacentHTML('beforeend','<article><h2>导出完整备份</h2><p>本机共 '+summary(items)+'。备份包含照片、价格、去留和穿搭日期及手动次数。文件未加密，请保存到「文件」中妥善保管。</p><button class="primary" id="export">保存备份文件</button></article><article><h2>从文件恢复</h2><p>确认后将替换当前衣橱，建议先导出备份。</p><label>选择衣序 JSON 备份<input type="file" id="restore" accept=".json,application/json"></label></article><p>衣物只存于当前设备。请先在 Safari 中分享 → 添加到主屏幕，再从图标打开并录入。浏览器与主屏幕的数据可能分开，换设备或清除数据前请备份。</p>')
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
 <section class="grid"></section>`)
 $('#outfitOrder').onchange=e=>{outfitOrder=e.target.value;grid()}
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
function thumbnail(img){
 const s=400,bg='#f2f1eb'
 const canvas=document.createElement('canvas')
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
 const out=document.createElement('canvas')
 out.width=out.height=s
 const dest=out.getContext('2d')
 dest.fillStyle=bg;dest.fillRect(0,0,s,s)
 const a=r-l+1,d=b-u+1,k=s*.84/Math.max(a,d)
 dest.drawImage(canvas,l,u,a,d,(s-a*k)/2,(s-d*k)/2,a*k,d*k)
 return out.toDataURL('image/jpeg',.9)
}
function grid(){
 const list=items.filter(i=>page===1?i.bought<=date:(category==="全部类别"||category===i.kind)&&(season==='全部季节'||(season==='未标注'?!i.seasons?.length:i.seasons?.includes(season)))&&(i.kind+i.name).toLowerCase().includes($('input').value.trim().toLowerCase()))
 if(page===1&&outfitOrder==='最近购入')list.sort((a,b)=>b.bought.localeCompare(a.bought))
 if(page===1&&outfitOrder==='最近穿过'){
  const last=new Map(list.map(i=>[i,i.days.reduce((latest,d)=>d>latest?d:latest,'')]))
  list.sort((a,b)=>last.get(b).localeCompare(last.get(a)))
 }
 $('section').innerHTML=list.map(i=>{
 const key=' data-id="'+i.id+'"'
 const content='<img loading="lazy" style="background:#f2f1eb" alt="" src="'+(previews.get(i)||i.photo||'rail.svg')+'">'+esc(i.name)+'<br><small>累计 '+total(i)+' 次'+(page===0?' · '+money(i.price):'')
 if(page===0){
  const card=managing?'<button class="card"'+key+'>'+content+' · 编辑</small></button>':'<div class="card">'+content+'</small></div>'
  return '<div class="piece">'+card+'</div>'
 }
 const n=daily(i,date)
 const info='<div class="card '+(n?'active':'')+'">'+content+' · '+cost(i)+'</small></div>'
 const controls=
 '<div class="step"><button aria-label="当天减一次"'+key+' data-step="-1" '+(!n?'disabled':'')+'>−</button><strong>'+n+' 次</strong><button aria-label="当天加一次"'+key+' data-step="1">＋</button></div>'
 return '<div class="piece">'+info+controls+'</div>'
 }).join('')||'<p>'+(page?'当天没有可选衣物，请先添加衣物或检查购入日期。':'没有找到相似衣物')+'</p>'
 if(list.some(i=>i.photo))$('section').querySelectorAll('.card img').forEach((img,j)=>{
  const item=list[j]
  if(!item.photo||previews.has(item))return
  img.onload=()=>{
   img.onload=null
   if(!img.isConnected)return
   const url=thumbnail(img)
   previews.set(item,url)
   img.src=url
  }
 })
}
document.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.tab){
  const next=+b.dataset.tab
  if(page!==next){
   positions[page]=scrollY
   if(page===0) query=$('input[type=search]')?.value||''
   managing=false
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
  if(page===2||page===0&&managing)return editor(i)
  if(page!==1||!['1','-1'].includes(b.dataset.step))return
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
 function suggest(){
  if(!img||!auto)return
  const pixels=ctx.getImageData(120,120,240,240).data,votes={}
  for(let j=0;j<pixels.length;j+=76){
   const c=colorName(pixels[j],pixels[j+1],pixels[j+2])
   votes[c]=(votes[c]||0)+1
  }
  name.value=Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0]+kind.value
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
 name.oninput=()=>{auto=!name.value.trim()}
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
  const d=field.value
  let error=''
  if(!/^\d{4}-\d\d-\d\d$/.test(d))error='请输入 8 位数字，如 20190508'
  else if(d.startsWith('0000')||!Number.isFinite(Date.parse(d))||!new Date(d).toISOString().startsWith(d))error='日期无效，请检查年月日'
  else if(d>today())error='购入日期不能晚于今天'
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
 $('#dateReset').onclick=()=>{field.value=i.bought;validate()}
 return validate
}
function editor(old){
 const i=old||{id:crypto.randomUUID(),name:'',photo:'',bought:today(),days:[]}
 modal.innerHTML='<form><header><button type="button" id="cancel">取消</button><h2>'+(old?'衣物详情':'添加衣物')+'</h2><button class="primary" id="save">保存</button></header><img class="photo" style="object-fit:contain" src="'+(i.photo||'rail.svg')+'"><button type="button" id="recrop" '+(i.photo?'':'hidden')+'>调整已有照片</button><label>衣物照片（可选）<input id="pic" type="file" accept="image/*"></label><small>习惯系统裁剪？先在「照片」中编辑并点完成，再选图。</small><div id="cropTools" hidden><canvas aria-label="拖动调整构图" width="480" height="480" id="crop" style="display:block;width:100%;max-width:340px;margin:auto;border-radius:16px;touch-action:none"></canvas><small id="cropHint">拖动照片调整位置</small><header><button type="button" class="primary" id="applyCrop" hidden>确认裁剪</button><button type="button" id="clip">框选裁剪</button><button type="button" id="resetCrop">重置</button></header><label>缩放<input type="range" id="zoom" min="1" max="4" step="0.01" value="1" style="padding:0;accent-color:#194e40"></label><small>按画面中心主色和类别命名，可自行修改。保存为 480 × 480 缩略图。</small></div><label>名称<input required maxlength="80" id="name" placeholder="选图后自动命名，可修改" value="'+esc(i.name)+'"></label><label>类别<select id="kind">'+options(kinds,i.kind)+'</select></label><div>适穿季节</div><div id="seasons" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0">'+seasons.map(s=>'<button type="button">'+s+'</button>').join('')+'</div><small id="seasonHint" style="display:block;margin-bottom:16px"></small><label for="price" style="display:block">购入价格（元）<input required id="price" type="number" inputmode="decimal" min="0" max="999999999" step="0.01" value="'+(old?i.price/100:'')+'"></label><label>购入日期<input required type="text" inputmode="numeric" autocomplete="off" id="bought" placeholder="YYYY-MM-DD" aria-describedby="dateHint" style="margin-bottom:0" value="'+i.bought+'"></label><div style="display:flex;align-items:center;gap:8px;margin:4px 0 12px"><small id="dateHint" style="flex:1">连续输入 8 位，如 20190508</small><button type="button" id="dateReset" style="font-size:14px">'+(old?'恢复原日期':'今天')+'</button></div><div class="adjust"><strong>累计穿着次数</strong><div class="step"><button type="button" id="less" aria-label="累计减一次">−</button><input aria-label="累计穿着次数" id="times" type="number" inputmode="numeric" required min="'+dated(i)+'" max="999999999" value="'+total(i)+'"><button type="button" id="more" aria-label="累计加一次">＋</button></div><small id="detail"></small><p>可直接输入累计次数。要减少已有的日历记录，请到对应日期点减号。</p></div><label>去留<select id="choice">'+options(choices,i.choice)+'</select></label><p>最近记录 '+([...i.days].sort().pop()||'暂无')+'</p>'+(old?'<button type="button" id="remove" style="color:#a43f26">删除衣物</button>':'')+'</form>'
 modal.showModal();modal.scrollTop=0
 $('#cancel').onclick=()=>modal.close()
 const validateDate=purchaseDate(i)
 const times=$('#times')
 function refresh(){
  const n=times.valueAsNumber
  $('#less').disabled=!(n>dated(i))
  $('#detail').textContent=times.validity.valid?'日历 '+dated(i)+' 次 ＋ 手动 '+(n-dated(i))+' 次 · '+(n?money(Math.round(Number($('#price').value)*100)/n)+'/次':'还没穿过'):'累计次数不能小于日历记录的 '+dated(i)+' 次'
 }
 $('#less').onclick=()=>{times.stepDown();refresh()}
 $('#more').onclick=()=>{times.stepUp();refresh()}
 times.oninput=$('#price').oninput=refresh
 refresh()
 const getPhoto=photoEditor(i),getSeasons=seasonEditor(i)
 if(old)$('#remove').onclick=()=>{if(confirm('删除这件衣物与所有穿着记录？'))save(items.filter(x=>x!==old))}
 $('form').onsubmit=e=>{
 e.preventDefault()
 validateDate()
 if(!$('#bought').reportValidity())return
 let photo
 try{photo=getPhoto()}catch{return alert('照片处理失败，请重新选图。')}
 const name=$('#name').value.trim()
 if(!name)return alert('请输入名称')
 query=''
 managing=false
 category='全部类别'
 season='全部季节'
 const updated={...i,manual:times.valueAsNumber-dated(i),name,photo,seasons:getSeasons(),price:Math.round(Number($('#price').value)*100),kind:$('#kind').value,bought:$('#bought').value,choice:$('#choice').value}
 save(old?items.map(x=>x===old?updated:x):[updated,...items])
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
function validDate(d){return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today()&&new Date(d).toISOString().startsWith(d)}
function valid(data){
 const a=data.items
 return ['yixu-1','yixu-2'].includes(data.format)&&Array.isArray(a)&&new Set(a.map(i=>i.id)).size===a.length&&a.every(i=>
 typeof i.id==='string'&&/^[a-f0-9-]{36}$/.test(i.id)&&typeof i.name==='string'&&i.name.trim()&&i.name.length<=80&&kinds.includes(i.kind)&&choices.includes(i.choice)&&Number.isSafeInteger(i.price)&&i.price>=0&&i.price<=99999999900&&validDate(i.bought)&&Array.isArray(i.days)&&new Set(i.days).size===i.days.length&&i.days.every(d=>validDate(d)&&d>=i.bought)&&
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
