import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeDepartmentRules } from '../src/utils/departmentRules.js';
import { ELIGIBILITY_CONFIG } from '../src/utils/eligibility.js';

test('no department rules fall back to the default thresholds (#120)', () => {
  const config = mergeDepartmentRules(null);
  assert.deepEqual(config.ectsThreshold, ELIGIBILITY_CONFIG.ectsThreshold);
});

test('a department ECTS override is applied while the rest keep the defaults (#120)', () => {
  const config = mergeDepartmentRules({ ectsThreshold: { STAJ1: 90 } });
  assert.equal(config.ectsThreshold.STAJ1, 90);
  assert.equal(config.ectsThreshold.STAJ2, ELIGIBILITY_CONFIG.ectsThreshold.STAJ2);
  assert.deepEqual(config.ohsCourses, ELIGIBILITY_CONFIG.ohsCourses);
});

test('invalid rules are ignored and fall back to the defaults (#120)', () => {
  const config = mergeDepartmentRules({ ectsThreshold: { STAJ1: -5 } });
  assert.deepEqual(config.ectsThreshold, ELIGIBILITY_CONFIG.ectsThreshold);
});
