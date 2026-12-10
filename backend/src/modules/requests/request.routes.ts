import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createRequestSchema,
  idParamSchema,
  listRequestsQuerySchema,
  updateRequestSchema,
  updateStatusSchema,
} from './request.schemas';
import * as controller from './request.controller';
import { attachmentRouter } from '../attachments/attachment.routes';

export const requestRouter = Router();

// Every request endpoint needs a logged-in user. What each role may do is decided in the service.
requestRouter.use(authenticate);

requestRouter.get('/', validate(listRequestsQuerySchema, 'query'), controller.list);
requestRouter.post('/', validate(createRequestSchema), controller.create);
requestRouter.get('/stats', controller.stats);
requestRouter.get('/:id', validate(idParamSchema, 'params'), controller.getOne);
requestRouter.put('/:id', validate(idParamSchema, 'params'), validate(updateRequestSchema), controller.update);
requestRouter.patch('/:id', validate(idParamSchema, 'params'), validate(updateRequestSchema), controller.update);
requestRouter.patch('/:id/status', validate(idParamSchema, 'params'), validate(updateStatusSchema), controller.updateStatus);
requestRouter.delete('/:id', validate(idParamSchema, 'params'), controller.cancel);
requestRouter.use('/:id/attachments', attachmentRouter);
