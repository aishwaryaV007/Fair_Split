'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function Login() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!email || !password) {
      setError('Please fill in all fields.');
      setLoading(false);
      return;
    }

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
      } else {
        router.push('/dashboard');
        router.refresh();
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12 sm:px-6 lg:px-8 bg-radial from-[#0c0926] to-[#030014]">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="bg-gradient-to-r from-brand-indigo via-brand-purple to-brand-cyan bg-clip-text text-4xl font-extrabold tracking-tight text-transparent">
            FairSplit
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Sign in to manage and split your group expenses
          </p>
        </div>

        <GlassCard className="neon-glow-indigo border-white/5 bg-[#0a081a]/80">
          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-brand-rose/10 border border-brand-rose/20 text-brand-rose text-xs font-semibold text-center animate-pulse">
                {error}
              </div>
            )}

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full py-3 mt-2 font-semibold"
              loading={loading}
            >
              Log In
            </Button>
          </form>

          <div className="mt-6 text-center text-xs">
            <span className="text-gray-400">Don't have an account yet? </span>
            <Link
              href="/signup"
              className="text-brand-cyan hover:text-brand-indigo font-semibold transition-colors"
            >
              Sign Up
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
