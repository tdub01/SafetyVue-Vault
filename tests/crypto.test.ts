import { describe, it, expect } from "vitest";
import {
  encryptSecret,
  decryptSecret,
  validateMasterSecret,
} from "../src/crypto.js";

const TEST_MASTER_SECRET =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const INVALID_MASTER_SECRET = "invalidkey";

describe("Cryptographic Operations", () => {
  describe("validateMasterSecret", () => {
    it("should validate a correct 32-byte (64-character) hex key", () => {
      expect(() => validateMasterSecret(TEST_MASTER_SECRET)).not.toThrow();
    });

    it("should throw on an invalid hex key size", () => {
      expect(() => validateMasterSecret(INVALID_MASTER_SECRET)).toThrow(
        "MASTER_SECRET must be a 64-character hexadecimal string",
      );
    });

    it("should throw if secret is empty", () => {
      expect(() => validateMasterSecret("")).toThrow(
        "MASTER_SECRET environment variable is missing",
      );
    });
  });

  describe("encryptSecret and decryptSecret", () => {
    it("should successfully encrypt and decrypt cleartext", () => {
      const plaintext = "SecretSafetyVuePassword123!";
      const encrypted = encryptSecret(plaintext, TEST_MASTER_SECRET);

      expect(encrypted).toHaveProperty("cipherText");
      expect(encrypted).toHaveProperty("iv");
      expect(encrypted).toHaveProperty("authTag");
      expect(encrypted.iv.length).toBe(24); // 12 bytes in hex = 24 chars
      expect(encrypted.authTag.length).toBe(32); // 16 bytes in hex = 32 chars

      const decrypted = decryptSecret(
        encrypted.cipherText,
        TEST_MASTER_SECRET,
        encrypted.iv,
        encrypted.authTag,
      );

      expect(decrypted).toBe(plaintext);
    });

    it("should fail decryption if auth tag is tampered with", () => {
      const plaintext = "SecretText";
      const encrypted = encryptSecret(plaintext, TEST_MASTER_SECRET);

      // Tamper with auth tag (change last char)
      const tamperedAuthTag =
        encrypted.authTag.slice(0, -1) +
        (encrypted.authTag.slice(-1) === "0" ? "1" : "0");

      expect(() => {
        decryptSecret(
          encrypted.cipherText,
          TEST_MASTER_SECRET,
          encrypted.iv,
          tamperedAuthTag,
        );
      }).toThrow();
    });

    it("should fail decryption if cipherText is tampered with", () => {
      const plaintext = "SecretText";
      const encrypted = encryptSecret(plaintext, TEST_MASTER_SECRET);

      const tamperedCipherText =
        encrypted.cipherText.slice(0, -1) +
        (encrypted.cipherText.slice(-1) === "0" ? "1" : "0");

      expect(() => {
        decryptSecret(
          tamperedCipherText,
          TEST_MASTER_SECRET,
          encrypted.iv,
          encrypted.authTag,
        );
      }).toThrow();
    });
  });
});
