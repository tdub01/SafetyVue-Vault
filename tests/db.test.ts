import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { DateTime } from "luxon";
import { MemoryDatabase } from "../src/db/memory.js";
import { JsonFileDatabase } from "../src/db/json.js";
import { SecretRecord, LeadRecord } from "../src/db/interface.js";

// Force TZ to UTC for tests to ensure environment-independent date behaviors
vi.stubEnv("TZ", "UTC");

describe("Database Repositories", () => {
  const runSuite = (getDb: () => any, cleanup: () => void = () => {}) => {
    let database: any;

    beforeEach(async () => {
      database = getDb();
      await database.initialize?.();
    });

    afterEach(() => {
      cleanup();
    });

    describe("Secrets management", () => {
      it("should save a secret and support atomic delete-on-read", async () => {
        const secret: SecretRecord = {
          id: "11111111-2222-3333-4444-555555555555",
          encrypted_payload: "cipher",
          iv: "iv",
          auth_tag: "tag",
          expires_at: DateTime.utc().plus({ minutes: 10 }).toISO()!,
        };

        await database.createSecret(secret);

        // First read: must return the record
        const retrieved = await database.deleteAndGetSecret(secret.id);
        expect(retrieved).not.toBeNull();
        expect(retrieved?.id).toBe(secret.id);
        expect(retrieved?.encrypted_payload).toBe(secret.encrypted_payload);

        // Second read: must be null (deleted-on-read)
        const secondAttempt = await database.deleteAndGetSecret(secret.id);
        expect(secondAttempt).toBeNull();
      });

      it("should sweep expired secrets but retain active ones", async () => {
        const expiredSecret: SecretRecord = {
          id: "expired-uuid-12345678",
          encrypted_payload: "cipher1",
          iv: "iv1",
          auth_tag: "tag1",
          expires_at: DateTime.utc().minus({ minutes: 5 }).toISO()!, // Already expired
        };

        const activeSecret: SecretRecord = {
          id: "active-uuid-87654321",
          encrypted_payload: "cipher2",
          iv: "iv2",
          auth_tag: "tag2",
          expires_at: DateTime.utc().plus({ minutes: 10 }).toISO()!, // Active
        };

        await database.createSecret(expiredSecret);
        await database.createSecret(activeSecret);

        // Run sweep
        const deletedCount = await database.deleteExpiredSecrets();
        expect(deletedCount).toBe(1);

        // Expired secret should be gone
        const fetchedExpired = await database.deleteAndGetSecret(
          expiredSecret.id,
        );
        expect(fetchedExpired).toBeNull();

        // Active secret should still be retrievable
        const fetchedActive = await database.deleteAndGetSecret(
          activeSecret.id,
        );
        expect(fetchedActive).not.toBeNull();
        expect(fetchedActive?.id).toBe(activeSecret.id);
      });
    });

    describe("Leads management", () => {
      it("should save and retrieve B2B lead info", async () => {
        const lead: LeadRecord = {
          team_id: "T12345",
          team_domain: "safetyvue-test.slack.com",
          installer_id: "U111",
          installer_email: "builder@safetyvue.com",
          created_at: DateTime.utc().toISO()!,
        };

        await database.saveLead(lead);

        const retrieved = await database.getLeadByTeamId(lead.team_id);
        expect(retrieved).not.toBeNull();
        expect(retrieved?.team_domain).toBe(lead.team_domain);
        expect(retrieved?.installer_email).toBe(lead.installer_email);

        const allLeads = await database.getAllLeads();
        expect(allLeads.length).toBe(1);
        expect(allLeads[0].team_id).toBe(lead.team_id);
      });

      it("should upsert lead info on conflict", async () => {
        const leadInitial: LeadRecord = {
          team_id: "T12345",
          team_domain: "old-domain.slack.com",
          installer_id: "U111",
          created_at: DateTime.utc().minus({ days: 1 }).toISO()!,
        };

        const leadUpdated: LeadRecord = {
          team_id: "T12345",
          team_domain: "new-domain.slack.com",
          installer_id: "U222",
          installer_email: "new-installer@safetyvue.com",
          created_at: DateTime.utc().toISO()!,
        };

        await database.saveLead(leadInitial);
        await database.saveLead(leadUpdated);

        const retrieved = await database.getLeadByTeamId("T12345");
        expect(retrieved?.team_domain).toBe("new-domain.slack.com");
        expect(retrieved?.installer_email).toBe("new-installer@safetyvue.com");
      });

      it("should preserve existing installer email if a subsequent saveLead update does not contain it", async () => {
        const leadInitial: LeadRecord = {
          team_id: "T12345",
          team_domain: "safetyvue-test.slack.com",
          installer_id: "U111",
          installer_email: "builder@safetyvue.com",
          created_at: DateTime.utc().minus({ days: 1 }).toISO()!,
        };

        const leadWithoutEmail: LeadRecord = {
          team_id: "T12345",
          team_domain: "safetyvue-test.slack.com",
          installer_id: "U111",
          created_at: DateTime.utc().toISO()!,
        };

        await database.saveLead(leadInitial);
        await database.saveLead(leadWithoutEmail);

        const retrieved = await database.getLeadByTeamId("T12345");
        expect(retrieved?.installer_email).toBe("builder@safetyvue.com");
      });

      it("should track and increment lead link usage count", async () => {
        const lead: LeadRecord = {
          team_id: "T-COUNT",
          team_domain: "count.slack.com",
          installer_id: "U111",
          created_at: DateTime.utc().toISO()!,
        };

        await database.saveLead(lead);

        // Initial count should default to 0
        const initial = await database.getLeadByTeamId("T-COUNT");
        expect(initial?.usage_count).toBe(0);

        // Increment once
        await database.incrementLeadUsage("T-COUNT");
        const afterOne = await database.getLeadByTeamId("T-COUNT");
        expect(afterOne?.usage_count).toBe(1);

        // Increment again
        await database.incrementLeadUsage("T-COUNT");
        const afterTwo = await database.getLeadByTeamId("T-COUNT");
        expect(afterTwo?.usage_count).toBe(2);
      });
    });
  };

  describe("MemoryDatabase Implementation", () => {
    runSuite(() => new MemoryDatabase());
  });

  describe("JsonFileDatabase Implementation", () => {
    const testFilePath = path.join(process.cwd(), "data", "test_vault_db.json");

    const cleanup = () => {
      try {
        if (fs.existsSync(testFilePath)) {
          fs.unlinkSync(testFilePath);
        }
      } catch (err) {
        // ignore
      }
    };

    runSuite(() => new JsonFileDatabase(testFilePath), cleanup);
  });
});
