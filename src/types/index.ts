export * from './database';

export interface ClientWithEmployee extends Client {
  employee_name?: string;
}

export interface CalendarEventWithClient extends CalendarEvent {
  client?: Client;
}

export interface EmployeeStats {
  employee_id: string;
  employee_name: string;
  total_clients: number;
  new_clients: number;
  booking_clients: number;
  in_progress_clients: number;
  sellers_clients: number;
  completed_clients: number;
  cancelled_clients: number;
  conversion_rate: number;
}

export interface DashboardStats {
  total_clients: number;
  status_breakdown: Record<ClientStatus, number>;
  employee_stats: EmployeeStats[];
}

import type { Client, CalendarEvent, ClientStatus } from './database';
