import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inkHold,thirtyYears} from './master-expression.mjs';
test('ink holds the warning without disclosing the calculation or changing the payoff',()=>{
  const a=thirtyYears(JSON.parse(readFileSync('library/figure/lin_b_draft/artwork.json')));
  const b=inkHold(a).views.front;
  assert.match(a.views.front.expressions.confused,/thirty-years/);
  assert.equal(b.expressions.confused,b.expressions.skeptical);
  assert.match(b.expressions.confused,/ink-warning/);
  assert.doesNotMatch(b.expressions.confused,/thirty-years/);
  assert.equal(b.expressions.excited,a.views.front.expressions.excited);
});
