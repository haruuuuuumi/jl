import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM,VirtualConsole} from 'jsdom';
const root=new URL('../public/',import.meta.url),origin='https://jeoleecupids.com';
const categories=[{id:'just-jeolee',name:'Just Jeolee'},{id:'fan-edits',name:'Fan edits'}];
const items=Array.from({length:55},(_,i)=>({id:'clip-'+i,title:'Clip '+i,category:i%2?'Fan edits':'Just Jeolee',collections:[i%2?'Fan edits':'Just Jeolee'],kind:'clip',duration:'0:10',image:'/assets/close-up.png',url:'https://x.com/test_cupid/status/'+String(1000000000000000000n+BigInt(i)),creator:{handle:'test_cupid',name:'Test Cupid'},categoryIds:[i%2?'fan-edits':'just-jeolee'],status:'published',revision:1}));
const stories=[{id:'s1',postId:'s1',title:'New fanbase story',summary:'A source-based fanbase update for Cupids.',source:'Test Fanbase',kind:'fandom',label:'Fanbase post',date:'2026-11-21',createdAt:'2026-11-21T12:00:00Z',url:'https://x.com/test/status/1000000000000000001'},{id:'s2',postId:'s2',title:'Publisher story',summary:'A publisher report about the pairing.',source:'Test Publisher',kind:'coverage',label:'Publisher report',date:'2026-11-20',createdAt:'2026-11-20T12:00:00Z',url:'https://news.example.com/story'}];
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function surface(page,url,scripts,{storage={},fetcher}={}){
 const html=await readFile(new URL(page,root),'utf8'),console=new VirtualConsole(),errors=[];console.on('jsdomError',error=>{if(!/navigation.*not implemented/i.test(error.message))errors.push(error);});
 const dom=new JSDOM(html,{url:origin+url,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console}),w=dom.window;
 w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});w.ResizeObserver=class{observe(){}disconnect(){}};w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){this.scrolled=true;};w.HTMLElement.prototype.scrollBy=function({left=0}){this.scrollLeft+=left;};w.confirm=()=>true;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){if(!this.open)return;this.open=false;this.dispatchEvent(new w.Event('close'));};
 w.twttr={widgets:{async createTweet(id,target){const iframe=w.document.createElement('iframe');target.append(iframe);return iframe;}}};
 Object.defineProperty(w.navigator,'clipboard',{value:{async writeText(value){w.copiedText=value;}}});
 for(const [key,value]of Object.entries(storage))w.localStorage.setItem(key,value);
 w.fetch=fetcher||(async input=>{const u=new URL(String(input),origin);if(u.pathname==='/api/catalog')return Response.json({categories,items});if(u.pathname==='/api/updates'){let result=stories;if(u.searchParams.get('kind'))result=result.filter(item=>item.kind===u.searchParams.get('kind'));return Response.json({items:result,hasMore:false,nextOffset:result.length,sources:['Test Fanbase','Test Publisher'],latestStoryAt:Date.parse(stories[0].createdAt),lastAttemptAt:Date.parse('2026-11-21T13:00:00Z'),lastSuccessAt:null,lastCheckFailed:true});}if(u.pathname==='/api/wiki/pages')return Response.json({pages:[],hasMore:false});if(u.pathname==='/api/submissions'||u.pathname==='/api/wiki/proposals')return Response.json({id:'receipt-fixture',status:'pending'},{status:201});throw Error('Unexpected fetch '+u.href);});
 for(const script of ['site-ui.js',...scripts])w.eval(await readFile(new URL(script,root),'utf8'));
 await pause(15);
 return {dom,w,$:selector=>w.document.querySelector(selector),all:selector=>[...w.document.querySelectorAll(selector)],errors};
}
function input(w,element,value){element.value=value;element.dispatchEvent(new w.Event('input',{bubbles:true}));}
test('all public pages expose the same real destinations and a labeled mobile menu',async()=>{
 const expected=['/','/about','/updates','/moments','/timeline','/about#projects','/cupids'];
 for(const page of ['index.html','about.html','updates.html','moments.html','timeline.html','cupids.html']){const dom=new JSDOM(await readFile(new URL(page,root),'utf8')),d=dom.window.document;assert.deepEqual([...d.querySelectorAll('#site-navigation > a')].map(a=>a.getAttribute('href')),expected);assert.equal(d.querySelector('.menu-toggle').textContent,'Menu');assert.equal(d.querySelectorAll('#site-navigation a[aria-current=page]').length,1);dom.window.close();}
});
test('Home keeps bounded highlights and links to the dedicated archive',async()=>{
 const s=await surface('index.html','/',['hub-data.js','home.js']);try{assert.equal(s.$('#clip-grid'),null);assert.equal(s.all('#home-moments .home-moment').length,4);assert.equal(s.all('#hub-update-list .hub-update').length,2);assert.ok(s.all('#home-moments a').every(a=>a.getAttribute('href').startsWith('/moments?clip=')));assert.ok(s.$('#home-news-status').textContent.includes('Nov 21'));assert.equal(s.errors.length,0);}finally{s.dom.window.close();}
});
test('mobile menu control updates its state and Escape restores focus',async()=>{
 const s=await surface('about.html','/about',[]);try{s.$('.menu-toggle').click();assert.equal(s.$('.menu-toggle').getAttribute('aria-expanded'),'true');assert.ok(s.$('.site-header').classList.contains('nav-open'));s.w.document.dispatchEvent(new s.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(s.$('.menu-toggle').getAttribute('aria-expanded'),'false');assert.equal(s.w.document.activeElement,s.$('.menu-toggle'));}finally{s.dom.window.close();}
});
test('Moments bounds rendering, preserves collection URLs, and has one action per card',async()=>{
 const s=await surface('moments.html','/moments?collection=fan-edits',['app.js']);try{assert.equal(s.all('#clip-grid .moment').length,24);assert.ok(s.all('#clip-grid .moment').every(el=>el.querySelectorAll('button').length===1));assert.equal(s.$('[data-filter="Fan edits"]').getAttribute('aria-pressed'),'true');s.$('#library-more').click();assert.equal(s.all('#clip-grid .moment').length,27);assert.equal(s.$('#library-more').hidden,true);s.$('[data-filter="Just Jeolee"]').click();assert.equal(new URL(s.w.location.href).searchParams.get('collection'),'just-jeolee');assert.equal(s.all('#clip-grid .moment').length,24);assert.equal(s.errors.length,0);}finally{s.dom.window.close();}
});
test('moment search writes scoped state without changing other page destinations',async()=>{
 const s=await surface('moments.html','/moments',['app.js']);try{input(s.w,s.$('#search-input'),'Clip 54');await pause(190);assert.equal(s.all('#clip-grid .moment').length,1);assert.equal(new URL(s.w.location.href).searchParams.get('q'),'Clip 54');assert.equal(s.$('#site-navigation a[href="/updates"]').getAttribute('href'),'/updates');s.$('#search-close').click();assert.equal(new URL(s.w.location.href).searchParams.has('q'),false);assert.equal(s.all('#clip-grid .moment').length,24);}finally{s.dom.window.close();}
});
test('a direct moment link opens the selected viewer and can be copied and closed',async()=>{
 const s=await surface('moments.html','/moments?clip=clip-3',['app.js']);try{assert.equal(s.$('#viewer').open,true);assert.equal(s.$('#viewer-title').textContent,'Clip 3');s.$('#copy-moment-link').click();await pause(1);assert.equal(s.w.copiedText,origin+'/moments?clip=clip-3');s.$('.close-viewer').click();assert.equal(new URL(s.w.location.href).searchParams.has('clip'),false);assert.equal(s.$('#viewer-media').children.length,0);}finally{s.dom.window.close();}
});
test('linked moments open the clip and link back to its timeline entry',async()=>{
 const timeline=await surface('timeline.html','/timeline#gangster-and-princess',['timeline-clips.js','timeline.js']);
 try{
  assert.equal(timeline.$('#gangster-and-princess a[href^="/moments?clip="]').getAttribute('href'),'/moments?clip=where-it-all-started');
  assert.equal(timeline.$('#day-one a[href^="/moments?clip="]'),null);
 }finally{timeline.dom.window.close();}
 const moments=await surface('moments.html','/moments?clip=where-it-all-started',['timeline-clips.js','app.js']);
 try{
  assert.equal(moments.$('#viewer').open,true);
  assert.equal(moments.$('#viewer-timeline').getAttribute('href'),'/timeline#gangster-and-princess');
  assert.equal(moments.$('#viewer-timeline').hidden,false);
 }finally{moments.dom.window.close();}
});
test('clip drafts survive reload and submission leaves a lasting receipt',async()=>{
 const s=await surface('moments.html','/moments',['app.js']);let storage;try{s.$('.add-trigger').click();input(s.w,s.$('#clip-url'),'https://x.com/test/status/1000000000000000001');input(s.w,s.$('#clip-title'),'Saved clip draft');storage=s.w.localStorage.getItem('jeolee:clip-draft:v2');assert.ok(storage);}finally{s.dom.window.close();}
 const restored=await surface('moments.html','/moments?submit=1',['app.js'],{storage:{'jeolee:clip-draft:v2':storage}});try{assert.equal(restored.$('#clip-title').value,'Saved clip draft');assert.equal(restored.$('#add-dialog').open,true);restored.$('#add-form').dispatchEvent(new restored.w.Event('submit',{bubbles:true,cancelable:true}));await pause(10);assert.equal(restored.$('#add-form').hidden,true);assert.equal(restored.$('#clip-receipt').hidden,false);assert.ok(restored.$('#clip-receipt-detail').textContent.includes('Saved clip draft'));assert.equal(restored.w.localStorage.getItem('jeolee:clip-draft:v2'),null);assert.ok(restored.w.localStorage.getItem('jeolee:clip-receipt:v2'));}finally{restored.dom.window.close();}
});
test('wiki drafts survive a new document and show their saved state',async()=>{
 const s=await surface('cupids.html','/cupids#new',['wiki-common.js','cupids.js']);let storage;try{input(s.w,s.$('#contribution-title'),'A song guide draft');input(s.w,s.$('#contribution-body'),'A long sourced explanation that should survive a reload.');input(s.w,s.$('#contribution-sources'),'https://x.com/test/status/1000000000000000001');storage=s.w.localStorage.getItem('jeolee:wiki-drafts:v2');assert.ok(storage);assert.ok(s.$('#wiki-draft-status').textContent.includes('saved'));}finally{s.dom.window.close();}
 const restored=await surface('cupids.html','/cupids#new',['wiki-common.js','cupids.js'],{storage:{'jeolee:wiki-drafts:v2':storage}});try{assert.equal(restored.$('#contribution-title').value,'A song guide draft');assert.ok(restored.$('#contribution-body').value.includes('survive'));assert.ok(restored.$('#wiki-draft-status').textContent.includes('back'));assert.equal(restored.errors.length,0);}finally{restored.dom.window.close();}
});
test('Updates filters show saved sources and a short suggestion remains pending',async()=>{
 const s=await surface('updates.html','/updates',['wiki-common.js','hub-data.js','updates.js']);try{assert.equal(s.all('#updates-list .hub-update').length,2);s.$('#updates-kind').value='coverage';s.$('#updates-kind').dispatchEvent(new s.w.Event('change',{bubbles:true}));await pause(10);assert.equal(s.all('#updates-list .hub-update').length,1);assert.ok(s.$('#updates-list').textContent.includes('Publisher story'));assert.ok(s.$('#update-check-state').textContent.includes('latest attempt'));input(s.w,s.$('#suggest-title'),'A new sourced story');input(s.w,s.$('#suggest-url'),'https://news.example.com/story');input(s.w,s.$('#suggest-note'),'A clear source-supported explanation long enough for review.');s.$('#suggest-update-form').dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await pause(10);assert.equal(s.$('#update-receipt').hidden,false);assert.equal(s.$('#suggest-update-form').hidden,true);assert.ok(s.w.localStorage.getItem('jeolee:update-receipt:v2'));assert.equal(s.errors.length,0);}finally{s.dom.window.close();}
});
test('admin starts at pending clips and approval requires the review step',async()=>{
 const pending={...items[0],status:'pending',createdAt:1},mutable={...pending};const fetcher=async input=>{const path=new URL(String(input),origin).pathname;if(path==='/api/admin/session')return Response.json({authenticated:true,passwordManagedExternally:true});if(path==='/api/admin/catalog')return Response.json({categories,items:[mutable]});if(path==='/api/admin/updates')return Response.json({items:[],errors:[],nextCheck:Date.now()+1000,lastSuccessAt:null});throw Error('Unexpected admin path '+path);};
 const s=await surface('admin.html','/admin',['wiki-common.js','admin.js'],{fetcher});try{assert.equal(s.$('[data-status="pending"]').getAttribute('aria-pressed'),'true');assert.equal(s.$('#admin-rows [data-change="published"]'),null);s.$('#admin-rows [data-edit]').click();assert.equal(s.$('#edit-dialog').open,true);assert.equal(s.$('#approve-edit').disabled,true);assert.equal(s.$('#clip-review-ack-wrap').hidden,false);s.$('#clip-review-ack').checked=true;s.$('#clip-review-ack').dispatchEvent(new s.w.Event('change',{bubbles:true}));assert.equal(s.$('#approve-edit').disabled,false);assert.ok(s.$('#review-source').querySelector('a'));assert.equal(s.errors.length,0);}finally{s.dom.window.close();}
});

test('admin recovers from a failed approval and can retry successfully',async()=>{
 const mutable={...items[0],status:'pending',createdAt:1};let attempts=0;
 const fetcher=async(input,options={})=>{const path=new URL(String(input),origin).pathname;if(path==='/api/admin/session')return Response.json({authenticated:true,passwordManagedExternally:true});if(path==='/api/admin/catalog')return Response.json({categories,items:[mutable]});if(path==='/api/admin/updates')return Response.json({items:[],errors:[],nextCheck:Date.now()+1000,lastSuccessAt:null});if(path.startsWith('/api/admin/clips/')){attempts++;if(attempts===1)return Response.json({error:'Temporary save failure'},{status:503});Object.assign(mutable,JSON.parse(options.body));return Response.json({item:mutable});}throw Error(path);};
 const s=await surface('admin.html','/admin',['wiki-common.js','admin.js'],{fetcher});try{s.$('#admin-rows [data-edit]').click();s.$('#clip-review-ack').checked=true;s.$('#clip-review-ack').dispatchEvent(new s.w.Event('change',{bubbles:true}));s.$('#approve-edit').click();await pause(10);assert.equal(attempts,1);assert.equal(s.$('#edit-dialog').open,true);assert.equal(s.$('#save-edit').disabled,false);assert.equal(s.$('#approve-edit').disabled,false);assert.ok(s.$('#edit-error').textContent.includes('Temporary'));s.$('#approve-edit').click();await pause(10);assert.equal(attempts,2);assert.equal(mutable.status,'published');assert.equal(s.$('#edit-dialog').open,false);assert.equal(s.errors.length,0);}finally{s.dom.window.close();}
});
test('the update archive loads older approved contributions and searches beyond the first page',async()=>{
 const contributions=Array.from({length:31},(_,i)=>({id:'page-'+i,title:i===30?'Older needle story':'Cupid story '+i,summary:'A source-backed community story.',topic:'News',updatedAt:Date.parse('2026-11-20T00:00:00Z')-i*1000}));const offsets=[];
 const fetcher=async input=>{const u=new URL(String(input),origin);if(u.pathname==='/api/updates')return Response.json({items:[],sources:[],hasMore:false,nextOffset:0});if(u.pathname==='/api/wiki/pages'){if(u.searchParams.get('topic')==='Trends')return Response.json({pages:[],hasMore:false});const q=u.searchParams.get('q')||'',offset=Number(u.searchParams.get('offset')||0);offsets.push(offset);const filtered=contributions.filter(p=>!q||p.title.toLowerCase().includes(q.toLowerCase()));return Response.json({pages:filtered.slice(offset,offset+30),hasMore:offset+30<filtered.length});}throw Error(u.href);};
 const s=await surface('updates.html','/updates',['wiki-common.js','hub-data.js','updates.js'],{fetcher});try{assert.equal(s.all('#updates-list .hub-update').length,24);s.$('#updates-more').click();await pause(15);assert.ok(offsets.includes(30));assert.equal(s.all('#updates-list .hub-update').length,31);input(s.w,s.$('#updates-search'),'Older needle');s.$('#updates-filter-form').dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await pause(15);assert.equal(s.all('#updates-list .hub-update').length,1);assert.ok(s.$('#updates-list').textContent.includes('Older needle'));assert.equal(s.errors.length,0);}finally{s.dom.window.close();}
});
