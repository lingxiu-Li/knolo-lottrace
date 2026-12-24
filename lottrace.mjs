/**
 * Synthetic lot lineage audit. Input masses are integer grams, no conversion
 * or estimated contamination fractions. A result is a planning aid only.
 */
const check=(ok,msg)=>{if(!ok)throw new Error(msg)}
const text=x=>typeof x==='string' && x.trim()===x && x.length>0 && x.length<=120
const integer=x=>Number.isSafeInteger(x) && x>=0
const mass=x=>integer(x)&&x>0
const plus=(a,b)=>{const n=a+b;check(integer(n),'mass overflow');return n}
const sum=xs=>xs.reduce(plus,0)
const sortById=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0
function object(x){return x!==null && typeof x==='object' && !Array.isArray(x)}
function cleanId(x){check(text(x),'invalid or empty identifier');return x}
export function analyze(input) {
  let at='initial';const lots=new Map(),events=new Set(),ships=[];
  let initial=0,waste=0,shipped=0
  try {
    check(object(input)&&Array.isArray(input.lots)&&Array.isArray(input.events)&&Array.isArray(input.suspects),'expected lots, events and suspects arrays')
    check(input.unit==='g','unit must be g (integer grams)')
    for(const row of input.lots){
      check(object(row)&&mass(row.grams),'invalid initial lot mass')
      let id=cleanId(row.id);check(!lots.has(id),'duplicate lot '+id)
      initial=plus(initial,row.grams);lots.set(id,{id,grams:row.grams,ancestors:new Set([id])})
    }
    for(const e of input.events){
      check(object(e),'invalid event');at=cleanId(e.id);check(!events.has(at),'duplicate event')
      const consume=(id,n)=>{
        cleanId(id);check(mass(n),'invalid consumed mass');const l=lots.get(id)
        check(l,'unknown source lot '+id)
        check(l.grams>=n,'insufficient mass in '+id)
        return l
      }
      if(e.type==='transform'){
        check(Array.isArray(e.inputs)&&e.inputs.length>0&&Array.isArray(e.outputs)&&e.outputs.length>0&&integer(e.wasteGrams),'invalid transformation')
        let used=new Set(),created=new Set(),parents=new Set()
        let ins=e.inputs.map(x=>{
          check(object(x),'invalid input')
          const l=consume(x.lot,x.grams);check(!used.has(l.id),'duplicate source lot in transform');used.add(l.id)
          for(const z of l.ancestors) parents.add(z)
          return {l,n:x.grams}
        })
        let outs=e.outputs.map(x=>{
          check(object(x)&&mass(x.grams),'invalid output mass');let id=cleanId(x.id)
          check(!lots.has(id)&&!created.has(id),'output lot already exists: '+id);created.add(id)
          return {id,grams:x.grams,ancestors:new Set([...parents,id])}
        })
        check(sum(ins.map(x=>x.n))===plus(sum(outs.map(x=>x.grams)),e.wasteGrams),'unbalanced transformation')
        for(const x of ins)x.l.grams-=x.n
        for(const x of outs)lots.set(x.id,x)
        waste=plus(waste,e.wasteGrams)
      }else if(e.type==='ship'){
        const l=consume(e.lot,e.grams);check(text(e.destination),'invalid destination reference')
        l.grams-=e.grams;shipped=plus(shipped,e.grams)
        ships.push({id:at,lot:l.id,grams:e.grams,destination:e.destination})
      }else if(e.type==='discard'){
        const l=consume(e.lot,e.grams);l.grams-=e.grams;waste=plus(waste,e.grams)
      }else throw new Error('unknown event type')
      events.add(at)
      check(initial===sum([sum([...lots.values()].map(x=>x.grams)),waste,shipped]),'mass conservation failed')
    }
    at='suspects'
    check(input.suspects.length>0,'at least one suspect lot required')
    const suspect=new Set(input.suspects.map(cleanId))
    for(const id of suspect)check(lots.has(id),'unknown suspect lot '+id)
    const affected=l=>[...suspect].some(x=>l.ancestors.has(x))
    const affectedIds=[...lots.values()].filter(affected).map(l=>l.id).sort()
    const quarantine=[...lots.values()].filter(l=>l.grams>0&&affected(l)).map(l=>({id:l.id,grams:l.grams})).sort(sortById)
    const shippedToReview=ships.filter(s=>affected(lots.get(s.lot))).sort(sortById)
    let remaining=sum([...lots.values()].map(l=>l.grams))
    return {status:'REVIEW_READY',unit:'g',inventory:[...lots.values()].map(l=>({id:l.id,grams:l.grams,lineage:[...l.ancestors].sort()})).sort(sortById),affectedIds,quarantine,shippedToReview,audit:{initial,remaining,shipped,waste,quarantineGrams:sum(quarantine.map(x=>x.grams)),shippedReviewGrams:sum(shippedToReview.map(x=>x.grams)),conserved:initial===sum([remaining,shipped,waste])}}
  }catch(e){
    // The caller receives no partial "safe" plan after any inconsistent event.
    return {status:'HOLD',error:{at,message:e.message},quarantine:null,shippedToReview:null,audit:null}
  }
}
