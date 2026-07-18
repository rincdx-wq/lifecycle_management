import test from 'node:test';
import assert from 'node:assert/strict';
import { addCalendarDuration, classifyMilestone, requiresConfirmation, resolveTargetDate } from '../../src/domain/dateService.js';

test('clamps 2026-01-31 + 1 month to the last valid target month day', () => assert.equal(addCalendarDuration('2026-01-31',1,'month'),'2026-02-28'));
test('clamps 2024-02-29 + 1 year to 2025-02-28', () => assert.equal(addCalendarDuration('2024-02-29',1,'year'),'2025-02-28'));
test('adds days across year boundary', () => assert.equal(addCalendarDuration('2026-12-31',1,'day'),'2027-01-01'));
test('supports 14 day replacement lenses', () => assert.equal(addCalendarDuration('2026-07-01',14,'day'),'2026-07-15'));
test('supports 6 month filters as calendar months', () => assert.equal(addCalendarDuration('2026-07-18',6,'month'),'2027-01-18'));
test('keeps month precision dates confirmable', () => assert.equal(requiresConfirmation({baseDate:'2027-07-01',targetDate:'2027-07-01',datePrecision:'month'}),true));
test('classifies target without base date as requiring confirmation but schedulable point', () => { assert.equal(requiresConfirmation({baseDate:null,targetDate:'2026-07-20',datePrecision:'day'}),true); assert.equal(classifyMilestone({status:'active',targetDate:'2026-07-20',baseDate:null},'2026-07-18'),'soon'); });
test('classifies missing target as unknown', () => assert.equal(classifyMilestone({status:'active',baseDate:'2026-07-18',targetDate:null},'2026-07-18'),'unknown'));
test('resolves each milestone independently', () => { assert.equal(resolveTargetDate({baseDate:'2026-01-01',durationValue:1,durationUnit:'month'}),'2026-02-01'); assert.equal(resolveTargetDate({baseDate:'2026-01-01',durationValue:1,durationUnit:'year'}),'2027-01-01'); });
