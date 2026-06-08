-- =========================================================================
-- FAIRSPLIT DATABASE MIGRATION - SCHEMA & SECURITY POLICIES
-- =========================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -------------------------------------------------------------------------
-- 1. Tables Creation
-- -------------------------------------------------------------------------

-- PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  member_code TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- GROUPS
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- GROUP MEMBERS
CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

-- EXPENSES
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency TEXT DEFAULT 'INR' NOT NULL,
  paid_by UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note TEXT,
  split_method TEXT NOT NULL CHECK (split_method IN ('equal', 'exact', 'percentage', 'shares')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- EXPENSE SPLITS
CREATE TABLE IF NOT EXISTS public.expense_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID REFERENCES public.expenses(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  share_amount NUMERIC(12,2) NOT NULL CHECK (share_amount >= 0),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ATTACHMENTS
CREATE TABLE IF NOT EXISTS public.attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID REFERENCES public.expenses(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL,
  path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  file_size BIGINT,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 2. Security Definer Helper Functions (To Avoid RLS Recursion)
-- -------------------------------------------------------------------------

-- Checks if a user is a member of a group
CREATE OR REPLACE FUNCTION public.is_group_member(group_uuid UUID, user_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = group_uuid AND user_id = user_uuid
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Safe parser to get expense_id (UUID) from storage object path (which starts with expense_id/)
CREATE OR REPLACE FUNCTION public.get_expense_id_from_path(name TEXT)
RETURNS UUID AS $$
BEGIN
  RETURN (split_part(name, '/', 1))::UUID;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -------------------------------------------------------------------------
-- 3. Row Level Security (RLS) Enablement
-- -------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;

-- -------------------------------------------------------------------------
-- 4. RLS Policies
-- -------------------------------------------------------------------------

-- PROFILES
CREATE POLICY "Profiles are readable by authenticated users"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- GROUPS
CREATE POLICY "Members can view their groups"
  ON public.groups FOR SELECT
  TO authenticated
  USING (public.is_group_member(id, auth.uid()) OR created_by = auth.uid());

CREATE POLICY "Authenticated users can create groups"
  ON public.groups FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creators can update groups"
  ON public.groups FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid());

CREATE POLICY "Creators can delete groups"
  ON public.groups FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

-- GROUP MEMBERS
CREATE POLICY "Group members can view membership"
  ON public.group_members FOR SELECT
  TO authenticated
  USING (public.is_group_member(group_id, auth.uid()));

CREATE POLICY "Users can add themselves to a group or members can add users"
  ON public.group_members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.is_group_member(group_id, auth.uid()));

CREATE POLICY "Group creators or users themselves can remove members"
  ON public.group_members FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_id AND g.created_by = auth.uid()
    )
  );

-- EXPENSES
CREATE POLICY "Group members can view expenses"
  ON public.expenses FOR SELECT
  TO authenticated
  USING (public.is_group_member(group_id, auth.uid()));

CREATE POLICY "Group members can create expenses"
  ON public.expenses FOR INSERT
  TO authenticated
  WITH CHECK (public.is_group_member(group_id, auth.uid()) AND auth.uid() = created_by);

CREATE POLICY "Creators or payers can update expenses"
  ON public.expenses FOR UPDATE
  TO authenticated
  USING (paid_by = auth.uid() OR created_by = auth.uid());

CREATE POLICY "Creators or payers can delete expenses"
  ON public.expenses FOR DELETE
  TO authenticated
  USING (paid_by = auth.uid() OR created_by = auth.uid());

-- EXPENSE SPLITS
CREATE POLICY "Group members can view splits"
  ON public.expense_splits FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND public.is_group_member(e.group_id, auth.uid())
    )
  );

CREATE POLICY "Expense payers or creators can manage splits"
  ON public.expense_splits FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND (e.paid_by = auth.uid() OR e.created_by = auth.uid())
    )
  );

-- ATTACHMENTS
CREATE POLICY "Group members can view attachments"
  ON public.attachments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND public.is_group_member(e.group_id, auth.uid())
    )
  );

CREATE POLICY "Expense payers or creators can manage attachments"
  ON public.attachments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND (e.paid_by = auth.uid() OR e.created_by = auth.uid())
    )
  );

-- -------------------------------------------------------------------------
-- 5. Member Code Generator & Auth Trigger
-- -------------------------------------------------------------------------

-- Function to generate a random 6-character uppercase alphanumeric code
CREATE OR REPLACE FUNCTION public.generate_member_code()
RETURNS TEXT AS $$
DECLARE
  chars TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  code TEXT := '';
  i INTEGER;
  collision BOOLEAN := true;
BEGIN
  WHILE collision LOOP
    code := '';
    FOR i IN 1..6 LOOP
      code := code || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    
    SELECT EXISTS(SELECT 1 FROM public.profiles WHERE member_code = code) INTO collision;
  END LOOP;
  RETURN code;
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

-- Trigger function that creates a profile on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  generated_code TEXT;
BEGIN
  generated_code := public.generate_member_code();
  
  INSERT INTO public.profiles (id, member_code, full_name, avatar_url)
  VALUES (
    NEW.id,
    generated_code,
    coalesce(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger execution
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -------------------------------------------------------------------------
-- 6. Storage Bucket & Policies Setup
-- -------------------------------------------------------------------------

-- Ensure bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('expense-docs', 'expense-docs', false)
ON CONFLICT (id) DO NOTHING;

-- Enable storage objects RLS
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Storage Policies
CREATE POLICY "Allow authenticated users to upload files to expense-docs"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'expense-docs');

CREATE POLICY "Allow group members to view file attachments"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'expense-docs' AND
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = public.get_expense_id_from_path(name)
      AND public.is_group_member(e.group_id, auth.uid())
    )
  );

CREATE POLICY "Allow expense creators to delete attachments"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'expense-docs' AND
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = public.get_expense_id_from_path(name)
      AND (e.paid_by = auth.uid() OR e.created_by = auth.uid())
    )
  );
