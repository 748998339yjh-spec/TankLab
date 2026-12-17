const fs=require('node:fs'),assert=require('node:assert'),http=require('node:http')
async function run(){
let handler
http.createServer=fn=>{handler=fn;return {listen(){}}}
require('./server.cjs')
global.fetch=async(url,options)=>{
 let b=JSON.parse(options.body),s=JSON.parse(b.messages[1].content)
 assert.equal(url.pathname,'/v1/chat/completions')
 return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({orders:s.own.map(v=>[1,2,3,s.foes[0][0]])})}}]})}
}
const url='http://127.0.0.1:17836'
for(let i of [1,7,100]){
let state={own:Array.from({length:i},(_,j)=>[j+1,0,0]),foes:[[0,100,100]]}
let data
await handler({method:'POST',url:'/orders',headers:{host:'127.0.0.1:17836',origin:url,'content-type':'application/json'},async *[Symbol.asyncIterator](){yield JSON.stringify({provider:'custom',url:'http://127.0.0.1:17837/v1',model:'mock',state})}},{setHeader(){},end(x){data=JSON.parse(x)}})
assert.equal(Object.keys(data.result).length,i);console.log('orders',i,'ok')
}
eval(['engine.js','bots.js','custom.js'].map(x=>fs.readFileSync(x,'utf8')).join('\n')+`
for(let [r,b,m] of [[1,1,0],[7,1,0],[3,10,2],[32,32,1],[32,32,0],[32,32,2],[100,1,0],[100,100,2]]){
 let g=arena(m,1,r,false,{red:'split',blue:'split'},b)
 assert.equal(g.cars.length,r+b)
 let start=Date.now()
 while(!g.end&&g.t<650){g.step();for(let p of g.cars)assert(p.x>=25&&p.x<=965&&p.y>=25&&p.y<=855)}
 for(let e of g.events)assert((e.v>0)!==(e.k>0)||e.v===e.k)
 console.log(r,b,m,g.t,g.end,g.events.length,Date.now()-start)
}
`)
process.exit()
}
run().catch(e=>{console.error(e);process.exit(1)})


