import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, Chip, Choice, Divider, Icon, OptionRow, TextButton, TextField, Txt } from '@/components';
import { KeyboardKeep } from '@/components/keyboard';
import { ageRanges, arrivals, avatars, frequencies, genres } from '@/data/catalog';
import { ModeOptions } from '@/features/planes/mode-options';
import { colors, radius, spacing } from '@/theme';
import { commitBand, MAX_BANDS, type FormProps } from './form';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } as const;

function Group({ label, hint, error, radio, children }: {
  label: string; hint?: string; error?: string; radio?: boolean; children: ReactNode;
}) {
  return (
    <View style={{ gap: spacing.md }} accessibilityRole={radio ? 'radiogroup' : undefined} accessibilityLabel={radio ? label : undefined}>
      <View style={{ gap: 2 }}>
        <Txt variant="strong">{label}</Txt>
        {error || hint ? (
          <Txt variant="small" color={error ? 'danger' : 'sub'} accessibilityLiveRegion={error ? 'polite' : 'none'}>{error ?? hint}</Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function AdultField({ form, errors, onChange }: FormProps) {
  return (
    <View>
      <OptionRow
        type="checkbox"
        label="Declaro que tengo 18 años o más"
        selected={form.adult}
        onPress={() => onChange({ adult: !form.adult })}
        testID="adult"
      />
      {errors.adult ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite">{errors.adult}</Txt> : null}
    </View>
  );
}

export function AgeField({ form, errors, onChange }: FormProps) {
  return (
    <Group label="Tu edad" hint="Se muestra el rango, no la edad exacta." error={errors.ageRange} radio>
      <View style={wrap}>
        {ageRanges.map((o) => (
          <Chip key={o.value} role="radio" label={o.label} selected={form.ageRange === o.value} onPress={() => onChange({ ageRange: o.value })} />
        ))}
      </View>
    </Group>
  );
}

export function IdentityFields({ form, errors, onChange }: FormProps) {
  return (
    <>
      <TextField
        label="Alias"
        placeholder="Cómo querés que te digan"
        hint="Sin tu nombre real, teléfono ni redes."
        error={errors.alias}
        maxLength={20}
        counter
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        textContentType="none"
        returnKeyType="done"
        value={form.alias}
        onChangeText={(alias) => onChange({ alias })}
      />
      <Group label="Avatar" radio>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs }}>
          {avatars.map((o) => {
            const selected = form.avatarId === o.value;
            return (
              <View key={o.value} style={{ width: '20%', alignItems: 'center', paddingBottom: spacing.sm }}>
                <Choice
                  accessibilityLabel={o.label}
                  selected={selected}
                  onPress={() => onChange({ avatarId: o.value })}
                  style={({ pressed }) => ({
                    padding: 3, borderRadius: radius.full, borderWidth: 2,
                    borderColor: selected ? colors.green : 'transparent', opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Avatar id={o.value} size={50} decorative />
                </Choice>
              </View>
            );
          })}
        </View>
      </Group>
    </>
  );
}

type BandsProps = FormProps & { onBandError: (error: string | undefined) => void };

export function BandsField({ form, errors, onChange, onBandError }: BandsProps) {
  const full = form.bands.length >= MAX_BANDS;
  const add = () => {
    const result = commitBand(form);
    onChange(result.form);
    onBandError(result.error);
  };
  const remove = (band: string) => onChange({ bands: form.bands.filter((b) => b !== band) });
  return (
    <View style={{ gap: spacing.md }}>
      {full ? (
        <Group label="Bandas" hint="Llegaste a cinco. Sacá una para cambiarla." error={errors.bands}>{null}</Group>
      ) : (
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Bandas"
              placeholder="Una banda que te guste"
              hint={`Opcional, hasta ${MAX_BANDS}.`}
              error={errors.bands}
              maxLength={40}
              autoCorrect={false}
              autoCapitalize="words"
              returnKeyType="done"
              submitBehavior="submit"
              value={form.bandDraft}
              onChangeText={(bandDraft) => onChange({ bandDraft })}
              onSubmitEditing={add}
            />
          </View>
          <View style={{ paddingTop: 24 }}>
            <KeyboardKeep disabled={!form.bandDraft.trim()}>
              <TextButton label="Sumar" icon="plus" disabled={!form.bandDraft.trim()} onPress={add} />
            </KeyboardKeep>
          </View>
        </View>
      )}
      {form.bands.length > 0 ? (
        <View>
          {form.bands.map((band, i) => (
            <View key={band}>
              {i > 0 ? <Divider /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <Txt style={{ flex: 1 }}>{band}</Txt>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Sacar ${band}`}
                  onPress={() => remove(band)}
                  style={({ pressed }) => ({
                    width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center', opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Icon name="close" size={16} color={colors.sub} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function MusicFields({ form, errors, onChange }: FormProps) {
  return (
    <>
      <Group label="Géneros" hint="Al menos uno." error={errors.genres}>
        <View style={wrap}>
          {genres.map((o) => {
            const selected = form.genres.includes(o.value);
            return (
              <Chip
                key={o.value}
                label={o.label}
                selected={selected}
                onPress={() => onChange({ genres: selected ? form.genres.filter((g) => g !== o.value) : [...form.genres, o.value] })}
              />
            );
          })}
        </View>
      </Group>
      <Group label="Cada cuánto vas a ver bandas" hint="Queda privado." error={errors.frequency} radio>
        <View style={wrap}>
          {frequencies.map((o) => (
            <Chip key={o.value} role="radio" label={o.label} selected={form.frequency === o.value} onPress={() => onChange({ frequency: o.value })} />
          ))}
        </View>
      </Group>
    </>
  );
}

export function PreferenceFields({ form, onChange }: FormProps) {
  const { preferences } = form;
  const set = (patch: Partial<typeof preferences>) => onChange({ preferences: { ...preferences, ...patch } });
  return (
    <>
      <View>
        <Txt variant="strong">Con cuánta gente</Txt>
        <Txt variant="small" color="sub">Lo podés cambiar en cada fecha.</Txt>
        <ModeOptions label="Con cuánta gente" value={preferences.mode} onChange={(mode) => set({ mode })} />
      </View>
      <Group label="Cuándo llegás" radio>
        <View style={wrap}>
          {arrivals.map((o) => (
            <Chip key={o.value} role="radio" label={o.label} selected={preferences.arrival === o.value} onPress={() => set({ arrival: o.value })} />
          ))}
        </View>
      </Group>
      <OptionRow
        type="checkbox"
        label="Solo gente de edad parecida"
        hint="De tu rango o del de al lado."
        selected={preferences.similarAge}
        onPress={() => set({ similarAge: !preferences.similarAge })}
      />
    </>
  );
}
