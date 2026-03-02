# ExpenseAI — Real-Time Smart Expense Categorization Engine

## Overview

A full-stack mobile app (React Native / Expo) that automatically parses UPI/banking payment notifications, categorizes expenses, and provides real-time financial insights.

## Tech Stack

- **Frontend**: React Native (Expo Router), TypeScript
- **Backend**: Node.js + Express
- **Storage**: In-memory (no external database required)
- **Auth**: JWT (via jsonwebtoken + bcryptjs)
- **Charts**: react-native-svg (custom Pie & Bar charts)
- **Font**: DM Sans (@expo-google-fonts/dm-sans)
- **Theme**: Dark mode, emerald green accent (#00E5A0)

## Project Structure

```
app/
  _layout.tsx          # Root layout with fonts, auth, providers
  (auth)/
    _layout.tsx        # Auth modal stack
    login.tsx          # Login screen
    register.tsx       # Registration screen
  (tabs)/
    _layout.tsx        # 4-tab layout (liquid glass on iOS 26+)
    index.tsx          # Dashboard (charts, UPI simulator)
    transactions.tsx   # Transaction list with filters
    budget.tsx         # Per-category budget limits
    insights.tsx       # AI insights + account

components/
  PieChart.tsx         # Custom SVG donut chart
  BarChart.tsx         # Custom SVG bar chart
  ErrorBoundary.tsx    # Error handling

contexts/
  AuthContext.tsx      # JWT auth state management

lib/
  auth.ts              # Token persistence (AsyncStorage)
  query-client.ts      # React Query with auth headers
  notificationParser.ts # UPI/banking notification regex parser

server/
  index.ts             # Express server setup
  routes.ts            # API routes (auth + transactions)
  storage.ts           # In-memory data storage
```

## Key Features

1. **Notification Parsing Engine**: Regex-based parser extracts amount, merchant, date, and payment method from UPI/banking notification text (Google Pay, PhonePe, Paytm, banks)

2. **Auto-Categorization**: Keyword mapping to 6 categories: Food, Travel, Shopping, Bills, Entertainment, Others

3. **Dashboard**: Monthly total, pie chart (category distribution), bar chart (monthly trend), top merchants

4. **Transactions**: Filterable list by category, pull-to-refresh, delete with confirmation

5. **Budget Limits**: Per-category monthly budgets with progress bars and alerts

6. **Insights**: Smart financial messages comparing current vs previous month

## API Endpoints

- `POST /api/auth/register` — Register new user
- `POST /api/auth/login` — Login
- `GET /api/auth/me` — Verify token / get user
- `POST /api/transactions` — Add transaction
- `GET /api/transactions` — List transactions
- `DELETE /api/transactions/:id` — Delete transaction
- `GET /api/transactions/monthly` — Monthly stats (last 6 months)
- `GET /api/insights` — Category stats, top merchants, insights
- `GET /api/budgets` — Budget limits with spent amounts
- `POST /api/budgets` — Set budget for category

## Workflows

- **Start Backend**: `npm run server:dev` — Express on port 5000
- **Start Frontend**: `npm run expo:dev` — Expo Metro on port 8081

## Notes

- Android notification listener requires a native build; this app uses a UPI notification simulator accessible from the Dashboard header
- In-memory storage resets on server restart; swap storage.ts for MongoDB/PostgreSQL for production
