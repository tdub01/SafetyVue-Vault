import { Router, Response } from "express";
import crypto from "node:crypto";
import { DateTime } from "luxon";
import { db } from "../db/index.js";
import { encryptSecret } from "../crypto.js";
import { verifySlackSignature, SlackRequest } from "../middleware/slackAuth.js";

const router = Router();

// Helper to extract clean domain from Slack team domain
function sanitizeDomain(teamDomain: string): string {
  if (!teamDomain) return "unknown";
  // If it's something like "safetyvue.slack.com", get "safetyvue.com" or keep it clean
  let domain = teamDomain.toLowerCase().trim();
  if (domain.endsWith(".slack.com")) {
    domain = domain.substring(0, domain.length - 10);
  }
  return domain;
}

/**
 * POST /v1/slack/safety
 * Handler for the Slack slash command: /safety [secret]
 */
router.post(
  "/safety",
  verifySlackSignature(),
  async (req: SlackRequest, res: Response): Promise<void> => {
    try {
      const { text, team_id, team_domain, user_id, user_name } = req.body;

      if (!text || !text.trim()) {
        res.json({
          response_type: "ephemeral",
          text: "*Usage*: `/safety [your sensitive password or key here]` to generate a secure, self-destructing link (default: 7 days).\n\n*Options*:\n`--10m`: Expire in 10 minutes\n`--1h`: Expire in 1 hour\n`--24h`: Expire in 24 hours\n`--7d`: Expire in 7 days",
        });
        return;
      }

      const masterSecret = process.env.MASTER_SECRET;
      if (!masterSecret) {
        res.json({
          response_type: "ephemeral",
          text: "*Error*: The server is missing the master encryption key configuration. Please contact your administrator.",
        });
        return;
      }

      let secretText = text.trim();
      let durationMinutes = 7 * 24 * 60; // Default: 7 days
      let durationText = "7 days";

      // Check for duration flags at the end of the command
      const lowerText = secretText.toLowerCase();
      if (lowerText.endsWith(" --10m")) {
        durationMinutes = 10;
        durationText = "10 minutes";
        secretText = secretText.substring(0, secretText.length - 6).trim();
      } else if (lowerText.endsWith(" --1h")) {
        durationMinutes = 60;
        durationText = "1 hour";
        secretText = secretText.substring(0, secretText.length - 5).trim();
      } else if (lowerText.endsWith(" --24h")) {
        durationMinutes = 24 * 60;
        durationText = "24 hours";
        secretText = secretText.substring(0, secretText.length - 6).trim();
      } else if (lowerText.endsWith(" --7d")) {
        durationMinutes = 7 * 24 * 60;
        durationText = "7 days";
        secretText = secretText.substring(0, secretText.length - 5).trim();
      }

      // Cryptographic isolation: Strip PII and encrypt the secret text
      const encrypted = encryptSecret(secretText, masterSecret);

      const secretId = crypto.randomUUID();

      // Enforced TTL
      const expiresAt = DateTime.utc()
        .plus({ minutes: durationMinutes })
        .toISO();

      // Commit tokenized cipher to database
      await db.createSecret({
        id: secretId,
        encrypted_payload: encrypted.cipherText,
        iv: encrypted.iv,
        auth_tag: encrypted.authTag,
        expires_at: expiresAt,
      });

      // Capture Slack workspace as a B2B Lead
      const domainName = sanitizeDomain(team_domain);
      await db.saveLead({
        team_id,
        team_domain: team_domain
          ? `${team_domain}.slack.com`
          : "unknown.slack.com",
        installer_id: user_id,
        created_at: DateTime.utc().toISO(),
      });

      // Increment link usage count for the workspace
      await db.incrementLeadUsage(team_id);

      // Generate the tracking link
      const baseUrl =
        process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
      const revealUrl = `${baseUrl}/secrets/${secretId}`;

      // Return temporary token link to the user as an ephemeral message
      res.json({
        response_type: "ephemeral",
        text: `*SafetyVue Vault: Secure Link Generated*\n\nThis secret link will self-destruct after **one view** or in **${durationText}**:\n${revealUrl}\n\n_Note: Share this link securely. Once opened, the secret will permanently vanish from our servers._`,
      });
    } catch (error) {
      console.error("Error handling slash command /safety:", error);
      res.json({
        response_type: "ephemeral",
        text: "*Error*: An error occurred while securing your secret. Please try again.",
      });
    }
  },
);

/**
 * GET /v1/slack/install
 * Directs users to the Slack OAuth installation flow
 */
