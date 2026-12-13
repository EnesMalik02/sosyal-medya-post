import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCHEME = "scrypt";
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const TOKEN_BYTES = 32;
const COST = 16_384;
const BLOCK_SIZE = 8;
const PARALLELISM = 1;

interface ScryptParameters {
  cost: number;
  blockSize: number;
  parallelism: number;
}

function deriveKey(password: string, salt: Buffer, parameters: ScryptParameters): Promise<Buffer> {
  const options = { N: parameters.cost, r: parameters.blockSize, p: parameters.parallelism };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

function hashText(salt: Buffer, key: Buffer): string {
  return [
    SCHEME,
    COST,
    BLOCK_SIZE,
    PARALLELISM,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const parameters = { cost: COST, blockSize: BLOCK_SIZE, parallelism: PARALLELISM };
  const key = await deriveKey(password, salt, parameters);
  return hashText(salt, key);
}

function parseHash(
  stored: string,
): { parameters: ScryptParameters; salt: Buffer; key: Buffer } | undefined {
  const [scheme, cost, blockSize, parallelism, salt, key] = stored.split("$");
  if (scheme !== SCHEME || !salt || !key) return undefined;
  const parameters = {
    cost: Number(cost),
    blockSize: Number(blockSize),
    parallelism: Number(parallelism),
  };
  if (!Object.values(parameters).every((value) => Number.isSafeInteger(value) && value > 0))
    return undefined;
  return { parameters, salt: Buffer.from(salt, "base64url"), key: Buffer.from(key, "base64url") };
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored);
  if (!parsed || parsed.key.length !== KEY_LENGTH) return false;
  const key = await deriveKey(password, parsed.salt, parsed.parameters);
  return timingSafeEqual(key, parsed.key);
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function isPasswordHash(stored: string): boolean {
  const parsed = parseHash(stored);
  return (
    parsed !== undefined &&
    parsed.parameters.cost === COST &&
    parsed.parameters.blockSize === BLOCK_SIZE &&
    parsed.parameters.parallelism === PARALLELISM &&
    parsed.salt.length === SALT_BYTES &&
    parsed.key.length === KEY_LENGTH &&
    stored === hashText(parsed.salt, parsed.key)
  );
}

export function newToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashToken(token: string): string {
  return digest(token).toString("hex");
}
