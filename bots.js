// The two controllers share perception, steering, dodge and fire limits.
const controllers={
 split:({slot})=>({lane:[1,3,2,3,1,2,3][slot%7],move:slot%3+1,fire:3}),
 evade:({slot})=>({lane:slot%3+1,move:3,fire:2}),
 rush:({slot})=>({lane:2,move:1,fire:1}),
 flank:({slot})=>({lane:slot%2?1:3,move:2,fire:2})
}

const gptPolicy={roles:['132','233','332'],rules:[
 ['danger',2,3,3,'nearest'],['distance',185,2,2,'nearest'],
 ['enemies',1,2,2,'nearest'],['distance',460,3,2,'focus']
]}
function parsePolicy(raw){
 const p=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1))
 if(!Array.isArray(p.roles)||!p.roles.length||p.roles.length>100||!p.roles.every(v=>typeof v==='string'&&/^[123][123][0123]$/.test(v)))throw Error('角色应为 1 到 100 组三位字符串')
 if(!Array.isArray(p.rules)||p.rules.length>24)throw Error('规则列表无效')
 for(const row of p.rules){
  if(!Array.isArray(row)||row.length!==5)throw Error('每条规则需要五项')
  const [key,n,m,f,target]=row
  if(!['distance','danger','enemies','allies','time'].includes(key)||!Number.isFinite(n)||![1,2,3].includes(m)||![0,1,2,3].includes(f)||!['nearest','focus','spread'].includes(target))throw Error('条件、动作或目标无效')
 }
 return {roles:p.roles,rules:p.rules}
}
function runPolicy(policy,c,cars,foes,bullets,slot,t){
 const [lane,move,fire]=policy.roles[slot%policy.roles.length].split('').map(Number)
 const near=foes.slice().sort((a,b)=>dist(c,a)-dist(c,b))
 const stats={distance:dist(c,near[0]),danger:bullets.filter(b=>dist(b,c)<115).length,enemies:foes.length,allies:cars.filter(p=>!p.dead).length-foes.length,time:t/60}
 const rule=policy.rules.find(([k,n])=>k==='danger'||k==='time'?stats[k]>=n:stats[k]<=n)
 if(!rule)return {lane,move,fire,target:near[0].i}
 const target=rule[4]==='focus'?foes[0]:rule[4]==='spread'?foes[slot%foes.length]:near[0]
 return {lane,move:rule[2],fire:rule[3],target:target.i}
}
function decide({c,cars,bullets,danger,t,sight,blocked,steer,rand,friendly,profile}){
 let red=c.i>0,side=red?'red':'blue',slot=red?c.i-1:-c.i,foes=cars.filter(p=>!p.dead&&(p.i>0)!==red)
 let mode=profile[side]||(red?'split':'evade')
 let plan=mode==='policy'||mode==='gpt'?runPolicy(mode==='gpt'?gptPolicy:profile.policies[side],c,cars,foes,bullets,slot,t):mode==='api'?profile.orders[side][c.i]:controllers[mode]({slot,id:c.i,t,cars:mode==="custom"?cars.map(p=>({...p,cmd:undefined})):[],bullets:mode==='custom'?bullets.map(b=>({...b})):[],red})
 if(!plan)throw Error('缺少控制指令')
 if(plan.direct)return plan.direct
 plan={...plan,way:[{x:275,y:225},{x:495,y:385},{x:715,y:605}][plan.lane-1],side:slot%2?1:-1}
 if(!red)plan.way={x:W-plan.way.x,y:H-plan.way.y}
 let u=foes.find(p=>p.i===plan.target)||foes.sort((a,b)=>dist(c,a)-dist(c,b))[0],d=dist(c,u),a=atan2(u.y-c.y,u.x-c.x),vis=sight(c,u,10)
 let rush=t<235&&d>325&&dist(c,plan.way)>60&&!c.reached
 if(!rush)c.reached=true
 let h=steer(c,rush?plan.way:u)
 if(!rush&&vis){
 let side=plan.side*(sin(t/74+c.offset)>0?1:-1)
 h=a+side*clamp(1.5+([0,105,243,350][plan.move]-d)/125,.05,2.76)
 }
 let vx=cos(h),vy=sin(h)
 for(let p of cars)if(!p.dead&&p!==c&&dist(p,c)<92){
 let r=dist(p,c);vx+=(c.x-p.x)*(92-r)/2000;vy+=(c.y-p.y)*(92-r)/2000}
 let nearby=danger.filter(([x,y,j,k,n])=>(x-c.x)**2+(y-c.y)**2<112**2&&(k!==c.i||n)&&(friendly||(k>0)!==red||k===c.i))
 let best=-1e9,dx=0,dy=0
 for(let j=0;j<24;j++){
 let m=h+j*TAU/24,X=cos(m),Y=sin(m),score=X*vx+Y*vy+.16*(c.vx*X+c.vy*Y)/137
 if(blocked(c.x+X*16,c.y+Y*16,25))score-=5
 if(blocked(c.x+X*39,c.y+Y*39,25))score-=1.75
 for(let [x,y,k] of nearby){
 let drag=.056*(1-Math.pow(.77,k*60)),U=c.x+X*(k-drag)*137+c.vx*drag,V=c.y+Y*(k-drag)*137+c.vy*drag; if(blocked(U,V,25)){if(blocked(U,c.y,25))U=c.x;if(blocked(c.x,V,25))V=c.y} let D=(x-U)**2+(y-V)**2
 if(D<1600)score-=(D<770?35:3)*(1-k)**2+1000/(D+1)
 }
 if(score>best){best=score;dx=X;dy=Y}
 }
 let lead=plan.fire===1?0:min(.82,d/380),aim=atan2(u.y+u.vy*lead-c.y,u.x+u.vx*lead-c.x)
 if(!vis){
 let b=Infinity
 for(let [x,y] of [[-u.x,u.y],[2*W-u.x,u.y],[u.x,-u.y],[u.x,2*H-u.y]]){
 let l=hypot(x-c.x,y-c.y);if(l>b)continue
 let ok=true
 for(let j=15;j<l;j+=13){let X=abs(c.x+(x-c.x)*j/l),Y=abs(c.y+(y-c.y)*j/l);if(blocked(min(X,2*W-X),min(Y,2*H-Y),9)&&X>10&&Y>10&&abs(X-W)>10&&abs(Y-H)>10){ok=false;break}}
 if(ok){b=l;aim=atan2(y-c.y,x-c.x)}
 }
 if(b===Infinity)aim=a+sin(t/38+c.offset)*.65
 }
 let fire=plan.fire!==0&&t>75+c.offset*9&&d<840
 if(c.cd<=5)aim+=(rand()-.5)*(plan.fire===2?.095:.21)
 if(friendly&&plan.fire!==1)for(let p of cars)if(p!==c&&!p.dead&&(p.i>0)===red){
 let X=p.x-c.x,Y=p.y-c.y,L=X*cos(aim)+Y*sin(aim)
 if(L>0&&L<(plan.fire===3?320:146)&&abs(X*sin(aim)-Y*cos(aim))<32)fire=false}
 for(let j=18;j<96;j+=11)if(blocked(c.x+j*cos(aim),c.y+j*sin(aim),9))fire=false
 return {dx,dy,a:aim,fire}
}



