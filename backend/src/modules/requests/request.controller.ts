import type { Request, Response } from 'express';
import * as service from './request.service';

const actorOf = (req: Request) => ({ id: req.user!.id, role: req.user!.role });

export async function create(req: Request, res: Response) {
  res.status(201).json({ data: await service.createRequest(res.locals.body, actorOf(req)) });
}

export async function list(req: Request, res: Response) {
  res.json(await service.listRequests(res.locals.query, actorOf(req)));
}

export async function stats(req: Request, res: Response) {
  res.json({ data: await service.getStats(actorOf(req)) });
}

export async function getOne(req: Request, res: Response) {
  res.json({ data: await service.getRequestById(res.locals.params.id, actorOf(req)) });
}

export async function update(req: Request, res: Response) {
  res.json({ data: await service.updateRequest(res.locals.params.id, res.locals.body, actorOf(req)) });
}

export async function updateStatus(req: Request, res: Response) {
  res.json({ data: await service.changeStatus(res.locals.params.id, res.locals.body.status, actorOf(req)) });
}

export async function cancel(req: Request, res: Response) {
  res.json({ data: await service.cancelRequest(res.locals.params.id, actorOf(req)) });
}
