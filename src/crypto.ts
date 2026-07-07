import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";

export interface EncryptedData {
  cipherText: string;
  iv: string;
  authTag: string;
}

/**
 * Validates that the master secret is a valid 32-byte (64-character) hex string.
 */
export function validateMasterSecret(masterSecret: string): void {
  if (!masterSecret) {
    throw new Error("MASTER_SECRET environment variable is missing.");
  }
  if (!/^[0-9a-fA-F]{64}$/.test(masterSecret)) {
    throw new Error(
      "MASTER_SECRET must be a 64-character hexadecimal string (256 bits).",
    );
  }
}

/**
 * Symmetrically encrypts cleartext using AES-256-GCM.
 */
export function encryptSecret(
  text: string,
  masterSecret: string,
): EncryptedData {
  validateMasterSecret(masterSecret);

  const iv = crypto.randomBytes(12);
  const key = Buffer.from(masterSecret, "hex");
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag().toString("hex");

  return {
    cipherText: encrypted,
    iv: iv.toString("hex"),
    authTag: authTag,
  };
}

/**
 * Decrypts a ciphertext payload using AES-256-GCM.
 */
export function decryptSecret(
  cipherText: string,
  masterSecret: string,
  iv: string,
  authTag: string,
): string {
  validateMasterSecret(masterSecret);

  const key = Buffer.from(masterSecret, "hex");
  const ivBuffer = Buffer.from(iv, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, ivBuffer);

  decipher.setAuthTag(Buffer.from(authTag, "hex"));

  let decrypted = decipher.update(cipherText, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
}
