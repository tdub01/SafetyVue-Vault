import fs from "node:fs";
import path from "node:path";
import { Database, SecretRecord, LeadRecord } from "./interface.js";
import { DateTime } from "luxon";

interface JsonSchema {
  secrets: Record<string, SecretRecord>;
  leads: Record<string, LeadRecord>;
}

export class JsonFileDatabase implements Database {
  private filePath: string;

  constructor(filePath?: string) {
    this.filePath =
      filePath || path.join(process.cwd(), "data", "vault_db.json");
  }

  private readDb(): JsonSchema {
    try {
      if (!fs.existsSync(this.filePath)) {
        return { secrets: {}, leads: {} };
      }
      const data = fs.readFileSync(this.filePath, "utf8");
      if (!data.trim()) {
        return { secrets: {}, leads: {} };
      }
      return JSON.parse(data);
    } catch (error) {
      console.error("Error reading JSON database:", error);
      return { secrets: {}, leads: {} };
    }
  }

  private writeDb(db: JsonSchema): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(db, null, 2), "utf8");
    } catch (error) {
      console.error("Error writing JSON database:", error);
    }
  }

  async initialize(): Promise<void> {
    const db = this.readDb();
    this.writeDb(db);
  }

  async createSecret(secret: SecretRecord): Promise<void> {
    const db = this.readDb();
    db.secrets[secret.id] = { ...secret };
    this.writeDb(db);
  }

  async deleteAndGetSecret(id: string): Promise<SecretRecord | null> {
    const db = this.readDb();
    const secret = db.secrets[id];
    if (!secret) {
      return null;
    }
    delete db.secrets[id];
    this.writeDb(db);
    return secret;
  }

  async deleteExpiredSecrets(): Promise<number> {
    const db = this.readDb();
    const now = DateTime.utc();
    let deletedCount = 0;

    for (const [id, record] of Object.entries(db.secrets)) {
      const expiresAt = DateTime.fromISO(record.expires_at, { zone: "utc" });
      if (expiresAt <= now) {
        delete db.secrets[id];
        deletedCount++;
      }
    }

    if (deletedCount > 0) {
      this.writeDb(db);
    }
    return deletedCount;
  }

  async saveLead(lead: LeadRecord): Promise<void> {
    const db = this.readDb();
    const existing = db.leads[lead.team_id];
    db.leads[lead.team_id] = {
      ...existing,
      ...lead,
      installer_email: lead.installer_email ?? existing?.installer_email,
      usage_count: lead.usage_count ?? existing?.usage_count ?? 0,
    };
    this.writeDb(db);
  }

  async getLeadByTeamId(teamId: string): Promise<LeadRecord | null> {
    const db = this.readDb();
    return db.leads[teamId] || null;
  }

  async getAllLeads(): Promise<LeadRecord[]> {
    const db = this.readDb();
    return Object.values(db.leads);
  }

  async incrementLeadUsage(teamId: string): Promise<void> {
    const db = this.readDb();
    const existing = db.leads[teamId];
    if (existing) {
      existing.usage_count = (existing.usage_count || 0) + 1;
      db.leads[teamId] = existing;
      this.writeDb(db);
    }
  }

  async close(): Promise<void> {
    // No-op for JSON file
  }
}
