export interface Member {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  member_code: string;
}

export interface Expense {
  id: string;
  group_id: string;
  title: string;
  amount: number;
  paid_by: string;
  created_by: string;
  split_method: string;
  created_at: string;
}

export interface Split {
  id: string;
  expense_id: string;
  user_id: string;
  share_amount: number;
}

export interface Settlement {
  from: string;
  to: string;
  amount: number;
}

/**
 * Computes net balances for each user and matches debtors to creditors
 * using a greedy algorithm to minimize the number of transfers.
 */
export function calculateBalances(
  members: Member[],
  expenses: Expense[],
  splits: Split[]
) {
  const balances: Record<string, number> = {};

  // Initialize all members with a 0 balance
  members.forEach((m) => {
    balances[m.id] = 0;
  });

  // Calculate net balances: +paid_amount, -share_amount
  expenses.forEach((expense) => {
    const payer = expense.paid_by;
    const totalAmount = Number(expense.amount);

    if (balances[payer] !== undefined) {
      balances[payer] += totalAmount;
    }

    const expenseSplits = splits.filter((s) => s.expense_id === expense.id);
    expenseSplits.forEach((split) => {
      const debtor = split.user_id;
      const share = Number(split.share_amount);
      if (balances[debtor] !== undefined) {
        balances[debtor] -= share;
      }
    });
  });

  // Round balances to 2 decimal places to avoid floating point issues
  Object.keys(balances).forEach((id) => {
    balances[id] = Math.round(balances[id] * 100) / 100;
  });

  const debtors: { id: string; amount: number }[] = [];
  const creditors: { id: string; amount: number }[] = [];

  Object.entries(balances).forEach(([id, bal]) => {
    if (bal < -0.01) {
      debtors.push({ id, amount: Math.abs(bal) });
    } else if (bal > 0.01) {
      creditors.push({ id, amount: bal });
    }
  });

  const settlements: Settlement[] = [];

  // Greedy match matching debtor to creditor
  while (debtors.length > 0 && creditors.length > 0) {
    // Sort descending to always match largest balances first
    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    const debtor = debtors[0];
    const creditor = creditors[0];

    const amount = Math.min(debtor.amount, creditor.amount);

    if (amount > 0.01) {
      settlements.push({
        from: debtor.id,
        to: creditor.id,
        amount: Math.round(amount * 100) / 100,
      });
    }

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount < 0.01) {
      debtors.shift();
    }
    if (creditor.amount < 0.01) {
      creditors.shift();
    }
  }

  return {
    balances,
    settlements,
  };
}
