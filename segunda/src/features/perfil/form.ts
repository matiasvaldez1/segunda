import type { Profile, ProfileErrors, ProfileForm, ProfileInput } from '@/data/types';
import { moderate } from '@/lib/moderation';
import { fold } from '@/lib/text';
import { validateProfile } from '@/store';

export const MAX_BANDS = 5;

export type { ProfileForm };

export type FormErrors = ProfileErrors;
export type FormProps = { form: ProfileForm; errors: FormErrors; onChange: (patch: Partial<ProfileForm>) => void };

export const emptyForm: ProfileForm = {
  adult: false,
  alias: '',
  avatarId: 'fantasma',
  ageRange: null,
  bands: [],
  bandDraft: '',
  genres: [],
  frequency: null,
  preferences: { mode: 'group', similarAge: false, arrival: 'indistinto' },
};

export const formFrom = (profile: Profile): ProfileForm => ({ ...profile, bandDraft: '' });

function bandError(band: string): string | null {
  const check = moderate(band);
  if (check.verdict === 'ok' || check.reason === 'address') return null;
  return check.reason === 'link' || check.reason === 'phone' || check.reason === 'contact'
    ? 'Poné solo el nombre de la banda, sin contactos ni enlaces.'
    : 'Ese nombre no se puede usar.';
}

/** Pasa lo escrito a la lista de bandas. Con error deja el texto para corregirlo. */
export function commitBand(form: ProfileForm): { form: ProfileForm; error?: string } {
  const band = form.bandDraft.trim().replace(/\s+/g, ' ');
  if (!band) return { form: { ...form, bandDraft: '' } };
  if (form.bands.some((b) => fold(b) === fold(band))) return { form: { ...form, bandDraft: '' } };
  if (form.bands.length >= MAX_BANDS) return { form, error: `Elegí hasta ${MAX_BANDS} bandas.` };
  const error = bandError(band);
  return error ? { form, error } : { form: { ...form, bands: [...form.bands, band], bandDraft: '' } };
}

export function toInput(form: ProfileForm): ProfileInput {
  const { bandDraft: _, ...rest } = form;
  return { ...rest, ageRange: form.ageRange ?? '18-24', frequency: form.frequency ?? 'poco' };
}

export function validateForm(form: ProfileForm): FormErrors {
  const errors = validateProfile(toInput(form));
  if (!form.ageRange) errors.ageRange = 'Elegí tu rango de edad.';
  if (!form.frequency) errors.frequency = 'Elegí una opción.';
  return errors;
}

export const steps = [
  { title: 'Encontrá con quién ir', fields: ['adult', 'ageRange'] },
  { title: 'Cómo te van a ver', fields: ['alias', 'avatarId'] },
  { title: 'Qué escuchás', fields: ['bands', 'genres', 'frequency'] },
  { title: 'Cómo preferís ir', fields: ['preferences'] },
] as const satisfies { title: string; fields: (keyof FormErrors)[] }[];

export function stepErrors(form: ProfileForm, step: number): FormErrors {
  const all = validateForm(form);
  return Object.fromEntries(
    (steps[step]?.fields ?? []).flatMap((field) => (all[field] ? [[field, all[field]]] : [])),
  );
}
