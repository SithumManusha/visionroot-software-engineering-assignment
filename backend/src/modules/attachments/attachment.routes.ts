import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate';
import { receiveFile, removeStoredFile, storedPath } from './upload';
import * as service from './attachment.service';

// Mounted at /api/requests/:id/attachments (inside requestRouter)
export const attachmentRouter = Router({ mergeParams: true });

const requestParams = z.object({ id: z.uuid('Invalid id') });
const attachmentParams = requestParams.extend({ attachmentId: z.uuid('Invalid attachment id') });

const actorOf = (req: Request) => ({ id: req.user!.id, role: req.user!.role });

// Authentication is already applied by the parent requests router.

attachmentRouter.post('/', validate(requestParams, 'params'), async (req: Request, res: Response) => {
  const requestId = res.locals.params.id;
  await service.assertCanUpload(requestId, actorOf(req)); // check first, then accept the file
  const file = await receiveFile(req, res);
  try {
    res.status(201).json({ data: await service.saveAttachment(requestId, file, actorOf(req)) });
  } catch (err) {
    removeStoredFile(file.filename); // don't leave orphan files on disk
    throw err;
  }
});

attachmentRouter.get('/:attachmentId', validate(attachmentParams, 'params'), async (req: Request, res: Response) => {
  const { id, attachmentId } = res.locals.params;
  const a = await service.getAttachment(id, attachmentId, actorOf(req));
  res.setHeader('Content-Type', a.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Always download (never render inline) to avoid running content in the browser.
  res.attachment(a.originalName);
  res.sendFile(storedPath(a.storedName));
});

attachmentRouter.delete('/:attachmentId', validate(attachmentParams, 'params'), async (req: Request, res: Response) => {
  const { id, attachmentId } = res.locals.params;
  await service.deleteAttachment(id, attachmentId, actorOf(req));
  res.status(204).send();
});
