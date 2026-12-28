// Run with Node 24: node --test tests/b2.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectBank, drawPapers, secondsRemaining, passCount, paperSize, blueprint } from '../src/utils/b2.ts'
import { buildSummary } from '../src/utils/summary.ts'

const expected = [4,8,24,27,13,5,12,20,7,5,8,3,9,11,6,7,2,6,2,3,3,3]
const bank = expected.flatMap((n,i) => Array.from({length:3*n}, (_,j) => ({
  id: i+'-'+j, module: '13 Aircraft', submodule: '13.'+(i+1)+' Topic', prompt: 'Item '+i+'-'+j,
  correctOption: 'a', options: ['a','b','c'].map(id=>({id,label:id})), tags:[]
})))
test('three disjoint forms, stable membership and exact quotas', () => {
  assert.equal(paperSize,188)
  for (let seed=1; seed<=10; seed++) {
    const forms = drawPapers(inspectBank(bank),3,seed)
    const reversed = drawPapers(inspectBank([...bank].reverse()),3,seed)
    assert.equal(new Set(forms.flat().map(q=>q.id)).size,564)
    forms.forEach((form,i)=>{
      assert.equal(form.length,188)
      assert.deepEqual(inspectBank(form).map(p=>p.items.length), expected)
      assert.deepEqual(new Set(form),new Set(reversed[i]))
    })
  }
})
test('bad keys, duplicate prompts, malformed codes and bad options cannot fill a shortage',()=>{
  const q=bank[0]
  const pools=inspectBank([...bank.slice(1), {...q,invalidKey:true}, {...q,correctOption:'z'},
    {...q,options:q.options.slice(1)}, {...q,submodule:'13.100'}, {...q,prompt:' ITEM   0-1 '}])
  assert.equal(pools[0].items.length,11)
  assert.throws(()=>drawPapers(pools,3,1),/13.1 needs 1/)
  assert.equal(drawPapers(pools,1,1)[0].length,188)
})
test('timeout and pass boundary include skipped questions',()=>{
  const end=blueprint.minutes*60000
  assert.equal(secondsRemaining(end,0),14100)
  assert.equal(secondsRemaining(end,end-1),1)
  assert.equal(secondsRemaining(end,end+1000),0)
  const paper=drawPapers(inspectBank(bank),1,1)[0]
  for (const n of [140,141]) {
    const answers=Object.fromEntries(paper.slice(0,n).map(q=>[q.id,'a']))
    const result=buildSummary(paper,answers,{mode:'timed'})
    assert.equal(result.accuracy>=0.75,n===141)
    assert.equal(result.bySubmodule.length,22)
    assert.equal(result.skipped,188-n)
    assert.equal(passCount,141)
  }
})