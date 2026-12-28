import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Linking, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Divider, EmptyState, GigImage, flyerHeight, Header, IconButton, IconText, ListRow, OfflineBanner, Screen, TextButton, Txt, UpdateBanner, useToast,
} from '@/components';
import { genres, labelOf, modes } from '@/data/catalog';
import type { Mode } from '@/data/types';
import { GigStatus, useGigAction } from '@/features/fechas/gig-status';
import { useSameNight } from '@/features/planes/use-same-night';
import { useRequireProfile } from '@/hooks/use-require-profile';
import { dayKey, formatDate, formatDateTime } from '@/lib/dates';
import { goBack, openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { ticketSite } from '@/lib/ticket-url';
import { gigNoticeLabels, gigPhase, refusalLabels, selectCanSearch, selectGig, selectIsSaved, selectLineup, selectPlanForGig, useActions, useAppState, useNow } from '@/store';
import { colors, MAX_WIDTH, spacing } from '@/theme';

const BAR = 52;

export default function FechaScreen() {
  const { id } = useLocalSearchParams<'/fecha/[id]'>();
  const state = useAppState();
  const now = useNow();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const toast = useToast();
  const requireProfile = useRequireProfile();
  const sameNight = useSameNight();
  const { startSearch, toggleSaved } = useActions();
  const [choice, setChoice] = useState<Mode | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const optionsY = useRef(0);

  const gig = selectGig(state, id);
  const plan = selectPlanForGig(state, id);
  const saved = selectIsSaved(state, id);
  const mode = choice ?? state.profile?.preferences.mode ?? 'group';

  const search = async () => {
    if (!requireProfile(routes.buscar(id, choice ?? undefined))) return;
    if (gig && !(await sameNight(gig))) return;
    const result = startSearch(id, mode);
    if (result.ok) openRoute(routes.buscar(id));
    else toast(refusalLabels[result.reason]);
  };
  const action = useGigAction(gig, plan, now, () => void search());

  if (!gig) {
    return (
      <Screen header={<Header />}>
        <EmptyState title="Esta fecha ya no está" action={{ label: 'Ver fechas', onPress: () => router.dismissTo(routes.fechas) }} />
      </Screen>
    );
  }

  const offline = state.network === 'offline';
  const bar = insets.top + BAR;
  const footer = action && !plan && selectCanSearch(state, gig, now) ? (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Txt variant="small" color="sub" style={{ flex: 1 }} testID="search-summary">
          {offline ? 'Sin conexión. Para buscar segunda tenés que volver a conectarte.' : `Vas a buscar ${labelOf(modes, mode).toLowerCase()}.`}
        </Txt>
        {offline ? null : (
          <TextButton
            label="Cambiar" accessibilityLabel="Cambiar con quién ir" testID="change-mode"
            onPress={() => scroll.current?.scrollTo({ y: optionsY.current - bar, animated: false })}
          />
        )}
      </View>
      {action}
    </>
  ) : action;
  const flyer = flyerHeight(gig);
  const heroHeight = flyer
    ? Math.round(insets.top + Math.min(window.width, MAX_WIDTH) * flyer)
    : Math.round(Math.min(Math.min(window.width, MAX_WIDTH) * 0.72, window.height * 0.4));
  const solid = scrolled;
  const canSave = saved || (gig.status === 'approved' && gigPhase(gig, now) !== 'past');
  const { origin, ticketUrl } = gig;
  const lineup = selectLineup(gig);
  const open = (url: string) => {
    Linking.openURL(url).catch(() => toast('No pudimos abrir el enlace.'));
  };
  const price = gig.price ? `Desde $${String(gig.price).replace(/\B(?=(\d{3})+$)/g, '.')} con cargo` : null;
  const genreNames = gig.genres.map((g) => labelOf(genres, g)).join(', ');

  return (
    <Screen scroll={false} padded={false} topInset={false} offlineBanner={false} footer={footer}>
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute', zIndex: 1, top: 0, left: 0, right: 0,
          height: bar, paddingTop: insets.top, paddingHorizontal: solid ? 6 : spacing.md,
          flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
          backgroundColor: solid ? colors.paper : 'transparent',
        }}
      >
        <IconButton icon="back" label="Volver" variant={solid ? 'plain' : 'over'} onPress={goBack} />
        <View pointerEvents="none" style={{ flex: 1 }}>
          {scrolled ? (
            <Txt variant="heading" numberOfLines={1} maxFontSizeMultiplier={1.4} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>
              {gig.name}
            </Txt>
          ) : null}
        </View>
        {canSave ? (
          <IconButton
            icon="save"
            label={saved ? 'Quitar de guardadas' : 'Guardar fecha'}
            variant={solid ? 'plain' : 'over'}
            selected={saved}
            onPress={() => toggleSaved(gig.id)}
            testID="gig-save"
          />
        ) : null}
      </View>

      <ScrollView
        ref={scroll}
        indicatorStyle="white"
        scrollEventThrottle={32}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > heroHeight - bar)}
        contentContainerStyle={{ paddingBottom: spacing.xl + (action ? 0 : insets.bottom) }}
        testID="gig-scroll"
      >
        <View style={{ height: heroHeight, paddingTop: flyer ? insets.top : 0 }}>
          <GigImage gig={gig} variant="hero" />
        </View>
        {offline ? <OfflineBanner /> : null}
        <UpdateBanner />
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
          <Txt variant="display">{gig.name}</Txt>
          {genreNames ? <Txt variant="small" color="sub" style={{ marginTop: spacing.xs }}>{genreNames}</Txt> : null}
          <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
            <IconText icon="calendar" text={formatDateTime(gig.startsAt, gig.source === 'own' ? now : undefined)} />
            <IconText icon="pin" text={`${gig.venue.name} · ${gig.venue.area}`} detail={gig.venue.address} />
            {gig.minAge ? <IconText icon="user" text={`Mayores de ${gig.minAge}`} /> : null}
            {gig.note ? <IconText icon="info" text={gig.note} detail="Confirmá en la página." /> : null}
            {gig.notice ? <IconText icon="info" text={gigNoticeLabels[gig.notice]} /> : null}
          </View>
        </View>
        <View onLayout={(e) => { optionsY.current = e.nativeEvent.layout.y; }}>
          <Section>
            <GigStatus gig={gig} plan={plan} now={now} mode={mode} onMode={setChoice} />
          </Section>
        </View>
        {lineup.length > 0 ? (
          <Section>
            <View style={{ gap: spacing.xs }}>
              <Txt variant="heading">Tocan</Txt>
              {lineup.map((artist) => <Txt key={artist}>{artist}</Txt>)}
            </View>
          </Section>
        ) : null}
        {ticketUrl || origin ? (
          <Section>
            {ticketUrl ? (
              <ListRow
                icon="ticket" title="Entradas" subtitle={price ? `${ticketSite(ticketUrl)} · ${price}` : origin ? `Precio en ${ticketSite(ticketUrl)}` : ticketSite(ticketUrl)}
                onPress={() => open(ticketUrl)}
              />
            ) : null}
            {origin && origin.url !== ticketUrl ? (
              <>
                <Divider />
                <ListRow
                  icon="calendar" title="Página original" subtitle={`Agenda de ${origin.site}`}
                  onPress={() => open(origin.url)} testID="gig-source"
                />
              </>
            ) : null}
            {origin ? (
              <Txt variant="small" color="sub" style={{ paddingTop: spacing.sm }}>
                {`Datos de ${origin.site}, leídos el ${formatDate(dayKey(origin.fetchedAt))}${origin.details ? `, y ${origin.details}` : ''}. Pueden cambiar: confirmá en la página. ${flyer ? 'El flyer es de sus autores' : 'La imagen es nuestra'} y Segunda no tiene relación con la sala.`}
              </Txt>
            ) : null}
          </Section>
        ) : null}
        {gig.source === 'agenda' ? (
          <Section>
            <View style={{ alignItems: 'flex-start', marginVertical: -spacing.sm }}>
              <TextButton
                icon="flag" color="sub" label="Reportar esta fecha"
                onPress={() => openRoute(routes.reportar({ kind: 'gig', gigId: gig.id }))}
              />
            </View>
          </Section>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
      <Divider />
      <View style={{ paddingTop: spacing.lg }}>{children}</View>
    </View>
  );
}
