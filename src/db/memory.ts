import { Database, SecretRecord, LeadRecord } from './interface.js';
import { DateTime } from 'luxon';

export class MemoryDatabase implements Database {
  private secrets: Map<string, SecretRecord> = new Map();
  private leads: Map<string, LeadRecord> = new Map();

  async createSecret(secret: SecretRecord): Promise<void> {
    this.secrets.set(secret.id, { ...secret });
  }

  async deleteAndGetSecret(id: string): Promise<SecretRecord | null> {
    const secret = this.secrets.get(id);
    if (!secret) {
      return null;
    }
    this.secrets.delete(id);
    return secret;
  }

  async deleteExpiredSecrets(): Promise<number> {
    const now = DateTime.utc();
    let deletedCount = 0;

    for (const [id, record] of this.secrets.entries()) {
      const expiresAt = DateTime.fromISO(record.expires_at, { zone: 'utc' });
      if (expiresAt <= now) {
        this.secrets.delete(id);
        deletedCount++;
      }
    }

    return deletedCount;
  }

  async saveLead(lead: LeadRecord): Promise<void> {
    const existing = this.leads.get(lead.team_id);
    this.leads.set(lead.team_id, {
      ...existing,
      ...lead,
      installer_email: lead.installer_email ?? existing?.installer_email,
      usage_count: lead.usage_count ?? existing?.usage_count ?? 0,
    });
  }

  async getLeadByTeamId(teamId: string): Promise<LeadRecord | null> {
    return this.leads.get(teamId) || null;
  }

  async getAllLeads(): Promise<LeadRecord[]> {
    return Array.from(this.leads.values());
  }

  async incrementLeadUsage(teamId: string): Promise<void> {
    const existing = this.leads.get(teamId);
    if (existing) {
      existing.usage_count = (existing.usage_count || 0) + 1;
      this.leads.set(teamId, existing);
    }
  }

  async initialize(): Promise<void> {
    // No-op for in-memory
  }

  async close(): Promise<void> {
    // No-op for in-memory
  }
}
