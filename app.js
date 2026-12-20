'use strict'
const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const kinds=['上衣','下装','连衣裙','外套','鞋履','包袋','配饰','其他'], choices=['未决定','保留','再观察','考虑转出']
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
const money=c=>'¥'+(c/100).toFixed(2).replace(/\.00$/,'')
const cost=i=>i.days.length?money(i.price/i.days.length)+'/次':'还没穿过'
const positions=[0,0,0,0]
let query=''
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
function save(next){
 main.inert=modal.inert=true
 const t=db.transaction('closet','readwrite')
 t.oncomplete=()=>{main.inert=modal.inert=false;items=next;modal.close();render();notify('已保存到本机')}
 t.onabort=()=>{main.inert=modal.inert=false;alert('未保存，请检查本机剩余空间。')}
 t.objectStore('closet').put(next,'all')
}
const icons=['M3 21V3H21V21ZM12 3V21M9 10V14M15 10V14','M3 6H21V21H3ZM7 3V8M17 3V8M3 11H21M8 16L11 18L16 14','M4 20V12M12 20V4M20 20V8','M4 4H16L20 8V21H4ZM8 4V10H16V4M8 20V14H16V20']
const options=(a,v)=>a.map(x=>'<option '+(v===x?'selected':'')+'>'+x+'</option>').join('')
const image=i=>'<img alt="" src="'+(i.photo||'rail.svg')+'">'
function render(){
 $('nav').innerHTML=['衣橱','穿搭','分析','备份'].map((s,j)=>'<button class="'+(j===page?'on':'')+'" data-tab="'+j+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[j]+'"/></svg>'+s+'</button>').join('')
 const title=['我的衣橱','每日穿搭','衣橱分析','备份与恢复'][page]
 main.innerHTML='<header><h1>'+title+'</h1>'+(page===0?'<button class="primary" id="add">＋ 添加衣物</button>':'')+'</header>'
 if(page===0){
 main.insertAdjacentHTML('beforeend','<div class="stats"><div><small>衣物总数</small><b>'+items.length+' 件</b></div><div><small>累计购入</small><b>'+money(items.reduce((s,i)=>s+i.price,0))+'</b></div><div><small>尚未穿过</small><b>'+items.filter(i=>!i.days.length).length+' 件</b></div></div>'+(items.length?'<input type="search" placeholder="买之前，搜搜款式、颜色或类别"><section class="grid"></section>':'<div class="empty"><img src="rail.svg" alt="衣架上的三件衣物"><h2>从最常穿的那件开始</h2><p>记下价格，每穿一次，看看单次成本的变化。</p><button class="primary" id="first">添加第一件衣物</button></div>'))
 if(items.length){$('input').value=query;$('input').oninput=grid;grid()}
 }else if(page===1){
 main.insertAdjacentHTML('beforeend','<input type="date" max="'+today()+'" value="'+date+'"><p>已穿 '+items.filter(i=>i.days.includes(date)).length+' 件 · 点选保存，再点撤销</p><section class="grid"></section>')
 $('input').onchange=e=>{date=e.target.value&&e.target.value<=today()?e.target.value:today();render()};grid()
 }else if(page===2){
 const worn=items.filter(i=>i.days.length).sort((a,b)=>b.days.length-a.days.length)
 const low=items.filter(i=>Date.parse(today())-Date.parse(i.bought)>=30*86400000&&i.days.length<2).sort((a,b)=>b.price-a.price)
 const max=worn[0]?.days.length
 function rank(title,list,note,bars=false){
 main.insertAdjacentHTML('beforeend','<article><h2>'+title+'</h2><p>'+note+'</p>'+list.map(i=>'<button class="row" data-id="'+i.id+'">'+image(i)+'<span>'+esc(i.name)+'<br><small>'+money(i.price)+' · '+i.choice+'</small>'+(bars?'<progress value="'+i.days.length+'" max="'+max+'"></progress>':'')+'</span><strong>'+i.days.length+' 次<br>'+cost(i)+'</strong></button>').join('')+'</article>')}
 rank('穿得最多',worn,worn.length?'按已记录的穿着天数排列':'记录每日穿搭后查看排行。',true)
 rank('可能的冲动消费',low,'购入满 30 天且穿着不足 2 次，共 '+low.length+' 件，合计 '+money(low.reduce((s,i)=>s+i.price,0))+'。请结合季节和用途判断。')
 if(worn.length)rank('单次成本最低',worn.sort((a,b)=>a.price/a.days.length-b.price/b.days.length),'购入价 ÷ 穿着天数')
 }else{
 main.insertAdjacentHTML('beforeend','<article><h2>导出完整备份</h2><p>本机共 '+summary(items)+'。备份包含照片、价格、去留和全部穿搭日期。文件未加密，请保存到「文件」中妥善保管。</p><button class="primary" id="export">保存备份文件</button></article><article><h2>从文件恢复</h2><p>确认后将替换当前衣橱，建议先导出备份。</p><label>选择衣序 JSON 备份<input type="file" id="restore" accept=".json,application/json"></label></article><p>衣物只存于当前设备。请先在 Safari 中分享 → 添加到主屏幕，再从图标打开并录入。浏览器与主屏幕的数据可能分开，换设备或清除数据前请备份。</p>')
 $('#restore').onchange=restore
 }
}
function grid(){
 const list=items.filter(i=>page===1?i.bought<=date:(i.kind+i.name).toLowerCase().includes($('input').value.trim().toLowerCase()))
 $('section').innerHTML=list.map(i=>{
 const on=page===1&&i.days.includes(date)
 return '<button '+(page===1?'aria-pressed="'+!!on+'" ':'')+'class="card '+(on?'active':'')+'" data-id="'+i.id+'">'+image(i)+esc(i.name)+'<br><small>'+i.kind+' · '+i.days.length+' 次 · '+cost(i)+'</small></button>'
 }).join('')||'<p>'+(page?'当天没有可选衣物，请先添加衣物或检查购入日期。':'没有找到相似衣物')+'</p>'
}
document.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.tab){
  const next=+b.dataset.tab
  if(page!==next){
   positions[page]=scrollY
   if(page===0) query=$('input[type=search]')?.value||''
   page=next
   render()
   scrollTo(0,positions[page])
  }else scrollTo(0,0)
 }
 if(b.id==='add'||b.id==='first')editor()
 if(b.id==='export')backup()
 if(b.dataset.id){
 const i=items.find(x=>x.id===b.dataset.id)
 if(page!==1)return editor(i)
 const days=i.days.includes(date)?i.days.filter(d=>d!==date):[...i.days,date]
 save(items.map(x=>x===i?{...i,days}:x))
 }
}
async function photoData(f){
 const img=new Image(),url=URL.createObjectURL(f)
 try{img.src=url;await img.decode()
 const canvas=document.createElement('canvas'),scale=Math.min(1,800/Math.max(img.width,img.height))
 canvas.width=img.width*scale;canvas.height=img.height*scale
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
 return canvas.toDataURL('image/jpeg',0.8)
 }finally{URL.revokeObjectURL(url)}
}
function editor(old){
 const i=old||{id:crypto.randomUUID(),name:'',photo:'',bought:today(),days:[]}
 modal.innerHTML='<form><header><button type="button" id="cancel">取消</button><h2>'+(old?'衣物详情':'添加衣物')+'</h2><button class="primary" id="save">保存</button></header><img class="photo" src="'+(i.photo||'rail.svg')+'"><label>衣物照片（可选）<input id="pic" type="file" accept="image/*"></label><label>名称<input required maxlength="80" id="name" placeholder="如 米白亚麻衬衫" value="'+esc(i.name)+'"></label><label>类别<select id="kind">'+options(kinds,i.kind)+'</select></label><label>购入价（元）<input required id="price" type="number" inputmode="decimal" min="0" max="999999999" step="0.01" value="'+(old?i.price/100:'')+'"></label><label>购入日期<input required type="date" id="bought" max="'+([...i.days].sort()[0]||today())+'" value="'+i.bought+'"></label><label>去留<select id="choice">'+options(choices,i.choice)+'</select></label><p>'+i.days.length+' 次 · '+cost(i)+' · 最近穿着 '+([...i.days].sort().pop()||'暂无')+'</p>'+(old?'<button type="button" id="remove" style="color:#a43f26">删除衣物</button>':'')+'</form>'
 modal.showModal();modal.scrollTop=0
 $('#cancel').onclick=()=>modal.close()
 let photo=i.photo
 $('#pic').onchange=async e=>{
 if(!e.target.files.length)return
 const btn=$('#save'),preview=$('.photo');btn.disabled=true
 try{photo=await photoData(e.target.files[0]);preview.src=photo}catch{alert('无法读取照片，请重选 JPG 或 PNG')}finally{btn.disabled=false}
 }
 if(old)$('#remove').onclick=()=>{if(confirm('删除这件衣物与所有穿着记录？'))save(items.filter(x=>x!==old))}
 $('form').onsubmit=e=>{
 e.preventDefault()
 const name=$('#name').value.trim()
 if(!name)return alert('请输入名称')
 query=''
 save([{...i,name,photo,price:Math.round(Number($('#price').value)*100),kind:$('#kind').value,bought:$('#bought').value,choice:$('#choice').value},...items.filter(x=>x!==old)])
 }
}
function summary(a){return a.length+' 件衣物、'+a.reduce((s,i)=>s+i.days.length,0)+' 次穿着、'+a.filter(i=>i.photo).length+' 张照片'}
async function backup(){
 const file=new File([JSON.stringify({format:'yixu-1',items})],'Yixu-'+today()+'.json',{type:'application/json'})
 if(navigator.canShare?.({files:[file]})){
 try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function validDate(d){return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today()&&new Date(d).toISOString().startsWith(d)}
function valid(data){
 const a=data.items
 return data.format==='yixu-1'&&Array.isArray(a)&&new Set(a.map(i=>i.id)).size===a.length&&a.every(i=>
 typeof i.id==='string'&&/^[a-f0-9-]{36}$/.test(i.id)&&typeof i.name==='string'&&i.name.trim()&&i.name.length<=80&&kinds.includes(i.kind)&&choices.includes(i.choice)&&Number.isSafeInteger(i.price)&&i.price>=0&&i.price<=99999999900&&validDate(i.bought)&&Array.isArray(i.days)&&new Set(i.days).size===i.days.length&&i.days.every(d=>validDate(d)&&d>=i.bought)&&typeof i.photo==='string'&&(!i.photo||/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(i.photo)))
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
