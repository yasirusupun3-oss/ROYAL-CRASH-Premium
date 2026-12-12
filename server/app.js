import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { ensureDatabase, query } from "./db.js";

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: "32kb" }));

const JWT_SECRET = () => {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
  }
  return process.env.JWT_SECRET;
};

function tokenFor(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, JWT_SECRET(), { expiresIn: "7d" });
}
function publicUser(user) {
  return {
    id: user.id, username: user.username, email: user.email,
    role: user.role, demoBalance: Number(user.demo_balance || 0),
    createdAt: user.created_at
  };
}
async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return res.status(401).json({ error: "Please log in." });
    const payload = jwt.verify(token, JWT_SECRET());
    const result = await query("SELECT id,username,email,role,demo_balance,created_at FROM users WHERE id=$1", [payload.sub]);
    if (!result.rowCount) return res.status(401).json({ error: "Account not found." });
    req.user = result.rows[0];
    next();
  } catch (error) {
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }
}
function adminOnly(req, res, next) {
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  next();
}

app.get("/api/health", async (_req, res) => {
  try {
    await ensureDatabase();
    res.json({ ok: true, app: "ROYAL CRASH DEMO", database: "connected" });
  } catch (e) {
    res.status(503).json({ ok: false, error: e.message });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const username = String(req.body?.username || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (username.length < 3 || username.length > 40) return res.status(400).json({ error: "Username must be 3–40 characters." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) return res.status(400).json({ error: "Enter a valid email address." });
    if (password.length < 10 || password.length > 100) return res.status(400).json({ error: "Password must be at least 10 characters." });
    const hash = await bcrypt.hash(password, 12);
    const result = await query(
      "INSERT INTO users (username,email,password_hash,role,demo_balance) VALUES ($1,$2,$3,'player',1000) RETURNING id,username,email,role,demo_balance,created_at",
      [username, email, hash]
    );
    const user = result.rows[0];
    await query("INSERT INTO demo_activity (user_id,activity_type,amount,details) VALUES ($1,'account_registered',1000,'{}')", [user.id]);
    res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "An account with this email already exists." });
    console.error(error);
    res.status(500).json({ error: "Could not create account. Check database configuration." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const result = await query("SELECT id,username,email,password_hash,role,demo_balance,created_at FROM users WHERE email=$1", [email]);
    if (!result.rowCount || !(await bcrypt.compare(password, result.rows[0].password_hash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    const user = result.rows[0];
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Login unavailable. Check server configuration." });
  }
});

app.get("/api/auth/me", auth, (req, res) => res.json({ user: publicUser(req.user) }));

app.get("/api/admin/overview", auth, adminOnly, async (_req, res) => {
  try {
    const [users, activity, admins] = await Promise.all([
      query("SELECT id,username,email,role,demo_balance,created_at FROM users ORDER BY created_at DESC LIMIT 100"),
      query("SELECT COUNT(*)::int AS total FROM demo_activity"),
      query("SELECT COUNT(*)::int AS total FROM users WHERE role='admin'")
    ]);
    res.json({
      users: users.rows.map(publicUser),
      stats: {
        totalUsers: users.rows.filter(u => u.role !== "admin").length,
        totalAdmins: Number(admins.rows[0].total),
        demoActivities: Number(activity.rows[0].total)
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load admin dashboard." });
  }
});

app.post("/api/admin/demo-adjustment", auth, adminOnly, async (req, res) => {
  const userId = Number(req.body?.userId);
  const amount = Number(req.body?.amount);
  if (!Number.isInteger(userId) || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 100000) {
    return res.status(400).json({ error: "Enter a valid user and adjustment (maximum 100,000 demo coins)." });
  }
  try {
    const result = await query(
      "UPDATE users SET demo_balance=GREATEST(0, demo_balance + $1) WHERE id=$2 AND role='player' RETURNING id,username,email,role,demo_balance,created_at",
      [amount, userId]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Player not found." });
    await query(
      "INSERT INTO demo_activity (user_id,activity_type,amount,details) VALUES ($1,'admin_demo_adjustment',$2,$3)",
      [userId, amount, JSON.stringify({ adminId: req.user.id })]
    );
    res.json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not update demo balance." });
  }
});

app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));
app.get("/", (_req, res) => res.status(404).send("Frontend is served by Vercel static output."));
export default app;