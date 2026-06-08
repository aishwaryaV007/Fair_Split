import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/utils/supabase/server';
import Navbar from '@/components/Navbar';
import { GlassCard } from '@/components/ui/GlassCard';
import CopyCodeWidget from '@/components/CopyCodeWidget';
import { calculateBalances } from '@/utils/balance';
import {
  PlusCircle,
  Users,
  ArrowUpRight,
  ArrowDownLeft,
  AlertCircle,
  Receipt,
  ChevronRight,
  DollarSign,
} from 'lucide-react';

export default async function Dashboard() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile) {
    // If auth succeeds but no profile exists yet, redirect to onboarding
    redirect('/onboarding');
  }

  // 2. Fetch group memberships
  const { data: memberships } = await supabase
    .from('group_members')
    .select('group_id, role')
    .eq('user_id', user.id);

  const groupIds = memberships?.map((m) => m.group_id) || [];

  let groups: any[] = [];
  let recentExpenses: any[] = [];
  let allSplits: any[] = [];
  let profilesList: any[] = [];

  let totalOwedToYou = 0;
  let totalYouOwe = 0;

  if (groupIds.length > 0) {
    // 3. Fetch groups info
    const { data: groupsData } = await supabase
      .from('groups')
      .select('*')
      .in('id', groupIds);
    groups = groupsData || [];

    // 4. Fetch expenses
    const { data: expensesData } = await supabase
      .from('expenses')
      .select('*')
      .in('group_id', groupIds)
      .order('created_at', { ascending: false });
    const allExpenses = expensesData || [];
    recentExpenses = allExpenses.slice(0, 5); // display 5 most recent

    // 5. Fetch expense splits
    const allExpenseIds = allExpenses.map((e) => e.id);
    if (allExpenseIds.length > 0) {
      const { data: splitsData } = await supabase
        .from('expense_splits')
        .select('*')
        .in('expense_id', allExpenseIds);
      allSplits = splitsData || [];
    }

    // 6. Fetch profiles of all members across these groups to compute balances
    const { data: gmRaw } = await supabase
      .from('group_members')
      .select('group_id, user_id')
      .in('group_id', groupIds);

    const allMemberUserIds = Array.from(new Set(gmRaw?.map((gm) => gm.user_id) || []));

    if (allMemberUserIds.length > 0) {
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('*')
        .in('id', allMemberUserIds);
      profilesList = profilesData || [];
    }

    // 7. Calculate balances per group
    groups = groups.map((group) => {
      // Find members in this group
      const groupMemberIds = gmRaw?.filter((gm) => gm.group_id === group.id).map((gm) => gm.user_id) || [];
      const membersInGroup = profilesList.filter((p) => groupMemberIds.includes(p.id));

      // Find expenses in this group
      const expensesInGroup = allExpenses.filter((e) => e.group_id === group.id);
      const expenseIdsInGroup = expensesInGroup.map((e) => e.id);

      // Find splits in this group
      const splitsInGroup = allSplits.filter((s) => expenseIdsInGroup.includes(s.expense_id));

      // Compute balances
      const { balances } = calculateBalances(membersInGroup, expensesInGroup, splitsInGroup);
      const userBalance = balances[user.id] || 0;

      if (userBalance > 0) {
        totalOwedToYou += userBalance;
      } else if (userBalance < 0) {
        totalYouOwe += Math.abs(userBalance);
      }

      return {
        ...group,
        userBalance,
        memberCount: membersInGroup.length,
      };
    });
  }

  const netBalance = totalOwedToYou - totalYouOwe;

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />

      <main className="flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Hello, {profile.full_name || 'User'}!
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Here is your expense overview.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/groups">
              <button className="inline-flex items-center justify-center gap-1.5 px-4.5 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-brand-indigo to-brand-purple text-white hover:brightness-110 active:scale-95 transition-all shadow-[0_0_12px_rgba(139,92,246,0.2)]">
                <PlusCircle className="h-4.5 w-4.5" />
                Manage Groups
              </button>
            </Link>
          </div>
        </div>

        {/* Balance Cards Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <GlassCard className="neon-glow-indigo border-white/5 bg-[#0a081a]/55 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Net Balance
              </p>
              <p
                className={`text-3xl font-black mt-2 tracking-tight ${
                  netBalance > 0
                    ? 'text-brand-emerald'
                    : netBalance < 0
                    ? 'text-brand-rose'
                    : 'text-gray-200'
                }`}
              >
                {netBalance > 0 ? '+' : ''}
                ₹{netBalance.toFixed(2)}
              </p>
            </div>
            <div className="text-xs text-gray-500 mt-4">
              Your overall standing across all groups
            </div>
          </GlassCard>

          <GlassCard className="border-white/5 bg-brand-emerald/2 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                You Are Owed
              </p>
              <p className="text-2xl font-extrabold text-brand-emerald">
                ₹{totalOwedToYou.toFixed(2)}
              </p>
            </div>
            <div className="p-3 bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald rounded-2xl">
              <ArrowUpRight className="h-6 w-6" />
            </div>
          </GlassCard>

          <GlassCard className="border-white/5 bg-brand-rose/2 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                You Owe
              </p>
              <p className="text-2xl font-extrabold text-brand-rose">
                ₹{totalYouOwe.toFixed(2)}
              </p>
            </div>
            <div className="p-3 bg-brand-rose/10 border border-brand-rose/20 text-brand-rose rounded-2xl">
              <ArrowDownLeft className="h-6 w-6" />
            </div>
          </GlassCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Groups List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="h-5 w-5 text-brand-indigo" />
                Your Groups
              </h2>
              <Link
                href="/groups"
                className="text-xs text-brand-cyan hover:text-brand-indigo font-semibold transition-colors"
              >
                View All
              </Link>
            </div>

            {groups.length === 0 ? (
              <GlassCard className="border-white/5 bg-white/2 p-8 text-center flex flex-col items-center justify-center gap-4">
                <div className="p-3 bg-white/5 border border-white/5 text-gray-400 rounded-full">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-200">
                    No groups found
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Create a group or ask a friend for their code to join one.
                  </p>
                </div>
                <Link href="/groups">
                  <button className="inline-flex justify-center items-center px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 hover:bg-white/10 text-white transition-all">
                    Get Started
                  </button>
                </Link>
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {groups.map((group) => (
                  <Link href={`/groups/${group.id}`} key={group.id}>
                    <GlassCard className="border-white/5 bg-white/2 hover:bg-white/4 p-5 flex flex-col justify-between h-36 glass-panel-hover cursor-pointer">
                      <div className="flex items-start justify-between">
                        <div className="truncate pr-2">
                          <h3 className="font-bold text-white truncate max-w-[160px]">
                            {group.name}
                          </h3>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-gray-500 shrink-0" />
                      </div>

                      <div className="border-t border-white/5 pt-3 mt-4 flex items-center justify-between">
                        <span className="text-[11px] text-gray-400 uppercase tracking-wider">
                          Your Balance
                        </span>
                        <span
                          className={`text-sm font-bold ${
                            group.userBalance > 0
                              ? 'text-brand-emerald'
                              : group.userBalance < 0
                              ? 'text-brand-rose'
                              : 'text-gray-400'
                          }`}
                        >
                          {group.userBalance > 0
                            ? `Owed: ₹${group.userBalance.toFixed(2)}`
                            : group.userBalance < 0
                            ? `Owe: ₹${Math.abs(group.userBalance).toFixed(2)}`
                            : 'Settled'}
                        </span>
                      </div>
                    </GlassCard>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions & Recent Expenses */}
          <div className="space-y-6">
            {/* Quick Actions Card */}
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-white px-1">
                Quick Actions
              </h2>
              <GlassCard className="border-white/5 bg-white/2 p-5 space-y-4">
                <CopyCodeWidget code={profile.member_code} />

                <div className="text-xs text-gray-400 leading-relaxed text-center p-2 rounded-xl bg-white/2 border border-white/5">
                  Give this code to others so they can easily add you to splitting pools instantly!
                </div>
              </GlassCard>
            </div>

            {/* Recent Expenses List */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-white px-1 flex items-center gap-2">
                <Receipt className="h-5 w-5 text-brand-purple" />
                Recent Splits
              </h2>

              {recentExpenses.length === 0 ? (
                <GlassCard className="border-white/5 bg-white/2 p-6 text-center text-xs text-gray-500">
                  No recent splits.
                </GlassCard>
              ) : (
                <div className="space-y-3">
                  {recentExpenses.map((expense) => {
                    const payer = profilesList.find((p) => p.id === expense.paid_by);
                    const group = groups.find((g) => g.id === expense.group_id);
                    const formattedDate = new Date(expense.created_at).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                    });

                    return (
                      <Link href={`/expenses/${expense.id}`} key={expense.id}>
                        <GlassCard className="border-white/5 bg-white/2 hover:bg-white/4 p-4 flex items-center justify-between gap-4 cursor-pointer glass-panel-hover">
                          <div className="truncate space-y-0.5 text-left">
                            <p className="text-sm font-semibold text-white truncate max-w-[150px] sm:max-w-[200px]">
                              {expense.title}
                            </p>
                            <p className="text-[10px] text-gray-400">
                              Paid by <span className="font-medium text-gray-300">{payer?.full_name || 'Someone'}</span> in{' '}
                              <span className="font-medium text-brand-cyan">{group?.name || 'Group'}</span> • {formattedDate}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-extrabold text-white">
                              ₹{Number(expense.amount).toFixed(2)}
                            </p>
                            <span className="text-[9px] uppercase tracking-wider text-gray-500">
                              {expense.split_method}
                            </span>
                          </div>
                        </GlassCard>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
