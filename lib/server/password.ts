import bcrypt from 'bcryptjs';
import { User } from '@/lib/models/User';
import { passwordProblem } from '@/lib/password';
import { HttpError } from './http';
import { limit } from './limit';

/** Asks for the password again before something that can't be taken back. */
export async function checkPassword(userId: string, given: unknown, message = 'Your password is not right.') {
  await limit(`password|${userId}`, 8, 15);
  const user = await User.findById(userId).select('password').lean<{ password: string }>();
  if (typeof given !== 'string' || !given || !user || !(await bcrypt.compare(given, user.password))) throw new HttpError(400, message);
}
export async function newPassword(value: unknown) {
  const problem = passwordProblem(value);
  if (problem) throw new HttpError(400, problem);
  return bcrypt.hash(value as string, 10);
}
