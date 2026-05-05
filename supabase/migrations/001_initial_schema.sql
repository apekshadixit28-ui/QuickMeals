-- ============================================================
-- Insta Meals — Initial Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. Profiles (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);

-- 2. Saved Reels
CREATE TABLE IF NOT EXISTS saved_reels (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES profiles(id) ON DELETE CASCADE,
  platform      TEXT CHECK (platform IN ('youtube', 'instagram')) NOT NULL,
  video_id      TEXT NOT NULL,
  url           TEXT NOT NULL,
  thumbnail_url TEXT,
  title         TEXT NOT NULL,
  channel_name  TEXT,
  meal_type     TEXT CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  cuisine       TEXT,
  ingredients   TEXT[],
  prep_time     TEXT,
  calories      INTEGER,
  servings      INTEGER,
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- 3. Meal Plans
CREATE TABLE IF NOT EXISTS meal_plans (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  week_start  DATE NOT NULL,
  plan_data   JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, week_start)
);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_saved_reels_user_id
  ON saved_reels(user_id);

CREATE INDEX IF NOT EXISTS idx_saved_reels_meal_type
  ON saved_reels(user_id, meal_type);

CREATE INDEX IF NOT EXISTS idx_meal_plans_user_id
  ON meal_plans(user_id);

-- ============================================================
-- Row Level Security
-- ============================================================
ALTER TABLE profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_reels ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_plans  ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only read/update their own
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Saved reels: users own their reels
CREATE POLICY "Users can view own reels"
  ON saved_reels FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own reels"
  ON saved_reels FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own reels"
  ON saved_reels FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own reels"
  ON saved_reels FOR DELETE USING (auth.uid() = user_id);

-- Meal plans: users own their plans
CREATE POLICY "Users can view own plans"
  ON meal_plans FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own plans"
  ON meal_plans FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own plans"
  ON meal_plans FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own plans"
  ON meal_plans FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- Auto-create profile when a user signs up
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
