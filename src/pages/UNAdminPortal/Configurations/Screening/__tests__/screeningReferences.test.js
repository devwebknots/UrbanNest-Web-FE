// Application Screening — outcome/classification labels come from UN Reference.
import { makeLabeler, CLASSIFICATION_REF_TYPE_BY_CATEGORY } from '../screeningReferences';
import { EVALUATION_OUTCOME_OPTIONS, DEFAULT_SCREENING_CATEGORIES } from '../mockTenantScreeningConfig';

test('labels resolve from the reference payload, falling back to the code only', () => {
  const label = makeLabeler({ references: { EVALUATION_OUTCOME: [{ code: 'MEETS_CRITERIA', label: 'Meets Criteria (UN Admin)' }] } });
  expect(label('EVALUATION_OUTCOME', 'MEETS_CRITERIA')).toBe('Meets Criteria (UN Admin)');
  expect(label('EVALUATION_OUTCOME', 'FAILED')).toBe('FAILED');
  expect(makeLabeler(null)('EVALUATION_OUTCOME', 'PENDING')).toBe('PENDING');
});

test('no duplicated hardcoded labels remain in the outcome/classification lists', () => {
  expect(EVALUATION_OUTCOME_OPTIONS.every((o) => o.label === undefined)).toBe(true);
  DEFAULT_SCREENING_CATEGORIES.filter((c) => c.kind === 'scenarioOutcomes').forEach((c) => {
    expect(CLASSIFICATION_REF_TYPE_BY_CATEGORY[c.id]).toBeDefined();
    expect(c.classificationOptions.every((o) => o.label === undefined)).toBe(true);
  });
});
