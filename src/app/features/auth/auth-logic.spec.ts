import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import { IDENTIFIER } from './login';
import { passwordStrength } from './password-strength';
import { passwordsMatch } from './register';

describe('passwordStrength', () => {
  it('scores by length and variety', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abc1')).toBe(1);
    expect(passwordStrength('abcdefgh')).toBe(2);
    expect(passwordStrength('abcdefg1')).toBe(3);
    expect(passwordStrength('Abcdefg1!')).toBe(4);
  });
});

describe('passwordsMatch', () => {
  const group = (a: string, b: string) =>
    new FormGroup({ password: new FormControl(a), confirmPassword: new FormControl(b) });
  it('flags a mismatch only once confirm is filled', () => {
    expect(passwordsMatch(group('secret123', ''))).toBeNull();
    expect(passwordsMatch(group('secret123', 'secret123'))).toBeNull();
    expect(passwordsMatch(group('secret123', 'secret124'))).toEqual({ mismatch: true });
  });
});

describe('IDENTIFIER', () => {
  it('accepts a 10-digit Indian mobile or an email', () => {
    expect(IDENTIFIER.test('9876543210')).toBe(true);
    expect(IDENTIFIER.test('asha@example.com')).toBe(true);
    expect(IDENTIFIER.test('5876543210')).toBe(false);
    expect(IDENTIFIER.test('98765')).toBe(false);
  });
});

describe('LanguageService.apiError', () => {
  it('translates known backend messages and falls back by status', () => {
    const i18n = TestBed.inject(LanguageService);
    const err = (status: number, error: unknown) => new HttpErrorResponse({ status, error });
    i18n.set('hi');
    expect(i18n.apiError(err(401, { error: 'Invalid email/mobile or password' }))).toBe(
      'ईमेल/मोबाइल या पासवर्ड गलत है।',
    );
    i18n.set('en');
    expect(i18n.apiError(err(0, null))).toContain('Cannot reach the server');
    expect(i18n.apiError(err(400, { error: 'Unknown targetExamId' }))).toBe('Unknown targetExamId');
  });
});
