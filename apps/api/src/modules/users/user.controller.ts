import type { NextFunction, Request, Response } from 'express';
import { updateUserRole } from './user.service.js';
import type { UpdateUserRoleInput } from './user.validation.js';

export async function updateUserRoleController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await updateUserRole(String(req.params.id), req.body as UpdateUserRoleInput);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}
