import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';import fs from 'fs';
const N=+process.argv[2]||20, out=process.argv[3]||'/tmp/ds_small', hold=(process.argv[4]||'').split(',').filter(Boolean), only=process.argv[5]==='only';
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const page=await (await browser.newContext()).newPage();page.on('pageerror',e=>console.log('ERR',e.message));
await page.goto('http://localhost:8081/gen.html');
const info=await page.evaluate(async([N,hold,only])=>{const all=await loadFonts();const fonts=all.filter(f=>hold.some(h=>f.fn.startsWith(h))===only);window._f=fonts;
  const parts=[];let tries=0,okc=0;for(let i=0;i<N;i+=50){const r=await gen(Math.min(50,N-i),fonts);tries+=r.tries;okc+=r.okc;parts.push(r)}
  const cat=k=>{const L=parts.reduce((s,p)=>s+p[k].length,0);const o=new (parts[0][k].constructor)(L);let off=0;for(const p of parts){o.set(p[k],off);off+=p[k].length}return o};
  const X=cat('X'),F=cat('F'),Y=cat('Y');
  const s=await sample(fonts[0].name);const url=s.c.toDataURL('image/png');
  return{nf:fonts.length,all:all.length,tries,okc,X:b64(X),F:b64(F),Y:b64(Y),url}},[N,hold,only]);
fs.writeFileSync(out+'.X',Buffer.from(info.X,'base64'));fs.writeFileSync(out+'.F',Buffer.from(info.F,'base64'));fs.writeFileSync(out+'.Y',Buffer.from(info.Y,'base64'));
fs.writeFileSync(out+'.png',Buffer.from(info.url.split(',')[1],'base64'));
console.log('fonts',info.nf,'of',info.all,'tries',info.tries,'ok',info.okc);await browser.close();
