import crypto from "node:crypto";
import { Request, Response, NextFunction } from "express";

// Extend Request interface to support rawBody
export interface SlackRequest extends Request {
  rawBody?: Buffer;
}

/**
 * Middleware to verify that the request came from Slack.
 * Follows Slack's signature verification guidelines:
 * https://api.slack.com/authentication/verifications-with-algorithms
 */
export function verifySlackSignature(signingSecret?: string) {
  return (req: SlackRequest, res: Response, next: NextFunction): void => {
    // Bypass verification if explicitly requested (e.g. in certain tests or dev setups)
    if (process.env.SKIP_SLACK_SIGNATURE_VALIDATION === "true") {
      return next();
    }

    const secret = signingSecret || process.env.SLACK_SIGNING_SECRET;

    if (!secret) {
      res.status(500).json({
        error: "Slack signing secret is not configured on the server.",
      });
      return;
    }

    const signature = req.headers["x-slack-signature"] as string;
    const timestampStr = req.headers["x-slack-request-timestamp"] as string;

    if (!signature || !timestampStr) {
      res.status(401).json({ error: "Missing Slack verification headers." });
      return;
    }

    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) {
      res.status(400).json({ error: "Invalid Slack request timestamp." });
      return;
    }

    // Prevent replay attacks: reject requests older than 5 minutes (300 seconds)
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > 300) {
      res.status(401).json({
        error: "Slack request timestamp expired (replay attack protection).",
      });
      return;
    }

    const rawBody = req.rawBody ? req.rawBody.toString("utf8") : "";

    // Construct the signature base string
    const sigBaseString = `v0:${timestamp}:${rawBody}`;

    // Hash the signature base string using HMAC-SHA256
    const hmac = crypto.createHmac("sha256", secret);
    hmac.update(sigBaseString);
    const expectedSignature = `v0=${hmac.digest("hex")}`;

    // Cryptographically secure constant-time comparison
    try {
      if (
        crypto.timingSafeEqual(
          Buffer.from(signature, "utf8"),
          Buffer.from(expectedSignature, "utf8"),
        )
      ) {
        return next();
      }
    } catch {
      // In case Buffers have different sizes, timingSafeEqual throws. Handle it gracefully as signature mismatch.
    }

    res.status(401).json({ error: "Slack signature verification failed." });
  };
}
