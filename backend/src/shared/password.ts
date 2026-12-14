import bcrypt from 'bcryptjs';

// Single source of truth for password hashing cost. 12 rounds is the modern
// bcrypt baseline; raising it here upgrades every call site at once. Existing
// lower-cost hashes still verify, since bcrypt.compare reads the cost from the
// stored hash. (Ray B may later swap this for argon2id behind the same helper.)
export const BCRYPT_ROUNDS = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}
