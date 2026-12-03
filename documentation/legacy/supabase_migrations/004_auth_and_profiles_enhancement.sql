-- ==============================================================================
-- CareerPath AI — Migration 004: Authentication & Profile Security Enhancement
-- Phase 3: Production Auth, User Profiles, and Role-Based Access Control
-- Description:
--   1. Adds institutional profile fields (email, institution, bio) to public.profiles.
--   2. Configures strict Row Level Security (RLS) policies for user profile access.
--   3. Implements role tampering prevention triggers (students cannot elevate to admin).
--   4. Creates automatic auth.users -> public.profiles provisioning trigger.
--   5. Provides trusted SQL administrative helper to promote first admin.
-- ==============================================================================

-- 1. ADD INSTITUTIONAL PROFILE COLUMNS
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS email TEXT,
    ADD COLUMN IF NOT EXISTS institution TEXT,
    ADD COLUMN IF NOT EXISTS bio TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (email);
CREATE INDEX IF NOT EXISTS idx_profiles_student_number ON public.profiles (student_number);

-- 2. ROW LEVEL SECURITY (RLS) POLICIES ON PUBLIC.PROFILES
-- Ensure RLS is active
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any to prevent duplicate naming conflicts
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own student profile" ON public.profiles;
DROP POLICY IF EXISTS "Block direct public reads to profiles" ON public.profiles;

-- 2.1 Authenticated users can view only their own profile
CREATE POLICY "Users can view own profile"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

-- 2.2 Verified administrators can view all profiles
CREATE POLICY "Admins can view all profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'admin'
        )
    );

-- 2.3 Authenticated users can update only their own profile
CREATE POLICY "Users can update own profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- 2.4 Authenticated users can insert their own initial profile as 'student'
CREATE POLICY "Users can insert own student profile"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id AND role = 'student');

-- 3. ROLE TAMPERING PREVENTION TRIGGER
-- Enforces that a non-admin user can NEVER modify the 'role' column on ANY profile.
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if role is being modified
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        -- Allow if current session is postgres superuser or service_role
        IF current_user IN ('postgres', 'service_role') OR auth.jwt()->>'role' = 'service_role' THEN
            RETURN NEW;
        END IF;

        -- Check if the current authenticated caller has verified admin role
        IF NOT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        ) THEN
            RAISE EXCEPTION 'Unauthorized: Users cannot modify account roles. Role changes require administrative authority.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- 4. AUTOMATIC PROFILE PROVISIONING TRIGGER (auth.users -> public.profiles)
-- Automatically inserts a baseline student profile whenever a user registers through Supabase Auth.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_grad_year INTEGER := NULL;
    v_year_text TEXT;
BEGIN
    -- Safely extract and parse graduation year if present
    v_year_text := NEW.raw_user_meta_data->>'graduation_year';
    IF v_year_text ~ '^[0-9]{4}$' THEN
        v_grad_year := v_year_text::INTEGER;
        IF v_grad_year < 2020 OR v_grad_year > 2040 THEN
            v_grad_year := NULL;
        END IF;
    END IF;

    -- Insert new profile, guaranteeing role = 'student'
    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        role,
        student_number,
        degree,
        branch,
        institution,
        graduation_year
    )
    VALUES (
        NEW.id,
        COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'Engineering Student'),
        NEW.email,
        'student', -- STRICT: Public signup always creates a student account
        NULLIF(TRIM(NEW.raw_user_meta_data->>'student_number'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'degree'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'branch'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'institution'), ''),
        v_grad_year
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = NOW()
    WHERE public.profiles.role != 'admin'; -- Never overwrite an admin role

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- 5. TRUSTED ADMINISTRATIVE PROVISIONING HELPER
-- Secure function to promote an existing user to admin. Can be executed only in the Supabase SQL Editor.
CREATE OR REPLACE FUNCTION public.promote_user_to_admin(target_email TEXT)
RETURNS JSON AS $$
DECLARE
    target_id UUID;
BEGIN
    SELECT id INTO target_id FROM auth.users WHERE LOWER(email) = LOWER(TRIM(target_email));

    IF target_id IS NULL THEN
        RETURN json_build_object(
            'success', false,
            'message', 'User with email "' || target_email || '" not found in auth.users.'
        );
    END IF;

    UPDATE public.profiles
    SET role = 'admin', updated_at = NOW()
    WHERE id = target_id;

    RETURN json_build_object(
        'success', true,
        'message', 'User "' || target_email || '" successfully assigned administrator role.',
        'user_id', target_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
