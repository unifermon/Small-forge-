const {app,BrowserWindow,Menu,net,session,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
// where new versions of the game are published
const HOME='https://raw.githubusercontent.com/unifermon/Small-forge-/main/game/';
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
app.commandLine.appendSwitch('disable-component-update');
let win,playing=0,asked=0,timer;
const store=()=>path.join(app.getPath('userData'),'game');
const json=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return null}};
const sha=b=>createHash('sha256').update(b).digest('hex');
const sound=n=>n&&Number.isInteger(n.version)&&n.version>0&&/^small-forge-\d+\.html$/.test(n.file)&&/^[0-9a-f]{64}$/.test(n.sha256)&&n.size>1000&&n.size<20e6;
// the version that came with the app, the newest one downloaded and the one before it, if they are whole
const shipped=()=>({...json(path.join(__dirname,'game/version.json')),dir:path.join(__dirname,'game')});
function kept(note){const n=json(path.join(store(),note));if(!sound(n))return null;try{return sha(fs.readFileSync(path.join(store(),n.file)))===n.sha256?{...n,dir:store()}:null}catch{return null}}
const refused=()=>json(path.join(store(),'refused.json'))||[];
const best=()=>[kept('version.json'),kept('previous.json')].filter(n=>n&&!refused().includes(n.version)).reduce((a,n)=>n.version>a.version?n:a,shipped());
async function get(url,ms,max){
 const stop=new AbortController(),t=setTimeout(()=>stop.abort(),ms);
 try{const r=await net.fetch(url,{signal:stop.signal,cache:'no-store'});if(!r.ok)throw new Error('answer '+r.status);const b=Buffer.from(await r.arrayBuffer());if(b.length>max)throw new Error('too large');return b}finally{clearTimeout(t)}}
async function update(now,say){
 const n=JSON.parse((await get(HOME+'version.json',5000,5000)).toString('utf8'));
 if(!sound(n)||n.version<=now.version||refused().includes(n.version))return;
 say('Updating the forge...');
 const b=await get(HOME+n.file,60000,20e6);
 if(b.length!==n.size||sha(b)!==n.sha256)throw new Error('the download is not whole');
 fs.mkdirSync(store(),{recursive:true});
 const tmp=path.join(store(),'download.tmp');fs.writeFileSync(tmp,b);fs.renameSync(tmp,path.join(store(),n.file));
 if(now.dir===store())fs.writeFileSync(path.join(store(),'previous.json'),JSON.stringify(now));
 fs.writeFileSync(tmp,JSON.stringify(n));fs.renameSync(tmp,path.join(store(),'version.json'));
 for(const f of fs.readdirSync(store()))if(/^small-forge-\d+\.html$/.test(f)&&f!==n.file&&f!==now.file)fs.rmSync(path.join(store(),f),{force:true});
}
async function play(){
 const g=best();playing=g.version;await win.loadFile(path.join(g.dir,g.file));win.setTitle(`Small Forge (version ${g.version})`);
 // a downloaded version that does not start is put aside, and the last one that worked runs instead
 if(g.dir!==store())return;
 await new Promise(r=>setTimeout(r,2500));if(win.isDestroyed())return;
 const alive=await win.webContents.executeJavaScript("!!(document.getElementById('in')&&document.getElementById('in').children.length)").catch(()=>false);
 if(!alive){fs.writeFileSync(path.join(store(),'refused.json'),JSON.stringify([...refused(),g.version]));await play()}
}
// while the game is open: look for a newer version now and then, fetch it quietly, and ask before starting it
async function watch(){
 clearTimeout(timer);if(win.isDestroyed())return;
 try{await update(best(),()=>{})}catch(e){console.log('no update:',e.message)}
 if(win.isDestroyed())return;
 const n=best();
 if(n.version>playing&&n.version!==asked){
  asked=n.version;const en=await win.webContents.executeJavaScript("document.documentElement.lang==='en'").catch(()=>true);if(win.isDestroyed())return;
  const a=await dialog.showMessageBox(win,{type:'info',title:'Small Forge',noLink:true,defaultId:0,cancelId:1,message:en?'A new version of the game is ready.':'È pronta una nuova versione del gioco.',detail:en?'Your progress is saved. A job you are in the middle of starts again. You can also press F5 later.':'I progressi sono salvati. Un lavoro a metà ricomincia da capo. Puoi anche premere F5 più tardi.',buttons:en?['Play it now','Later']:['Gioca subito','Più tardi']});
  if(a.response===0&&!win.isDestroyed())await play()}
 timer=setTimeout(watch,60000)}
async function start(){
 Menu.setApplicationMenu(null);
 session.defaultSession.setSpellCheckerEnabled(false);session.defaultSession.setSpellCheckerLanguages([]);
 // the game itself never goes online: only the update check above does
 session.defaultSession.webRequest.onBeforeRequest((d,ok)=>ok({cancel:d.webContentsId!==undefined&&!/^(file|data|blob|devtools):/.test(d.url)}));
 win=new BrowserWindow({width:1280,height:800,minWidth:400,minHeight:640,backgroundColor:'#2c1913',title:'Small Forge',icon:path.join(__dirname,'icon.png'),webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,spellcheck:false}});
 win.on('page-title-updated',e=>e.preventDefault());
 win.webContents.on('before-input-event',(e,k)=>{if(k.type==='keyDown'&&(k.key==='F11'||k.key==='Enter'&&k.alt)){win.setFullScreen(!win.isFullScreen());e.preventDefault()}
  if(k.type==='keyDown'&&k.key==='F5'&&!k.isAutoRepeat&&playing){e.preventDefault();if(best().version>playing)play();else watch()}});
 // one more window may open: the empty one the game fills with its test menu (F8). Nothing else
 win.webContents.setWindowOpenHandler(({url,frameName})=>url==='about:blank'&&frameName==='forge-test'?{action:'allow',overrideBrowserWindowOptions:{width:390,height:800,minWidth:340,minHeight:360,parent:undefined,autoHideMenuBar:true,backgroundColor:'#14181e',title:'Small Forge',icon:path.join(__dirname,'icon.png'),webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,spellcheck:false}}}:{action:'deny'});
 let test=null;win.webContents.on('did-create-window',w=>{test=w;const [x,y]=win.getPosition(),[a]=win.getSize(),{screen}=require('electron'),d=screen.getDisplayMatching(win.getBounds()).workArea;w.setPosition(Math.max(d.x,Math.min(d.x+d.width-390,x+a+8)),Math.max(d.y,y));w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault())});
 win.on('closed',()=>{if(test&&!test.isDestroyed())test.close()});
 // the page may start itself again (another save, another language), but never go anywhere else
 win.webContents.on('will-navigate',e=>{if(e.url!==win.webContents.getURL())e.preventDefault()});
 await win.loadFile(path.join(__dirname,'loading.html'));
 const say=t=>win.isDestroyed()||win.webContents.executeJavaScript(`document.getElementById('t').textContent=${JSON.stringify(t)}`).catch(()=>{});
 try{await update(best(),say)}catch(e){console.log('no update:',e.message)}
 if(!win.isDestroyed())await play();
 timer=setTimeout(watch,60000);
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 app.on('window-all-closed',()=>app.quit());
 app.whenReady().then(start);
}
