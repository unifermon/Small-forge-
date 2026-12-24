// Makes a new release of the game for the PC app.
//   node tools/release.mjs        takes web/index.html, puts the fonts inside, and raises the version by one
// Then commit and push: every copy of the PC app picks it up the next time it starts.
import {readFileSync as rd,writeFileSync as wr,readdirSync,rmSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),at=(...p)=>path.join(root,...p);
const face=(n,w,f)=>`@font-face{font-family:'${n}';font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${rd(at('app/fonts',f)).toString('base64')}) format('woff2')}`;
const css=face('Almendra',400,'almendra-latin-400-normal.woff2')+face('Almendra',700,'almendra-latin-700-normal.woff2')+face('Uncial Antiqua',400,'uncial-antiqua-latin-400-normal.woff2');
let html=rd(at('web/index.html'),'utf8');const link=/<link href="https:\/\/fonts\.googleapis[^>]*>/;
if(!link.test(html))throw new Error('font link not found in web/index.html');
html=html.replace(link,()=>`<style>${css}</style>`);
if(/(?:src|href)="https?:\/\//.test(html))throw new Error('the game must not load anything from the internet');
const old=existsSync(at('game/version.json'))?JSON.parse(rd(at('game/version.json'),'utf8')).version:0,version=old+1,file=`small-forge-${version}.html`,data=Buffer.from(html);
// the previous file stays for a while, for players whose app read the old version note a moment ago
for(const f of readdirSync(at('game'))){const m=/^small-forge-(\d+)\.html$/.exec(f);if(m&&+m[1]<version-1)rmSync(at('game',f))}
wr(at('game',file),data);
const note={version,file,size:data.length,sha256:createHash('sha256').update(data).digest('hex')};
wr(at('game/version.json'),JSON.stringify(note,null,1)+'\n');console.log('release',note);
