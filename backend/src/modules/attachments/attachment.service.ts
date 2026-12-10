import { Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { assertNotFinal, getAccessibleRequest } from '../requests/request.service';
import { removeStoredFile } from './upload';

type Actor = { id: string; role: Role };

export const MAX_ATTACHMENTS_PER_REQUEST = 5;

const publicAttachment = {
  id: true,
  originalName: true,
  mimeType: true,
  size: true,
  createdAt: true,
  uploadedBy: { select: { id: true, name: true } },
} as const;

/** Checks run BEFORE the file is accepted: can see the request, it is still open, and under the limit. */
export async function assertCanUpload(requestId: string, actor: Actor) {
  const request = await getAccessibleRequest(requestId, actor);
  assertNotFinal(request.status);
  const count = await prisma.attachment.count({ where: { requestId } });
  if (count >= MAX_ATTACHMENTS_PER_REQUEST) {
    throw AppError.conflict(`A request can have at most ${MAX_ATTACHMENTS_PER_REQUEST} attachments`, 'ATTACHMENT_LIMIT');
  }
}

export async function saveAttachment(requestId: string, file: Express.Multer.File, actor: Actor) {
  return prisma.attachment.create({
    data: {
      requestId,
      uploadedById: actor.id,
      originalName: file.originalname.slice(0, 255),
      storedName: file.filename,
      mimeType: file.mimetype,
      size: file.size,
    },
    select: publicAttachment,
  });
}

export async function getAttachment(requestId: string, attachmentId: string, actor: Actor) {
  await getAccessibleRequest(requestId, actor);
  const attachment = await prisma.attachment.findFirst({ where: { id: attachmentId, requestId } });
  if (!attachment) throw AppError.notFound('Attachment');
  return attachment;
}

export async function deleteAttachment(requestId: string, attachmentId: string, actor: Actor) {
  const request = await getAccessibleRequest(requestId, actor);
  assertNotFinal(request.status);
  const attachment = await prisma.attachment.findFirst({ where: { id: attachmentId, requestId } });
  if (!attachment) throw AppError.notFound('Attachment');
  if (actor.role !== Role.ADMIN && attachment.uploadedById !== actor.id) {
    throw AppError.forbidden('You can only delete files you uploaded');
  }
  await prisma.attachment.delete({ where: { id: attachmentId } });
  removeStoredFile(attachment.storedName);
}
