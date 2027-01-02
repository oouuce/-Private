const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),https=require('https');
const port=process.env.PORT||3000;
const dataFile=path.join(__dirname,'data.json');
let db={password:process.env.ADMIN_PASSWORD||process.env.TOKEN||'admin123',siteName:process.env.SITE_NAME||'到期监控',tgToken:process.env.TG_BOT_TOKEN||process.env.TG_TOKEN||'',tgChat:process.env.TG_CHAT_ID||process.env.TG_ID||'',items:[],categories:['域名','服务器','会员','号码','证书','其他'],sent:{}};
try{if(fs.existsSync(dataFile))db={...db,...JSON.parse(fs.readFileSync(dataFile,'utf8'))};}catch(e){}
function save(){try{fs.writeFileSync(dataFile,JSON.stringify(db,null,2));}catch(e){}}
const sessions=new Set();
function sendTG(text){
 if(!db.tgToken||!db.tgChat)return Promise.resolve(false);
 return new Promise(resolve=>{
  const body=JSON.stringify({chat_id:db.tgChat,text});
  const req=https.request({hostname:'api.telegram.org',path:'/bot'+db.tgToken+'/sendMessage',method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{res.resume();resolve(res.statusCode===200);});
  req.on('error',()=>resolve(false));req.end(body);
 });
}
async function checkRemind(){
 const today=new Date();today.setHours(0,0,0,0);
 const todayStr=today.toISOString().slice(0,10);
 const lines=[];
 for(const x of db.items){
  const days=Math.round((new Date(x.expiry+'T00:00:00')-today)/86400000);
  const key=x.id+'|'+days;
  if(days<=(x.remindDays??30)&&days>=-1&&db.sent[key]!==todayStr){lines.push((days<0?'已过期':days===0?'今天到期':'还剩'+days+'天')+'：'+x.name+'（'+x.expiry+'）');db.sent[key]=todayStr;}
 }
 if(lines.length){await sendTG(db.siteName+'提醒\n'+lines.join('\n'));save();}
}
setInterval(checkRemind,6*60*60*1000);
const page=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>到期监控</title>
<style>
body{font-family:system-ui,sans-serif;background:linear-gradient(rgba(15,23,42,.35),rgba(15,23,42,.55)),url('https://picsum.photos/seed/animestreet/1920/1080') center/cover fixed;color:#e5e7eb;margin:0;padding:24px}
.wrap{max-width:1100px;margin:auto}h1{margin:0 0 6px}.sub{color:#94a3b8}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:18px 0}
.stat,.card{background:rgba(15,23,42,.55);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:16px;box-shadow:0 8px 32px rgba(0,0,0,.35)}
.stat b{font-size:28px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.bar{height:10px;background:#334155;border-radius:99px;overflow:hidden}.bar i{display:block;height:100%}
input,select,textarea{width:100%;padding:11px;margin:6px 0;box-sizing:border-box;border-radius:9px;border:1px solid #475569;background:#0f172a;color:#fff}
button{padding:10px 18px;margin:6px 6px 6px 0;border:0;border-radius:9px;background:#c8f169;color:#111;font-weight:700;cursor:pointer}
button.gray{background:#334155;color:#fff}.tag{background:#334155;padding:2px 9px;border-radius:99px;font-size:12px}
.ok{color:#4ade80}.warn{color:#facc15}.bad{color:#f87171}small{color:#94a3b8}a{color:#93c5fd}
dialog{border:0;border-radius:16px;background:#1e293b;color:#fff;width:min(560px,92vw)}dialog::backdrop{background:rgba(0,0,0,.6)}
</style></head><body><div class="wrap">
<div id="loginBox" class="card" style="max-width:420px;margin:12vh auto"><h1 id="siteTitle">到期监控</h1><p class="sub">请输入登录密码</p><input id="pwd" type="password" placeholder="登录密码"><button onclick="login()">登录</button><p id="loginMsg"></p></div>
<div id="app" style="display:none">
<div class="card" style="display:flex;justify-content:space-between;align-items:center"><h1 id="siteTitle2" style="margin:0"></h1><div><button class="gray" onclick="openSettings()">系统设置</button><button style="background:#dc2626;color:#fff" onclick="logout()">退出</button></div></div>
<div class="stats" id="stats"></div>
<div class="card">
<input id="search" placeholder="搜索名称、标签、注册商" oninput="render()">
<select id="filter" onchange="render()"></select>
<button class="gray" onclick="toggleFold(true)">折叠</button><button class="gray" onclick="toggleFold(false)">展开</button><button onclick="openSettings()">分类管理</button><button onclick="openForm()">+ 添加</button><button style="background:#2563eb;color:#fff" onclick="toggleSort()">排序</button><button class="gray" onclick="exportData()">导出备份</button>
<label style="display:inline-block;padding:10px 18px;background:#334155;border-radius:9px;cursor:pointer">导入备份<input type="file" accept=".json" style="display:none" onchange="importData(event)"></label>
<button class="gray" onclick="logout()">退出登录</button>
</div>
<div class="grid" id="list" style="margin-top:14px"></div>
</div></div>
<dialog id="formDlg"><h2 id="formTitle">添加</h2>
<input id="f_name" placeholder="名称：域名 / 服务器 / 会员 / 号码">
<select id="f_category"></select>
<label>开始日期<input id="f_start" type="date"></label>
<label>到期日期<input id="f_expiry" type="date"></label>
<input id="f_price" placeholder="价格，如 10美元/年">
<input id="f_registrar" placeholder="注册商 / 服务商">
<input id="f_renewUrl" placeholder="续费链接 https://">
<input id="f_tags" placeholder="标签，逗号分隔">
<input id="f_remindDays" type="number" min="0" value="30" placeholder="提前几天提醒">
<textarea id="f_note" placeholder="备注"></textarea>
<button onclick="saveItem()">保存</button><button class="gray" onclick="formDlg.close()">取消</button></dialog>
<dialog id="settingsDlg"><h2>设置</h2>
<input id="s_siteName" placeholder="站点名称">
<input id="s_password" type="password" placeholder="新登录密码，不改就留空">
<input id="s_tgToken" placeholder="TG机器人 Token">
<input id="s_tgChat" placeholder="TG Chat ID">
<input id="s_categories" placeholder="分类，逗号分隔">
<button onclick="saveSettings()">保存设置</button><button class="gray" onclick="testTG()">发TG测试</button><button class="gray" onclick="settingsDlg.close()">关闭</button>
<p id="settingsMsg"></p></dialog>
<script>
let state={items:[],categories:[]},editId=null;
async function api(url,opt){const r=await fetch(url,opt);if(!r.ok)throw new Error(await r.text());return r.json();}
async function load(){state=await api('/api/state');siteTitle.textContent=state.siteName;siteTitle2.textContent=state.siteName;document.title=state.siteName;render();}
async function login(){try{await api('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pwd.value})});loginBox.style.display='none';app.style.display='block';await load();}catch(e){loginMsg.textContent='密码不对';}}
async function logout(){await api('/api/logout',{method:'POST'});location.reload();}
function daysLeft(x){const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(x.expiry+'T00:00:00')-t)/86400000);}
function progress(x){if(!x.start)return daysLeft(x)>30?100:daysLeft(x)>0?30:0;const total=new Date(x.expiry)-new Date(x.start);const left=new Date(x.expiry)-new Date();return Math.max(0,Math.min(100,total>0?left/total*100:0));}
let folded=false,sortAsc=true;
function toggleFold(v){folded=v;render();}
function toggleSort(){sortAsc=!sortAsc;render();}
function render(){
 filter.innerHTML='<option value="">全部类型</option>'+state.categories.map(c=>'<option>'+c+'</option>').join('');
 f_category.innerHTML=state.categories.map(c=>'<option>'+c+'</option>').join('');
 const total=state.items.length,expired=state.items.filter(x=>daysLeft(x)<0).length,soon=state.items.filter(x=>daysLeft(x)>=0&&daysLeft(x)<=20).length,ok=total-expired-soon;
 stats.innerHTML=[['全部',total],['正常',ok],['即将过期',soon],['已过期',expired]].map(x=>'<div class="stat"><small>'+x[0]+'</small><br><b>'+x[1]+'</b></div>').join('')
  +state.categories.map(c=>'<div class="stat"><small>'+c+'</small><br><b>'+state.items.filter(x=>x.category===c).length+'</b></div>').join('');
 const q=search.value.trim(),f=filter.value;
 const rows=state.items.filter(x=>(!f||x.category===f)&&(!q||JSON.stringify(x).includes(q))).sort((a,b)=>sortAsc?a.expiry.localeCompare(b.expiry):b.expiry.localeCompare(a.expiry));
 if(!rows.length){list.innerHTML='<div class="card">还没有，自己添加。</div>';return;}
 list.style.display='block';
 list.innerHTML=state.categories.map(cat=>{
  const group=rows.filter(x=>x.category===cat);
  if(!group.length)return '';
  return '<h2 style="text-shadow:0 2px 8px #000">'+cat+' <span class="tag">'+group.length+'</span></h2><div class="grid">'
  +group.map(x=>{
   const d=daysLeft(x),p=progress(x);
   const status=d<1?'<span class="tag" style="background:#dc2626">已过期</span>':d<=20?'<span class="tag" style="background:#eab308;color:#111">即将到期</span>':'<span class="tag" style="background:#16a34a">正常</span>';
   const dot=d<1?'#ef4444':d<=20?'#eab308':'#22c55e';
   const color=p<10?'#ef4444':p<30?'#eab308':'#22c55e';
   return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><b><span style="color:'+dot+'">●</span> '+x.name+'</b>'+status+'</div>'
   +((x.tags||[]).length?'<p>'+x.tags.map(tag=>'<span class="tag" style="background:#2563eb">'+tag+'</span>').join(' ')+'</p>':'')
   +(folded?'':'<p>到期：'+x.expiry+'<br>'+(d<0?'已过期 '+(-d)+' 天':'还剩 '+d+' 天')+'</p><div class="bar"><i style="width:'+p+'%;background:'+color+'"></i></div><p><small>'+(x.price||'')+' '+(x.registrar||'')+' 提前'+(x.remindDays??30)+'天提醒<br>'+(x.note||'')+'</small></p>'+(x.renewUrl?'<p><a href="'+x.renewUrl+'" target="_blank">去续费</a></p>':'')+'<button class="gray" onclick="openForm(this.dataset.id)" data-id="'+x.id+'">编辑</button><button class="gray" onclick="delItem(this.dataset.id)" data-id="'+x.id+'">删除</button>')
   +'</div>';
  }).join('')+'</div>';
 }).join('');
}
function openForm(id){
 editId=id||null;formTitle.textContent=id?'编辑':'添加';
 const x=state.items.find(v=>v.id===id)||{};
 f_name.value=x.name||'';f_category.value=x.category||state.categories[0];f_start.value=x.start||'';f_expiry.value=x.expiry||'';
 f_price.value=x.price||'';f_registrar.value=x.registrar||'';f_renewUrl.value=x.renewUrl||'';
 f_tags.value=(x.tags||[]).join(',');f_remindDays.value=x.remindDays??30;f_note.value=x.note||'';
 formDlg.showModal();
}
async function saveItem(){
 if(!f_name.value.trim()||!f_expiry.value){alert('名称和到期日期都要填');return;}
 const item={id:editId||undefined,name:f_name.value.trim(),category:f_category.value,start:f_start.value,expiry:f_expiry.value,price:f_price.value.trim(),registrar:f_registrar.value.trim(),renewUrl:f_renewUrl.value.trim(),tags:f_tags.value.split(/[,，]/).map(s=>s.trim()).filter(Boolean),remindDays:Number(f_remindDays.value||30),note:f_note.value.trim()};
 await api('/api/items',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(item)});
 formDlg.close();await load();
}
async function delItem(id){if(confirm('确定删除？')){await api('/api/items/'+id,{method:'DELETE'});await load();}}
function openSettings(){s_siteName.value=state.siteName;s_password.value='';s_tgToken.value=state.tgToken||'';s_tgChat.value=state.tgChat||'';s_categories.value=state.categories.join(',');settingsDlg.showModal();}
async function saveSettings(){await api('/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({siteName:s_siteName.value,password:s_password.value,tgToken:s_tgToken.value,tgChat:s_tgChat.value,categories:s_categories.value.split(/[,，]/).map(s=>s.trim()).filter(Boolean)})});settingsMsg.textContent='已保存';await load();}
async function testTG(){await saveSettings();const r=await api('/api/test-tg',{method:'POST'});settingsMsg.textContent=r.ok?'测试已发送，去TG看':'发送失败，检查Token和Chat ID';}
function exportData(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state.items,null,2)],{type:'application/json'}));a.download='expiry-backup.json';a.click();}
async function importData(e){const file=e.target.files[0];if(!file)return;const items=JSON.parse(await file.text());await api('/api/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items})});await load();}
api('/api/state').then(async s=>{state=s;loginBox.style.display='none';app.style.display='block';await load();}).catch(()=>{});
</script></body></html>`;
function json(res,obj,code=200){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj));}
function body(req){return new Promise(resolve=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{try{resolve(JSON.parse(d||'{}'));}catch(e){resolve({});}});});}
function authed(req){const m=(req.headers.cookie||'').match(/sid=([a-f0-9]+)/);return m&&sessions.has(m[1]);}
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://x');
 if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(page);}
 if(url.pathname==='/api/login'&&req.method==='POST'){
  const b=await body(req);
  if(b.password!==db.password)return json(res,{ok:false},401);
  const sid=crypto.randomBytes(24).toString('hex');sessions.add(sid);
  res.writeHead(200,{'Content-Type':'application/json','Set-Cookie':'sid='+sid+'; HttpOnly; Path=/; Max-Age=2592000'});return res.end('{"ok":true}');
 }
 if(!authed(req))return json(res,{ok:false,error:'unauthorized'},401);
 if(url.pathname==='/api/logout'){return json(res,{ok:true});}
 if(url.pathname==='/api/state'){return json(res,{siteName:db.siteName,items:db.items,categories:db.categories,tgToken:db.tgToken,tgChat:db.tgChat});}
 if(url.pathname==='/api/items'&&req.method==='POST'){
  const b=await body(req);
  if(b.id){const i=db.items.findIndex(x=>x.id===b.id);if(i>=0)db.items[i]={...db.items[i],...b};}
  else db.items.push({...b,id:crypto.randomBytes(8).toString('hex')});
  save();checkRemind();return json(res,{ok:true});
 }
 if(url.pathname.startsWith('/api/items/')&&req.method==='DELETE'){
  db.items=db.items.filter(x=>x.id!==url.pathname.split('/').pop());save();return json(res,{ok:true});
 }
 if(url.pathname==='/api/settings'&&req.method==='POST'){
  const b=await body(req);
  if(b.siteName)db.siteName=b.siteName;
  if(b.password)db.password=b.password;
  db.tgToken=b.tgToken||'';db.tgChat=b.tgChat||'';
  if(Array.isArray(b.categories)&&b.categories.length)db.categories=b.categories;
  save();return json(res,{ok:true});
 }
 if(url.pathname==='/api/test-tg'){return json(res,{ok:await sendTG(db.siteName+'测试成功')});}
 if(url.pathname==='/api/import'&&req.method==='POST'){
  const b=await body(req);
  if(Array.isArray(b.items))db.items=b.items.map(x=>({id:x.id||crypto.randomBytes(8).toString('hex'),...x}));
  save();return json(res,{ok:true});
 }
 json(res,{ok:false},404);
}).listen(port,()=>console.log('listening',port));
