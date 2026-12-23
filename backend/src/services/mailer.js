const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;
if (env.smtp.host) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
}

// Sends mail via SMTP when configured; otherwise logs it (useful for local dev).
async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    if (env.isProd) console.warn(`[mailer] SMTP not configured; email "${subject}" to ${to} was not sent`);
    else if (!env.isTest) console.log(`\n[mailer] SMTP not configured. Email to ${to}\nSubject: ${subject}\n${text}\n`);
    return { logged: true };
  }
  return transporter.sendMail({ from: env.smtp.from, to, subject, text, html });
}

module.exports = { sendMail, isConfigured: () => Boolean(transporter) };
