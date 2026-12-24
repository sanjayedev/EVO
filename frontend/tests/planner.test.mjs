import test from 'node:test'
import assert from 'node:assert/strict'
import {plan} from '../src/workspace/planner.ts'

for (const [goal,index] of Object.entries({Python:1,SQL:1,JavaScript:0,Algebra:2})) {
  test(goal + ' branches on the answer', () => {
    const check = plan(goal)
    assert.equal(check.options.length, 3)
    assert.deepEqual(check.steps, [])
    const pass = plan(goal,index)
    const retry = plan(goal,(index+1)%3)
    assert.match(pass.reason,/^Correct/)
    assert.notEqual(pass.steps[0],retry.steps[0])
    assert.equal(pass.steps.at(-1),retry.steps.at(-1))
    assert.equal(plan(goal+' in 15 minutes',index).steps.length,1)
  })
}
test('general goals fit cloud limits and distinguish revision',()=>{
  for(const goal of ['biology exam','x'.repeat(120)]) {
    const {steps}=plan(goal)
    assert.equal(steps.length,3)
    assert.ok(steps.every(s=>s.length<=180))
  }
  assert.match(plan('biology exam').steps[0],/past question/)
})
test('follow-ups use actual progress and never invent tasks',async()=>{
  const {studyRequest}=await import('../src/workspace/planner.ts')
  const tasks=[{id:'a',title:'read',done:true},{id:'b',title:'solve',done:false}]
  assert.equal(studyRequest("What's next?",tasks).taskId,'b')
  assert.deepEqual(studyRequest('progress',tasks).steps,['solve'])
  assert.deepEqual(studyRequest('done',[]).steps,[])
  assert.equal(studyRequest('next generation biology',tasks),undefined)
})
