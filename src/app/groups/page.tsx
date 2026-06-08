'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/utils/supabase/client';
import Navbar from '@/components/Navbar';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Users, Plus, CheckCircle, Search, LogIn, ChevronRight, Hash } from 'lucide-react';

interface Group {
  id: string;
  name: string;
  created_at: string;
  memberCount?: number;
}

interface Profile {
  id: string;
  full_name: string | null;
  member_code: string;
  avatar_url: string | null;
}

export default function Groups() {
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'join'>('list');
  const [myGroups, setMyGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  // Create group state
  const [newGroupName, setNewGroupName] = useState('');
  const [creating, setCreating] = useState(false);

  // Join group state
  const [searchCode, setSearchCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<Profile | null>(null);
  const [searchedGroups, setSearchedGroups] = useState<Group[]>([]);
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      // Fetch groups where user is a member
      const { data: memberships } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id);

      const groupIds = memberships?.map((m) => m.group_id) || [];

      if (groupIds.length === 0) {
        setMyGroups([]);
        setLoading(false);
        return;
      }

      // Fetch group details
      const { data: groupsData } = await supabase
        .from('groups')
        .select('*')
        .in('id', groupIds)
        .order('created_at', { ascending: false });

      // Fetch member counts for these groups
      const { data: counts } = await supabase
        .from('group_members')
        .select('group_id')
        .in('group_id', groupIds);

      const groupsWithCounts = (groupsData || []).map((group) => {
        const count = counts?.filter((c) => c.group_id === group.id).length || 0;
        return {
          ...group,
          memberCount: count,
        };
      });

      setMyGroups(groupsWithCounts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [supabase]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setCreating(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      // 1. Create group row
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .insert({
          name: newGroupName.trim(),
          created_by: user.id,
        })
        .select()
        .single();

      if (groupError) throw groupError;

      // 2. Add creator to members as admin
      const { error: memberError } = await supabase.from('group_members').insert({
        group_id: group.id,
        user_id: user.id,
        role: 'admin',
      });

      if (memberError) throw memberError;

      setNewGroupName('');
      setActiveTab('list');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to create group');
    } finally {
      setCreating(false);
    }
  };

  const handleSearchCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode.trim()) return;
    setSearching(true);
    setSearchResult(null);
    setSearchedGroups([]);

    try {
      const code = searchCode.trim().toUpperCase();

      // Look up profile by code
      const { data: targetProfile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('member_code', code)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!targetProfile) {
        alert('No member found with that code.');
        setSearching(false);
        return;
      }

      // Check if profile belongs to current user
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && targetProfile.id === user.id) {
        alert("That's your own member code! Go to 'Create Group' to make a new one.");
        setSearching(false);
        return;
      }

      setSearchResult(targetProfile);

      // Fetch groups of target user
      const { data: memberships } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', targetProfile.id);

      const targetGroupIds = memberships?.map((m) => m.group_id) || [];

      if (targetGroupIds.length > 0) {
        const { data: groupsData } = await supabase
          .from('groups')
          .select('*')
          .in('id', targetGroupIds);

        // Filter out groups the current user is already in
        const currentGroupIds = myGroups.map((g) => g.id);
        const joinableGroups = (groupsData || []).filter((g) => !currentGroupIds.includes(g.id));

        setSearchedGroups(joinableGroups);
      }
    } catch (err: any) {
      alert(err.message || 'An error occurred during search.');
    } finally {
      setSearching(false);
    }
  };

  const handleJoinGroup = async (groupId: string) => {
    setJoiningGroupId(groupId);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { error } = await supabase.from('group_members').insert({
        group_id: groupId,
        user_id: user.id,
        role: 'member',
      });

      if (error) throw error;

      alert('Successfully joined the group!');
      setSearchedGroups((prev) => prev.filter((g) => g.id !== groupId));
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to join group.');
    } finally {
      setJoiningGroupId(null);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />

      <main className="flex-1 mx-auto max-w-4xl w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Navigation tabs */}
        <div className="flex justify-between items-center border-b border-white/5 pb-2">
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-brand-indigo" />
            Groups Pool
          </h1>

          <div className="flex gap-1 bg-white/2 p-1.5 rounded-xl border border-white/5">
            <button
              onClick={() => setActiveTab('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'list'
                  ? 'bg-brand-indigo text-white shadow-md shadow-brand-indigo/10'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              My Groups
            </button>
            <button
              onClick={() => setActiveTab('create')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'create'
                  ? 'bg-brand-indigo text-white shadow-md shadow-brand-indigo/10'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Create Group
            </button>
            <button
              onClick={() => setActiveTab('join')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'join'
                  ? 'bg-brand-indigo text-white shadow-md shadow-brand-indigo/10'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Join Group
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'list' && (
          <div className="space-y-4">
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-purple" />
              </div>
            ) : myGroups.length === 0 ? (
              <GlassCard className="border-white/5 bg-white/2 p-12 text-center flex flex-col items-center gap-4">
                <div className="p-3 bg-white/5 border border-white/5 rounded-full text-gray-400">
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">No Groups Joined Yet</h3>
                  <p className="text-xs text-gray-500 mt-1 max-w-sm">
                    You can either create a new group or ask a friend for their public member code to join theirs.
                  </p>
                </div>
                <div className="flex gap-3 mt-2">
                  <Button variant="primary" size="sm" onClick={() => setActiveTab('create')}>
                    Create a Group
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setActiveTab('join')}>
                    Join via Member Code
                  </Button>
                </div>
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myGroups.map((group) => (
                  <Link href={`/groups/${group.id}`} key={group.id}>
                    <GlassCard className="border-white/5 bg-white/2 hover:bg-white/4 p-5 flex justify-between items-center cursor-pointer glass-panel-hover group-card">
                      <div className="truncate">
                        <h3 className="font-bold text-white text-base truncate max-w-[240px]">
                          {group.name}
                        </h3>
                        <div className="flex items-center gap-1 text-[11px] text-gray-400 mt-1">
                          <Users className="h-3 w-3 shrink-0 text-brand-purple" />
                          <span>
                            {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 text-gray-500 group-hover:text-white transition-colors shrink-0" />
                    </GlassCard>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'create' && (
          <GlassCard className="max-w-md mx-auto border-white/5 bg-[#0a081a]/80 neon-glow-indigo">
            <form onSubmit={handleCreateGroup} className="space-y-6">
              <div className="text-center space-y-1">
                <Plus className="h-8 w-8 text-brand-indigo mx-auto mb-2" />
                <h2 className="text-lg font-bold text-white">Create a New Group</h2>
                <p className="text-xs text-gray-400">
                  Splitting bills will be automated among members of this group.
                </p>
              </div>

              <Input
                label="Group Name"
                type="text"
                placeholder="e.g. Flatmates, Goa Trip, Dinner Splits"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                required
              />

              <Button
                type="submit"
                variant="primary"
                className="w-full py-3 font-semibold"
                loading={creating}
              >
                Create Group
              </Button>
            </form>
          </GlassCard>
        )}

        {activeTab === 'join' && (
          <div className="space-y-6 max-w-lg mx-auto">
            <GlassCard className="border-white/5 bg-[#0a081a]/80 neon-glow-purple">
              <form onSubmit={handleSearchCode} className="space-y-5">
                <div className="text-center space-y-1">
                  <Hash className="h-8 w-8 text-brand-purple mx-auto mb-2" />
                  <h2 className="text-lg font-bold text-white">Join by Member Code</h2>
                  <p className="text-xs text-gray-400">
                    Search for a friend's code to browse and join their groups.
                  </p>
                </div>

                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Input
                      label="Friend's Member Code"
                      type="text"
                      placeholder="e.g. A8K4Q2"
                      value={searchCode}
                      onChange={(e) => setSearchCode(e.target.value)}
                      className="uppercase tracking-wider"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    className="h-[46px] px-4.5"
                    loading={searching}
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </GlassCard>

            {searchResult && (
              <GlassCard className="border-white/5 bg-white/2 space-y-4">
                <div className="flex items-center gap-3 border-b border-white/5 pb-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-brand-indigo to-brand-purple text-white font-semibold text-sm">
                    {searchResult.avatar_url ? (
                      <span>{searchResult.avatar_url}</span>
                    ) : (
                      <span>{searchResult.full_name?.charAt(0) || 'U'}</span>
                    )}
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-bold text-white">
                      {searchResult.full_name || 'User'}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      Code: <span className="font-semibold text-brand-purple uppercase">{searchResult.member_code}</span>
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Joinable Groups
                  </p>

                  {searchedGroups.length === 0 ? (
                    <p className="text-xs text-gray-500 italic p-2 bg-white/1 rounded-xl text-center">
                      No joinable groups found for this member, or you have already joined all of their groups.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {searchedGroups.map((group) => (
                        <div
                          key={group.id}
                          className="flex items-center justify-between p-3.5 bg-white/2 border border-white/5 rounded-2xl"
                        >
                          <div className="truncate text-left">
                            <p className="text-sm font-semibold text-white truncate max-w-[200px]">
                              {group.name}
                            </p>
                            <p className="text-[10px] text-gray-400 mt-0.5">
                              Created on {new Date(group.created_at).toLocaleDateString()}
                            </p>
                          </div>

                          <Button
                            variant="secondary"
                            size="sm"
                            className="flex items-center gap-1 text-xs shrink-0"
                            onClick={() => handleJoinGroup(group.id)}
                            loading={joiningGroupId === group.id}
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            Join
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </GlassCard>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
