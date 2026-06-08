'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { LogOut, User, Users, Settings, Copy, Check, LayoutDashboard, Menu, X } from 'lucide-react';
import Link from 'next/link';

interface Profile {
  member_code: string;
  full_name: string | null;
  avatar_url: string | null;
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [copied, setCopied] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('member_code, full_name, avatar_url')
          .eq('id', user.id)
          .single();

        if (data) {
          setProfile(data);
        }
      }
    }
    loadProfile();
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.refresh();
    router.push('/login');
  };

  const copyMemberCode = async () => {
    if (!profile?.member_code) return;
    try {
      await navigator.clipboard.writeText(profile.member_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy member code', err);
    }
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Groups', path: '/groups', icon: Users },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-white/5 bg-[#030014]/65 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <div className="flex items-center">
            <Link
              href="/dashboard"
              className="bg-gradient-to-r from-brand-indigo via-brand-purple to-brand-cyan bg-clip-text text-xl font-extrabold tracking-tight text-transparent"
            >
              FairSplit
            </Link>
            
            {/* Desktop Navigation */}
            <div className="hidden md:ml-8 md:flex md:space-x-2">
              {navItems.map((item) => {
                const isActive = pathname === item.path || pathname.startsWith(item.path + '/');
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-white/5 text-white border border-white/8 shadow-[0_0_12px_rgba(139,92,246,0.1)]'
                        : 'text-gray-400 hover:text-white hover:bg-white/2'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* User Controls & Member Code */}
          <div className="hidden md:flex md:items-center md:gap-4">
            {profile && (
              <div className="flex items-center gap-3">
                {/* Member Code Badge */}
                <button
                  onClick={copyMemberCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-purple/10 border border-brand-purple/20 text-xs font-semibold text-brand-purple hover:bg-brand-purple/15 active:scale-95 transition-all"
                  title="Click to copy your member code"
                >
                  <span className="text-gray-400 font-normal">Code:</span>
                  <span className="tracking-wide uppercase">{profile.member_code}</span>
                  {copied ? (
                    <Check className="h-3 w-3 text-brand-emerald" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>

                {/* Profile Display */}
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-brand-indigo to-brand-purple border border-white/10 text-white font-semibold text-xs uppercase shadow-[0_0_8px_rgba(99,102,241,0.3)]">
                    {profile.avatar_url ? (
                      <span className="text-sm leading-none">{profile.avatar_url}</span>
                    ) : (
                      <span className="leading-none">{profile.full_name?.charAt(0) || 'U'}</span>
                    )}
                  </div>
                  <span className="text-sm font-medium text-gray-200">
                    {profile.full_name || 'User'}
                  </span>
                </div>
              </div>
            )}

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="p-2 text-gray-400 hover:text-brand-rose hover:bg-white/5 rounded-xl transition-all active:scale-95"
              title="Logout"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-gray-400 hover:text-white rounded-xl hover:bg-white/5 transition-all"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/5 bg-[#0a081e]/95 px-4 py-4 space-y-3">
          <div className="space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.path || pathname.startsWith(item.path + '/');
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-base font-medium transition-all ${
                    isActive
                      ? 'bg-brand-purple/10 text-white border border-brand-purple/20'
                      : 'text-gray-400 hover:text-white hover:bg-white/2'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.name}
                </Link>
              );
            })}
          </div>

          {profile && (
            <div className="border-t border-white/5 pt-4 space-y-4">
              <div className="flex items-center justify-between px-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-brand-indigo to-brand-purple border border-white/10 text-white font-semibold text-sm uppercase">
                    {profile.avatar_url ? (
                      <span className="text-base leading-none">{profile.avatar_url}</span>
                    ) : (
                      <span className="leading-none">{profile.full_name?.charAt(0) || 'U'}</span>
                    )}
                  </div>
                  <span className="text-sm font-medium text-gray-200">
                    {profile.full_name || 'User'}
                  </span>
                </div>

                <button
                  onClick={copyMemberCode}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-purple/10 border border-brand-purple/20 text-xs font-semibold text-brand-purple"
                >
                  <span className="text-gray-400 font-normal">Code:</span>
                  <span className="tracking-wide uppercase">{profile.member_code}</span>
                  {copied ? (
                    <Check className="h-3 w-3 text-brand-emerald" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>

              <div className="px-4">
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 px-4 py-3 bg-brand-rose/10 border border-brand-rose/25 text-brand-rose hover:bg-brand-rose/15 rounded-xl text-sm font-semibold transition-all"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
