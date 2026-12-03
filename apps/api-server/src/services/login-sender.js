const apiConfig = require('config');

const UNSET_ADDRESS = 'email@not.set';

function isUnsetSender(address) {
  if (typeof address !== 'string') return true;
  const trimmed = address.trim();
  if (!trimmed || trimmed === UNSET_ADDRESS) return true;
  return trimmed === apiConfig.mail?.from;
}

function loginSenderFromEmailConfig(emailConfig) {
  const notifications = emailConfig?.notifications;
  const fromEmail = notifications?.fromAddress;
  if (isUnsetSender(fromEmail)) return null;
  const fromName =
    typeof notifications.fromName === 'string'
      ? notifications.fromName.trim() || undefined
      : undefined;
  return { fromEmail, fromName };
}

module.exports = {
  isUnsetSender,
  loginSenderFromEmailConfig,
};
