const $=id=>document.getElementById(id),ctx=$('field').getContext('2d'),ink='#21242b',redC='#ef5445',blueC='#2685ee',color=i=>i>0?redC:blueC,tag=i=>i>0?'R'+i:'B'+(1-i)
function rect(g,x,y,w,h,c,r=0,s=0){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()
 if(s){g.strokeStyle=ink;g.lineWidth=s;g.stroke()}
}
function dot(g,x,y,r,c,s=0){g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill();if(s){g.strokeStyle=ink;g.lineWidth=s;g.stroke()}}
function tank(g,c){
 let {x,y,h,a,i,flash,travel}=c,col=color(i),light=i>0?'#ff9c80':'#7ecaff',shade=i>0?'#ac302d':'#135195'
 g.save();g.translate(x,y);g.rotate(h)
 rect(g,-20,-16,45,39,'#25232636',6)
 for(let z of [-20,11]){
 rect(g,-22,z,44,10,ink,2)
 for(let k=0;k<7;k++)rect(g,-20+k*5.8+travel%2,z+2,3.5,6,'#737c80',.7)
 }
 rect(g,-20,-13,39,26,shade,4,2.5);rect(g,-18,-11,34,19,col,2)
 rect(g,-16,-11,30,2,light,1)
 for(let j=-6;j<=6;j+=4)rect(g,-16,j,5,2,ink)
 g.rotate(a-h);rect(g,4-flash*.8,-4,26,8,col,1,2.5);rect(g,25-flash*.8,-5,6,10,shade,1,2)
 dot(g,0,0,12,shade,2.5);dot(g,0,-2,9.5,col);dot(g,-1,-1,5,ink);dot(g,-1,-2,2.5,light)
 if(flash){let z=flash*2.2;dot(g,35,0,z,'#ffad25');dot(g,34,0,z*.61,'#fffde0')}
 g.restore()
}
function draw(f,walls){
 let g=ctx;g.setTransform(1.5,0,0,1.5,0,0);g.fillStyle='#faf8ef';g.fillRect(0,0,W,H)
 for(let i=0;i<9;i++)for(let j=0;j<8;j++)if((i+j)%2)rect(g,i*110,j*110,110,110,'#f4f2e9')
 for(let x=110;x<W;x+=110)for(let y=110;y<H;y+=110)dot(g,x,y,1.55,'#cccabe')
 for(let [x,y,X,Y] of walls){rect(g,x-4,y-1,X-x+9,Y-y+10,'#22222822',1);rect(g,x-4,y-4,X-x+8,Y-y+8,'#313434',1)}
 g.lineWidth=10;g.strokeStyle='#313434';g.strokeRect(0,0,W,H)
 for(let c of f.cars)if(c.dead){
 g.save();g.translate(c.x,c.y);g.rotate(c.h);rect(g,-19,-17,38,34,'#a8a8a0',4)
 for(let y of [-14,10])rect(g,-16,y,32,5,'#898985',1)
 dot(g,0,0,9,'#85857f');g.restore()
 }
 for(let b of f.bullets){
 let x=b.x,y=b.y;g.lineWidth=3.4;g.strokeStyle=b.owner>0?'#dd453653':'#0078ef75';g.beginPath();g.moveTo(x-b.vx*.051,y-b.vy*.051);g.lineTo(x,y);g.stroke()
 dot(g,x,y,5.15,ink);dot(g,x-1,y-1,2.55,color(b.owner))
 if(f.t-b.bounce<4)dot(g,x,y,7,'#ffb732aa')
 }
 for(let c of f.cars)if(!c.dead)tank(g,c)
 if($('names').checked){
 g.textAlign='center';g.textBaseline='middle';g.font='bold 16px Arial';g.lineWidth=4;g.strokeStyle='#fffdf4';g.fillStyle=ink
 for(let c of f.cars)if(!c.dead){let y=c.y<39?c.y+32:c.y-32;if(f.cars.some(p=>p!==c&&!p.dead&&abs(p.x-c.x)<39&&abs(p.y-y)<31)){g.save();g.font='bold 13px Arial';g.fillStyle='white';g.strokeStyle=ink;g.strokeText(tag(c.i),c.x,c.y);g.fillText(tag(c.i),c.x,c.y);g.restore();continue}g.strokeText(tag(c.i),c.x,y);g.fillText(tag(c.i),c.x,y)}
 }
 for(let e of f.events){let k=(f.t-e.t)/31;if(k<0||k>1)continue
 g.save();g.globalAlpha=1-k;g.strokeStyle='#ffa723';g.lineWidth=5*(1-k);g.beginPath();g.arc(e.x,e.y,15+55*k,0,TAU);g.stroke()
 for(let j=0;j<16;j++){let a=j*2.4,r=(18+75*k)*(.52+j%5*.15);dot(g,e.x+r*cos(a),e.y+r*sin(a),max(.1,(11-j%6)*(1-k)),['#ff7b2a','#ffd452','#3d3c38','#fff5de'][j%4])}
 g.restore()}
}
let audioCtx
function blip(kill){
 if(!audioCtx)return
 let o=audioCtx.createOscillator(),v=audioCtx.createGain(),t=audioCtx.currentTime
 o.type=kill?'sawtooth':'triangle';o.frequency.setValueAtTime(kill?174:500,t);o.frequency.exponentialRampToValueAtTime(48,t+(kill?.33:.085))
 v.gain.setValueAtTime(kill?.12:.05,t);v.gain.exponentialRampToValueAtTime(.0001,t+(kill?.4:.11));o.connect(v);v.connect(audioCtx.destination);o.start();o.stop(t+.42)
}


