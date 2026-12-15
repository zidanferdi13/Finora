import argon2 from 'argon2';

// OWASP-recommended Argon2id baseline (19 MiB, t=2, p=1); modest enough for a Raspberry Pi.
const OPTIONS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (plain: string): Promise<string> => argon2.hash(plain, OPTIONS);

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false; // malformed hash must never behave as a successful match
  }
}

let dummyHash: Promise<string> | undefined;

/** Burns equivalent CPU time when the user does not exist, to blunt account enumeration by timing. */
export async function verifyAgainstDummy(plain: string): Promise<void> {
  dummyHash ??= hashPassword('finora-dummy-password-for-timing');
  await verifyPassword(await dummyHash, plain);
}

export const needsRehash = (hash: string): boolean => argon2.needsRehash(hash, OPTIONS);
