import { format, parseISO, isValid } from 'date-fns';
import { ru } from 'date-fns/locale';

const KRASNODAR_TIMEZONE = 'Europe/Moscow'; // UTC+3

export function toKrasnodarTime(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(d)) return new Date();

  // Convert to Krasnodar timezone
  const utcDate = new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }));
  const krasnodarDate = new Date(d.toLocaleString('en-US', { timeZone: KRASNODAR_TIMEZONE }));
  const offset = krasnodarDate.getTime() - utcDate.getTime();

  return new Date(d.getTime() + offset);
}

export function fromKrasnodarTime(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(d)) return new Date();

  // Convert from Krasnodar timezone to UTC
  const utcDate = new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }));
  const krasnodarDate = new Date(d.toLocaleString('en-US', { timeZone: KRASNODAR_TIMEZONE }));
  const offset = krasnodarDate.getTime() - utcDate.getTime();

  return new Date(d.getTime() - offset);
}

export function formatDate(date: Date | string, formatStr = 'dd.MM.yyyy'): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(d)) return '';
  return format(d, formatStr, { locale: ru });
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(d)) return '';
  return format(d, 'dd.MM.yyyy HH:mm', { locale: ru });
}

export function isEventUrgent(eventDate: Date | string): 'urgent' | 'warning' | 'normal' {
  const now = new Date();
  const event = typeof eventDate === 'string' ? parseISO(eventDate) : eventDate;

  if (!isValid(event)) return 'normal';

  const diffMs = event.getTime() - now.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));

  if (diffMinutes < 0) return 'urgent'; // Overdue
  if (diffMinutes <= 20) return 'urgent'; // Within 20 minutes
  if (diffMinutes <= 60) return 'warning'; // Within 1 hour

  return 'normal';
}

export function getUpcomingBirthdays(birthDate: string): number {
  const today = new Date();
  const birth = parseISO(birthDate);

  if (!isValid(birth)) return 365;

  const thisYearBirthday = new Date(today.getFullYear(), birth.getMonth(), birth.getDate());

  if (thisYearBirthday < today) {
    thisYearBirthday.setFullYear(today.getFullYear() + 1);
  }

  const diffTime = thisYearBirthday.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return diffDays;
}
