/** URL parts for a practice target: /practice/:examId/:id?scope=node&subject=… */
export function practiceLink(
  examId: string,
  id: string,
  opts: { scope?: 'topic' | 'node'; subjectId?: string } = {},
): { commands: string[]; queryParams: Record<string, string> } {
  const queryParams: Record<string, string> = {};
  if (opts.scope === 'node') queryParams['scope'] = 'node';
  if (opts.subjectId) queryParams['subject'] = opts.subjectId;
  return { commands: ['/practice', examId, id], queryParams };
}
