import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';

import { Button, Header, Logo, Screen, TextButton, Txt } from '@/components';
import {
  AdultField, AgeField, BandsField, IdentityFields, MusicFields, PreferenceFields,
} from '@/features/perfil/fields';
import { commitBand, emptyForm, stepErrors, steps, toInput, type FormErrors, type ProfileForm } from '@/features/perfil/form';
import { InstallOffer } from '@/features/instalar/install-help';
import { goBack } from '@/lib/navigation';
import { nextHref, routes, type OnboardingParams } from '@/lib/routes';
import { useActions, useAppState } from '@/store';
import { spacing } from '@/theme';

export default function OnboardingScreen() {
  const { next } = useLocalSearchParams<OnboardingParams>();
  const { skipOnboarding, saveProfile, saveSignup } = useActions();
  const { onboarding, profile, signup } = useAppState();
  const [alreadyDone] = useState(profile !== null);
  const [step, setStep] = useState(signup?.step ?? 0);
  const [form, setForm] = useState<ProfileForm>(signup?.form ?? emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});

  const firstRun = onboarding === 'pending';

  useEffect(() => {
    if (step > 0 || form !== emptyForm) saveSignup(step, form);
  }, [form, saveSignup, step]);

  useEffect(() => {
    if (step === 0) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  if (alreadyDone) return <Redirect href={routes.perfilEditar} />;

  const change = (patch: Partial<ProfileForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(
      Object.entries(current).filter(([key]) => !(key in patch) && !(key === 'bands' && 'bandDraft' in patch)),
    ));
  };

  const advance = () => {
    const band = commitBand(form);
    setForm(band.form);
    const found = { ...stepErrors(band.form, step), ...(band.error ? { bands: band.error } : {}) };
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (step < steps.length - 1) {
      setStep(step + 1);
      return;
    }
    const result = saveProfile(toInput(band.form));
    if (result.ok) {
      router.replace(nextHref(next));
      return;
    }
    setErrors(result.errors);
    setStep(Math.max(0, steps.findIndex((s) => s.fields.some((field) => field in result.errors))));
  };

  const skip = () => {
    skipOnboarding();
    if (firstRun) router.replace(routes.fechas);
    else router.dismissTo(routes.fechas);
  };

  const props = { form, errors, onChange: change };

  return (
    <Screen
      key={step}
      keyboard
      header={
        step === 0 && firstRun ? <Header variant="root" right={<Progress step={step} />}><Logo /></Header> : (
          <Header
            backIcon={step === 0 ? 'close' : 'back'}
            onBack={step === 0 ? goBack : () => setStep(step - 1)}
            right={<View style={{ paddingRight: spacing.md }}><Progress step={step} /></View>}
          />
        )
      }
      footer={
        <>
          <Button label={step === steps.length - 1 ? 'Crear perfil' : 'Seguir'} onPress={advance} />
          {step === 0 ? (
            <View style={{ alignItems: 'center' }}>
              <TextButton label="Solo mirar fechas" color="sub" onPress={skip} />
            </View>
          ) : null}
        </>
      }
      contentStyle={{ gap: spacing.xl, paddingTop: spacing.sm }}
    >
      <Stack.Screen options={{ gestureEnabled: step === 0 }} />
      <View style={{ gap: spacing.sm }}>
        <Txt variant="title">{steps[step]!.title}</Txt>
        {step === 0 ? (
          <Txt color="sub">
            Elegís una fecha, te proponemos una persona o un grupo y, si aceptan todos, se abre un chat para coordinar.
          </Txt>
        ) : null}
        {step === 1 ? <Txt color="sub">Solo te ven las personas de tus propuestas y planes.</Txt> : null}
      </View>
      {step === 0 ? (
        <>
          <InstallOffer />
          <AdultField {...props} />
          <AgeField {...props} />
          <Txt variant="small" color="sub">
            Versión de prueba: las fechas son reales, pero la gente, los contadores y los chats son simulados. Nadie va a ir con vos todavía.
          </Txt>
          <Txt variant="small" color="sub">
            No se verifica la identidad ni la edad. Tus datos quedan en este teléfono.
          </Txt>
        </>
      ) : null}
      {step === 1 ? <IdentityFields {...props} /> : null}
      {step === 2 ? (
        <>
          <BandsField {...props} onBandError={(bands) => setErrors((current) => ({ ...current, bands }))} />
          <MusicFields {...props} />
        </>
      ) : null}
      {step === 3 ? <PreferenceFields {...props} /> : null}
    </Screen>
  );
}

function Progress({ step }: { step: number }) {
  return (
    <Txt variant="small" color="sub" accessibilityLabel={`Paso ${step + 1} de ${steps.length}`}>
      {`${step + 1} de ${steps.length}`}
    </Txt>
  );
}
