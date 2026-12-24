import { randomBytes } from 'node:crypto';
import { OneTimeToken } from '@/lib/models/OneTimeToken';
import { hash } from './session';

type Kind = 'reset' | 'confirm' | 'login';
export interface TokenRow { _id: unknown; user: { toString(): string }; email: string }
/** Makes a token that works once. Older ones of the same kind stop working. */
export async function issueToken(user: string, kind: Kind, minutes: number, email = '') {
  const token = randomBytes(32).toString('base64url');
  await OneTimeToken.deleteMany({ user, kind });
  await OneTimeToken.create({ user, kind, email, token: hash(token), expiresAt: new Date(Date.now() + minutes * 60_000) });
  return token;
}
const good = (kind: Kind, token: unknown) => ({ kind, token: hash(typeof token === 'string' ? token : ''), expiresAt: { $gt: new Date() } });
export const findToken = (kind: Kind, token: unknown) => OneTimeToken.findOne(good(kind, token)).lean<TokenRow>();
/** Finds and removes it in one step, so it can't be used twice at the same moment. */
export const redeemToken = (kind: Kind, token: unknown) => OneTimeToken.findOneAndDelete(good(kind, token)).lean<TokenRow>();
export const dropTokens = (user: string) => OneTimeToken.deleteMany({ user });
