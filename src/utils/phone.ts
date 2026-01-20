export function formatPhoneNumber(phone: string): string {
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');

  // Format as +7 (XXX) XXX-XX-XX
  if (digits.length === 11 && digits.startsWith('7')) {
    return `+7 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9, 11)}`;
  }

  if (digits.length === 10) {
    return `+7 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`;
  }

  return phone;
}

export function normalizePhoneNumber(phone: string): string {
  // Convert to format: 7XXXXXXXXXX
  const digits = phone.replace(/\D/g, '');

  if (digits.startsWith('8') && digits.length === 11) {
    return '7' + digits.slice(1);
  }

  if (digits.startsWith('7') && digits.length === 11) {
    return digits;
  }

  if (digits.length === 10) {
    return '7' + digits;
  }

  return digits;
}
