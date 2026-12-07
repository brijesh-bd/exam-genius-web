import { IconName } from './ui/icon';

/** The API sends no icons: map known subject ids, with a neutral fallback. */
const ICONS: Record<string, IconName> = {
  quant: 'calculator',
  sm_science_math: 'calculator',
  reasoning: 'puzzle',
  sm_logical: 'puzzle',
  sm_mental: 'brain',
  english: 'languages',
  general_awareness: 'globe',
  banking_awareness: 'landmark',
  general_science: 'flask',
  physics: 'flask',
  chemistry: 'flask',
  biology: 'flask',
  computer: 'cpu',
  computer_networks: 'cpu',
  professional_it: 'cpu',
  technical: 'wrench',
};

export function subjectIcon(subjectId: string): IconName {
  return ICONS[subjectId] ?? 'layers';
}
