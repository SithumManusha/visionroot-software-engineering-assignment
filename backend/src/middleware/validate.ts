import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../utils/AppError';

type Part = 'body' | 'query' | 'params';

/**
 * Validates req.body / req.query / req.params with a Zod schema.
 * Valid data (already cleaned + type-converted) is stored on res.locals.
 * Invalid data -> 400 with a list of field errors.
 */
export function validate(schema: ZodType, part: Part = 'body') {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.') || part,
        message: i.message,
      }));
      return next(AppError.validation(details));
    }
    res.locals[part] = result.data;
    next();
  };
}
