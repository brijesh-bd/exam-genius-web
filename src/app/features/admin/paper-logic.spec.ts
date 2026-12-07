import { parseDetail, parseJob, parseSummary } from '../../core/api/paper-parse';
import { PaperSummary } from '../../core/api/paper.models';
import { budget, clampConfig, examsOf, filterPapers, flaggedQuestions, newWarnings, paperActions, stagesOf } from './paper-logic';

const row = (p: Partial<PaperSummary>): PaperSummary => ({ ...parseSummary({ id: 'x' }), ...p });

describe('paper parsing', () => {
  it('reads counts on summaries and lists on details', () => {
    const s = parseSummary({ id: 'a', status: 'pending_review', validation: { errors: 2, warnings: 0, passed: false }, version: 0 });
    expect(s.status).toBe('pending_review');
    expect(s.errorCount).toBe(2);
    expect(s.version).toBe(1);
    expect(parseSummary({ id: 'b', status: 'weird' }).status).toBe('failed');

    const d = parseDetail({
      id: 'a',
      validation: { errors: [{ code: 'E', message: 'm', index: 3 }], warnings: [{ code: 'W1' }, { code: 'W2' }] },
      acknowledgedWarnings: ['W1'],
      questions: [{ options: ['a', 1], visual: [] }],
    });
    expect(d.errorCount).toBe(1);
    expect(d.questions[0].options).toEqual(['a', '1']);
    expect(d.questions[0].visual).toBeNull();
    expect(newWarnings(d).map((w) => w.code)).toEqual(['W2']);
    expect([...flaggedQuestions(d)]).toEqual([3]);
  });

  it('reads jobs', () => {
    const j = parseJob({ id: 'j', produced: ['p1', 'p2'], error: { code: 'X', message: 'boom' }, log: [{ msg: 'hi' }] });
    expect(j.produced).toBe(2);
    expect(j.errorCode).toBe('X');
    expect(j.status).toBe('queued');
    expect(j.log).toEqual([{ at: null, msg: 'hi' }]);
  });
});

describe('paper logic', () => {
  it('offers the right actions per status', () => {
    expect(paperActions('pending_review')).toEqual(['approve', 'reject', 'revalidate']);
    expect(paperActions('approved')).toEqual(['publish', 'reject', 'newVersion', 'revalidate']);
    expect(paperActions('published')).toEqual(['unpublish', 'newVersion', 'revalidate']);
    expect(paperActions('failed')).toEqual(['reject', 'revalidate']);
  });

  it('filters and lists exams / stages', () => {
    const rows = [
      row({ id: '1', title: 'SSC set 1', examName: 'SSC CGL', stage: 'Tier 1', language: 'en' }),
      row({ id: '2', title: 'Set 2', examName: 'IBPS PO', stage: 'Prelims', language: 'hi' }),
      row({ id: '3', title: 'Set 3', examName: 'SSC CGL', stage: 'Tier 2', language: 'hi' }),
    ];
    expect(filterPapers(rows, { text: 'ssc', exam: null, stage: null, language: null }).map((p) => p.id)).toEqual(['1', '3']);
    expect(filterPapers(rows, { text: '', exam: 'SSC CGL', stage: null, language: 'hi' }).map((p) => p.id)).toEqual(['3']);
    expect(examsOf(rows)).toEqual(['IBPS PO', 'SSC CGL']);
    expect(stagesOf(rows, 'SSC CGL')).toEqual(['Tier 1', 'Tier 2']);
  });

  it('computes the budget bar', () => {
    expect(budget(50, 100)).toMatchObject({ share: 0.5, remaining: 50, tone: 'ai' });
    expect(budget(90, 100).tone).toBe('warn');
    expect(budget(120, 100)).toMatchObject({ share: 1, remaining: 0, tone: 'bad' });
    expect(budget(0, 0).tone).toBe('bad');
  });

  it('keeps stepper values in range', () => {
    const c = clampConfig({ replenishEnabled: true, targetInventory: 3, minInventory: 9, batchSize: 0, allowAiTopUp: true, autoPublish: false });
    expect(c).toMatchObject({ targetInventory: 3, minInventory: 3, batchSize: 1 });
  });
});
