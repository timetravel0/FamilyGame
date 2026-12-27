// Posa controllata nel renderer reale, cinque righe, due versi per tipo.
import { open, page, WINDOW, sleep } from './lib.mjs';
import sharp from 'sharp';
const [out, count = 3] = process.argv.slice(2);
const {site,browser,close} = await open('dist');
const p = await page(browser,{});
await p.route('**/main.js*', async route => {
  const response = await route.fetch();
  const body = (await response.text()).replace('updateGame(dt);\n  hudFx', 'if (!window.freeze) updateGame(dt);\n  hudFx')
    + WINDOW + '\nwindow.pose = {ENEMY_TYPES, renderScene, toScreenX, toScreenY, canvas, ZOOM};';
  await route.fulfill({response,body,headers:{...response.headers(),'content-length':String(Buffer.byteLength(body))}});
});
await p.goto(site.url);
await p.waitForFunction(() => window.__fg?.game.family.length);
await p.screenshot({path:out+'-titolo.png'});
await p.evaluate(()=>__fg.setGameScreen('characterSelect'));
await sleep(250);
await p.screenshot({path:out+'-scelta.png'});
await p.evaluate(()=>__fg.confirmCharacterSelection());
await sleep(600);
const tiles = await p.evaluate(count=>{
  const {ENEMY_TYPES,renderScene,toScreenX,toScreenY,canvas,ZOOM}=pose;
  const g=__fg.game;
  __fg.place(300*__fg.scaleOf(0),0);
  window.freeze=true;
  g.transition=null;
  g.messageTimer=0;
  const hero=g.family[0], result=[];
  console.log(hero.scale,ZOOM);
  for (let i=0;i<count;i++) for (const facing of [1,-1]) for(let row=0;row<5;row++){
    const t=ENEMY_TYPES[i];
    g.enemies=[{...g.enemies[0], ...t,type:t.key,section:0,x:hero.x+380,y:hero.y,facing,grounded:true,
      defeated:false,vx:row===1?250:0,bobPhase:0,action:[2,3].includes(row)?'attack':'idle',
      attackTimer:row===2?t.attackDuration:row===3?t.attackImpactAt:0,stunTimer:row===4?1:0}];
    renderScene(500);
    const tile=document.createElement('canvas');
    tile.width=520; tile.height=270;
    tile.getContext('2d').drawImage(canvas,Math.round(145-toScreenX(hero.x)),Math.round(250-toScreenY(hero.y)));
    result.push({left:520*(2*i+Number(facing<0)),top:270*row,data:tile.toDataURL().split(',')[1]});
  }
  return result;
}, Number(count));
await sharp({create:{width:1040*count,height:1350,channels:3,background:'black'}})
  .composite(tiles.map(({left,top,data})=>({left,top,input:Buffer.from(data,'base64')}))).png().toFile(out+'.png');
await close();
if(p.problems.length) throw Error(p.problems.join());
