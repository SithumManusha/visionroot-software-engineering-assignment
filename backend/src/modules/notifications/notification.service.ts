import type { RequestStatus } from '@prisma/client';
import { env } from '../../config/env';
import { sendMail } from '../../lib/mailer';

const pretty = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace('_', ' ');

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Tell the owner of a request that its status changed.
 * Called "fire and forget": a failing mail server must never break the API request,
 * so errors are logged and swallowed.
 */
export async function notifyStatusChange(params: {
  to: { name: string; email: string };
  requestId: string;
  title: string;
  from: RequestStatus;
  toStatus: RequestStatus;
  changedBy: string;
}) {
  const { to, requestId, title, from, toStatus, changedBy } = params;
  const link = `${env.APP_URL}/requests/${requestId}`;
  try {
    await sendMail({
      to: to.email,
      subject: `Your request "${title}" is now ${pretty(toStatus)}`,
      text:
        `Hi ${to.name},\n\nThe status of your service request "${title}" changed from ` +
        `${pretty(from)} to ${pretty(toStatus)} (by ${changedBy}).\n\nView it here: ${link}\n\nService Desk`,
      html:
        `<p>Hi ${escapeHtml(to.name)},</p>` +
        `<p>The status of your service request <b>${escapeHtml(title)}</b> changed from ` +
        `<b>${pretty(from)}</b> to <b>${pretty(toStatus)}</b> (by ${escapeHtml(changedBy)}).</p>` +
        `<p><a href="${link}">View request</a></p><p>Service Desk</p>`,
    });
  } catch (err) {
    console.error('[mail] failed to send status notification:', err);
  }
}
