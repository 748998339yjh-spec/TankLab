// 本地控制器示例。自行审核代码后再修改，刷新页面即可生效。
// id 红队 1,2,... 蓝队 0,-1,... 。t 为 60Hz 帧号，每 5 帧决策一次。
// 既可以返回计划，也可以直接返回 {direct:{dx,dy,a,fire}}，a 为弧度。
controllers.custom=state=>state.red?redController(state):blueController(state)
const redController=({id,slot,red,cars,bullets,t})=>{
 const me=cars.find(v=>v.i===id)
 const enemy=cars.filter(v=>!v.dead&&(v.i>0)!==red).sort((a,b)=>dist(me,a)-dist(me,b))[0]
 return {lane:slot%3+1,move:dist(me,enemy)<280?3:1,fire:3,target:enemy.i}
}


const blueController=({id,slot,red,cars,bullets,t})=>{
 const me=cars.find(v=>v.i===id)
 const target=cars.filter(v=>v.i>0&&!v.dead).sort((a,b)=>dist(a,me)-dist(b,me))[0]
 return {lane:1+slot%3,move:3,fire:2,target:target.i}
}

