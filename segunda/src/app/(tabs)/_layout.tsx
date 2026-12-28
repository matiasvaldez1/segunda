import { Redirect, Tabs } from 'expo-router';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Txt, type IconName } from '@/components';
import { selectPendingProposals, selectTotalUnread, useAppState } from '@/store';
import { colors, fonts } from '@/theme';

const LABEL_SCALE = 1.4;

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} color={color as string} size={22} />;
  };

const label = (text: string) =>
  function TabLabel({ focused }: { focused: boolean }) {
    return (
      <Txt variant="caption" color={focused ? 'green' : 'sub'} numberOfLines={1} maxFontSizeMultiplier={LABEL_SCALE}>
        {text}
      </Txt>
    );
  };

export default function TabsLayout() {
  const state = useAppState();
  const insets = useSafeAreaInsets();
  const extra = Math.ceil(15 * (Math.min(useWindowDimensions().fontScale, LABEL_SCALE) - 1));
  if (state.onboarding === 'pending') return <Redirect href="/onboarding" />;
  const unread = selectTotalUnread(state);
  const proposals = selectPendingProposals(state).length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.paper },
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.sub,
        tabBarStyle: {
          backgroundColor: colors.paper,
          borderTopColor: colors.lineStrong,
          borderTopWidth: StyleSheet.hairlineWidth,
          elevation: 0,
          height: 60 + Math.max(extra, 0) + insets.bottom,
          paddingTop: 5,
        },
        tabBarBadgeStyle: { backgroundColor: colors.green, color: colors.onGreen, fontFamily: fonts.semibold, fontSize: 11 },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Fechas', tabBarLabel: label('Fechas'), tabBarIcon: icon('calendar') }} />
      <Tabs.Screen
        name="planes"
        options={{
          title: 'Mis planes',
          tabBarLabel: label('Mis planes'),
          tabBarIcon: icon('save'),
          tabBarBadge: proposals || undefined,
          tabBarAccessibilityLabel: proposals ? 'Mis planes. Tenés una propuesta' : 'Mis planes',
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: 'Chats',
          tabBarLabel: label('Chats'),
          tabBarIcon: icon('chat'),
          tabBarBadge: unread || undefined,
          tabBarAccessibilityLabel: unread ? `Chats. ${unread} sin leer` : 'Chats',
        }}
      />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarLabel: label('Perfil'), tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
