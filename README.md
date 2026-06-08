# FairSplit - Modern Expense Splitting App

FairSplit is a production-ready, beautiful, and minimal Splitwise-style application. It features a custom glassmorphism dark-theme UI with micro-animations and uses Supabase for Authentication, PostgreSQL Database, Row Level Security (RLS) policies, and Secure Storage.

---

## Key Features

1. **Email & Password Authentication**: Instant signup, login, session persistence, and guarded pages.
2. **Auto-generated Member Code**: Upon signup, a PostgreSQL trigger automatically generates a unique 6-character uppercase alphanumeric code (e.g., `A8K4Q2`), managing collisons safely.
3. **Group Management**: Create pools or join existing pools using member codes.
4. **Intelligent Splits & Math**: Adds splits with Equal, Exact, Percentage, or Share Ratio splits.
5. **Greedy Settlement Matches**: Computes optimal settle-up actions minimizing overall transaction counts (who owes whom).
6. **Secure Receipts Storage**: Optional drag-and-drop file upload linked to a private Supabase Storage bucket, restricted by RLS. Only group members of the expense can view/download.
7. **Bypass RLS Recursion**: Security Definer functions protect queries against typical Supabase infinite policy recursion issues.

---

## Tech Stack

- **Next.js** (App Router, Server & Client Components)
- **TypeScript**
- **Tailwind CSS v4** (Modern dark-theme glassmorphism configuration)
- **Supabase JS Client** (with `@supabase/ssr` cookies management)
- **Lucide Icons**
- **Canvas Confetti** (Micro-interaction rewards)

---

## Setup Instructions

### 1. Database Setup (Supabase)

1. Create a project in [Supabase](https://supabase.com).
2. Go to the **SQL Editor** in your Supabase Dashboard.
3. Copy the contents of the database migration file:
   [`supabase/migrations/20260607000000_schema.sql`](file:///c:/Users/aishw/OneDrive/Desktop/Fair_Split/supabase/migrations/20260607000000_schema.sql)
4. Paste it into the editor and click **Run**. This will create the tables, indexes, member code triggers, recursion-free security helper functions, RLS policies, and configure the storage bucket.

### 2. Storage Setup

1. In the Supabase Dashboard, go to **Storage**.
2. Make sure there is a bucket named `expense-docs`. It should be set to **Private** (do not toggle Public). 
3. *Note: The SQL migration in Step 1 already creates the bucket and hooks up RLS policies so that only group members of the corresponding expense can access files using secure temporary signed URLs.*

### 3. Environment Variables Configuration

Create a file named `.env.local` in the project root folder (you can duplicate `.env.example`):
```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```
Replace the values with your project's URL and Anon API key (found under **Project Settings > API** in Supabase).

### 4. Install Dependencies & Start

1. Install the packages:
   ```bash
   npm install
   ```
2. Start the local Next.js development server:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Math Settlement Mechanics (Greedy Algorithm)

The settlement computations are processed dynamically in [`src/utils/balance.ts`](file:///c:/Users/aishw/OneDrive/Desktop/Fair_Split/src/utils/balance.ts):
- Sums payments and splits for each member:
  $$\text{Net Balance} = \sum \text{Paid} - \sum \text{Owed}$$
- Splits users into Debtors (Net Balance < 0) and Creditors (Net Balance > 0).
- Matches the largest debtor to the largest creditor in a loop, reducing transactions to their absolute minimum.
- "Settle Up" action records an offsetting transaction directly in the database (`Split method: exact`), adjusting balances instantly.

---

## Code Quality Check & TypeScript Build

To check for compilation errors, run:
```bash
npx tsc --noEmit
```
To verify the production build, run:
```bash
npm run build
```
