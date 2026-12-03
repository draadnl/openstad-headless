export type Sender = { fromEmail: string; fromName?: string };

const UNSET_ADDRESS = 'email@not.set';

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

export function isNotificationSenderUnset(data: any): boolean {
  if (typeof data?.notificationSenderIsUnset === 'boolean') {
    return data.notificationSenderIsUnset;
  }
  const address = clean(data?.emailConfig?.notifications?.fromAddress);
  return !address || address === UNSET_ADDRESS;
}

export function loginSenderOf(data: any): Sender | null {
  const config = data?.config?.auth?.provider?.openstad?.config;
  const fromEmail = clean(config?.fromEmail);
  if (!fromEmail) return null;
  return { fromEmail, fromName: clean(config?.fromName) || undefined };
}

export function sendersDiffer(
  notification: { fromEmail?: string; fromName?: string },
  login: { fromEmail?: string; fromName?: string }
): boolean {
  if (
    clean(notification.fromEmail).toLowerCase() !==
    clean(login.fromEmail).toLowerCase()
  ) {
    return true;
  }
  return clean(notification.fromName) !== clean(login.fromName);
}

export function formatSender(sender: {
  fromEmail?: string;
  fromName?: string;
}): string {
  const name = clean(sender.fromName);
  const address = clean(sender.fromEmail);
  return name ? `${name} <${address}>` : address;
}
