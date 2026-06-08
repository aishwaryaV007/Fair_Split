'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function Signup() {
  const router = useRouter();
  const supabase = createClient();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!email || !password || !fullName) {
      setError('Please fill in all fields.');
      setLoading(false);
      return;
    }

    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
      } else {
        setSuccess(true);
        // Wait a brief moment and redirect to dashboard
        setTimeout(() => {
          router.push('/dashboard');
          router.refresh();
        }, 1500);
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
            Create an account and start splitting expenses
          </p>
        </div>

        <GlassCard className="neon-glow-indigo border-white/5 bg-[#0a081a]/80">
          <form onSubmit={handleSignup} className="space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-brand-rose/10 border border-brand-rose/20 text-brand-rose text-xs font-semibold text-center animate-pulse">
                {error}
              </div>
            )}

            {success && (
              <div className="p-3.5 rounded-xl bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald text-xs font-semibold text-center">
                Signup successful! Redirecting...
              </div>
            )}

            <Input
              label="Full Name"
              type="text"
              placeholder="Aishwary"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={loading || success}
              required
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || success}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading || success}
              required
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full py-3 mt-2 font-semibold"
              loading={loading}
              disabled={success}
            >
              Sign Up
            </Button>
          </form>

          <div className="mt-6 text-center text-xs">
            <span className="text-gray-400">Already have an account? </span>
            <Link
              href="/login"
              className="text-brand-cyan hover:text-brand-indigo font-semibold transition-colors"
            >
              Log In
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
