'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import Navbar from '@/components/Navbar';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import {
  ArrowLeft,
  Calendar,
  Receipt,
  FileText,
  Download,
  AlertCircle,
  Clock,
  Trash2,
  Paperclip,
  CheckCircle,
} from 'lucide-react';

interface Expense {
  id: string;
  group_id: string;
  title: string;
  amount: number;
  currency: string;
  paid_by: string;
  created_by: string;
  note: string | null;
  split_method: string;
  created_at: string;
}

interface Split {
  id: string;
  user_id: string;
  share_amount: number;
}

interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  member_code: string;
}

interface Attachment {
  id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  path: string;
}

export default function ExpenseDetail() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const expenseId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [expense, setExpense] = useState<Expense | null>(null);
  const [groupName, setGroupName] = useState('');
  const [payerProfile, setPayerProfile] = useState<Profile | null>(null);
  const [splits, setSplits] = useState<Split[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const loadExpenseDetails = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }
      setCurrentUserId(user.id);

      // 1. Fetch expense details
      const { data: exp, error: expErr } = await supabase
        .from('expenses')
        .select('*')
        .eq('id', expenseId)
        .single();

      if (expErr || !exp) {
        router.push('/dashboard');
        return;
      }
      setExpense({
        ...exp,
        amount: Number(exp.amount),
      });

      // 2. Fetch group details
      const { data: grp } = await supabase
        .from('groups')
        .select('name')
        .eq('id', exp.group_id)
        .single();
      if (grp) setGroupName(grp.name);

      // 3. Fetch splits
      const { data: spl } = await supabase
        .from('expense_splits')
        .select('*')
        .eq('expense_id', expenseId);
      const expenseSplits = (spl || []).map((s) => ({
        ...s,
        share_amount: Number(s.share_amount),
      }));
      setSplits(expenseSplits);

      // 4. Fetch group members profiles
      const { data: membersRaw } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', exp.group_id);

      const userIds = membersRaw?.map((m) => m.user_id) || [];

      if (userIds.length > 0) {
        const { data: profilesList } = await supabase
          .from('profiles')
          .select('*')
          .in('id', userIds);

        const profMap: Record<string, Profile> = {};
        profilesList?.forEach((p) => {
          profMap[p.id] = p;
        });
        setProfiles(profMap);

        const payer = profMap[exp.paid_by] || null;
        setPayerProfile(payer);
      }

      // 5. Fetch attachment metadata if exists
      const { data: attach } = await supabase
        .from('attachments')
        .select('*')
        .eq('expense_id', expenseId)
        .maybeSingle();

      if (attach) {
        setAttachment(attach);

        // 6. Generate signed URL for download (expires in 1 hour)
        const { data: signedData, error: signedErr } = await supabase.storage
          .from('expense-docs')
          .createSignedUrl(attach.path, 3600); // 1 hour

        if (signedData) {
          setSignedUrl(signedData.signedUrl);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpenseDetails();
  }, [expenseId, supabase]);

  const handleDelete = async () => {
    if (!expense) return;
    const confirmed = window.confirm(
      'Are you sure you want to delete this expense split? This cannot be undone.'
    );
    if (!confirmed) return;

    setLoading(true);

    try {
      const { error } = await supabase.from('expenses').delete().eq('id', expense.id);

      if (error) throw error;

      router.push(`/groups/${expense.group_id}`);
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense split.');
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

  if (!expense) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#030014]">
        <p className="text-gray-400">Expense details not found.</p>
      </div>
    );
  }

  const isImage = attachment?.mime_type?.startsWith('image/');
  const formattedDate = new Date(expense.created_at).toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />

      <main className="flex-1 mx-auto max-w-3xl w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Back navigation */}
        <button
          onClick={() => router.push(`/groups/${expense.group_id}`)}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white font-medium transition-colors cursor-pointer text-left"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {groupName || 'group'}
        </button>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Main info panel */}
          <div className="md:col-span-2 space-y-6">
            <GlassCard className="border-white/5 bg-[#0a081a]/85 neon-glow-indigo p-6 space-y-6 text-left">
              {/* Header Details */}
              <div className="border-b border-white/5 pb-5 space-y-1">
                <span className="text-[10px] uppercase tracking-wider font-semibold bg-brand-purple/15 border border-brand-purple/25 text-brand-purple px-2 py-0.5 rounded-md">
                  {expense.split_method} split
                </span>
                <h1 className="text-xl font-bold text-white tracking-tight mt-2 sm:text-2xl">
                  {expense.title}
                </h1>
                <p className="text-3xl font-black text-white tracking-tight mt-3">
                  ₹{expense.amount.toFixed(2)}
                </p>
                <div className="flex flex-col gap-1.5 text-xs text-gray-400 mt-4">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-brand-indigo" />
                    {formattedDate}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-brand-indigo" />
                    Paid by{' '}
                    <span className="font-semibold text-gray-200">
                      {payerProfile?.full_name || 'Someone'}
                    </span>
                  </span>
                </div>
              </div>

              {/* Splits Breakdown */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Splits Breakdown
                </h3>

                <div className="space-y-3">
                  {splits.map((split) => {
                    const prof = profiles[split.user_id];
                    const isPayer = split.user_id === expense.paid_by;

                    return (
                      <div
                        key={split.id}
                        className="flex items-center justify-between p-3 bg-white/2 border border-white/5 rounded-2xl"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 border border-white/5 text-white text-[10px] font-semibold uppercase">
                            {prof?.avatar_url ? (
                              <span>{prof.avatar_url}</span>
                            ) : (
                              <span>{prof?.full_name?.charAt(0) || 'U'}</span>
                            )}
                          </div>
                          <div className="truncate">
                            <span className="text-xs font-semibold text-white">
                              {prof?.full_name || 'User'}
                            </span>
                            {isPayer && (
                              <span className="text-[9px] uppercase font-bold text-brand-cyan bg-brand-cyan/10 px-1.5 py-0.5 rounded border border-brand-cyan/20 ml-2">
                                Paid
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="text-xs font-extrabold text-white">
                          ₹{split.share_amount.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Notes */}
              {expense.note && (
                <div className="space-y-2 pt-2 border-t border-white/5">
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Notes
                  </h3>
                  <p className="text-xs text-gray-300 bg-white/2 p-3 border border-white/5 rounded-xl leading-relaxed">
                    {expense.note}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              {(expense.paid_by === currentUserId || expense.created_by === currentUserId) && (
                <div className="pt-2 border-t border-white/5">
                  <Button
                    variant="danger"
                    size="sm"
                    className="flex items-center justify-center gap-1.5 py-2 w-full font-semibold"
                    onClick={handleDelete}
                  >
                    <Trash2 className="h-4.5 w-4.5" />
                    Delete Split
                  </Button>
                </div>
              )}
            </GlassCard>
          </div>

          {/* Attachment preview / download sidebar */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-1">
              Receipt Attachment
            </h3>

            {!attachment ? (
              <GlassCard className="border-white/5 bg-white/2 p-8 text-center text-xs text-gray-500 flex flex-col items-center justify-center gap-2">
                <AlertCircle className="h-5 w-5 text-gray-600" />
                No receipt uploaded for this split.
              </GlassCard>
            ) : (
              <GlassCard className="border-white/5 bg-white/2 p-4 text-center space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="p-3 bg-white/5 border border-white/5 text-brand-cyan rounded-2xl w-fit mx-auto">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-white truncate max-w-[180px] mx-auto text-center">
                      {attachment.file_name}
                    </p>
                    <p className="text-[10px] text-gray-500 text-center mt-0.5">
                      {(attachment.file_size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                </div>

                {isImage && signedUrl && (
                  <div className="relative border border-white/8 rounded-xl overflow-hidden aspect-video bg-[#0c0926]/40">
                    <img
                      src={signedUrl}
                      alt={attachment.file_name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}

                {signedUrl && (
                  <a href={signedUrl} download={attachment.file_name} target="_blank" rel="noopener noreferrer">
                    <Button variant="secondary" size="sm" className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold py-2">
                      <Download className="h-4 w-4" />
                      Download file
                    </Button>
                  </a>
                )}
              </GlassCard>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
