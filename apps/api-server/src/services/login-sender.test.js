import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

process.env.NODE_CONFIG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../config'
);
process.env.SUPPRESS_NO_CONFIG_WARNING = '1';

const require = createRequire(import.meta.url);
const apiConfig = require('config');
const { isUnsetSender, loginSenderFromEmailConfig } = require('./login-sender');

describe('isUnsetSender', () => {
  it('is true for missing, empty and placeholder addresses', () => {
    expect(isUnsetSender(undefined)).toBe(true);
    expect(isUnsetSender(null)).toBe(true);
    expect(isUnsetSender('')).toBe(true);
    expect(isUnsetSender('  ')).toBe(true);
    expect(isUnsetSender('email@not.set')).toBe(true);
  });

  it('is true for the default api sender', () => {
    expect(isUnsetSender(apiConfig.mail.from)).toBe(true);
  });

  it('is false for a real address', () => {
    expect(isUnsetSender('noreply@client.nl')).toBe(false);
  });
});

describe('loginSenderFromEmailConfig', () => {
  it('returns the notification sender when set', () => {
    expect(
      loginSenderFromEmailConfig({
        notifications: { fromAddress: 'noreply@client.nl', fromName: 'Client' },
      })
    ).toEqual({ fromEmail: 'noreply@client.nl', fromName: 'Client' });
  });

  it('trims the name and drops a name of only spaces', () => {
    const of = (fromName) =>
      loginSenderFromEmailConfig({
        notifications: { fromAddress: 'noreply@client.nl', fromName },
      });
    expect(of('   ').fromName).toBeUndefined();
    expect(of(' Client ').fromName).toBe('Client');
  });

  it('returns null when the address is unset or the config is missing', () => {
    expect(loginSenderFromEmailConfig(undefined)).toBeNull();
    expect(loginSenderFromEmailConfig({})).toBeNull();
    expect(
      loginSenderFromEmailConfig({
        notifications: { fromAddress: 'email@not.set', fromName: 'X' },
      })
    ).toBeNull();
    expect(
      loginSenderFromEmailConfig({
        notifications: { fromAddress: apiConfig.mail.from },
      })
    ).toBeNull();
  });
});
