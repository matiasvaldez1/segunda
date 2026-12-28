import { useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { AccessibilityInfo, TextInput, View } from 'react-native';

import { IconButton, TextButton, Txt, useToast } from '@/components';
import { KeyboardKeep, useKeyboardTight } from '@/components/keyboard';
import { hasVisibleText } from '@/lib/text';
import { MAX_MESSAGE, useActions, type Chat, type SendResult } from '@/store';
import { colors, radius, spacing, typography } from '@/theme';
import { draftKey } from './draft-key';
import { keepDraft, readDraft, subscribeDrafts } from './drafts';

type Alert = { message: string; canForce: boolean };

export function Composer({ chat, onSent }: { chat: Chat; onSent: () => void }) {
  const chatId = chat.id;
  const key = draftKey(chat);
  const { sendMessage } = useActions();
  const toast = useToast();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const text = useSyncExternalStore(subscribeDrafts, () => readDraft(key));
  const [alert, setAlert] = useState<Alert | null>(null);
  const [focused, setFocused] = useState(false);
  const tight = useKeyboardTight();

  const change = (value: string) => {
    setAlert(null);
    keepDraft(key, value);
  };

  const handle = (result: SendResult) => {
    switch (result.status) {
      case 'sent':
      case 'pending':
      case 'held':
        change('');
        onSent();
        if (result.status === 'held') AccessibilityInfo.announceForAccessibility(result.message);
        return;
      case 'warn':
        setAlert({ message: result.message, canForce: true });
        return;
      case 'blocked':
        setAlert({ message: result.message, canForce: false });
        return;
      case 'rejected':
        if (result.reason === 'closed' || result.reason === 'paused') toast('Este chat ya no recibe mensajes.');
    }
  };

  return (
    <>
      {alert && text ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ paddingBottom: spacing.xs }}>
          <Txt variant="small">{alert.message}</Txt>
          <View style={{ flexDirection: 'row', gap: spacing.xl }}>
            <TextButton
              label="Cambiar"
              onPress={() => {
                setAlert(null);
                input.current?.focus();
              }}
            />
            {alert.canForce ? (
              <KeyboardKeep>
                <TextButton label="Enviar igual" color="sub" onPress={() => handle(sendMessage(chatId, text, { confirmed: true }))} />
              </KeyboardKeep>
            ) : null}
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
        <TextInput
          ref={input}
          testID="composer"
          accessibilityLabel="Mensaje"
          placeholder="Escribí un mensaje"
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.green}
          keyboardAppearance="dark"
          maxFontSizeMultiplier={2}
          multiline
          rows={1}
          maxLength={MAX_MESSAGE}
          value={text}
          onChangeText={change}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            typography.body,
            {
              flex: 1,
              lineHeight: undefined,
              fontSize: 16,
              color: colors.ink,
              minHeight: 44,
              maxHeight: tight ? 88 : 132,
              paddingHorizontal: spacing.md,
              paddingTop: 11,
              paddingBottom: 11,
              borderWidth: 1,
              borderColor: focused ? colors.ink : colors.outline,
              borderRadius: radius.lg,
              borderCurve: 'continuous',
            },
            process.env.EXPO_OS === 'web' ? ({ outlineStyle: 'none', fieldSizing: 'content' } as object) : null,
          ]}
        />
        <KeyboardKeep disabled={!hasVisibleText(text)}>
          <IconButton
            icon="send"
            label="Enviar"
            variant="primary"
            disabled={!hasVisibleText(text)}
            onPress={() => handle(sendMessage(chatId, text))}
          />
        </KeyboardKeep>
      </View>
      {text.length > MAX_MESSAGE - 100 ? (
        <Txt variant="caption" color="sub" style={{ fontVariant: ['tabular-nums'] }}>{`${text.length}/${MAX_MESSAGE}`}</Txt>
      ) : null}
    </>
  );
}
