import type { Request, Response } from 'express';
import * as authService from './auth.service';

export async function register(_req: Request, res: Response) {
  const result = await authService.register(res.locals.body);
  res.status(201).json(result);
}

export async function login(_req: Request, res: Response) {
  const result = await authService.login(res.locals.body);
  res.status(200).json(result);
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.user!.jti, req.user!.tokenExp);
  res.status(204).send();
}

export async function me(req: Request, res: Response) {
  res.json({ user: await authService.getMe(req.user!.id) });
}
