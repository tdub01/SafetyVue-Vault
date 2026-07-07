import dotenv from "dotenv";
// Load environment variables before anything else
dotenv.config();

import app from "./app.js";
import { db } from "./db/index.js";

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    // Initialize database (create tables/schema if not exist)
    if (db.initialize) {
      console.log("Initializing database schema...");
      await db.initialize();
    }

    const server = app.listen(PORT, () => {
      console.log(`🚀 SafetyVue Vault server running on port ${PORT}`);
    });

    // Start background sweeping of expired secrets (every 60 seconds)
    // Avoid running this in test environments to keep tests clean and fast
    if (process.env.NODE_ENV !== "test") {
      const sweepInterval = setInterval(async () => {
        try {
          const deleted = await db.deleteExpiredSecrets();
          if (deleted > 0) {
            console.log(
              `[Cleanup] Swept ${deleted} expired secrets from the database.`,
            );
          }
        } catch (error) {
          console.error(
            "[Cleanup Error] Failed to run expired secrets sweep:",
            error,
          );
        }
      }, 60000);

      // Graceful shutdown handling
      const shutdown = async () => {
        console.log("Shutting down server...");
        clearInterval(sweepInterval);
        server.close(async () => {
          if (db.close) {
            await db.close();
          }
          console.log("Server stopped.");
          process.exit(0);
        });
      };

      process.on("SIGTERM", shutdown);
      process.on("SIGINT", shutdown);
    }
  } catch (error) {
    console.error("Fatal error starting the server:", error);
    process.exit(1);
  }
}

startServer();
