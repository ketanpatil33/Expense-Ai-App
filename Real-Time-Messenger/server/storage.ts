import bcrypt from "bcryptjs";

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  createdAt: Date;
}

export interface Transaction {
  id: string;
  userId: string;
  amount: number;
  merchant: string;
  category: string;
  paymentMethod: string;
  date: string;
  rawNotificationText: string;
  createdAt: Date;
}

export interface Budget {
  id: string;
  userId: string;
  category: string;
  limit: number;
  updatedAt: Date;
}

const users = new Map<string, User>();
const transactions = new Map<string, Transaction>();
const budgets = new Map<string, Budget>();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

export const storage = {
  async createUser(data: { name: string; email: string; password: string }): Promise<User> {
    const existing = Array.from(users.values()).find((u) => u.email === data.email);
    if (existing) throw new Error("Email already registered");
    const hashed = await bcrypt.hash(data.password, 10);
    const user: User = {
      id: generateId(),
      name: data.name,
      email: data.email,
      password: hashed,
      createdAt: new Date(),
    };
    users.set(user.id, user);
    return user;
  },

  async findUserByEmail(email: string): Promise<User | null> {
    return Array.from(users.values()).find((u) => u.email === email) || null;
  },

  async findUserById(id: string): Promise<User | null> {
    return users.get(id) || null;
  },

  async verifyPassword(plain: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plain, hashed);
  },

  createTransaction(data: Omit<Transaction, "id" | "createdAt">): Transaction {
    const tx: Transaction = {
      ...data,
      id: generateId(),
      createdAt: new Date(),
    };
    transactions.set(tx.id, tx);
    return tx;
  },

  getTransactionsByUser(userId: string): Transaction[] {
    return Array.from(transactions.values())
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },

  deleteTransaction(id: string, userId: string): boolean {
    const tx = transactions.get(id);
    if (!tx || tx.userId !== userId) return false;
    transactions.delete(id);
    return true;
  },

  getMonthlyStats(userId: string): { month: string; total: number }[] {
    const txs = Array.from(transactions.values()).filter((t) => t.userId === userId);
    const map = new Map<string, number>();
    txs.forEach((t) => {
      const d = new Date(t.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      map.set(key, (map.get(key) || 0) + t.amount);
    });
    return Array.from(map.entries())
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  },

  getCategoryStats(userId: string, year: number, month: number): { category: string; total: number }[] {
    const txs = Array.from(transactions.values()).filter((t) => {
      if (t.userId !== userId) return false;
      const d = new Date(t.date);
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    });
    const map = new Map<string, number>();
    txs.forEach((t) => {
      map.set(t.category, (map.get(t.category) || 0) + t.amount);
    });
    return Array.from(map.entries()).map(([category, total]) => ({ category, total }));
  },

  getTopMerchants(userId: string, year: number, month: number): { merchant: string; total: number; count: number }[] {
    const txs = Array.from(transactions.values()).filter((t) => {
      if (t.userId !== userId) return false;
      const d = new Date(t.date);
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    });
    const map = new Map<string, { total: number; count: number }>();
    txs.forEach((t) => {
      const e = map.get(t.merchant) || { total: 0, count: 0 };
      map.set(t.merchant, { total: e.total + t.amount, count: e.count + 1 });
    });
    return Array.from(map.entries())
      .map(([merchant, { total, count }]) => ({ merchant, total, count }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  },

  setBudget(userId: string, category: string, limit: number): Budget {
    const key = `${userId}-${category}`;
    const existing = Array.from(budgets.values()).find(
      (b) => b.userId === userId && b.category === category
    );
    const budget: Budget = {
      id: existing?.id || generateId(),
      userId,
      category,
      limit,
      updatedAt: new Date(),
    };
    budgets.set(budget.id, budget);
    return budget;
  },

  getBudgetsByUser(userId: string): Budget[] {
    return Array.from(budgets.values()).filter((b) => b.userId === userId);
  },

  getInsights(userId: string): { message: string; type: "warning" | "info" | "success" }[] {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;

    const currentStats = this.getCategoryStats(userId, currentYear, currentMonth);
    const prevStats = this.getCategoryStats(userId, prevYear, prevMonth);
    const insights: { message: string; type: "warning" | "info" | "success" }[] = [];

    const prevMap = new Map(prevStats.map((s) => [s.category, s.total]));
    const sortedCurrent = [...currentStats].sort((a, b) => b.total - a.total);

    sortedCurrent.forEach((curr) => {
      const prev = prevMap.get(curr.category) || 0;
      if (prev > 0) {
        const pct = Math.round(((curr.total - prev) / prev) * 100);
        if (pct > 20) {
          insights.push({ message: `You spent ${pct}% more on ${curr.category} this month`, type: "warning" });
        } else if (pct < -20) {
          insights.push({ message: `You saved ${Math.abs(pct)}% on ${curr.category} vs last month`, type: "success" });
        }
      }
    });

    if (sortedCurrent.length > 0) {
      insights.push({ message: `${sortedCurrent[0].category} is your highest spending category this month`, type: "info" });
    }

    const userBudgets = this.getBudgetsByUser(userId);
    userBudgets.forEach((b) => {
      const stat = currentStats.find((s) => s.category === b.category);
      if (stat && stat.total > b.limit) {
        const over = Math.round(((stat.total - b.limit) / b.limit) * 100);
        insights.push({ message: `${b.category} budget exceeded by ${over}%`, type: "warning" });
      } else if (stat && stat.total > b.limit * 0.8) {
        insights.push({ message: `${b.category} budget is 80% used — stay on track`, type: "warning" });
      }
    });

    const currentTotal = currentStats.reduce((s, c) => s + c.total, 0);
    const prevTotal = prevStats.reduce((s, c) => s + c.total, 0);
    if (prevTotal > 0) {
      const diff = Math.round(((currentTotal - prevTotal) / prevTotal) * 100);
      if (diff > 0) {
        insights.push({ message: `Total spending up ${diff}% compared to last month`, type: "warning" });
      } else if (diff < 0) {
        insights.push({ message: `Great job! Total spending down ${Math.abs(diff)}% this month`, type: "success" });
      }
    }

    return insights;
  },
};
