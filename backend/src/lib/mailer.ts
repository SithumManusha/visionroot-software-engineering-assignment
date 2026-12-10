import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Small wrapper around Nodemailer.
 * - SMTP_HOST set  -> real SMTP (in Docker this is Mailpit, a fake inbox at http://localhost:8025)
 * - no SMTP_HOST   -> nothing is sent; the email is printed to the console (development)
 * - NODE_ENV=test  -> emails are kept in memory (outbox) so tests can check them
 */
const transporter: Transporter | null = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

const outbox: MailMessage[] = [];
export const getOutbox = () => outbox;
export const clearOutbox = () => outbox.splice(0, outbox.length);

export async function sendMail(message: MailMessage): Promise<void> {
  if (env.NODE_ENV === 'test') {
    outbox.push(message);
    return;
  }
  if (!transporter) {
    console.log(`[mail] (not sent – SMTP_HOST not set) to=${message.to} subject="${message.subject}"`);
    return;
  }
  await transporter.sendMail({ from: env.MAIL_FROM, ...message });
}
