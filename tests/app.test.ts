import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { DateTime } from 'luxon';

// Mock the DB module before any routes or apps are imported.
// Vitest hoists this block, so it runs first.
vi.mock('../src/db/index.js', async () => {
  const { MemoryDatabase } = await import('../src/db/memory.js');
  return {
    db: new MemoryDatabase()
  };
});

// Import the mocked db instance and other modules
import { db } from '../src/db/index.js';
import app from '../src/app.js';
import { encryptSecret } from '../src/crypto.js';

const TEST_MASTER_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_SLACK_SIGNING_SECRET = 'test_signing_secret';

describe('Express API Integration', () => {
  beforeEach(async () => {
    // Reset env vars and database
    process.env.MASTER_SECRET = TEST_MASTER_SECRET;
    process.env.SLACK_SIGNING_SECRET = TEST_SLACK_SIGNING_SECRET;
    process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'true';
    process.env.NODE_ENV = 'test';
    
    // Clear mock DB secrets collections
    const mockDb = db as any;
    if (mockDb.secrets) {
      mockDb.secrets.clear();
    }
    if (mockDb.leads) {
      mockDb.leads.clear();
    }
  });

  describe('Slack slash command POST /v1/slack/safety', () => {
    it('should reject requests with missing signature headers when signature validation is enabled', async () => {
      // Temporarily enable signature validation
      process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'false';

      const res = await request(app)
        .post('/v1/slack/safety')
        .type('form')
        .send({
          text: 'MySecretPassword123',
          team_id: 'T123',
          team_domain: 'safetyvue',
          user_id: 'U123',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Missing Slack verification headers');
    });

    it('should reject requests with invalid signatures', async () => {
      process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'false';
      const timestamp = Math.floor(Date.now() / 1000).toString();

      const res = await request(app)
        .post('/v1/slack/safety')
        .set('x-slack-request-timestamp', timestamp)
        .set('x-slack-signature', 'v0=invalidhash')
        .type('form')
        .send({
          text: 'MySecretPassword123',
          team_id: 'T123',
          team_domain: 'safetyvue',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Slack signature verification failed');
    });

    it('should accept requests with valid Slack signature', async () => {
      process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'false';
      
      const bodyParams = {
        text: 'MySecretPassword123',
        team_id: 'T123',
        team_domain: 'safetyvue',
        user_id: 'U123',
        user_name: 'testuser',
      };
      
      // Serialize form URL encoded body exactly like supertest/express parser sees it
      const rawBody = new URLSearchParams(bodyParams).toString();
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      // Calculate signature
      const sigBaseString = `v0:${timestamp}:${rawBody}`;
      const hmac = crypto.createHmac('sha256', TEST_SLACK_SIGNING_SECRET);
      hmac.update(sigBaseString);
      const signature = `v0=${hmac.digest('hex')}`;

      const res = await request(app)
        .post('/v1/slack/safety')
        .set('x-slack-request-timestamp', timestamp)
        .set('x-slack-signature', signature)
        .type('form')
        .send(bodyParams);

      expect(res.status).toBe(200);
      expect(res.body.response_type).toBe('ephemeral');
      expect(res.body.text).toContain('/secrets/');
    });

    it('should prompt user if text is empty', async () => {
      process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'true';

      const res = await request(app)
        .post('/v1/slack/safety')
        .type('form')
        .send({
          text: '  ',
          team_id: 'T123',
          team_domain: 'safetyvue',
        });

      expect(res.status).toBe(200);
      expect(res.body.text).toContain('Usage');
    });

    it('should use 7-day default by default', async () => {
      process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'true';

      const res = await request(app)
        .post('/v1/slack/safety')
        .type('form')
        .send({
          text: 'DefaultSecret',
          team_id: 'T123',
          team_domain: 'safetyvue',
        });

      expect(res.status).toBe(200);
      expect(res.body.text).toContain('7 days');
      
      // Verify in DB that it has a long TTL
      const secrets = (db as any).secrets;
      const [id] = Array.from(secrets.keys());
      const record = secrets.get(id);
      
      const expiresAt = DateTime.fromISO(record.expires_at);
      const now = DateTime.utc();
      const diffDays = expiresAt.diff(now, 'days').days;
      
      expect(diffDays).toBeGreaterThan(6);
      expect(diffDays).toBeLessThan(8);
    });

    it('should support custom duration flags (e.g., --10m)', async () => {
      process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'true';

      const res = await request(app)
        .post('/v1/slack/safety')
        .type('form')
        .send({
          text: 'QuickSecret --10m',
          team_id: 'T123',
          team_domain: 'safetyvue',
        });

      expect(res.status).toBe(200);
      expect(res.body.text).toContain('10 minutes');
    });

    it('should support --1h flag', async () => {
      process.env.SKIP_SLACK_SIGNATURE_VALIDATION = 'true';

      const res = await request(app)
        .post('/v1/slack/safety')
        .type('form')
        .send({
          text: 'HourSecret --1h',
          team_id: 'T123',
          team_domain: 'safetyvue',
        });

      expect(res.status).toBe(200);
      expect(res.body.text).toContain('1 hour');
    });
  });

  describe('Secrets reveal POST /v1/secrets/:id/reveal', () => {
    it('should decrypt a valid active secret and delete it on read', async () => {
      const plaintext = 'RevealMe123';
      const encrypted = encryptSecret(plaintext, TEST_MASTER_SECRET);
      const expiresAt = DateTime.utc().plus({ minutes: 10 }).toISO()!;
      const secretId = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

      await db.createSecret({
        id: secretId,
        encrypted_payload: encrypted.cipherText,
        iv: encrypted.iv,
        auth_tag: encrypted.authTag,
        expires_at: expiresAt,
      });

      // First call: Should reveal decrypted plaintext
      const res = await request(app)
        .post(`/v1/secrets/${secretId}/reveal`)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.plaintext).toBe(plaintext);

      // Second call: Should return 404 (deleted-on-read)
      const res2 = await request(app)
        .post(`/v1/secrets/${secretId}/reveal`)
        .send();

      expect(res2.status).toBe(404);
      expect(res2.body.error).toContain('Secret not found');
    });

    it('should return 410 if the secret has expired', async () => {
      const plaintext = 'ExpiredSecret';
      const encrypted = encryptSecret(plaintext, TEST_MASTER_SECRET);
      const expiresAt = DateTime.utc().minus({ minutes: 1 }).toISO()!;
      const secretId = '77777777-8888-9999-0000-111111111111';

      await db.createSecret({
        id: secretId,
        encrypted_payload: encrypted.cipherText,
        iv: encrypted.iv,
        auth_tag: encrypted.authTag,
        expires_at: expiresAt,
      });

      const res = await request(app)
        .post(`/v1/secrets/${secretId}/reveal`)
        .send();

      expect(res.status).toBe(410);
      expect(res.body.error).toContain('expired');
    });
  });

  describe('Database cleanup POST /v1/secrets/cleanup', () => {
    it('should allow cleanup when no API key is configured', async () => {
      delete process.env.CLEANUP_API_KEY;

      const res = await request(app)
        .post('/v1/secrets/cleanup')
        .send();

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject unauthorized cleanup when API key is set', async () => {
      process.env.CLEANUP_API_KEY = 'super_secret_cron_key';

      const res = await request(app)
        .post('/v1/secrets/cleanup')
        .send();

      expect(res.status).toBe(401);
    });

    it('should allow authorized cleanup when proper key is provided', async () => {
      process.env.CLEANUP_API_KEY = 'super_secret_cron_key';

      const res = await request(app)
        .post('/v1/secrets/cleanup')
        .set('Authorization', 'Bearer super_secret_cron_key')
        .send();

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('Legal policy endpoint GET /legal', () => {
    it('should return 200 OK and render the terms & privacy policy page', async () => {
      const res = await request(app).get('/legal');
      expect(res.status).toBe(200);
      expect(res.text).toContain('Terms & Privacy Policy');
      expect(res.text).toContain('AvantVue LLC');
      expect(res.text).toContain('SafetyVue');
    });
  });
});
