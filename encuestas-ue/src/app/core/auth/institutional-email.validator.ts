import { AbstractControl, ValidationErrors } from '@angular/forms';

export const ALLOWED_EMAIL_DOMAIN = 'uniempresarial.edu.co';

export function isInstitutionalEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const parts = normalized.split('@');
  return parts.length === 2 && parts[0].length > 0 && parts[1] === ALLOWED_EMAIL_DOMAIN;
}

export function institutionalEmailValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value as string | null | undefined;
  if (!value || !value.trim()) {
    return null; // Deja que Validators.required maneje el campo vacio
  }
  return isInstitutionalEmail(value) ? null : { dominioNoPermitido: true };
}
