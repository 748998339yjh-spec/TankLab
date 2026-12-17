const sides=['red','blue'],opt=n=>$(n).value,num=(n,a,b)=>clamp(Math.round(Number(opt(n)))||a,a,b)
for(let s of sides){
 let red=s==='red'
 $('teams').insertAdjacentHTML('beforeend','<section><div class="team"><canvas width="96" height="88" id="'+s+'Icon"></canvas><strong style="color:'+(red?'#bd3429':'#1665bd')+'">'+(red?'红队':'蓝队')+'</strong><div class="step"><button aria-label="减一">−</button><input aria-label="数量" type="number" min="1" max="100" id="'+s+'N" value="'+(red?7:1)+'"><button aria-label="加一">+</button></div></div><select id="'+s+'Mode"><option value="split">本地 · 分路合围</option><option value="evade">本地 · 游走闪避</option><option value="flank">本地 · 两翼包抄</option><option value="rush">本地 · 近身追击</option><option value="custom">自定义 · 控制程序</option>'+(red?'':'<option value="human">手动 · 驾驶 B1</option>')+'<option value="api">模型 API · 实时决策</option></select><div class="api" id="'+s+'API" hidden><select id="'+s+'Provider"><option value="ark">火山方舟 / 豆包</option><option value="openai">OpenAI</option><option value="deepseek">DeepSeek</option><option value="local">本机 Ollama</option><option value="custom">其他兼容服务</option></select><input hidden id="'+s+'URL" placeholder="Base URL 含 /v1，不含 /chat/completions"><input id="'+s+'Model" placeholder="模型 ID 或接入点 ID"><input type="password" autocomplete="off" id="'+s+'Key" placeholder="API Key，本机可留空"><small id="'+s+'Msg"></small></div></section>')
 let g=$(s+'Icon').getContext('2d');g.scale(1.66,1.66);tank(g,{x:28,y:27,h:red?-.3:3.44,a:red?-.3:3.44,i:red?1:0,flash:0,travel:0})
 let box=$(s+'N');box.previousElementSibling.onclick=()=>{box.value=max(1,num(s+'N',1,100)-1);dirty()};box.nextElementSibling.onclick=()=>{box.value=min(100,num(s+'N',1,100)+1);dirty()}
 $(s+'Provider').onchange=()=>{$(s+'Key').value='';$(s+'Model').value=''}
 $(s+'URL').oninput=()=>{$(s+'Key').value=''}
 box.onchange=()=>box.value=num(s+'N',1,100)
}

