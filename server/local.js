import "dotenv/config";
import app from "./app.js";
import { ensureDatabase } from "./db.js";

const port = process.env.PORT || 3001;
try {
  await ensureDatabase();
  app.listen(port, "0.0.0.0", () => console.log(`ROYAL CRASH API listening on ${port}`));
} catch (error) {
  console.error("Database startup failed:", error.message);
  process.exit(1);
}