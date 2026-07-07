export interface SecretRecord {
  id: string; // UUIDv4
  encrypted_payload: string;
  iv: string;
  auth_tag: string;
  expires_at: string; // ISO 8601 UTC string
}

export interface LeadRecord {
  team_id: string;
  team_domain: string;
  installer_id?: string;
  installer_email?: string;
  created_at: string; // ISO 8601 UTC string
  usage_count?: number;
}

export interface Database {
  /**
   * Commits a new secret record to the database.
   */
  createSecret(secret: SecretRecord): Promise<void>;

  /**
   * Atomic Delete-On-Read.
   * Deletes a secret from the database and returns the record if it existed.
   */
  deleteAndGetSecret(id: string): Promise<SecretRecord | null>;

  /**
   * Sweeps the database and removes all secrets whose expiration timestamp has passed.
   * Returns the count of deleted secrets.
   */
  deleteExpiredSecrets(): Promise<number>;

  /**
   * Commits or updates a Lead record (Slack workspace installation).
   */
  saveLead(lead: LeadRecord): Promise<void>;

  /**
   * Retrieves lead details by the Slack Team ID.
   */
  getLeadByTeamId(teamId: string): Promise<LeadRecord | null>;

  /**
   * Retrieves all captured B2B leads.
   */
  getAllLeads(): Promise<LeadRecord[]>;

  /**
   * Increments the link usage count (slash command executions) for a specific team.
   */
  incrementLeadUsage(teamId: string): Promise<void>;

  /**
   * Optional helper to initialize connections or run local schema creation.
   */
  initialize?(): Promise<void>;

  /**
   * Optional helper to close database connections.
   */
  close?(): Promise<void>;
}
