import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {analyze} from './lottrace.mjs'
const sample=()=>JSON.parse(fs.readFileSync(new URL('./examples/demo.json',import.meta.url),'utf8'))
const fresh=()=>({unit:'g',lots:[{id:'A',grams:8},{id:'B',grams:6}],events:[],suspects:['A']})
test('mixed lineage plus physical and dispatched separation',()=>{
 const r=analyze(sample());assert.equal(r.status,'REVIEW_READY')
 assert.deepEqual(r.affectedIds,['A','X','Y','Z'])
 assert.deepEqual(r.quarantine,[{id:'A',grams:600},{id:'X',grams:150},{id:'Y',grams:300},{id:'Z',grams:290}])
 assert.deepEqual(r.shippedToReview,[{id:'ship-1',lot:'Y',grams:200,destination:'OUT-7'}])
 assert.deepEqual(r.audit,{initial:2500,remaining:1940,shipped:400,waste:160,quarantineGrams:1340,shippedReviewGrams:200,conserved:true})
})
test('intermediate suspect does not mark input or sibling',()=>{
 const x=sample();x.suspects=['X'];const r=analyze(x)
 assert.deepEqual(r.affectedIds,['X','Z']);assert.equal(r.audit.quarantineGrams,440);assert.deepEqual(r.shippedToReview,[])
})
test('independent lot remains distinguishable',()=>{
 const x=sample();x.suspects=['C'];const r=analyze(x)
 assert.deepEqual(r.affectedIds,['C']);assert.equal(r.audit.quarantineGrams,300)
 assert.equal(r.shippedToReview[0].destination,'OUT-9')
})
test('multiple suspects give a union, no double count',()=>{
 const x=sample();x.suspects=['A','X','A'];const r=analyze(x)
 assert.equal(r.audit.quarantineGrams,1340);assert.equal(r.audit.shippedReviewGrams,200)
})
test('missing, negative, fractional, oversized, duplicate, imbalance and wrong units hold',()=>{
 const invalid=[
  x=>{x.unit='kg'},
  x=>{x.lots[0].grams=-1},
  x=>{x.lots[0].grams=0.5},
  x=>{x.lots.push({id:'A',grams:1})},
  x=>{x.lots[0].grams=Number.MAX_SAFE_INTEGER;x.lots[1].grams=2},
  x=>{x.events.push({id:'s',type:'ship',lot:'unknown',grams:1,destination:'D'})},
  x=>{x.events.push({id:'s',type:'ship',lot:'A',grams:9,destination:'D'})},
  x=>{x.events.push({id:'t',type:'transform',inputs:[{lot:'A',grams:4}],outputs:[{id:'X',grams:3}],wasteGrams:0})},
  x=>{x.events.push({id:'t',type:'transform',inputs:[{lot:'A',grams:2},{lot:'A',grams:2}],outputs:[{id:'X',grams:4}],wasteGrams:0})},
  x=>{x.events.push({id:'t',type:'transform',inputs:[{lot:'A',grams:2}],outputs:[{id:'B',grams:2}],wasteGrams:0})},
  x=>{x.events.push({id:'t',type:'transform',inputs:[{lot:'A',grams:2}],outputs:[{id:'X',grams:1},{id:'X',grams:1}],wasteGrams:0})},
  x=>{x.events.push({id:'s',type:'discard',lot:'A',grams:1},{id:'s',type:'discard',lot:'A',grams:1})},
  x=>{x.suspects=['not-found']},
  x=>{x.suspects=[]},
  x=>{x.events.push({id:'t',type:'unknown'})},
  x=>{x.events.push({id:'s',type:'ship',lot:'A',grams:1,destination:''})}
 ]
 for(const corrupt of invalid){let x=fresh();corrupt(x);const r=analyze(x);assert.equal(r.status,'HOLD');assert.equal(r.quarantine,null);assert.equal(r.shippedToReview,null)}
})
test('fully consumed suspect remains traceable after shipping; no fake stock balance',()=>{
 const x=fresh();x.events=[{id:'s',type:'ship',lot:'A',grams:8,destination:'D'}]
 const r=analyze(x);assert.deepEqual(r.quarantine,[]);assert.equal(r.audit.shippedReviewGrams,8)
})
test('valid partial events followed by invalid input do not expose a partial plan',()=>{
 const x=sample();x.events.push({id:'late',type:'discard',lot:'Z',grams:9999})
 const r=analyze(x);assert.equal(r.status,'HOLD');assert.equal(r.error.at,'late');assert.equal(r.audit,null)
})
test('source and output namespaces work for prototype-like names without object pollution',()=>{
 const x={unit:'g',lots:[{id:'constructor',grams:3},{id:'__proto__',grams:2}],events:[{id:'merge',type:'transform',inputs:[{lot:'constructor',grams:3},{lot:'__proto__',grams:2}],outputs:[{id:'toString',grams:5}],wasteGrams:0}],suspects:['__proto__']}
 const r=analyze(x);assert.equal(r.status,'REVIEW_READY');assert.deepEqual(r.affectedIds,['__proto__','toString']);assert.equal(r.audit.quarantineGrams,5)
})
test('deterministic output; inputs unchanged',()=>{
 const x=sample(),before=JSON.stringify(x);assert.deepEqual(analyze(x),analyze(x));assert.equal(JSON.stringify(x),before)
})
test('3025 enumerated valid mix/split/shipment cases checked against independent mass arithmetic',()=>{
 let n=0
 for(let a=1;a<=10;a++)for(let b=1;b<=10;b++)for(let u=1;u<=a;u++)for(let v=1;v<=b;v++){
  let total=u+v, waste=1, out=total-waste, sent=Math.floor(out/2);
  let events=[{id:'t',type:'transform',inputs:[{lot:'A',grams:u},{lot:'B',grams:v}],outputs:[{id:'X',grams:out}],wasteGrams:waste}]
  if(sent)events.push({id:'s',type:'ship',lot:'X',grams:sent,destination:'D'})
  const r=analyze({unit:'g',lots:[{id:'A',grams:a},{id:'B',grams:b}],events,suspects:['A']})
  assert.equal(r.status,'REVIEW_READY');assert.deepEqual(r.affectedIds,['A','X'])
  const expect=a-u+out-sent
  assert.equal(r.audit.quarantineGrams,expect);assert.equal(r.audit.shippedReviewGrams,sent)
  assert.equal(r.audit.remaining,a+b-sent-waste);assert.equal(r.audit.waste,waste);assert.equal(r.audit.conserved,true);n++
 }
 assert.equal(n,3025)
})
