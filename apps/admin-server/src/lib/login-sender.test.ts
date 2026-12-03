import { describe, expect, it } from 'vitest';

import {
  formatSender,
  isNotificationSenderUnset,
  loginSenderOf,
  sendersDiffer,
} from './login-sender';

describe('isNotificationSenderUnset', () => {
  it('uses the api flag when it is a boolean', () => {
    expect(
      isNotificationSenderUnset({
        notificationSenderIsUnset: true,
        emailConfig: { notifications: { fromAddress: 'a@b.nl' } },
      })
    ).toBe(true);
    expect(
      isNotificationSenderUnset({
        notificationSenderIsUnset: false,
        emailConfig: { notifications: { fromAddress: '' } },
      })
    ).toBe(false);
  });

  it('falls back to the stored address without the flag', () => {
    expect(isNotificationSenderUnset(undefined)).toBe(true);
    expect(
      isNotificationSenderUnset({
        emailConfig: { notifications: { fromAddress: '  ' } },
      })
    ).toBe(true);
    expect(
      isNotificationSenderUnset({
        emailConfig: { notifications: { fromAddress: 'email@not.set' } },
      })
    ).toBe(true);
    expect(
      isNotificationSenderUnset({
        emailConfig: { notifications: { fromAddress: 'a@b.nl' } },
      })
    ).toBe(false);
  });
});

describe('loginSenderOf', () => {
  const dataOf = (config: any) => ({
    config: { auth: { provider: { openstad: { config } } } },
  });

  it('returns the address and a trimmed name', () => {
    expect(
      loginSenderOf(dataOf({ fromEmail: 'a@b.nl', fromName: ' Naam ' }))
    ).toEqual({ fromEmail: 'a@b.nl', fromName: 'Naam' });
  });

  it('treats an empty name as no name', () => {
    expect(
      loginSenderOf(dataOf({ fromEmail: 'a@b.nl', fromName: '  ' }))
    ).toEqual({ fromEmail: 'a@b.nl', fromName: undefined });
  });

  it('returns null without an address or without data', () => {
    expect(loginSenderOf(dataOf({ fromEmail: ' ' }))).toBeNull();
    expect(loginSenderOf(dataOf(undefined))).toBeNull();
    expect(loginSenderOf(undefined)).toBeNull();
  });
});

describe('sendersDiffer', () => {
  it('is false for the same address and name', () => {
    expect(
      sendersDiffer(
        { fromEmail: 'A@b.nl ', fromName: 'X' },
        { fromEmail: 'a@b.nl', fromName: ' X' }
      )
    ).toBe(false);
  });

  it('is true when the address differs', () => {
    expect(
      sendersDiffer({ fromEmail: 'a@b.nl' }, { fromEmail: 'c@b.nl' })
    ).toBe(true);
  });

  it('is true when only the name differs, in both directions', () => {
    expect(
      sendersDiffer(
        { fromEmail: 'a@b.nl', fromName: 'X' },
        { fromEmail: 'a@b.nl' }
      )
    ).toBe(true);
    expect(
      sendersDiffer(
        { fromEmail: 'a@b.nl' },
        { fromEmail: 'a@b.nl', fromName: 'X' }
      )
    ).toBe(true);
  });

  it('treats an empty name and a missing name as equal', () => {
    expect(
      sendersDiffer(
        { fromEmail: 'a@b.nl', fromName: '' },
        { fromEmail: 'a@b.nl' }
      )
    ).toBe(false);
  });
});

describe('formatSender', () => {
  it('adds the name when there is one', () => {
    expect(formatSender({ fromEmail: 'a@b.nl', fromName: 'X' })).toBe(
      'X <a@b.nl>'
    );
    expect(formatSender({ fromEmail: 'a@b.nl' })).toBe('a@b.nl');
  });
});
