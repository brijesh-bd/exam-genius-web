import { TestBed } from '@angular/core/testing';
import { toPlainText } from '../core/security/plain-text';
import { AiText } from './ai-text';

describe('AiText', () => {
  it('renders markup in AI content as literal text, never as elements', async () => {
    const fixture = TestBed.createComponent(AiText);
    fixture.componentRef.setInput('text', 'Intro <img src=x onerror=alert(1)>\n\n<script>alert(2)</script> <b>bold</b>');
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('img, script, b')).toBeNull();
    expect(el.querySelectorAll('p').length).toBe(2);
    expect(el.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('strips control and bidi-override characters', () => {
    expect(toPlainText('a‮b\u0000c\r\nd')).toBe('abc\nd');
    expect(toPlainText(null)).toBe('');
  });
});
