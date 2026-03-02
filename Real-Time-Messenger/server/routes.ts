import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "node:http";
import jwt from "jsonwebtoken";
import { storage } from "./storage";

const JWT_SECRET = process.env.SESSION_SECRET || "expenseai-secret-key";

interface AuthRequest extends Request {
  userId?: string;
}

function generateToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "30d" });
}

function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ message: "All fields are required" });
      }
      if (password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      const user = await storage.createUser({ name, email, password });
      const token = generateToken(user.id);
      return res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
    } catch (err: any) {
      return res.status(400).json({ message: err.message || "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password required" });
      }
      const user = await storage.findUserByEmail(email);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      const valid = await storage.verifyPassword(password, user.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      const token = generateToken(user.id);
      return res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
    } catch (err: any) {
      return res.status(500).json({ message: "Login failed" });
    }
  });

  app.get("/api/auth/me", authMiddleware, async (req: AuthRequest, res) => {
    const user = await storage.findUserById(req.userId!);
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json({ id: user.id, name: user.name, email: user.email });
  });

  app.post("/api/transactions", authMiddleware, (req: AuthRequest, res) => {
    try {
      const { amount, merchant, category, paymentMethod, date, rawNotificationText } = req.body;
      if (!amount || !merchant || !category) {
        return res.status(400).json({ message: "amount, merchant, and category are required" });
      }
      const tx = storage.createTransaction({
        userId: req.userId!,
        amount: parseFloat(amount),
        merchant,
        category,
        paymentMethod: paymentMethod || "UPI",
        date: date || new Date().toISOString(),
        rawNotificationText: rawNotificationText || "",
      });
      return res.json(tx);
    } catch (err: any) {
      return res.status(500).json({ message: "Failed to create transaction" });
    }
  });

  app.get("/api/transactions", authMiddleware, (req: AuthRequest, res) => {
    const txs = storage.getTransactionsByUser(req.userId!);
    return res.json(txs);
  });

  app.delete("/api/transactions/:id", authMiddleware, (req: AuthRequest, res) => {
    const deleted = storage.deleteTransaction(String(req.params.id), req.userId as string);
    if (!deleted) return res.status(404).json({ message: "Transaction not found" });
    return res.json({ success: true });
  });

  app.get("/api/transactions/monthly", authMiddleware, (req: AuthRequest, res) => {
    const stats = storage.getMonthlyStats(req.userId!);
    return res.json(stats);
  });

  app.get("/api/insights", authMiddleware, (req: AuthRequest, res) => {
    const now = new Date();
    const categoryStats = storage.getCategoryStats(req.userId!, now.getFullYear(), now.getMonth() + 1);
    const topMerchants = storage.getTopMerchants(req.userId!, now.getFullYear(), now.getMonth() + 1);
    const insights = storage.getInsights(req.userId!);
    const monthlyTotal = categoryStats.reduce((s, c) => s + c.total, 0);
    return res.json({ categoryStats, topMerchants, insights, monthlyTotal });
  });

  app.get("/api/budgets", authMiddleware, (req: AuthRequest, res) => {
    const budgets = storage.getBudgetsByUser(req.userId!);
    const now = new Date();
    const categoryStats = storage.getCategoryStats(req.userId!, now.getFullYear(), now.getMonth() + 1);
    const statMap = new Map(categoryStats.map((s) => [s.category, s.total]));
    const result = budgets.map((b) => ({
      ...b,
      spent: statMap.get(b.category) || 0,
    }));
    return res.json(result);
  });

  app.post("/api/budgets", authMiddleware, (req: AuthRequest, res) => {
    try {
      const { category, limit } = req.body;
      if (!category || !limit) {
        return res.status(400).json({ message: "category and limit are required" });
      }
      const budget = storage.setBudget(req.userId!, category, parseFloat(limit));
      return res.json(budget);
    } catch (err: any) {
      return res.status(500).json({ message: "Failed to set budget" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
