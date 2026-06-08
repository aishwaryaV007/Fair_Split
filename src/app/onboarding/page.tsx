'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Copy, Check, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function Onboarding() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [avatar, setAvatar] = useState('🧑‍🚀');
  const [memberCode, setMemberCode] = useState('');
  const [copied, setCopied] = useState(false);

  const emojiList = ['🧑‍🚀', '🦄', '🐱', '🦊', '🐼', '🐨', '🐙', '👾', '🌈', '🍕', '🚗', '✈️'];

  useEffect(() => {
    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, avatar_url, member_code')
        .eq('id', user.id)
        .single();

      if (data) {
        setFullName(data.full_name || '');
        if (data.avatar_url) {
          setAvatar(data.avatar_url);
        }
        setMemberCode(data.member_code);
        
        // Trigger a nice onboarding confetti explosion!
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#6366f1', '#8b5cf6', '#06b6d4'],
        });
      }
      setLoading(false);
    }

    loadProfile();
  }, [supabase, router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName,
        avatar_url: avatar,
      })
      .eq('id', user.id);

    if (error) {
      alert(error.message);
    } else {
      router.push('/dashboard');
      router.refresh();
    }
    setSaving(false);
  };

  const copyMemberCode = async () => {
    if (!memberCode) return;
    try {
      await navigator.clipboard.writeText(memberCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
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
    <div className="flex min-h-screen items-center justify-center px-4 py-12 sm:px-6 lg:px-8 bg-radial from-[#0c0926] to-[#030014]">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex p-3 bg-brand-purple/10 rounded-full border border-brand-purple/20 text-brand-purple mb-4">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="bg-gradient-to-r from-brand-indigo via-brand-purple to-brand-cyan bg-clip-text text-3xl font-extrabold tracking-tight text-transparent">
            Welcome to FairSplit!
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Let's customize your profile and get you ready to split bills.
          </p>
        </div>

        <GlassCard className="neon-glow-purple border-white/5 bg-[#0a081a]/85">
          <div className="mb-6 p-4 rounded-2xl bg-white/3 border border-white/5 text-center">
            <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-2">
              Your Public Member Code
            </p>
            <div className="flex items-center justify-center gap-3">
              <span className="text-2xl font-black uppercase tracking-widest bg-gradient-to-r from-brand-cyan to-brand-purple bg-clip-text text-transparent">
                {memberCode}
              </span>
              <button
                type="button"
                onClick={copyMemberCode}
                className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-colors"
                title="Copy code"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-brand-emerald animate-bounce" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Share this code with friends so they can add you to their splitting groups.
            </p>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <Input
              label="Display Name"
              type="text"
              placeholder="e.g. Aishwary"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />

            <div>
              <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider pl-1 block mb-2">
                Choose an Avatar Emoji
              </label>
              <div className="grid grid-cols-6 gap-2.5">
                {emojiList.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setAvatar(emoji)}
                    className={`flex h-12 items-center justify-center rounded-xl text-2xl transition-all border ${
                      avatar === emoji
                        ? 'bg-brand-purple/20 border-brand-purple shadow-[0_0_12px_rgba(139,92,246,0.25)]'
                        : 'bg-white/2 border-white/5 hover:bg-white/5 hover:border-white/10'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full py-3.5 mt-2 font-semibold"
              loading={saving}
            >
              Get Started
            </Button>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}
