export interface PasswordRequirement { label: string; met: boolean; }

/** Reglas de claves nuevas, equivalentes a PasswordPolicy.java. */
export function passwordRequirements(value: string, actual: string | null = null, confirmation: string | null = null): PasswordRequirement[] {
  const rules: PasswordRequirement[] = [
    {label: 'Mínimo 12 caracteres', met: Array.from(value).length >= 12},
    {label: 'Al menos una letra mayúscula', met: /\p{Lu}/u.test(value)},
    {label: 'Al menos una letra minúscula', met: /\p{Ll}/u.test(value)},
    {label: 'Al menos un número', met: /\p{Nd}/u.test(value)},
    {label: 'Al menos un carácter especial', met: /[\p{P}\p{S}]/u.test(value)},
    {label: 'Máximo 72 bytes UTF-8', met: !!value && new TextEncoder().encode(value).length <= 72},
    {label: 'Sin caracteres de control ni Unicode inválido', met: !!value && !/[\p{Cc}\p{Cs}]/u.test(value)},
  ];
  if (actual !== null) rules.push({label: 'Diferente de la contraseña actual', met: !!actual && !!value && value !== actual});
  if (confirmation !== null) rules.push({label: 'Las contraseñas deben coincidir', met: !!value && confirmation === value});
  return rules;
}
export function passwordValid(value: string, actual: string | null = null, confirmation: string | null = null): boolean {
  return passwordRequirements(value, actual, confirmation).every(rule => rule.met);
}
