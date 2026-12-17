import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/** Employees still on payroll — mirrors dashboard + payroll run filters. */
const PAYROLL_STATUSES = new Set(['Active', 'On Leave']);

function isPayrollEligible(status: string): boolean {
  return PAYROLL_STATUSES.has(status);
}

describe('payroll eligibility statuses', () => {
  it('includes Active and On Leave', () => {
    assert.equal(isPayrollEligible('Active'), true);
    assert.equal(isPayrollEligible('On Leave'), true);
  });

  it('excludes terminated and inactive', () => {
    assert.equal(isPayrollEligible('Terminated'), false);
    assert.equal(isPayrollEligible('Inactive'), false);
    assert.equal(isPayrollEligible('Resigned'), false);
  });
});
