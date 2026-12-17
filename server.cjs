const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const base='http://127.0.0.1:17836'
const endpoints={ark:'https://ark.cn-beijing.volces.com/api/v3',openai:'https://api.openai.com/v1',deepseek:'https://api.deepseek.com',local:'http://127.0.0.1:11434/v1'}
function page(){
 const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
 return read('index.html').replace('/*BUNDLE*/',()=>['engine.js','bots.js','custom.js','view.js','app.js'].map(read).join('\n;\n'))
}
if(process.argv.includes('--build')){fs.writeFileSync('Arena.html',page());process.exit()}
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY')
 if(req.headers.host!=='127.0.0.1:17836'){res.writeHead(403);return res.end()}
 if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(page())}
 if(req.url!=='/orders'||req.method!=='POST'||req.headers.origin!==base||req.headers['content-type']!=='application/json'){res.writeHead(403);return res.end()}
 res.setHeader('Content-Type','application/json')
 try{
 let data='';for await(const chunk of req){data+=chunk;if(data.length>300000)throw Error('请求过大')}
 let {provider,model,key,url,state}=JSON.parse(data)
 if(!model||typeof model!=='string')throw Error('请填写模型 ID')
 let endpoint=new URL((provider==='custom'?url:endpoints[provider]).replace(/\/+$/,'')+'/chat/completions')
 if(endpoint.protocol!=='https:'&&!(endpoint.protocol==='http:'&&['127.0.0.1','localhost'].includes(endpoint.hostname)))throw Error('远程接口须使用 HTTPS')
 let headers={'Content-Type':'application/json'}
 if(key)headers.Authorization='Bearer '+key
 const rules='你是弹射坦克街机游戏的一方。每次按 own 数组顺序给所有存活己方小车下指令，返回纯 JSON {"orders":[[路线,移动,开火,目标编号],...]}。路线1上2中3下（按己方出发方向，蓝队旋转180度，仅开局有效），移动1追逐2绕行3保持距离，开火0停火1散射2预判3避开队友。最后一项为敌人数字ID。车数组为[id,x,y,vx,vy]，球数组[x,y,vx,vy,发射者]，左上为原点，车速137，弹速316，球反弹且可击中自己，friendly表示可误伤。每辆车一击出局。只返回JSON。'
 let answer=await fetch(endpoint,{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(45000),body:JSON.stringify({model,messages:[{role:'system',content:rules},{role:'user',content:JSON.stringify(state)}],stream:false})})
 if(!answer.ok)throw Error('模型服务 HTTP '+answer.status+'，请检查地址、密钥、模型和额度')
 let msg=(await answer.json()).choices?.[0]?.message?.content||''
 let a=JSON.parse(msg.slice(msg.indexOf('{'),msg.lastIndexOf('}')+1)).orders
 if(!Array.isArray(a)||a.length!==state.own.length)throw Error('指令数量与存活车辆不符')
 let result={}
 a.forEach((v,i)=>{if(!Array.isArray(v)||v.length<4||!v.slice(0,4).every(Number.isInteger)||v[0]<1||v[0]>3||v[1]<1||v[1]>3||v[2]<0||v[2]>3||!state.foes.some(f=>f[0]===v[3]))throw Error('模型指令格式或目标编号错误')
 result[state.own[i][0]]={lane:v[0],move:v[1],fire:v[2],target:v[3]}})
 res.end(JSON.stringify({result}))
 }catch(e){res.end(JSON.stringify({error:e instanceof SyntaxError?'模型未返回有效 JSON':e.message.slice(0,100)}))}
}).listen(17836,'127.0.0.1',()=>{
console.log(base+'   Ctrl+C to stop')
if(process.argv.includes('--open')&&process.platform==='win32')require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',base])
})



