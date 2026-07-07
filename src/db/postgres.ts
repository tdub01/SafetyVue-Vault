import pg from "pg";
import { Database, SecretRecord, LeadRecord } from "./interface.js";

const { Pool } = pg;

export class PostgresDatabase implements Database {
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      // In serverless / Lambda environments, setting appropriate timeouts is crucial
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }

  async initialize(): Promise<void> {
    const createSecretsTable = `
      CREATE TABLE IF NOT EXISTS secrets (
        id UUID PRIMARY KEY,
        encrypted_payload TEXT NOT NULL,
        iv VARCHAR(32) NOT NULL,
        auth_tag VARCHAR(32) NOT NULL,
        expires_at TIMESTAMP NOT NULL
      );
    `;

    const createLeadsTable = `
      CREATE TABLE IF NOT EXISTS leads (
        team_id VARCHAR(50) PRIMARY KEY,
        team_domain VARCHAR(255) NOT NULL,
        installer_id VARCHAR(50),
        installer_email VARCHAR(255),
        created_at TIMESTAMP NOT NULL,
        usage_count INT DEFAULT 0
      );
    `;

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(createSecretsTable);
      await client.query(createLeadsTable);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async createSecret(secret: SecretRecord): Promise<void> {
    const query = `
      INSERT INTO secrets (id, encrypted_payload, iv, auth_tag, expires_at)
      VALUES ($1, $2, $3, $4, $5::timestamp)
    `;
    const values = [
      secret.id,
      secret.encrypted_payload,
      secret.iv,
      secret.auth_tag,
      secret.expires_at, // ISO string is parsed correctly by Postgres
    ];
    await this.pool.query(query, values);
  }

  async deleteAndGetSecret(id: string): Promise<SecretRecord | null> {
    // The Immutable Security Rule: Delete-On-Read (Atomic Transaction)
    const query = `DELETE FROM secrets WHERE id = $1 RETURNING *;`;
    const res = await this.pool.query(query, [id]);

    if (res.rows.length === 0) {
      return null;
    }

    const row = res.rows[0];
    return {
      id: row.id,
      encrypted_payload: row.encrypted_payload,
      iv: row.iv,
      auth_tag: row.auth_tag,
      expires_at:
        row.expires_at instanceof Date
          ? row.expires_at.toISOString()
          : row.expires_at,
    };
  }

  async deleteExpiredSecrets(): Promise<number> {
    const query = `
      DELETE FROM secrets 
      WHERE expires_at <= NOW() AT TIME ZONE 'UTC'
    `;
    const res = await this.pool.query(query);
    return res.rowCount ?? 0;
  }

  async saveLead(lead: LeadRecord): Promise<void> {
    const query = `
      INSERT INTO leads (team_id, team_domain, installer_id, installer_email, created_at, usage_count)
      VALUES ($1, $2, $3, $4, $5::timestamp, $6)
      ON CONFLICT (team_id) DO UPDATE 
      SET team_domain = EXCLUDED.team_domain,
          installer_id = EXCLUDED.installer_id,
          installer_email = COALESCE(EXCLUDED.installer_email, leads.installer_email),
          created_at = EXCLUDED.created_at,
          usage_count = COALESCE(EXCLUDED.usage_count, leads.usage_count)
    `;
    const values = [
      lead.team_id,
      lead.team_domain,
      lead.installer_id || null,
      lead.installer_email || null,
      lead.created_at,
      lead.usage_count ?? 0,
    ];
    await this.pool.query(query, values);
  }

  async getLeadByTeamId(teamId: string): Promise<LeadRecord | null> {
    const query = `SELECT * FROM leads WHERE team_id = $1`;
    const res = await this.pool.query(query, [teamId]);
    if (res.rows.length === 0) {
      return null;
    }
    const row = res.rows[0];
    return {
      team_id: row.team_id,
      team_domain: row.team_domain,
      installer_id: row.installer_id,
      installer_email: row.installer_email,
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : row.created_at,
      usage_count: row.usage_count,
    };
  }

  async getAllLeads(): Promise<LeadRecord[]> {
    const query = `SELECT * FROM leads ORDER BY created_at DESC`;
    const res = await this.pool.query(query);
    return res.rows.map((row) => ({
      team_id: row.team_id,
      team_domain: row.team_domain,
      installer_id: row.installer_id,
      installer_email: row.installer_email,
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : row.created_at,
      usage_count: row.usage_count,
    }));
  }

  async incrementLeadUsage(teamId: string): Promise<void> {
    const query = `
      UPDATE leads 
      SET usage_count = COALESCE(usage_count, 0) + 1 
      WHERE team_id = $1
    `;
    await this.pool.query(query, [teamId]);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
