import bcrypt from "bcryptjs";

/** bcrypt cost 12 ≈ 250 ms per hash: slow for attackers, fine for one login. */
const BCRYPT_COST = 12;

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_COST);

export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);
