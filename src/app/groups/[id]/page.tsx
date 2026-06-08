'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import Navbar from '@/components/Navbar';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { DocumentUpload } from '@/components/ui/DocumentUpload';
import { calculateBalances, Member, Expense, Split } from '@/utils/balance';
import {
  Users,
  Plus,
  Receipt,
  UserPlus,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Trash2,
  Paperclip,
  Check,
  TrendingUp,
  ChevronRight,
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function GroupDetail() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const groupId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [group, setGroup] = useState<any>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [splits, setSplits] = useState<Split[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);

  // Balance values
  const [netBalance, setNetBalance] = useState(0);
  const [youOwe, setYouOwe] = useState(0);
  const [owedToYou, setOwedToYou] = useState(0);
  const [settlementsList, setSettlementsList] = useState<any[]>([]);
  const [balancesMap, setBalancesMap] = useState<Record<string, number>>({});

  // Modals state
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);

  // Add Member State
  const [memberCodeInput, setMemberCodeInput] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  // Add Expense State
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expensePayer, setExpensePayer] = useState('');
  const [splitMethod, setSplitMethod] = useState<'equal' | 'exact' | 'percentage' | 'shares'>('equal');
  const [expenseNote, setExpenseNote] = useState('');
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  const [savingExpense, setSavingExpense] = useState(false);

  // Dynamic Splits Inputs
  // Stores user_id -> custom split value (amount, percent, or shares)
  const [customSplits, setCustomSplits] = useState<Record<string, string>>({});

  const loadGroupData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }
      setCurrentUserId(user.id);

      // 1. Fetch group details
      const { data: groupData, error: groupErr } = await supabase
        .from('groups')
        .select('*')
        .eq('id', groupId)
        .single();

      if (groupErr || !groupData) {
        // Not a member or group doesn't exist
        router.push('/dashboard');
        return;
      }
      setGroup(groupData);

      // 2. Fetch group member profiles
      const { data: membersRaw } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', groupId);

      const userIds = membersRaw?.map((m) => m.user_id) || [];

      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('*')
          .in('id', userIds);
        setMembers(profilesData || []);
      }

      // 3. Fetch expenses
      const { data: expensesData } = await supabase
        .from('expenses')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });
      const groupExpenses = (expensesData || []).map((e) => ({
        ...e,
        amount: Number(e.amount),
      }));
      setExpenses(groupExpenses);

      // 4. Fetch splits
      const expenseIds = groupExpenses.map((e) => e.id);
      if (expenseIds.length > 0) {
        const { data: splitsData } = await supabase
          .from('expense_splits')
          .select('*')
          .in('expense_id', expenseIds);
        setSplits(splitsData || []);

        // Fetch attachments
        const { data: attachmentsData } = await supabase
          .from('attachments')
          .select('*')
          .in('expense_id', expenseIds);
        setAttachments(attachmentsData || []);
      } else {
        setSplits([]);
        setAttachments([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroupData();
  }, [groupId, supabase]);

  // Recalculate balances whenever members, expenses, or splits change
  useEffect(() => {
    if (members.length > 0 && currentUserId) {
      const { balances, settlements } = calculateBalances(members, expenses, splits);
      setBalancesMap(balances);
      setSettlementsList(settlements);

      const userBal = balances[currentUserId] || 0;
      setNetBalance(userBal);

      let owe = 0;
      let owed = 0;
      settlements.forEach((s) => {
        if (s.from === currentUserId) {
          owe += s.amount;
        } else if (s.to === currentUserId) {
          owed += s.amount;
        }
      });
      setYouOwe(owe);
      setOwedToYou(owed);
    }
  }, [members, expenses, splits, currentUserId]);

  // Default payer to logged in user when modal opens or members change
  useEffect(() => {
    if (currentUserId && isExpenseModalOpen) {
      setExpensePayer(currentUserId);
    }
  }, [currentUserId, isExpenseModalOpen]);

  // Initialize custom splits dictionary when members or split method changes
  useEffect(() => {
    const initial: Record<string, string> = {};
    members.forEach((m) => {
      if (splitMethod === 'shares') {
        initial[m.id] = '1';
      } else {
        initial[m.id] = '';
      }
    });
    setCustomSplits(initial);
  }, [members, splitMethod]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberCodeInput.trim()) return;
    setAddingMember(true);

    try {
      const code = memberCodeInput.trim().toUpperCase();

      // Find user profile by member code
      const { data: targetProfile, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('member_code', code)
        .maybeSingle();

      if (profileError || !targetProfile) {
        alert('Member code not found. Make sure the code is correct.');
        setAddingMember(false);
        return;
      }

      // Check if user is already a member
      const alreadyMember = members.some((m) => m.id === targetProfile.id);
      if (alreadyMember) {
        alert(`${targetProfile.full_name || 'User'} is already in the group.`);
        setAddingMember(false);
        return;
      }

      // Insert member
      const { error: insertError } = await supabase.from('group_members').insert({
        group_id: groupId,
        user_id: targetProfile.id,
        role: 'member',
      });

      if (insertError) throw insertError;

      alert(`Added ${targetProfile.full_name || 'User'} to the group!`);
      setMemberCodeInput('');
      setIsMemberModalOpen(false);
      await loadGroupData();
    } catch (err: any) {
      alert(err.message || 'Failed to add member.');
    } finally {
      setAddingMember(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(expenseAmount);
    if (!expenseTitle.trim() || isNaN(amountNum) || amountNum <= 0 || !expensePayer) {
      alert('Please fill in valid Title, Amount, and Payer.');
      return;
    }

    setSavingExpense(true);

    try {
      // 1. Calculate split shares based on method
      let calculatedSplits: { user_id: string; share_amount: number }[] = [];

      if (splitMethod === 'equal') {
        const share = Math.round((amountNum / members.length) * 100) / 100;
        // Adjust for rounding issues on the last member
        let totalAssigned = 0;
        members.forEach((m, idx) => {
          if (idx === members.length - 1) {
            calculatedSplits.push({ user_id: m.id, share_amount: Math.round((amountNum - totalAssigned) * 100) / 100 });
          } else {
            calculatedSplits.push({ user_id: m.id, share_amount: share });
            totalAssigned += share;
          }
        });
      } else if (splitMethod === 'exact') {
        let sum = 0;
        members.forEach((m) => {
          const val = parseFloat(customSplits[m.id]) || 0;
          sum += val;
          calculatedSplits.push({ user_id: m.id, share_amount: val });
        });

        if (Math.abs(sum - amountNum) > 0.05) {
          alert(`Sum of exact splits (₹${sum.toFixed(2)}) must equal total amount (₹${amountNum.toFixed(2)}).`);
          setSavingExpense(false);
          return;
        }
      } else if (splitMethod === 'percentage') {
        let sumPct = 0;
        members.forEach((m) => {
          const pct = parseFloat(customSplits[m.id]) || 0;
          sumPct += pct;
          const val = Math.round((amountNum * (pct / 100)) * 100) / 100;
          calculatedSplits.push({ user_id: m.id, share_amount: val });
        });

        if (Math.abs(sumPct - 100) > 0.1) {
          alert('Sum of percentages must equal 100%.');
          setSavingExpense(false);
          return;
        }
      } else if (splitMethod === 'shares') {
        let totalShares = 0;
        members.forEach((m) => {
          const sh = parseFloat(customSplits[m.id]) || 0;
          totalShares += sh;
        });

        if (totalShares <= 0) {
          alert('Total shares must be greater than 0.');
          setSavingExpense(false);
          return;
        }

        let totalAssigned = 0;
        members.forEach((m, idx) => {
          const sh = parseFloat(customSplits[m.id]) || 0;
          const val = Math.round((amountNum * (sh / totalShares)) * 100) / 100;
          
          if (idx === members.length - 1) {
            calculatedSplits.push({ user_id: m.id, share_amount: Math.round((amountNum - totalAssigned) * 100) / 100 });
          } else {
            calculatedSplits.push({ user_id: m.id, share_amount: val });
            totalAssigned += val;
          }
        });
      }

      // 2. Insert expense
      const { data: newExpense, error: expenseErr } = await supabase
        .from('expenses')
        .insert({
          group_id: groupId,
          title: expenseTitle.trim(),
          amount: amountNum,
          paid_by: expensePayer,
          created_by: currentUserId,
          note: expenseNote.trim() || null,
          split_method: splitMethod,
        })
        .select()
        .single();

      if (expenseErr) throw expenseErr;

      // 3. Insert splits
      const splitsPayload = calculatedSplits.map((cs) => ({
        expense_id: newExpense.id,
        user_id: cs.user_id,
        share_amount: cs.share_amount,
      }));

      const { error: splitsErr } = await supabase.from('expense_splits').insert(splitsPayload);
      if (splitsErr) throw splitsErr;

      // 4. Upload file if attached
      if (expenseFile) {
        const filePath = `${newExpense.id}/${expenseFile.name}`;
        const { error: uploadErr } = await supabase.storage
          .from('expense-docs')
          .upload(filePath, expenseFile);

        if (uploadErr) throw uploadErr;

        // Insert attachment row
        const { error: attachErr } = await supabase.from('attachments').insert({
          expense_id: newExpense.id,
          bucket: 'expense-docs',
          path: filePath,
          file_name: expenseFile.name,
          mime_type: expenseFile.type,
          file_size: expenseFile.size,
          uploaded_by: currentUserId,
        });

        if (attachErr) throw attachErr;
      }

      // Clear states and reload
      setExpenseTitle('');
      setExpenseAmount('');
      setExpenseNote('');
      setExpenseFile(null);
      setIsExpenseModalOpen(false);
      await loadGroupData();

      // Visual success burst
      confetti({
        particleCount: 50,
        spread: 60,
        colors: ['#06b6d4', '#8b5cf6'],
      });
    } catch (err: any) {
      alert(err.message || 'An error occurred while saving the expense.');
    } finally {
      setSavingExpense(false);
    }
  };

  const handleSettleUp = async (transfer: { from: string; to: string; amount: number }) => {
    const payerName = members.find((m) => m.id === transfer.from)?.full_name || 'Someone';
    const receiverName = members.find((m) => m.id === transfer.to)?.full_name || 'Someone';

    const confirmed = window.confirm(
      `Record a payment of ₹${transfer.amount.toFixed(2)} from ${payerName} to ${receiverName}?`
    );

    if (!confirmed) return;

    setLoading(true);

    try {
      // Create special "Settle Up" expense paid by 'from' user
      const { data: payment, error: pErr } = await supabase
        .from('expenses')
        .insert({
          group_id: groupId,
          title: `Settled Up: ${payerName} to ${receiverName}`,
          amount: transfer.amount,
          paid_by: transfer.from,
          created_by: currentUserId,
          note: `Auto-generated settlement transaction`,
          split_method: 'exact',
        })
        .select()
        .single();

      if (pErr) throw pErr;

      // Splits: Payer owes ₹0, receiver owes the entire settlement amount
      const splitsPayload = [
        { expense_id: payment.id, user_id: transfer.from, share_amount: 0 },
        { expense_id: payment.id, user_id: transfer.to, share_amount: transfer.amount },
      ];

      // Add any remaining members as ₹0 share splits (to keep split integrity)
      members.forEach((m) => {
        if (m.id !== transfer.from && m.id !== transfer.to) {
          splitsPayload.push({ expense_id: payment.id, user_id: m.id, share_amount: 0 });
        }
      });

      const { error: sErr } = await supabase.from('expense_splits').insert(splitsPayload);
      if (sErr) throw sErr;

      await loadGroupData();
      confetti({
        particleCount: 80,
        spread: 80,
        colors: ['#10b981', '#6366f1'],
      });
    } catch (err: any) {
      alert(err.message || 'Failed to settle up.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!window.confirm('Are you sure you want to delete this expense? This cannot be undone.')) return;
    setLoading(true);

    try {
      // RLS policy allows deletion only if payer or creator
      const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
      if (error) throw error;
      await loadGroupData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense.');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#030014]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-purple" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />

      <main className="flex-1 mx-auto max-w-6xl w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header bar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-white/5 pb-5">
          <div className="text-left">
            <h1 className="text-2xl font-black text-white tracking-tight sm:text-3xl">
              {group?.name}
            </h1>
            <p className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-brand-indigo shrink-0" />
              {members.length} members in this pool
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="flex items-center gap-1.5"
              onClick={() => setIsMemberModalOpen(true)}
            >
              <UserPlus className="h-4 w-4" />
              Add Member
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="flex items-center gap-1.5 shadow-[0_0_15px_rgba(139,92,246,0.15)]"
              onClick={() => setIsExpenseModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Add Expense
            </Button>
          </div>
        </div>

        {/* Balance Summaries grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <GlassCard className="bg-white/2 border-white/5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Group standing
              </p>
              <p
                className={`text-2xl font-black mt-1 ${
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
            <div
              className={`p-2.5 rounded-xl border ${
                netBalance > 0
                  ? 'bg-brand-emerald/10 border-brand-emerald/20 text-brand-emerald'
                  : netBalance < 0
                  ? 'bg-brand-rose/10 border-brand-rose/20 text-brand-rose'
                  : 'bg-white/5 border-white/10 text-gray-400'
              }`}
            >
              <TrendingUp className="h-5 w-5" />
            </div>
          </GlassCard>

          <GlassCard className="border-white/5 bg-brand-emerald/2 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                You Owed
              </p>
              <p className="text-xl font-bold text-brand-emerald mt-1">
                ₹{owedToYou.toFixed(2)}
              </p>
            </div>
            <ArrowUpRight className="h-5 w-5 text-brand-emerald shrink-0" />
          </GlassCard>

          <GlassCard className="border-white/5 bg-brand-rose/2 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                You Owe
              </p>
              <p className="text-xl font-bold text-brand-rose mt-1">
                ₹{youOwe.toFixed(2)}
              </p>
            </div>
            <ArrowDownLeft className="h-5 w-5 text-brand-rose shrink-0" />
          </GlassCard>
        </div>

        {/* Dashboard Grid split into Expenses & Transfers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Expenses history */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2 px-1">
              <Receipt className="h-5 w-5 text-brand-purple" />
              Expenses Log
            </h2>

            {expenses.length === 0 ? (
              <GlassCard className="border-white/5 bg-white/2 p-12 text-center text-gray-500 text-sm">
                No expenses recorded yet. Click "Add Expense" to register your first split.
              </GlassCard>
            ) : (
              <div className="space-y-3.5">
                {expenses.map((expense) => {
                  const payerName = members.find((m) => m.id === expense.paid_by)?.full_name || 'Someone';
                  const isSettleUp = expense.title.startsWith('Settled Up:');
                  const hasFile = attachments.some((a) => a.expense_id === expense.id);

                  return (
                    <div
                      key={expense.id}
                      className={`relative flex items-center justify-between p-4 bg-white/2 hover:bg-white/4 border border-white/5 rounded-2xl transition-all ${
                        isSettleUp ? 'opacity-85 border-dashed border-white/10' : ''
                      }`}
                    >
                      <div className="flex items-center gap-4 truncate">
                        <div
                          className={`p-3 rounded-xl shrink-0 ${
                            isSettleUp
                              ? 'bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20'
                              : 'bg-white/4 text-gray-400 border border-white/5'
                          }`}
                        >
                          <Receipt className="h-5 w-5" />
                        </div>
                        <div className="truncate text-left space-y-0.5">
                          <p className={`text-sm font-semibold truncate max-w-[200px] sm:max-w-[320px] ${isSettleUp ? 'text-gray-300 italic' : 'text-white'}`}>
                            {expense.title}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            Paid by <span className="font-semibold text-gray-300">{payerName}</span> •{' '}
                            {new Date(expense.created_at).toLocaleDateString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {hasFile && (
                          <span title="Attachment available">
                            <Paperclip className="h-3.5 w-3.5 text-brand-cyan shrink-0" />
                          </span>
                        )}
                        <div className="text-right pr-1">
                          <p className="text-sm font-extrabold text-white">
                            ₹{expense.amount.toFixed(2)}
                          </p>
                          <span className="text-[9px] uppercase tracking-wider text-gray-500">
                            {expense.split_method}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => router.push(`/expenses/${expense.id}`)}
                            className="p-1.5 hover:bg-white/10 text-gray-400 hover:text-white rounded-lg transition-colors"
                            title="View Details"
                          >
                            <ChevronRight className="h-4.5 w-4.5" />
                          </button>
                          {(expense.paid_by === currentUserId || expense.created_by === currentUserId) && (
                            <button
                              onClick={() => handleDeleteExpense(expense.id)}
                              className="p-1.5 hover:bg-brand-rose/10 text-gray-500 hover:text-brand-rose rounded-lg transition-colors"
                              title="Delete Expense"
                            >
                              <Trash2 className="h-4.5 w-4.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sidebar with Transfers & Member Codes */}
          <div className="space-y-6">
            {/* Suggested Settlements */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-white px-1">
                Suggested Settle-ups
              </h2>

              <GlassCard className="border-white/5 bg-[#0a081a]/55 p-5 space-y-4">
                {settlementsList.length === 0 ? (
                  <div className="text-center py-4 text-xs text-gray-500 italic">
                    🎉 Everyone in this pool is settled!
                  </div>
                ) : (
                  <div className="space-y-3">
                    {settlementsList.map((transfer, idx) => {
                      const fromUser = members.find((m) => m.id === transfer.from);
                      const toUser = members.find((m) => m.id === transfer.to);
                      const isActorDebtor = transfer.from === currentUserId;

                      return (
                        <div
                          key={idx}
                          className="flex flex-col p-3 bg-white/2 hover:bg-white/4 border border-white/5 rounded-2xl gap-3 text-left"
                        >
                          <div className="text-xs text-gray-300">
                            <span className="font-bold text-white">
                              {fromUser?.full_name || 'Someone'}
                            </span>{' '}
                            owes{' '}
                            <span className="font-bold text-white">
                              {toUser?.full_name || 'Someone'}
                            </span>
                            <p className="text-base font-extrabold text-brand-purple mt-1">
                              ₹{transfer.amount.toFixed(2)}
                            </p>
                          </div>

                          <Button
                            variant={isActorDebtor ? 'primary' : 'secondary'}
                            size="sm"
                            className="w-full text-xs font-semibold py-1.5"
                            onClick={() => handleSettleUp(transfer)}
                          >
                            <Check className="h-3.5 w-3.5 mr-1" />
                            Mark as Paid
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassCard>
            </div>

            {/* Member List */}
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-white px-1">
                Members
              </h2>
              <GlassCard className="border-white/5 bg-white/2 p-5 space-y-3.5">
                {members.map((member) => {
                  const bal = balancesMap[member.id] || 0;
                  return (
                    <div key={member.id} className="flex items-center justify-between gap-3 text-left">
                      <div className="flex items-center gap-2.5 truncate">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 border border-white/5 text-white text-xs font-semibold">
                          {member.avatar_url ? (
                            <span>{member.avatar_url}</span>
                          ) : (
                            <span>{member.full_name?.charAt(0) || 'U'}</span>
                          )}
                        </div>
                        <div className="truncate">
                          <p className="text-sm font-semibold text-white truncate max-w-[100px]">
                            {member.full_name || 'User'}
                          </p>
                          <p className="text-[9px] uppercase tracking-wider text-gray-500 mt-0.5">
                            Code: {member.member_code}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 ${
                          bal > 0
                            ? 'text-brand-emerald'
                            : bal < 0
                            ? 'text-brand-rose'
                            : 'text-gray-500'
                        }`}
                      >
                        {bal > 0
                          ? `+₹${bal.toFixed(2)}`
                          : bal < 0
                          ? `-₹${Math.abs(bal).toFixed(2)}`
                          : 'Settled'}
                      </span>
                    </div>
                  );
                })}
              </GlassCard>
            </div>
          </div>
        </div>
      </main>

      {/* =================================-------------------------
          MODALS
      ============================================================= */}

      {/* Add Member Modal */}
      {isMemberModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <GlassCard className="w-full max-w-md bg-[#0a081a]/95 border-white/10 relative p-6 neon-glow-purple">
            <button
              onClick={() => setIsMemberModalOpen(false)}
              className="absolute top-4 right-4 p-1 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <form onSubmit={handleAddMember} className="space-y-6">
              <div className="text-center space-y-1">
                <UserPlus className="h-8 w-8 text-brand-purple mx-auto mb-2" />
                <h3 className="text-lg font-bold text-white">Add Member to Pool</h3>
                <p className="text-xs text-gray-400">
                  Input their 6-digit public code to add them instantly.
                </p>
              </div>

              <Input
                label="Public Member Code"
                type="text"
                placeholder="e.g. A8K4Q2"
                value={memberCodeInput}
                onChange={(e) => setMemberCodeInput(e.target.value)}
                className="uppercase tracking-widest text-center text-lg font-black"
                required
              />

              <Button
                type="submit"
                variant="primary"
                className="w-full py-3 font-semibold"
                loading={addingMember}
              >
                Add to Group
              </Button>
            </form>
          </GlassCard>
        </div>
      )}

      {/* Add Expense Modal */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="my-8 w-full max-w-lg">
            <GlassCard className="w-full bg-[#0a081a]/95 border-white/10 relative p-6 neon-glow-indigo overflow-hidden">
              <button
                onClick={() => setIsExpenseModalOpen(false)}
                className="absolute top-4 right-4 p-1 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>

              <form onSubmit={handleAddExpense} className="space-y-5">
                <div className="text-center space-y-1">
                  <Receipt className="h-7 w-7 text-brand-indigo mx-auto mb-1" />
                  <h3 className="text-lg font-bold text-white">Add Expense Split</h3>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Description"
                    type="text"
                    placeholder="e.g. Dinner, Uber, Cab"
                    value={expenseTitle}
                    onChange={(e) => setExpenseTitle(e.target.value)}
                    required
                  />

                  <Input
                    label="Amount (₹)"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Select
                    label="Paid By"
                    value={expensePayer}
                    onChange={(e) => setExpensePayer(e.target.value)}
                    options={members.map((m) => ({ value: m.id, label: m.full_name || 'User' }))}
                  />

                  <Select
                    label="Split Method"
                    value={splitMethod}
                    onChange={(e) =>
                      setSplitMethod(e.target.value as 'equal' | 'exact' | 'percentage' | 'shares')
                    }
                    options={[
                      { value: 'equal', label: 'Split Equally' },
                      { value: 'exact', label: 'Exact Amounts' },
                      { value: 'percentage', label: 'Percentages' },
                      { value: 'shares', label: 'Share Ratios' },
                    ]}
                  />
                </div>

                {/* Dynamic input panel depending on Split Method */}
                {splitMethod !== 'equal' && (
                  <div className="p-4 rounded-xl bg-white/2 border border-white/5 space-y-3">
                    <p className="text-xs font-semibold text-gray-300 uppercase tracking-wider pl-1">
                      Specify splits for {splitMethod} method:
                    </p>
                    <div className="space-y-2">
                      {members.map((m) => (
                        <div key={m.id} className="flex items-center justify-between gap-4">
                          <span className="text-xs text-gray-200 truncate font-medium">
                            {m.full_name || 'User'}
                          </span>
                          <div className="w-32 flex items-center gap-1.5">
                            <input
                              type="number"
                              step="any"
                              placeholder={splitMethod === 'shares' ? '1' : '0'}
                              value={customSplits[m.id] || ''}
                              onChange={(e) =>
                                setCustomSplits({
                                  ...customSplits,
                                  [m.id]: e.target.value,
                                })
                              }
                              className="glass-input px-3 py-1.5 text-xs text-right w-full"
                              required
                            />
                            <span className="text-[10px] text-gray-400 shrink-0 select-none">
                              {splitMethod === 'exact'
                                ? '₹'
                                : splitMethod === 'percentage'
                                ? '%'
                                : 'sh'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Input
                  label="Optional Notes"
                  type="text"
                  placeholder="Additional notes..."
                  value={expenseNote}
                  onChange={(e) => setExpenseNote(e.target.value)}
                />

                <DocumentUpload onChange={setExpenseFile} selectedFile={expenseFile} />

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full py-3 mt-2 font-semibold"
                  loading={savingExpense}
                >
                  Save Split
                </Button>
              </form>
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  );
}
