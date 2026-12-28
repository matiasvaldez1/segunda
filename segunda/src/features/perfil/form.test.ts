import { profile } from '@/__tests__/helpers';
import { commitBand, emptyForm, stepErrors, validateForm, type ProfileForm } from './form';

const form = (patch: Partial<ProfileForm> = {}): ProfileForm => ({ ...profile, bandDraft: '', ...patch });

test('cada paso exige lo suyo y nada más', () => {
  expect(Object.keys(stepErrors(emptyForm, 0))).toEqual(['adult', 'ageRange']);
  expect(Object.keys(stepErrors(emptyForm, 1))).toEqual(['alias']);
  expect(Object.keys(stepErrors(emptyForm, 2)).sort()).toEqual(['frequency', 'genres']);
  expect(stepErrors(emptyForm, 3)).toEqual({});
  expect(emptyForm.preferences.mode).toBe('group');
  expect(validateForm(form())).toEqual({});
});

test.each(['11 5555 4444', 'pepe.com', '@pepe', 'mierda'])('no acepta %s como alias', (alias) => {
  expect(stepErrors(form({ alias }), 1).alias).toBeTruthy();
});

test('suma bandas sin repetir, hasta cinco y sin contactos', () => {
  expect(commitBand(form({ bandDraft: '  Beach   House ' })).form.bands).toEqual(['Fin del Mundo', 'Beach House']);
  expect(commitBand(form({ bandDraft: 'fin del mundo' })).form.bands).toEqual(['Fin del Mundo']);
  const full = form({ bands: ['a', 'b', 'c', 'd', 'e'], bandDraft: 'f' });
  expect(commitBand(full)).toEqual({ form: full, error: 'Elegí hasta 5 bandas.' });
  for (const bandDraft of ['11 5555 4444', 'instagram: pepe', 'pepe.com']) {
    expect(commitBand(form({ bandDraft })).error).toBeTruthy();
  }
});
