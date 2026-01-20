export type UserRole = 'owner' | 'employee';
export type UserStatus = 'active' | 'suspended' | 'terminated';
export type ClientStatus = 'new' | 'booking' | 'in_progress' | 'sellers' | 'completed' | 'cancelled';
export type ClientSource = 'social' | 'referral' | 'personal';
export type EventType = 'meeting' | 'contact';
export type MeetingFormat = 'online' | 'office' | 'online_office';
export type GreetingStatus = 'sent' | 'failed';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

export interface SimpleUser {
  id: string;
  username: string;
  password: string;
  profile_id: string;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  patronymic?: string;
  birth_date?: string;
  phone_primary: string;
  phone_primary_note?: string;
  phone_secondary?: string;
  phone_secondary_note?: string;
  email?: string;
  source: ClientSource;
  referral_name?: string;
  status: ClientStatus;
  primary_info?: string;
  work_stages?: string;
  next_contact?: string;
  contact_date: string;
  what_bought_sold?: string;
  cancellation_reason?: string;
  transferred_from?: string;
  transferred_at?: string;
  transfer_notes?: string;
  highlight_color?: string;
  birthday_notes?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
  updated_by?: string;
}

export interface CalendarEvent {
  id: string;
  employee_id: string;
  client_id?: string;
  title: string;
  description?: string;
  event_type: EventType;
  meeting_format?: MeetingFormat;
  event_date: string;
  is_completed: boolean;
  completion_notes?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
  updated_by?: string;
}

export interface LoginAttempt {
  id: string;
  username: string;
  ip_address?: string;
  user_agent?: string;
  success: boolean;
  attempted_at: string;
}

export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_data?: Record<string, unknown>;
  new_data?: Record<string, unknown>;
  user_id?: string;
  created_at: string;
}

export interface GreetingHistory {
  id: string;
  client_id: string;
  greeting_type: 'whatsapp' | 'email';
  message: string;
  status: GreetingStatus;
  error_message?: string;
  sent_at: string;
  sent_by: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>;
      };
      simple_users: {
        Row: SimpleUser;
        Insert: Omit<SimpleUser, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<SimpleUser, 'id' | 'created_at' | 'updated_at'>>;
      };
      clients: {
        Row: Client;
        Insert: Omit<Client, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Client, 'id' | 'created_at' | 'updated_at'>>;
      };
      calendar_events: {
        Row: CalendarEvent;
        Insert: Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>>;
      };
      login_attempts: {
        Row: LoginAttempt;
        Insert: Omit<LoginAttempt, 'id' | 'attempted_at'>;
        Update: never;
      };
      audit_logs: {
        Row: AuditLog;
        Insert: Omit<AuditLog, 'id' | 'created_at'>;
        Update: never;
      };
      greeting_history: {
        Row: GreetingHistory;
        Insert: Omit<GreetingHistory, 'id' | 'sent_at'>;
        Update: never;
      };
    };
  };
}
