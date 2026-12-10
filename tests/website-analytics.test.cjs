// Run with node --test tests/website-analytics.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const code=fs.readFileSync(require('node:path').join(__dirname,'../assets/analytics.js'),'utf8');
function fixture(url='https://www.cyrusforgesystems.com/', saved=null, blocked=false, referrer='') {
  const scripts=[], buttons=[], messages=[], cookies=[], handlers={};
  let reloads=0, preference=saved;
  function node(tag){return {tag,style:{},children:[],setAttribute(){},appendChild(n){this.children.push(n);if(n.tag==='script')scripts.push(n);},addEventListener(name,fn){if(tag==='button'&&name==='click')this.click=fn;}};}
  const body=node('body'),head=node('head');
  const document={referrer,readyState:'complete',body,head,querySelector(){return null;},createElement(tag){const n=node(tag);if(tag==='button')buttons.push(n);return n;},addEventListener(n,f){handlers[n]=f;}};
  Object.defineProperty(document,'cookie',{get(){return '_ga=one; _ga_TEST=two; unrelated=keep';},set(v){cookies.push(v);}});
  const location=new URL(url);location.reload=()=>{reloads++;};
  const window={dataLayer:messages};
  const localStorage={getItem(){if(blocked)throw Error('blocked');return preference;},setItem(k,v){if(blocked)throw Error('blocked');preference=v;}};
  vm.runInNewContext(code,{window,document,location,localStorage,URLSearchParams,URL});
  return {scripts,buttons,messages,cookies,window,handlers,get reloads(){return reloads;},get preference(){return preference;}};
}
test('default deny, opt-in and only one loader',()=>{const f=fixture();assert.equal(f.scripts.length,0);f.window.CyrusAnalytics.track('contact_click');assert.equal(f.messages.length,0);f.buttons[0].click();f.buttons[0].click();assert.equal(f.scripts.length,1);assert.equal(f.scripts[0].referrerPolicy,'no-referrer');assert.equal(f.preference,'yes');});
test('fixed events only',()=>{const f=fixture(undefined,'yes');f.window.CyrusAnalytics.track('engine_lookup_completed');f.window.CyrusAnalytics.track('secret');assert.equal(f.messages.filter(x=>x.event==='engine_lookup_completed').length,1);assert.equal(f.messages.filter(x=>x.event==='secret').length,0);});
test('decline and withdrawal',()=>{const f=fixture(undefined,'yes');f.buttons[1].click();assert.equal(f.preference,'no');assert.equal(f.reloads,1);assert.equal(f.window['ga-disable-G-NVNLQSLN2W'],true);assert.ok(f.cookies.some(x=>x.startsWith('_ga=')));assert.ok(f.cookies.every(x=>x.startsWith('_ga')));const count=f.messages.length;f.window.CyrusAnalytics.track('contact_click');assert.equal(f.messages.length,count);assert.equal(fixture(undefined,'no').scripts.length,0);});
test('approved campaign values only',()=>{const root='https://www.cyrusforgesystems.com/';assert.equal(fixture(root+'?utm_source=facebook&utm_medium=social&utm_campaign=website_update','yes').scripts.length,1);for(const query of ['?email=test@example.com','?utm_source=unknown','?utm_source=facebook&utm_source=linkedin','?utm_source=facebook&token=test','?fbclid=test'])assert.equal(fixture(root+query,'yes').scripts.length,0,query);});
test('host, protocol, path and fragment guard',()=>{for(const url of ['http://www.cyrusforgesystems.com/','https://preview.pages.dev/','https://www.cyrusforgesystems.com/unknown','https://www.cyrusforgesystems.com/#secret'])assert.equal(fixture(url,'yes').scripts.length,0,url);assert.equal(fixture('https://www.cyrusforgesystems.com/cyrus/nfl-predictor/#example','yes').scripts.length,1);});
test('unavailable preference storage does not auto-opt-in',()=>{assert.equal(fixture(undefined,null,true).scripts.length,0);});

test('ChatGPT referral allowed but arbitrary additional parameters rejected',()=>{const root='https://cyrusforgesystems.com/cyrus/nfl-predictor/';assert.equal(fixture(root+'?utm_source=chatgpt.com','yes').scripts.length,1);assert.equal(fixture(root+'?utm_source=chatgpt.com&input=fictional','yes').scripts.length,0);assert.equal(fixture(root+'?utm_source=chatgpt.com','no').scripts.length,0);});

test('referrer guard permits only reviewed site URLs and external HTTPS origins',()=>{for(const ref of ['', 'https://cyrusforgesystems.com/cyrus/', 'https://www.cyrusforgesystems.com/?utm_source=chatgpt.com','https://www.facebook.com/']) assert.equal(fixture(undefined,'yes',false,ref).scripts.length,1,ref);for(const ref of ['https://cyrusforgesystems.com/?token=fixture','https://cyrusforgesystems.com/private','https://example.com/private','https://example.com/?email=fictional','http://example.com/','not a URL','https://example.com/#fixture']) assert.equal(fixture(undefined,'yes',false,ref).scripts.length,0,ref);});

test('business examples page and its section anchors are reviewed URLs',()=>{const root='https://www.cyrusforgesystems.com/examples/';for(const url of [root,root+'index.html',root+'#adjust',root+'#reconcile',root+'#stack'])assert.equal(fixture(url,'yes').scripts.length,1,url);for(const url of [root+'other',root+'#unknown',root+'?email=fictional','https://www.cyrusforgesystems.com/examples'])assert.equal(fixture(url,'yes').scripts.length,0,url);assert.equal(fixture(undefined,'yes',false,root+'#adjust').scripts.length,1);});
