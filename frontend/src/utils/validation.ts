export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Belum diisi' | 'Lemah' | 'Cukup' | 'Kuat' | 'Sangat Kuat';
  checks: {
    minLength: boolean;
    hasUpperAndLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidIndonesianPhone(phone: string): boolean {
  const digits = phone.replace(/[\s\-()]/g, '');
  return /^(\+62|62|0)8?[0-9]{7,13}$/.test(digits);
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpperAndLower: /[a-z]/.test(password) && /[A-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!password) {
    return { score: 0, label: 'Belum diisi', checks };
  }

  const passedCount = Object.values(checks).filter(Boolean).length;
  if (passedCount <= 1 || password.length < 6) {
    return { score: 1, label: 'Lemah', checks };
  }
  if (passedCount === 2) {
    return { score: 2, label: 'Cukup', checks };
  }
  if (passedCount === 3) {
    return { score: 3, label: 'Kuat', checks };
  }
  return { score: 4, label: 'Sangat Kuat', checks };
}

export function validatePinSecurity(pin: string): string | null {
  if (pin.length !== 6) {
    return 'PIN wajib terdiri dari tepat 6 digit angka.';
  }
  if (!/^\d{6}$/.test(pin)) {
    return 'PIN hanya boleh berisi angka 0–9.';
  }
  if (/^(\d)\1{5}$/.test(pin)) {
    return 'PIN tidak boleh menggunakan 6 angka yang sama (contoh: 111111).';
  }
  const sequentialAsc = '0123456789';
  const sequentialDesc = '9876543210';
  if (sequentialAsc.includes(pin) || sequentialDesc.includes(pin)) {
    return 'PIN terlalu mudah ditebak. Hindari urutan angka berurutan (contoh: 123456).';
  }
  return null;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
