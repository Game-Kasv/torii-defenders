const T=require('../sim.js');
function spots(S,g){const o=[];for(let x=40;x<930;x+=20)for(let y=50;y<570;y+=20)if(T.canPlace(S,x,y)){let c=0;for(const r of T.ROADS[S.map])for(const p of r)if(Math.hypot(p.x-x,p.y-y)<g)c++;o.push([c,x,y])}return o.sort((a,b)=>b[0]-a[0])}
const plan=['ren','suzu','suzu','homu','yuki','kage','rai','momo','homu','goro','rai','kage','suzu','goro','homu','goro','rai','goro'];
function run(map,mode,skill){const S=T.create(map,mode,['a']);let i=0,log=[];
 while(!S.over&&S.wave<45){let go=1;while(go){go=0;const c=S.players.a.cash;
   const wantUp=S.heroes.length>=3&&(S.heroes.length>i*0+3+S.wave*.35*skill);
   if(i<plan.length&&!wantUp){const k=plan[i];if(c>=T.HEROES[k].cost){const s=spots(S,Math.min(170,T.HEROES[k].g))[k==='momo'?300:skill>=1?0:40];if(s&&T.act(S,'a',{do:'place',k,x:s[1],y:s[2]})){i++;go=1}}}
   else for(const h of S.heroes){for(const p of skill>=1?[h.k=='suzu'?1:0,h.k=='suzu'?0:1]:[1,0]){const u=T.nextUp(h,p);if(u.cost&&S.players.a.cash>=u.cost&&T.act(S,'a',{do:'up',id:h.id,p})){go=1;break}}if(go)break}}
  T.act(S,'a',{do:'start'});let n=0;while(S.on&&n++<30*600)T.step(S);log.push(S.lives)}
 return `${map} ${mode} skill${skill}: ${S.over||'alive'} w${S.wave} cash${S.players.a.cash|0} heroes${S.heroes.length} lives@5=${log[4]} 10=${log[9]} 20=${log[19]} 30=${log[29]}`}
for(const m in T.MAPS)for(const d in T.MODES)for(const s of[1,.6])console.log(run(m,d,s));
// checks
const S=T.create('blossom','easy',['a','b']);console.log('reject',T.act(S,'a',{do:'place',k:'goro',x:500,y:300}),T.act(S,'x',{do:'start'}),T.act(S,'a',{do:'place',k:'constructor',x:1,y:1}));
console.log('ok',T.act(S,'a',{do:'place',k:'ren',x:200,y:200}),'other cannot sell',T.act(S,'b',{do:'sell',id:S.heroes[0]?.id}));
JSON.parse(JSON.stringify(S));
