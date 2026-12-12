import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;
let pool;
let initPromise;

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing. Add a PostgreSQL connection string in Vercel Environment Variables.");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000
    });
  }
  return pool;
}

export async function ensureDatabase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const db = getPool();
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGSERIAL PRIMARY KEY,
        username VARCHAR(40) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'player',
        demo_balance NUMERIC(14,2) NOT NULL DEFAULT 1000,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS demo_activity (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
        activity_type VARCHAR(40) NOT NULL,
        amount NUMERIC(14,2) NOT NULL DEFAULT 0,
        details JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const password = String(process.env.ADMIN_PASSWORD || "");
    if (email && password) {
      const existing = await db.query("SELECT id FROM users WHERE email = $1", [email]);
      if (existing.rowCount === 0) {
        const hash = await bcrypt.hash(password, 12);
        await db.query(
          "INSERT INTO users (username,email,password_hash,role,demo_balance) VALUES ($1,$2,$3,'admin',0)",
          ["Administrator", email, hash]
        );
        console.log("Initial administrator account created.");
      }
    }
  })().catch(err => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

export async function query(text, params = []) {
  await ensureDatabase();
  return getPool().query(text, params);
}