import { expect, test } from 'vitest';
import { publicPage } from './publicPage';
test('public traffic excludes internal devices and personal routes', () => {
  expect(publicPage('https://kiwimu.com/answers?a=1#part','')).toBe('https://kiwimu.com/answers');
  expect(publicPage('https://kiwimu.com/', 'a=2; kw_internal=1')).toBeNull();
  for (const path of ['auth/callback','report/123','read/INFJ','pay','og-render']) {
    expect(publicPage('https://kiwimu.com/'+path, '')).toBeNull();
  }
});
