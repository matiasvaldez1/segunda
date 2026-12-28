import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, Header, Screen, Txt, useToast } from '@/components';
import type { Profile } from '@/data/types';
import {
  AgeField, BandsField, IdentityFields, MusicFields, PreferenceFields,
} from '@/features/perfil/fields';
import { commitBand, formFrom, toInput, validateForm, type FormErrors, type ProfileForm } from '@/features/perfil/form';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { goBack } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useActions, useAppState } from '@/store';
import { spacing } from '@/theme';

export default function EditarPerfilScreen() {
  const { profile } = useAppState();
  if (!profile) return <Redirect href={routes.onboarding(routes.perfil)} />;
  return <EditForm profile={profile} />;
}

function EditForm({ profile }: { profile: Profile }) {
  const toast = useToast();
  const { saveProfile } = useActions();
  const [initial] = useState(() => formFrom(profile));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  useConfirmDiscard(dirty && !saved, '¿Descartar los cambios?');

  // Sale recién cuando el bloqueo de salida ya se soltó.
  useEffect(() => {
    if (saved) goBack();
  }, [saved]);

  const change = (patch: Partial<ProfileForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(
      Object.entries(current).filter(([key]) => !(key in patch) && !(key === 'bands' && 'bandDraft' in patch)),
    ));
  };

  const save = () => {
    const band = commitBand(form);
    setForm(band.form);
    const found = { ...validateForm(band.form), ...(band.error ? { bands: band.error } : {}) };
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (saveProfile(toInput(band.form)).ok) {
      toast('Perfil guardado.');
      setSaved(true);
    }
  };

  const props = { form, errors, onChange: change };
  return (
    <Screen
      keyboard
      header={<Header title="Editar perfil" />}
      footer={
        <>
          {Object.values(errors).some(Boolean) ? (
            <Txt variant="small" color="danger" accessibilityLiveRegion="polite">Revisá los campos marcados.</Txt>
          ) : null}
          <Button label="Guardar" onPress={save} disabled={!dirty} />
        </>
      }
      contentStyle={{ gap: spacing.xl, paddingTop: spacing.md }}
    >
      <IdentityFields {...props} />
      <AgeField {...props} />
      <BandsField {...props} onBandError={(bands) => setErrors((current) => ({ ...current, bands }))} />
      <MusicFields {...props} />
      <PreferenceFields {...props} />
    </Screen>
  );
}
