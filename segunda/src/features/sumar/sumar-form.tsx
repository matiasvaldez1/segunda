import { router, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import {
  ActionSheet, Button, DateTimeField, FieldButton, Header, Screen, TextButton, TextField, Txt,
} from '@/components';
import type { Gig, SubmissionDraft, SubmissionErrors } from '@/data/types';
import { useSameNight } from '@/features/planes/use-same-night';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import {
  draftCover, isEditable, lastSubmittable, refusalLabels, selectGig, selectPlanForGig, useActions, useAppState, useNow, validateSubmission, type Refusal,
} from '@/store';
import { spacing } from '@/theme';
import { hasContent } from './draft';
import { DuplicateSheet } from './duplicate-sheet';
import { FlyerField } from './flyer-field';

const TITLE_BOTTOM = 36;

const clock = () => Date.now();

type Field = keyof SubmissionErrors;

const fieldNames: Record<Field, string> = {
  name: 'nombre',
  venue: 'lugar',
  startsAt: 'día y hora',
  lineup: 'quiénes tocan',
  ticketUrl: 'entradas',
};

export function SumarForm({ onSubmitted }: { onSubmitted: (gigId: string) => void }) {
  const state = useAppState();
  const now = useNow();
  const { updateDraft, clearDraft, submitGig, startSearch } = useActions();
  const { draft } = state;
  const original = draft.replacesId ? selectGig(state, draft.replacesId) : null;
  const replaced = original && isEditable(original) ? original : null;
  const sameNight = useSameNight();

  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [attemptedAt, setAttemptedAt] = useState<number | null>(null);
  const [refusal, setRefusal] = useState<{ reason: Refusal; network: string } | null>(null);
  const [duplicate, setDuplicate] = useState<{ gig: Gig; certain: boolean } | null>(null);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [exit, setExit] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [extras, setExtras] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const leave = useRef<(() => void) | null>(null);
  const sent = useRef(false);

  usePreventRemove(hasContent(draft) && !leaving, ({ repeat }) => {
    leave.current = repeat;
    setExit(true);
  });

  // El borrador ya se vació, así que salir no pregunta nada.
  useEffect(() => {
    if (joined) router.replace(routes.buscar(joined));
  }, [joined]);

  const title = replaced ? 'Corregir fecha' : 'Sumar fecha';

  const update = (patch: Partial<SubmissionDraft>) => {
    setRefusal(null);
    updateDraft(patch);
  };
  const touch = (field: Field) => setTouched((t) => (t[field] ? t : { ...t, [field]: true }));

  const errors = validateSubmission(draft, Math.max(now, attemptedAt ?? 0));
  const shown = (field: Field) => (attemptedAt !== null || touched[field] ? errors[field] ?? null : null);
  const pending = (Object.keys(fieldNames) as Field[]).filter((field) => errors[field]);

  const summary =
    attemptedAt !== null && pending.length > 0
      ? `Revisá: ${pending.map((field) => fieldNames[field]).join(', ')}.`
      : refusal && refusal.network === state.network
        ? refusalLabels[refusal.reason]
        : null;

  const submit = (confirmDistinct = false) => {
    if (sent.current) return;
    const at = clock();
    setAttemptedAt(at);
    if (Object.keys(validateSubmission(draft, at)).length > 0) {
      AccessibilityInfo.announceForAccessibility('Hay datos para revisar');
      return;
    }
    const result = submitGig({ confirmDistinct });
    if (result.status === 'submitted') {
      sent.current = true;
      onSubmitted(result.gigId);
    } else if (result.status === 'refused') {
      refuse(result.reason);
    } else if (result.status !== 'invalid') {
      const gig = selectGig(state, result.gigId);
      if (!gig) return;
      setDuplicate({ gig, certain: result.status === 'duplicate' });
      setAsking(true);
    }
  };

  const refuse = (reason: Refusal) => {
    setRefusal({ reason, network: state.network });
    AccessibilityInfo.announceForAccessibility(refusalLabels[reason]);
  };

  const join = async (gig: Gig) => {
    if (!selectPlanForGig(state, gig.id) && !(await sameNight(gig))) return;
    const result = startSearch(gig.id, state.profile?.preferences.mode ?? 'group');
    if (!result.ok) {
      refuse(result.reason);
      return;
    }
    clearDraft();
    setJoined(gig.id);
  };

  const withExtras = extras || Boolean(draft.lineup || draft.ticketUrl);
  const seekingHint =
    state.profile?.preferences.mode === 'one'
      ? 'Con una persona, cuando se apruebe. Tu alias no se muestra.'
      : 'En grupo de 3 a 6, cuando se apruebe. Tu alias no se muestra.';

  return (
    <>
      <Screen
        keyboard
        header={<Header title={scrolled ? title : undefined} />}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > TITLE_BOTTOM)}
        footer={
          <>
            {summary ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite" testID="summary">{summary}</Txt> : null}
            <Button label="Enviar fecha" onPress={() => submit()} testID="submit" />
          </>
        }
      >
        <View style={{ paddingTop: spacing.xs, gap: spacing.xl }}>
          <View style={{ gap: spacing.xs }}>
            <Txt variant="display">{title}</Txt>
            {replaced?.rejectionReason ? <Txt color="sub">{replaced.rejectionReason}</Txt> : null}
          </View>

          <FlyerField
            uri={draft.imageUri}
            onChange={(imageUri, imageRatio) => update({ imageUri, imageRatio })}
            cover={draftCover(state)}
            onChangeCover={(cover) => update({ cover })}
          />
          <TextField
            label="Nombre de la fecha"
            placeholder="Nombre del show o festival"
            value={draft.name}
            returnKeyType="done"
            error={shown('name')}
            onChangeText={(name) => update({ name })}
            onBlur={() => touch('name')}
          />
          <FieldButton
            label="Lugar"
            icon="pin"
            placeholder="Sala, bar o centro cultural"
            value={draft.venue?.name ?? null}
            error={shown('venue')}
            onPress={() => openRoute(routes.sumarLugar)}
            testID="venue"
          />
          <DateTimeField
            label="Día y hora"
            value={draft.startsAt}
            min={now}
            max={lastSubmittable(now)}
            error={shown('startsAt')}
            onChange={(startsAt) => {
              touch('startsAt');
              update({ startsAt });
            }}
          />
          <View>
            <View style={{ gap: 2, paddingBottom: spacing.sm }}>
              <Txt variant="strong">También buscás segunda para ir</Txt>
              <Txt variant="small" color="sub">{seekingHint}</Txt>
            </View>
            {withExtras ? (
              <View style={{ gap: spacing.xl, paddingTop: spacing.md }}>
                <TextField
                  label="Quiénes tocan (opcional)"
                  placeholder="Bandas, separadas por comas"
                  value={draft.lineup}
                  returnKeyType="done"
                  error={shown('lineup')}
                  onChangeText={(lineup) => update({ lineup })}
                  onFocus={() => setExtras(true)}
                  onBlur={() => touch('lineup')}
                />
                <TextField
                  label="Entradas (opcional)"
                  placeholder="Enlace a la venta oficial"
                  value={draft.ticketUrl}
                  maxLength={300}
                  keyboardType="url"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  error={shown('ticketUrl')}
                  onChangeText={(ticketUrl) => update({ ticketUrl })}
                  onFocus={() => setExtras(true)}
                  onBlur={() => touch('ticketUrl')}
                />
              </View>
            ) : (
              <TextButton label="Agregar quiénes tocan o entradas" icon="plus" color="sub" onPress={() => setExtras(true)} testID="extras" />
            )}
          </View>
          <Txt variant="small" color="sub">Queda pendiente y solo la ves vos: en esta versión no se comparte ni la revisa nadie.</Txt>
        </View>
      </Screen>

      <DuplicateSheet
        gig={duplicate?.gig ?? null}
        certain={duplicate?.certain ?? true}
        visible={asking}
        onClose={() => setAsking(false)}
        onJoin={(gig) => void join(gig)}
        onDistinct={() => submit(true)}
      />
      <ActionSheet
        visible={exit}
        onClose={() => setExit(false)}
        title="¿Qué hacemos con lo que cargaste?"
        actions={[
          {
            label: 'Guardar borrador',
            hint: 'Lo encontrás al volver a Sumar fecha.',
            icon: 'save',
            onPress: () => {
              setLeaving(true);
              leave.current?.();
            },
          },
          {
            label: 'Descartar',
            icon: 'trash',
            destructive: true,
            onPress: () => {
              setLeaving(true);
              leave.current?.();
              clearDraft();
            },
          },
          { label: 'Seguir editando', icon: 'edit', onPress: () => undefined },
        ]}
      />
    </>
  );
}
