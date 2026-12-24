import mongoose from 'mongoose';
import { UserModel } from './user.model.js';
import type { UpdateUserRoleInput } from './user.validation.js';
import { AppError } from '../../utils/errors.js';

export async function updateUserRole(userId: string, input: UpdateUserRoleInput) {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user id.');
  }
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { role: input.role } },
    { returnDocument: 'after' }
  );
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  return user.toJSON();
}
