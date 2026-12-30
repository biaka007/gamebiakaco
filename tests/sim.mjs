import {World} from '../src/world.js';import {AI} from '../src/ai.js';import {B} from '../src/data.js';
const ev={},dur=[];let combos=[],w1=0;
for(let g=0;g<60;g++){const w=new World(g%10,(g*7+3)%10);const A=[new AI(w,0,.3+(g%3)*.3),new AI(w,1,.6)];let n=0;
 while(w.phase!=='over'&&n<9000){w.step(A[0].tick(),A[1].tick());n++;for(const e of w.events){ev[e.type]=(ev[e.type]||0)+1;if(e.type=='comboEnd')combos.push(e.d.n)}w.events=[];for(const f of w.f)if(![f.x,f.y,f.vx,f.hp,f.drive,f.sup].every(Number.isFinite)||Math.abs(f.x)>4.6)throw Error('bad '+f.state+f.x)}
 for(let i=0;i<200;i++){w.step(A[0].tick(),A[1].tick())} if(w.winner===0)w1++;dur.push(n/60|0)}
console.log(ev,'dur',dur.join(' '),'maxcombo',Math.max(...combos),'p1',w1);
// pruebas guiadas
function run(script,frames,o2={},a=4,b=5,gap=1.0,setup){const w=new World(a,b,{training:1});w.phase='fight';w.f[0].x=-gap/2;w.f[1].x=gap/2;setup&&setup(w);const log=[];for(let i=0;i<frames;i++){const s=script[i]||{};const d=typeof o2=='function'?o2(i,w):o2;w.step({x:s.x||0,y:s.y||0,b:s.b||0},{x:d.x||0,y:d.y||0,b:d.b||0});for(const e of w.events)log.push(i+':'+e.type+(e.d&&e.d.m?'('+e.d.m.id+(e.d.kind?','+e.d.kind:'')+')':'')+(e.type=='comboEnd'?JSON.stringify(e.d):''));w.events=[]}return log.join(' ')+' | '+w.f.map(f=>f.state+' '+f.hp+' dr'+(f.drive|0)+' x'+f.x.toFixed(2)).join(' / ')}
const S=o=>o;
console.log('cadena',run({1:{b:B.LP},14:{b:B.MP},32:{b:B.HP},56:{b:B.SP}},200));
console.log('bloqueo',run({1:{b:B.HP}},60,{x:1}));
console.log('DI pared',run({1:{b:B.DI}},160,{},4,5,1,w=>{w.f[0].x=2.5;w.f[1].x=3.5}));
console.log('DI armadura',run({1:{b:B.DI}},160,(i)=>i>10&&i<13?{b:B.HP}:{},4,5,.9));
console.log('parry',run({5:{b:B.PA},...Object.fromEntries([...Array(30)].map((_,i)=>[5+i,{b:B.PA}]))},80,(i)=>i==4?{b:B.HP}:{},4,5,.9));
console.log('SA3',run({1:{b:B.SA,y:-1}},400,{},4,5,1,w=>{w.f[0].sup=3000}));
console.log('SA2',run({1:{b:B.SA,x:-1}},300,{},4,5,2,w=>{w.f[0].sup=3000}));
console.log('SA1',run({1:{b:B.SA}},300,{},4,5,1,w=>{w.f[0].sup=3000}));
console.log('236P',run({1:{y:-1},2:{y:-1},3:{y:-1,x:1},4:{y:-1,x:1},5:{x:1},6:{x:1,b:B.MP}},100,{},0,5,2.5));
console.log('623P',run({1:{x:1},3:{y:-1},4:{y:-1},5:{y:-1,x:1},6:{y:-1,x:1,b:B.MP}},100,{},0,5,.9));
console.log('agarre',run({1:{b:B.TH}},140,{},4,5,.8));console.log('tech',run({1:{b:B.TH}},60,i=>i==10?{b:B.TH}:{},4,5,.8));
console.log('rush',run({1:{b:B.MP},14:{b:B.DR},30:{b:B.HP},50:{b:B.SP}},160,{},4,5,1));
console.log('burnout',run({1:{b:B.HP}},60,{x:1},4,5,1,w=>{w.f[1].drive=100}));
