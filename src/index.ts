import { createApp } from "./app.ts";
import { config } from "./config.ts";
import { closePool } from "./db.ts";

const app = createApp();

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`Server listening on http://0.0.0.0:${config.port}`);
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}, shutting down...`);

  server.close(async (err) => {
    if (err) {
      console.error("Error closing HTTP server:", err);
      process.exitCode = 1;
    }
    try {
      await closePool();
    } catch (poolErr) {
      console.error("Error closing DB pool:", poolErr);
      process.exitCode = 1;
    } finally {
      process.exit();
    }
  });
}

process.on("SIGINT", () => {
  shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});
