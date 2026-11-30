// Executes the production lookup block and analytics module together in a simulated DOM.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const predictor=read('assets/predictor.js'), analytics=read('assets/analytics.js');
const begin=predictor.indexOf('  // Player lookup'), end=predictor.indexOf('  // Tabs:',begin);
assert.ok(begin>=0 && end>begin);
const lookup=predictor.slice(begin,end);
function fixture(choice='yes',url='https://cyrusforgesystems.com/cyrus/nfl-predictor/'){
 const messages=[],scripts=[],buttons=[];
 function node(tag){return {tag,style:{},children:[],handlers:{},setAttribute(){},appendChild(n){this.children.push(n);if(n.tag==='script')scripts.push(n);return n;},get firstChild(){return this.children[0];},addEventListener(n,f){this.handlers[n]=f;},set textContent(v){this.text=String(v);this.children=[];},get textContent(){return this.text||'';}};}
 const form=node('form'),input=node('input'),out=node('div'),dl=node('datalist');
 const nodes={'lookup-form':form,'lookup-input':input,'lookup-result':out,'player-list':dl};
 const document={readyState:'complete',cookie:'',body:node('body'),head:node('head'),querySelector(){return null;},getElementById(id){return nodes[id];},createElement(tag){const n=node(tag);if(tag==='button')buttons.push(n);return n;},addEventListener(){}};
 const window={dataLayer:messages},location=new URL(url);
 const localStorage={getItem(){return choice;},setItem(){}};
 const players=['Test Alpha','Test Beta'].map(name=>({name,pos:'QB',tier:'PASS',game:'Fixture',kickoff:'Fixture',projection:10,line:11,chance:50}));
 function el(tag,cls,text){const n=node(tag);if(text!=null)n.textContent=text;return n;}
 function chip(t){const n=node('td');n.appendChild(el('span',null,t));return n;}
 const ctx=vm.createContext({window,document,location,localStorage,URLSearchParams,data:{players},el,chip});
 // The real predictor registers its handler before the deferred analytics module loads.
 vm.runInContext(lookup,ctx);vm.runInContext(analytics,ctx);
 function submit(value){input.value=value;let prevented=false;form.handlers.submit({preventDefault(){prevented=true;}});assert.equal(prevented,true);}
 function events(){return messages.filter(x=>typeof x.event==='string'&&x.event.startsWith('engine_lookup')).map(x=>JSON.parse(JSON.stringify(x)));}
 return {submit,events,input,out,scripts,buttons};
}
const expected=outcome=>[{event:'engine_lookup_started'},{event:outcome}];
test('explicit matched submission emits exactly two fixed events',()=>{const f=fixture();f.submit('Test Alpha');assert.deepEqual(f.events(),expected('engine_lookup_completed'));assert.equal(f.out.hidden,false);});
test('unmatched submission emits no-match outcome only',()=>{const f=fixture();f.submit('Unmatched confidential input');assert.deepEqual(f.events(),expected('engine_lookup_no_match'));});
test('ambiguous submission emits multiple matches outcome only',()=>{const f=fixture();f.submit('Test');assert.deepEqual(f.events(),expected('engine_lookup_multiple_matches'));});
test('repeated explicit submissions each count once',()=>{const f=fixture();f.submit('Test Alpha');f.submit('Test Beta');assert.deepEqual(f.events(),[...expected('engine_lookup_completed'),...expected('engine_lookup_completed')]);});
test('automatic change preview renders but emits no lookup event',()=>{const f=fixture();f.input.value='Test Alpha';f.input.handlers.change();assert.equal(f.out.hidden,false);assert.deepEqual(f.events(),[]);});
test('declined consent preserves lookup with no tracking',()=>{const f=fixture('no');f.submit('Test Alpha');assert.equal(f.out.hidden,false);assert.deepEqual(f.events(),[]);assert.equal(f.scripts.length,0);});
test('opt-in after initial decline enables subsequent lookup',()=>{const f=fixture('no');f.buttons[0].handlers.click();f.submit('Test Alpha');assert.deepEqual(f.events(),expected('engine_lookup_completed'));});
test('unapproved URL prevents analytics without breaking lookup',()=>{const f=fixture('yes','https://cyrusforgesystems.com/cyrus/nfl-predictor/?secret=fixture');f.submit('Test Alpha');assert.equal(f.out.hidden,false);assert.deepEqual(f.events(),[]);assert.equal(f.scripts.length,0);});
