const fs=require('fs');eval(['engine.js','bots.js'].map(n=>fs.readFileSync(n,'utf8')).join('\n')+`
for(let m=0;m<3;m++)for(let s=1;s<=8;s++){
let g=arena(m,s),peak=0,first=0
while(!g.end){g.step();if(g.t%6==0){let a=g.snapshot();peak=max(peak,a.bullets.length);if(!first&&a.events.length)first=a.t;for(let c of a.cars)if(!isFinite(c.x+c.y+c.a)||c.x<24||c.x>966||c.y<24||c.y>856)throw Error('bounds')}}
console.log(m,s,g.end,(g.t/60).toFixed(1),peak,first/60,g.events.map(e=>e.k+'>'+e.v).join(' '))
}`)