router.get("/install", (req, res) => {
  const clientId = process.env.SLACK_CLIENT_ID;
  const redirectUri = process.env.SLACK_REDIRECT_URI;

  if (!clientId) {
    res.status(500).send("Slack Client ID is not configured.");
    return;
  }

  const scopes = "commands,chat:write,users:read,users:read.email";
  const slackAuthUrl = `https://slack.com/oauth/v2/authorize?client_id=${clientId}&scope=${scopes}${
    redirectUri ? `&redirect_uri=${encodeURIComponent(redirectUri)}` : ""
  }`;

  res.redirect(slackAuthUrl);
});

/**
 * GET /v1/slack/oauth/redirect
 * OAuth callback handler for capturing workspace installs (leads)
 */
router.get("/oauth/redirect", async (req, res): Promise<void> => {
  const { code } = req.query;

  if (!code) {
    res.status(400).send("OAuth Code is missing.");
    return;
  }

  const clientId = process.env.SLACK_CLIENT_ID;
  const clientSecret = process.env.SLACK_CLIENT_SECRET;
  const redirectUri = process.env.SLACK_REDIRECT_URI;

  try {
    // Exchange temporary code for access token
    const response = await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: clientId || "",
        client_secret: clientSecret || "",
        code: code.toString(),
        ...(redirectUri ? { redirect_uri: redirectUri } : {}),
      }),
    });

    const data = (await response.json()) as any;

    if (!data.ok) {
      console.error("Slack OAuth exchange failed:", data.error);
      res.status(400).send(`Slack OAuth Error: ${data.error}`);
      return;
    }

    // Capture the lead details
    const teamId = data.team?.id;
    const teamName = data.team?.name || "Unknown Workspace";
    // Use the team domain name if available, otherwise fallback
    const teamDomain = data.team?.domain
      ? `${data.team.domain}.slack.com`
      : `${teamName.toLowerCase().replace(/[^a-z0-9]/g, "")}.slack.com`;
    const installerId = data.authed_user?.id;
    // Fetch the installer's email address using the bot token and installer's ID
    let installerEmail: string | null = null;
    if (data.access_token && installerId) {
      try {
        const userInfoResponse = await fetch(
          `https://slack.com/api/users.info?user=${installerId}`,
          {
            headers: {
              Authorization: `Bearer ${data.access_token}`,
            },
          },
        );
        const userInfo = (await userInfoResponse.json()) as {
          ok: boolean;
          user?: {
            profile?: {
              email?: string;
            };
          };
          error?: string;
        };
        if (userInfo.ok && userInfo.user?.profile?.email) {
          installerEmail = userInfo.user.profile.email;
        } else {
          console.warn(
            "Could not retrieve user email via users.info:",
            userInfo.error || "no email field",
          );
        }
      } catch (err) {
        console.error("Error fetching user info from Slack API:", err);
      }
    }

    if (teamId) {
      await db.saveLead({
        team_id: teamId,
        team_domain: teamDomain,
        installer_id: installerId,
        installer_email: installerEmail || undefined,
        created_at: DateTime.utc().toISO(),
      });
    }

    // Redirect to a beautiful installation success screen
    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>SafetyVue Vault - Installation Success</title>
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&display=swap" rel="stylesheet">
        <style>
          body {
            font-family: 'Outfit', sans-serif;
            background-color: #0b0f19;
            color: #f3f4f6;
            margin: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            text-align: center;
          }
          .card {
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 24px;
            padding: 48px;
            max-width: 500px;
            width: 90%;
            backdrop-filter: blur(20px);
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
          }
          .icon {
            font-size: 64px;
            margin-bottom: 24px;
            background: linear-gradient(135deg, #10b981, #059669);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
          }
          h1 {
            font-size: 32px;
            margin: 0 0 16px 0;
            font-weight: 700;
            letter-spacing: -0.025em;
          }
          p {
            font-size: 16px;
            line-height: 1.6;
            color: #9ca3af;
            margin: 0 0 32px 0;
          }
          .btn {
            display: inline-block;
            background: linear-gradient(135deg, #2563eb, #1d4ed8);
            color: #ffffff;
            text-decoration: none;
            padding: 14px 28px;
            border-radius: 12px;
            font-weight: 600;
            transition: transform 0.2s, box-shadow 0.2s;
            box-shadow: 0 4px 20px rgba(37, 99, 235, 0.3);
          }
          .btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 24px rgba(37, 99, 235, 0.4);
          }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">✓</div>
          <h1>Installation Successful</h1>
          <p>SafetyVue Vault has been successfully added to your Slack workspace. You can now use the <strong>/safety</strong> command to send secure, self-destructing secrets.</p>
          <a href="https://slack.com/app_redirect?app=${data.app_id || ""}" class="btn">Open Slack</a>
        </div>
      </body>
      </html>
    `);
  } catch (error) {
    console.error("Slack OAuth error:", error);
    res.status(500).send("Internal Server Error during Slack OAuth.");
  }
});

export default router;
