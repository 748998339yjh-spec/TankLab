const W=990,H=880,FPS=60,TAU=Math.PI*2,{cos,sin,atan2,hypot,abs,min,max}=Math,clamp=(x,a,b)=>max(a,min(x,b)),gap=(a,b)=>Math.atan2(sin(a-b),cos(a-b)),dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
const layouts=[
[[3,0,3,1],[2,1,2,2],[0,3,1,3],[1,3,1,4],[2,4,3,4],[3,4,3,6],[3,3,4,3],[4,3,4,4],[5,4,6,4],[4,6,5,6],[5,6,5,7],[5,7,6,7],[7,7,8,7],[1,6,1,7]],
[[2,1,2,3],[2,3,3,3],[4,0,4,2],[6,2,8,2],[7,3,7,4],[0,5,2,5],[4,4,5,4],[5,4,5,5],[3,6,3,8],[6,6,8,6],[6,6,6,7]],
[[1,2,3,2],[3,2,3,3],[5,1,5,2],[6,3,8,3],[8,3,8,4],[1,4,1,5],[1,5,3,5],[4,3,4,5],[5,5,5,6],[6,6,8,6],[4,7,4,8]]];
function arena(map=0,seed=1,team=7,friendly=true,profile={},blue=1){
let walls=layouts[map].map(r=>r.map(v=>v*110)),bullets=[],events=[],t=0,end='',cars=[],id=0;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function blocked(x,y,r){
 if(x<r||y<r||x>W-r||y>H-r)return true
 for(let j=0;j<walls.length;j++){let b=walls[j];if(x>b[0]-r&&y>b[1]-r&&x<b[2]+r&&y<b[3]+r)return true}return false
}
let grid=Array.from({length:72},(_,i)=>({x:i%9*110+55,y:Math.floor(i/9)*110+55,i})),edges=grid.map(p=>grid.filter(q=>dist(p,q)<111&&p!=q&&!blocked((p.x+q.x)/2,(p.y+q.y)/2,25)));
let routes=grid.map(p=>{let d=Array(72).fill(100),queue=[p];d[p.i]=0;for(let a of queue)for(let q of edges[a.i])if(d[q.i]==100){d[q.i]=d[a.i]+1;queue.push(q)}return d})
function cell(c){return Math.floor(c.y/110)*9+Math.floor(c.x/110)}
function sight(c,q,r){let n=Math.ceil(dist(c,q)/14);for(let j=1;j<=n;j++)if(blocked(c.x+(q.x-c.x)*j/n,c.y+(q.y-c.y)*j/n,r))return false;return true}
function steer(c,q){
 if(sight(c,q,26))return atan2(q.y-c.y,q.x-c.x)
 let a=cell(c),f=routes[cell(q)],next=edges[a].filter(p=>f[p.i]<f[a]).sort((x,y)=>dist(c,x)-dist(c,y))[0]||grid[a]
 if(!sight(c,next,25))next=grid[a]
 return atan2(next.y-c.y,next.x-c.x)
}
let spots=[]
for(let j=0;j<8;j++)for(let k=0;k<16;k++){
 let x=28+j*55,y=H-28-k*55
 if(!blocked(x,y,25)&&!blocked(W-x,H-y,25)&&x<W/2-25)spots.push({x,y,d:x*x+(H-y)**2})
}
spots.sort((a,b)=>a.d-b.d)
for(let slot=0;slot<max(team,blue);slot++)for(let red of [true,false]){
 if(slot>=(red?team:blue))continue
 let p=spots[slot],x=red?p.x:W-p.x,y=red?p.y:H-p.y,a=red?-.78:2.36,i=red?slot+1:-slot
 cars.push({i,x,y,a,h:a,vx:0,vy:0,cd:0,dead:false,offset:rand()*6.28,flash:0,travel:0})
}
function advance(b,record){
 let k=false
 if(blocked(b.x+b.vx/60,b.y,9)){b.vx*=-1;k=true}
 b.x+=b.vx/60
 if(blocked(b.x,b.y+b.vy/60,9)){b.vy*=-1;k=true}
 b.y+=b.vy/60
 if(k){b.n++;if(record)b.bounce=t}
}
function step(input){
 if(end)return
 t++
 if(t%5===1){
 let danger=[]
 for(let b of bullets){
 let p={...b};for(let j=1;j<=33;j++){advance(p,false);if(j%3===1)danger.push([p.x,p.y,j/60,b.owner,p.n])}
 }
 let actions=cars.map(c=>c.dead?null:decide({c,cars,bullets,danger,t,sight,blocked,steer,rand,friendly,profile}))
 cars.forEach((c,j)=>{if(!c.dead)c.cmd=actions[j]})
 }
 for(let c of cars)if(!c.dead){
 let u=!c.i&&input?input:c.cmd
 let dx=u.dx,dy=u.dy,l=max(1,hypot(dx,dy));c.vx+=(dx/l*137-c.vx)*.23;c.vy+=(dy/l*137-c.vy)*.23
 if(hypot(c.vx,c.vy)>10){let d=gap(atan2(c.vy,c.vx),c.h);if(abs(d)>1.65)d=gap(d,Math.PI);c.h+=clamp(d,-.119,.119)}
 c.a+=clamp(gap(u.a,c.a),-.145,.145)
 if(!blocked(c.x+c.vx/60,c.y,25))c.x+=c.vx/60
 if(!blocked(c.x,c.y+c.vy/60,25))c.y+=c.vy/60
 c.travel+=hypot(c.vx,c.vy)/60
 c.cd--;c.flash=max(0,c.flash-1)
 }
 for(let loop=0;loop<3;loop++)for(let c of cars)if(!c.dead)for(let v of cars)if(!v.dead&&c.i<v.i){
 let l=dist(c,v);if(l<45&&l>0){let x=(v.x-c.x)*(45-l)/l*.51,y=(v.y-c.y)*(45-l)/l*.51
 for(let p of [c,v]){let k=p===v?1:-1;if(!blocked(p.x+k*x,p.y,25))p.x+=k*x;if(!blocked(p.x,p.y+k*y,25))p.y+=k*y}}
 }
 for(let c of cars)if(!c.dead){
 let u=!c.i&&input?input:c.cmd
 if(u.fire&&c.cd<=0&&abs(gap(c.a,u.a))<.12&&!blocked(c.x+27*cos(c.a),c.y+27*sin(c.a),9)){
 c.cd=21;c.flash=5;bullets.push({id:id++,x:c.x+24*cos(c.a),y:c.y+24*sin(c.a),vx:316*cos(c.a),vy:316*sin(c.a),owner:c.i,n:0,born:t,bounce:-10})
 }}
 let hits=new Map()
 bullets=bullets.filter(b=>{
 advance(b,true)
 for(let c of cars)if(!c.dead&&(b.owner!==c.i||b.n)&& (friendly||(c.i>0)!==(b.owner>0)||b.owner===c.i)&&(c.x-b.x)**2+(c.y-b.y)**2<23*23){
 if(!hits.has(c))hits.set(c,b);return false}
 return t-b.born<292
 })
 for(let [c,b] of hits){c.dead=true;c.down=t;events.push({t,v:c.i,k:b.owner,n:b.n,x:c.x,y:c.y})}
 let reds=cars.some(c=>c.i>0&&!c.dead),blues=cars.some(c=>c.i<=0&&!c.dead)
 if(!reds||!blues||t>=3600)end=!reds?(!blues?'平局':'蓝方胜利'):!blues?'红方胜利':'平局'
}
return {step,cars,walls,events,get t(){return t},get end(){return end},snapshot:()=>({t,end,cars:cars.map(({cmd,...c})=>c),bullets:bullets.map(b=>({...b})),events:events.slice()})}
}



