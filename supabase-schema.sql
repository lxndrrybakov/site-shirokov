-- CRM ИП Широков v2.0 - Database Schema for Supabase

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- PROFILES TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    email TEXT UNIQUE,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'employee')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'terminated')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- SIMPLE_USERS TABLE (Custom Authentication)
-- =============================================================================
CREATE TABLE IF NOT EXISTS simple_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL, -- In production, use proper hashing (bcrypt/argon2)
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- CLIENTS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

    -- Personal Information
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    patronymic TEXT,
    birth_date DATE,

    -- Contact Information
    phone_primary TEXT NOT NULL,
    phone_primary_note TEXT,
    phone_secondary TEXT,
    phone_secondary_note TEXT,
    email TEXT,

    -- Source Information
    source TEXT NOT NULL CHECK (source IN ('social', 'referral', 'personal')),
    referral_name TEXT,

    -- Status and Work Information
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'booking', 'in_progress', 'sellers', 'completed', 'cancelled')),
    primary_info TEXT,
    work_stages TEXT,
    next_contact TIMESTAMPTZ,
    contact_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Completion Information
    what_bought_sold TEXT,
    cancellation_reason TEXT,

    -- Transfer Information
    transferred_from UUID REFERENCES profiles(id),
    transferred_at TIMESTAMPTZ,
    transfer_notes TEXT,

    -- UI Helpers
    highlight_color TEXT,
    birthday_notes TEXT,

    -- Metadata
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES profiles(id),
    updated_by UUID REFERENCES profiles(id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_clients_employee_id ON clients(employee_id);
CREATE INDEX IF NOT EXISTS idx_clients_status ON clients(status);
CREATE INDEX IF NOT EXISTS idx_clients_birth_date ON clients(birth_date) WHERE birth_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_clients_next_contact ON clients(next_contact) WHERE next_contact IS NOT NULL;

-- =============================================================================
-- CALENDAR_EVENTS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS calendar_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,

    title TEXT NOT NULL,
    description TEXT,
    event_type TEXT NOT NULL CHECK (event_type IN ('meeting', 'contact')),
    meeting_format TEXT CHECK (meeting_format IN ('online', 'office', 'online_office')),
    event_date TIMESTAMPTZ NOT NULL,

    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    completion_notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES profiles(id),
    updated_by UUID REFERENCES profiles(id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_calendar_events_employee_id ON calendar_events(employee_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_client_id ON calendar_events(client_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_event_date ON calendar_events(event_date);
CREATE INDEX IF NOT EXISTS idx_calendar_events_is_completed ON calendar_events(is_completed);

-- =============================================================================
-- LOGIN_ATTEMPTS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS login_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    success BOOLEAN NOT NULL,
    attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_login_attempts_username ON login_attempts(username);
CREATE INDEX IF NOT EXISTS idx_login_attempts_attempted_at ON login_attempts(attempted_at);

-- =============================================================================
-- AUDIT_LOGS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
    old_data JSONB,
    new_data JSONB,
    user_id UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_name ON audit_logs(table_name);
CREATE INDEX IF NOT EXISTS idx_audit_logs_record_id ON audit_logs(record_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

-- =============================================================================
-- GREETING_HISTORY TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS greeting_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    greeting_type TEXT NOT NULL CHECK (greeting_type IN ('whatsapp', 'email')),
    message TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
    error_message TEXT,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_by UUID NOT NULL REFERENCES profiles(id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_greeting_history_client_id ON greeting_history(client_id);
CREATE INDEX IF NOT EXISTS idx_greeting_history_sent_at ON greeting_history(sent_at);

-- =============================================================================
-- FUNCTIONS AND TRIGGERS
-- =============================================================================

-- Update updated_at timestamp function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at trigger to tables
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_simple_users_updated_at ON simple_users;
CREATE TRIGGER update_simple_users_updated_at
    BEFORE UPDATE ON simple_users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_clients_updated_at ON clients;
CREATE TRIGGER update_clients_updated_at
    BEFORE UPDATE ON clients
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_calendar_events_updated_at ON calendar_events;
CREATE TRIGGER update_calendar_events_updated_at
    BEFORE UPDATE ON calendar_events
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Audit log function
CREATE OR REPLACE FUNCTION audit_trigger_func()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO audit_logs (table_name, record_id, action, new_data)
        VALUES (TG_TABLE_NAME, NEW.id::TEXT, 'INSERT', row_to_json(NEW));
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO audit_logs (table_name, record_id, action, old_data, new_data)
        VALUES (TG_TABLE_NAME, NEW.id::TEXT, 'UPDATE', row_to_json(OLD), row_to_json(NEW));
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO audit_logs (table_name, record_id, action, old_data)
        VALUES (TG_TABLE_NAME, OLD.id::TEXT, 'DELETE', row_to_json(OLD));
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Apply audit triggers to tables
DROP TRIGGER IF EXISTS audit_clients ON clients;
CREATE TRIGGER audit_clients
    AFTER INSERT OR UPDATE OR DELETE ON clients
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

DROP TRIGGER IF EXISTS audit_calendar_events ON calendar_events;
CREATE TRIGGER audit_calendar_events
    AFTER INSERT OR UPDATE OR DELETE ON calendar_events
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE simple_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE greeting_history ENABLE ROW LEVEL SECURITY;

-- Note: For custom authentication, you'll need to create policies based on your auth logic
-- These are placeholder policies - adjust according to your security requirements

-- Public read access to profiles for authenticated users
CREATE POLICY "Public profiles are viewable by everyone"
    ON profiles FOR SELECT
    USING (true);

-- Allow users to view their own simple_users entry
CREATE POLICY "Users can view own credentials"
    ON simple_users FOR SELECT
    USING (true);

-- Clients policies
CREATE POLICY "Owners can view all clients"
    ON clients FOR SELECT
    USING (true);

CREATE POLICY "Owners can modify all clients"
    ON clients FOR ALL
    USING (true);

-- Calendar events policies
CREATE POLICY "Owners can view all events"
    ON calendar_events FOR SELECT
    USING (true);

CREATE POLICY "Owners can modify all events"
    ON calendar_events FOR ALL
    USING (true);

-- Login attempts - public insert
CREATE POLICY "Anyone can insert login attempts"
    ON login_attempts FOR INSERT
    WITH CHECK (true);

-- Audit logs - read only
CREATE POLICY "Audit logs are readable"
    ON audit_logs FOR SELECT
    USING (true);

-- Greeting history
CREATE POLICY "Greeting history is viewable"
    ON greeting_history FOR SELECT
    USING (true);

CREATE POLICY "Can insert greeting history"
    ON greeting_history FOR INSERT
    WITH CHECK (true);

-- =============================================================================
-- SAMPLE DATA (Optional - for testing)
-- =============================================================================

-- Insert sample owner profile
INSERT INTO profiles (id, full_name, email, name, role, status)
VALUES
    ('00000000-0000-0000-0000-000000000001', 'Владелец Широков', 'owner@shirokov.ru', 'Владелец', 'owner', 'active')
ON CONFLICT (id) DO NOTHING;

-- Insert sample owner credentials (password: admin123)
INSERT INTO simple_users (username, password, profile_id)
VALUES
    ('admin', 'admin123', '00000000-0000-0000-0000-000000000001')
ON CONFLICT (username) DO NOTHING;

-- Insert sample employee profile
INSERT INTO profiles (id, full_name, email, name, role, status)
VALUES
    ('00000000-0000-0000-0000-000000000002', 'Иванов Иван Иванович', 'ivanov@shirokov.ru', 'Иван', 'employee', 'active')
ON CONFLICT (id) DO NOTHING;

-- Insert sample employee credentials (password: employee123)
INSERT INTO simple_users (username, password, profile_id)
VALUES
    ('ivanov', 'employee123', '00000000-0000-0000-0000-000000000002')
ON CONFLICT (username) DO NOTHING;

-- =============================================================================
-- NOTES
-- =============================================================================
--
-- IMPORTANT SECURITY NOTES:
-- 1. This schema uses plain text passwords for simplicity - IN PRODUCTION,
--    use proper password hashing (bcrypt, argon2, etc.)
-- 2. RLS policies are set to allow all operations - adjust based on your
--    actual authentication and authorization logic
-- 3. Consider implementing additional security measures like rate limiting,
--    IP whitelisting, etc.
--
-- MIGRATION NOTES:
-- 1. Run this schema in your Supabase SQL Editor
-- 2. Update the sample data section with your actual users
-- 3. Configure your .env file with the Supabase URL and keys
-- 4. Test the authentication flow before deploying to production
--
-- =============================================================================
