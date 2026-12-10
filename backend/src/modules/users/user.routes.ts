import { Router, type Request, type Response } from 'express';
import { Role } from '@prisma/client';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { idParamSchema } from '../requests/request.schemas';
import { listUsersQuerySchema, updateUserSchema } from './user.schemas';
import * as service from './user.service';

export const userRouter = Router();

// Admin-only area.
userRouter.use(authenticate, authorize(Role.ADMIN));

userRouter.get('/', validate(listUsersQuerySchema, 'query'), async (_req: Request, res: Response) => {
  res.json(await service.listUsers(res.locals.query));
});

userRouter.get('/:id', validate(idParamSchema, 'params'), async (_req: Request, res: Response) => {
  res.json({ data: await service.getUser(res.locals.params.id) });
});

userRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateUserSchema),
  async (req: Request, res: Response) => {
    res.json({ data: await service.updateUser(res.locals.params.id, res.locals.body, req.user!.id) });
  },
);
