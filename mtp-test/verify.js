'use strict';
const $=id=>document.getElementById(id), candidate='6e91ed31fd30a3a7150427c938ace5a36b194b6d87d7cc1fd0f9b8a6fcf0d5b6',manifest='3f7e19977192de96fc2b1803d4662a01624bfa789200a30fc1011ff9cda97bc4',expected=56;
const base={origin:location.origin,https:location.protocol==='https:',secure:isSecureContext,ua:navigator.userAgent,language:navigator.language,platform:navigator.platform,candidate,manifest,expected};
$('url').textContent=location.href;
let result;
function reset(){result=null;$('save').disabled=true;$('status').textContent='未核验，请勿打开应用';$('info').textContent=JSON.stringify(base,null,2);$('summary').textContent='运行文件、数据库清单未检查'}
reset();$('formal').oninput=$('dedicated').onchange=reset;
addEventListener('pageshow',e=>{if(e.persisted)reset()});
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function bytes(path){const res=await fetch(path,{cache:'no-store',credentials:'omit',redirect:'error',mode:'same-origin'});if(!res.ok)throw Error('HTTP '+res.status);return res.arrayBuffer()}
async function verify(){
 const r={...base,at:new Date().toISOString(),formal:null,distinct:false,dedicated:$('dedicated').checked,inventory:'未检查',capabilities:{},verified:0,missing:[],mismatch:[],errors:[]},err=s=>r.errors.push(s);
 try{let raw=$('formal').value.trim(),u=new URL(raw);if(!/^https?:\/\/[^/]/i.test(raw)||/[\\\s]/.test(raw)||u.username||u.password||!u.hostname.includes('.')||u.hostname.endsWith('.')||location.hostname.endsWith('.'))throw Error();r.formal=u.origin;r.distinct=u.origin!==location.origin;if(!r.distinct)err('STOP — TEST ORIGIN IS NOT ISOLATED FROM THE FORMAL APPLICATION · 正式站和测试站同源，换用不同主机。')}catch{err('正式网址缺失或无效，请核对最终网址。')}
 if(!r.dedicated)err('尚未确认专用来源和数据状况。');
 if(!r.https||!r.secure)err('必须通过安全的 HTTPS 页面访问。');
 if(r.errors.length)return r;
 try{
 const list=await indexedDB.databases();
 if(!Array.isArray(list)||list.some(x=>!x||typeof x.name!=='string'||!Number.isSafeInteger(x.version)||x.version<1)||new Set(list.map(x=>x.name)).size!==list.length)throw Error();
 if(list.some(x=>x.name==='MyTrackPassportDB-v21')){r.inventory='已存在';err('STOP — EXISTING APPLICATION DATABASE DETECTED · 已有应用库，禁止进入或覆盖。')}
 else r.inventory='已确认应用库不存在'
 }catch{r.inventory='无法确认';err('STOP — DATABASE ABSENCE CANNOT BE VERIFIED · 无法可靠枚举数据库，请停止。')}
 async function test(k,f){try{if(!await f())throw Error();r.capabilities[k]=true}catch{r.capabilities[k]=false;err(k+' 验证失败，请停止并检查浏览器能力或资源。')}}
 await test('IndexedDB',()=>typeof indexedDB.open==='function'&&typeof indexedDB.databases==='function');
 await test('SHA-256',async()=>await hash(new Uint8Array())==='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
 await test('随机 UUID',()=>crypto.randomUUID().length===36);
 await test('Web Locks',()=>navigator.locks.request(crypto.randomUUID(),{ifAvailable:true},l=>!!l));
 await test('BroadcastChannel',async()=>{const n=crypto.randomUUID(),a=new BroadcastChannel(n),b=new BroadcastChannel(n);try{return await new Promise(resolve=>{b.onmessage=e=>resolve(e.data===n);a.postMessage(n);setTimeout(()=>resolve(false),2500)})}finally{a.close();b.close()}});
 await test('JSON 原词元',()=>{const a=[];JSON.parse('{"v":1,"v":1.00000000000000001,"a":[1e-400,-0]}',(k,v,c)=>{if(typeof v==='number')a.push(c?.source);return v});return a.join('|')==='1.00000000000000001|1e-400|-0'});
 await test('模块加载',async()=>typeof BigInt==='function'&&(await import('./probe.mjs')).ready===true);
 try{
 const b=await bytes('runtime.json');r.actualManifest=await hash(b);
 if(r.actualManifest!==manifest)throw Error();
 const m=JSON.parse(new TextDecoder().decode(b));if(m.candidate!==candidate||m.files.length!==expected)throw Error();
 const queue=m.files.slice();await Promise.all(Array.from({length:5},async()=>{while(queue.length){let f=queue.shift();try{const data=await bytes('../'+f.path),actual=await hash(data);if(data.byteLength===f.sizeBytes&&actual===f.sha256)r.verified++;else r.mismatch.push({path:f.path,size:data.byteLength,actual})}catch{r.missing.push(f.path)}}}));
 if(r.verified!==expected)err('文件缺失、不可读取或字节不符，停止并重新核对部署。')
 }catch{err('清单无法读取或身份不符，禁止使用此版本。')}
 return r
}
$('go').onclick=async()=>{
 reset();$('status').textContent='核验中，请等待…';const controls=['formal','dedicated','go'];controls.forEach(k=>$(k).disabled=true);
 try{const r=await verify();r.pass=!r.errors.length&&r.distinct&&r.verified===expected;r.finished=new Date().toISOString();
 $('status').textContent=r.pass?'PASS · 仅环境通过，请与本地清单对照':r.errors.join(' / ');
 if(r.pass)$('status').style.color='#08614d';else $('status').style.color='';
 $('summary').textContent='运行文件 '+r.verified+' / '+expected+'（完整候选 97 文件） · 缺失或不可读 '+r.missing.length+' · 不符 '+r.mismatch.length+' · 数据库 '+r.inventory;
 $('info').textContent=JSON.stringify(r,null,2);result=r;$('save').disabled=false
 }catch{$('status').textContent='核验异常，禁止进入应用。'}finally{controls.forEach(k=>$(k).disabled=false)}
};
$('save').onclick=()=>{if(!result)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));a.download='V02-07-env.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};