const instructions='请为实时迷宫坦克游戏编写一套条件策略。双方各1到100辆，弹丸反弹，一击淘汰，可能误伤。共享驾驶程序每秒12次执行策略并自动避弹。仅返回JSON对象，含roles和rules。roles为1至100个三位数字字符串，按车辆顺序循环。各位依次表示开局路线1上2中3下、移动1追击2绕行3保持距离、射击0停火1散射2预判3避开队友。rules为最多24个五元素数组，每项依次是条件名、阈值数字、移动数字、射击数字、目标名。distance最近敌人距离、enemies存活敌人数、allies存活己方数含自己均为小于等于阈值。danger半径115内弹数、time开局秒数均为大于等于阈值。目标名nearest最近、focus集火首车、spread分散攻击。第一条满足的规则覆盖移动和射击，未命中使用角色默认值。地图990乘880，车速137，弹速316。'
for(const side of sides){
 const select=$(side+'Mode')
 select.add(new Option('ChatGPT · 本地条件策略','gpt'))
 select.add(new Option('导入模型策略 · JSON','policy'))
 select.insertAdjacentHTML('afterend','<div hidden id="'+side+'Import"><input maxlength="42" id="'+side+'Author" placeholder="来源名称，例如豆包及版本"><button type="button" style="margin:6px 0" id="'+side+'Copy">复制给模型的提示词</button><textarea style="width:100%;min-height:85px" id="'+side+'Code" placeholder="把模型回复的 JSON 粘贴在这里"></textarea></div>')
 $(side+'Copy').onclick=async()=>{try{await navigator.clipboard.writeText(instructions);$(side+'Copy').textContent='已复制，可发给模型'}catch{prompt('请复制提示词',instructions)}}
}
$('blueMode').value='gpt';$('blueProvider').value='openai'
let match,historyFrames=[],idx=0,paused=false,waiting=false,settings,epoch=0,readOnly=false,err=false,acc=0,last=0,token=0,keys={},mouse={x:0,y:0,fire:false},lastLog='',lastSound=-1
function dirty(){
 for(const side of sides)$(side+'Import').hidden=opt(side+'Mode')!=='policy'
 let api=false
 for(let s of sides){let on=opt(s+'Mode')==='api';$(s+'API').hidden=!on;$(s+'URL').hidden=opt(s+'Provider')!=='custom';api=api||on}
 $('apiSettings').hidden=!api
 $('status').textContent=api&&location.protocol==='file:'?'实时接口需要使用程序包内的启动脚本。':'配置已修改，点击开始新对局生效。'
}
document.querySelectorAll('aside input:not(#file):not(#names),aside select').forEach(x=>x.addEventListener('change',dirty))
function start(){
 let cfg={map:$('map').selectedIndex,seed:num('seed',0,2147483647),friendly:$('friend').checked,red:opt('redMode'),blue:opt('blueMode'),r:num('redN',1,100),b:num('blueN',1,100),every:parseInt(opt('interval'))*60,budget:num('budget',1,60),orders:{},round:0,logs:[],api:{}}
 cfg.policies={}
 for(let s of sides)if(cfg[s]==='policy'){
 try{cfg.policies[s]=parsePolicy(opt(s+'Code'))}
 catch(e){$('status').textContent=(s==='red'?'红队':'蓝队')+'策略无法读取，请检查 JSON。'+e.message;return}
 }
 for(let s of sides)if(cfg[s]==='api'){
 if(location.protocol==='file:')return dirty()
 let provider=opt(s+'Provider'),model=opt(s+'Model').trim(),url=opt(s+'URL').trim(),key=opt(s+'Key').trim()
 if(!model||provider==='custom'&&!url||!key&&!['local','custom'].includes(provider))return $('status').textContent='请补齐模型 ID、接口和密钥。'
 cfg.api[s]={provider,model,key,url}
 }
 epoch++;settings=cfg;cfg.manual=cfg.blue==='human'
 if(cfg.manual)cfg.blue='evade'
 cfg.labels=sides.map(s=>s==='blue'&&cfg.manual?'手动 B1':cfg[s]==='policy'?'导入 · '+(opt(s+'Author').trim()||'未署名'):cfg.api[s]?.model?'API · '+cfg.api[s].model:$(s+'Mode').selectedOptions[0].textContent)
 $('versus').textContent=cfg.labels[0]+'   VS   '+cfg.labels[1]
 match=arena(cfg.map,cfg.seed,cfg.r,cfg.friendly,cfg,cfg.b)
 historyFrames=[match.snapshot()];idx=acc=0;lastLog='';paused=waiting=readOnly=err=false
 $('status').textContent=cfg.manual?'WASD 移动，鼠标瞄准，按住左键开火。其余蓝车自动游走。':'一击出局，反弹会伤及自己。60 秒未分胜负则平局。'
 for(let s of sides)$(s+'Msg').textContent=''
 render()
}
async function requestOrders(){
 let e=epoch,cfg=settings,f=match.snapshot();waiting=true;render()
 let live=f.cars.filter(p=>!p.dead),pack=p=>[p.i,p.x,p.y,p.vx,p.vy].map(Math.round)
 try{
 let completed=await Promise.allSettled(Object.keys(cfg.api).filter(s=>!cfg.orders[s]||cfg.orders[s].at!==f.t).map(async s=>{
 let own=p=>(p.i>0)===(s==='red')
 let state={tick:f.t,size:[W,H],walls:match.walls,friendly:cfg.friendly,own:live.filter(own).map(pack),foes:live.filter(p=>!own(p)).map(pack),balls:f.bullets.map(b=>[b.x,b.y,b.vx,b.vy,b.owner].map(Math.round))}
 let res=await fetch('/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...cfg.api[s],state})})
 let data=await res.json()
 if(e!==epoch)return
 if(!data.result)throw Error((s==='red'?'红队':'蓝队')+' · '+data.error)
 cfg.logs.push({s,t:f.t,model:cfg.api[s].model,orders:data.result});cfg.orders[s]={...data.result,at:f.t}
 $(s+'Msg').textContent='已收到第 '+(cfg.round+1)+' 轮指令 / '+cfg.budget
 }))
 let fail=completed.find(x=>x.status==='rejected');if(fail)throw fail.reason
 if(epoch===e){cfg.round++;if(cfg.round===cfg.budget)$('status').textContent='已达请求上限，余下对局沿用最后一轮指令。'}
 }catch(x){if(e===epoch){paused=err=true;$('status').textContent=x.message+'。点重试或修改配置后重新开局。'}}
 finally{if(epoch===e){waiting=false;acc=0;render()}}
}
function render(){
 let f=historyFrames[idx],review=idx<historyFrames.length-1||readOnly
 draw(f,match.walls)
 $('seek').max=historyFrames.length-1;$('seek').value=idx;$('clock').textContent=(f.t/60).toFixed(1)+'s'
 $('play').textContent=err?'重试':f.end||readOnly&&!historyFrames[idx+1]?'重播':paused?'继续':'暂停'
 $('state').textContent=waiting?'等待模型指令':review?'回放':f.end?'已结束':paused?'已暂停':'对战中'
 let count=f.cars.filter(c=>!c.dead),n=count.filter(c=>c.i>0).length
 $('live').textContent='红 '+n+'  /  蓝 '+(count.length-n)+'  ·  '+f.bullets.length+' 弹'
 let log=f.events.slice(-6).reverse().map(v=>'<div><span>'+(v.t/60).toFixed(2)+'s</span><b style="color:'+color(v.k)+'">'+tag(v.k)+'</b> '+(v.k===v.v?'反弹自损':(v.k>0)===(v.v>0)?'误伤':v.n?'反弹击中':'直击')+' '+(v.k===v.v?'':'<b style="color:'+color(v.v)+'">'+tag(v.v)+'</b>')+'</div>').join('')||'<small>等待首次命中</small>'
 if(log!==lastLog){$('log').innerHTML=lastLog=log}
 $('result').hidden=!f.end
 if(f.end)$('result').innerHTML='<strong style="color:'+(f.end==='平局'?ink:n?redC:blueC)+'">'+f.end+'</strong><div>'+n+' : '+(count.length-n)+'　/　'+(f.t/60).toFixed(2)+' s</div>'
}
function frame(now){
 let dt=min(100,now-last);last=now
 if(!paused&&!waiting&&!document.hidden){
 acc+=dt*.06*parseFloat(opt('speed'))
 let steps=0
 while(acc>=1&&steps++<12){
 if(idx<historyFrames.length-1){idx++;acc--;continue}
 if(readOnly||match.end){paused=true;break}
 if(Object.keys(settings.api).length&&settings.round<settings.budget&&match.t>=settings.every*settings.round){requestOrders();break}
 let me=match.cars.find(c=>c.i===0),input=settings.manual?{dx:+!!keys.d-+!!keys.a,dy:+!!keys.s-+!!keys.w,a:atan2(mouse.y-me.y,mouse.x-me.x),fire:mouse.fire}:null
 try{match.step(input)}catch(e){paused=true;$('status').textContent='控制器异常 '+e.message;break}
 let f=match.snapshot();historyFrames.push(f);idx++;acc--
 if(audioCtx&&f.t>lastSound+3){if(f.events.at(-1)?.t===f.t){blip(true);lastSound=f.t}else if(f.bullets.at(-1)?.born===f.t){blip(false);lastSound=f.t}}
 }
 if(steps)render()
 }
 requestAnimationFrame(frame)
}
$('play').onclick=()=>{if(err){paused=err=false}else if(historyFrames[idx].end||readOnly&&idx===historyFrames.length-1){idx=0;paused=false}else paused=!paused;render()}
$('replay').onclick=()=>{idx=0;paused=false;render()}
$('seek').oninput=()=>{idx=+$('seek').value;paused=true;render()}
$('names').onchange=render;$('start').onclick=()=>{lastSound=-1;start()}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('board').requestFullscreen()
$('sound').onclick=()=>{if(audioCtx){audioCtx.close();audioCtx=null}else audioCtx=new AudioContext();$('sound').textContent=audioCtx?'音效开':'音效关'}
onkeydown=e=>{if(/INPUT|SELECT|BUTTON/.test(e.target.tagName))return;keys[e.key.toLowerCase()]=true;if(e.code==='Space'){e.preventDefault();$('play').click()}}
onkeyup=e=>keys[e.key.toLowerCase()]=false;onblur=()=>{keys={};mouse.fire=false}
$('field').onpointermove=e=>{let r=$('field').getBoundingClientRect();mouse.x=(e.clientX-r.left)*W/r.width;mouse.y=(e.clientY-r.top)*H/r.height}
$('field').onpointerdown=e=>{$('field').onpointermove(e);mouse.fire=true;document.activeElement.blur()}
onpointerup=()=>mouse.fire=false
$('save').onclick=()=>{
 let a=document.createElement('a'),{api,...safe}=settings
 let data={format:'tank-lab-1',config:safe,frames:historyFrames.map(f=>[f.t,f.end,f.cars.map(c=>[c.i,c.x,c.y,c.h,c.a,c.flash,c.travel,+c.dead]),f.bullets.map(b=>[b.x,b.y,b.vx,b.vy,b.owner,b.bounce]),f.events.length]),events:historyFrames.at(-1).events}
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)],{type:'application/json'}));a.download='tank-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 try{let file=e.target.files[0];if(!file)return
 let d=JSON.parse(await file.text())
 if(d.format!=='tank-lab-1'||!layouts[d.config.map]||!d.frames.length||d.frames.length>3601||!d.events.every(v=>[v.v,v.k,v.x,v.y,v.t].every(Number.isFinite)))throw Error()
 let frames=d.frames.map(([t,end,c,b,n])=>{
 if(!['','蓝方胜利','红方胜利','平局'].includes(end)||!Number.isInteger(t)||!c.every(a=>a.length===8&&a.every(Number.isFinite))||!b.every(a=>a.length===6&&a.every(Number.isFinite)))throw Error()
 return {t,end,cars:c.map(([i,x,y,h,a,flash,travel,dead])=>({i,x,y,h,a,flash,travel,dead})),bullets:b.map(([x,y,vx,vy,owner,bounce])=>({x,y,vx,vy,owner,bounce})),events:d.events.slice(0,n)}})
 epoch++;settings=d.config;$('versus').textContent=(settings.labels||[]).join('  VS  ');match=arena(settings.map);historyFrames=frames;idx=acc=0;waiting=paused=err=false;readOnly=true;$('status').textContent='正在播放本地记录，不会调用模型。';render()
 }catch{$('status').textContent='无法读取，请选择本程序导出的 JSON 回放。'}e.target.value=''
}
start();requestAnimationFrame(frame)


