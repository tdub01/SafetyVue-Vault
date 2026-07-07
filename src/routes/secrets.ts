import { Router, Request, Response } from "express";
import { DateTime } from "luxon";
import { db } from "../db/index.js";
import { decryptSecret } from "../crypto.js";

const router = Router();

/**
 * POST /v1/secrets/:id/reveal
 * Atomic delete-on-read endpoint. Deletes the secret record and decrypts the payload.
 */
router.post(
  "/:id/reveal",
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    if (!id) {
      res.status(400).json({ error: "Secret identifier is required." });
      return;
    }

    try {
      const masterSecret = process.env.MASTER_SECRET;
      if (!masterSecret) {
        res
          .status(500)
          .json({ error: "Encryption configuration error on the server." });
        return;
      }

      // Atomic Delete-on-Read: fetch and delete in one transaction/operation
      const secret = await db.deleteAndGetSecret(id);

      if (!secret) {
        res.status(404).json({
          error:
            "Secret not found. It may have expired or already been revealed.",
        });
        return;
      }

      // Enforce TTL: Check if expired
      const now = DateTime.utc();
      const expiresAt = DateTime.fromISO(secret.expires_at, { zone: "utc" });

      if (expiresAt <= now) {
        res.status(410).json({
          error: "This secret has expired and is no longer available.",
        });
        return;
      }

      // Decrypt the cipher text
      const decrypted = decryptSecret(
        secret.encrypted_payload,
        masterSecret,
        secret.iv,
        secret.auth_tag,
      );

      res.json({ plaintext: decrypted });
    } catch (error) {
      console.error(`Error revealing secret ${id}:`, error);
      res.status(500).json({
        error: "Failed to decrypt secret. The payload may be corrupted.",
      });
    }
  },
);

/**
 * POST /v1/secrets/cleanup
 * Trigger cleanup of expired secrets from the database.
 * Protected by a simple token check if configured.
 */
router.post("/cleanup", async (req: Request, res: Response): Promise<void> => {
  const apiKey = process.env.CLEANUP_API_KEY;
  const authHeader = req.headers.authorization;

  if (apiKey) {
    const expectedAuth = `Bearer ${apiKey}`;
    if (!authHeader || authHeader !== expectedAuth) {
      res.status(401).json({ error: "Unauthorized cleanup request." });
      return;
    }
  }

  try {
    const deletedCount = await db.deleteExpiredSecrets();
    res.json({
      success: true,
      message: `Cleaned up ${deletedCount} expired secrets.`,
      timestamp: DateTime.utc().toISO(),
    });
  } catch (error) {
    console.error("Failed to run expired secrets cleanup:", error);
    res.status(500).json({ error: "Database cleanup failed." });
  }
});

export default router;
