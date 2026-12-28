import { useState } from 'react';

import { ActionSheet, type SheetAction } from '@/components';
import type { Person } from '@/data/types';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { selectReportablePeople, useAppState, type Plan } from '@/store';
import { useBlock } from './use-block';

/** Bloquear y reportar para las personas de un plan. Renderizar `sheets` una vez en la pantalla. */
export function usePersonActions(plan: Plan) {
  const { blockedIds } = useAppState();
  const block = useBlock(plan);
  const [picked, setPicked] = useState<{ person: Person; messageId?: string } | null>(null);
  const [open, setOpen] = useState<'person' | 'plan' | null>(null);

  const people = selectReportablePeople(plan);
  const context = { planId: plan.id, gigId: plan.gigId, ...(plan.chatId ? { chatId: plan.chatId } : {}) };

  const report = (personId: string, messageId?: string) =>
    openRoute(routes.reportar(
      messageId ? { kind: 'message', messageId, personId, ...context } : { kind: 'person', personId, ...context },
    ));
  const reportPlan = () => openRoute(routes.reportar({ kind: 'plan', ...context }));

  const openPerson = (person: Person, messageId?: string) => {
    setPicked({ person, messageId });
    setOpen('person');
  };

  const personActions: SheetAction[] = [];
  if (picked) {
    const { person, messageId } = picked;
    personActions.push({
      label: messageId ? 'Reportar este mensaje' : 'Reportar', hint: 'Contá qué pasó. No bloquea.', icon: 'flag',
      onPress: () => report(person.id, messageId),
    });
    if (!blockedIds.includes(person.id)) {
      personActions.push({
        label: 'Bloquear', hint: 'Corta el contacto. No reporta.', icon: 'block', destructive: true,
        onPress: () => void block(person),
      });
    }
  }

  const planActions: SheetAction[] = [
    ...people.map((p): SheetAction => ({
      label: p.alias, icon: 'user', hint: blockedIds.includes(p.id) ? 'En tu lista de bloqueos' : undefined, onPress: () => openPerson(p),
    })),
    { label: 'El plan en general', icon: 'flag', onPress: reportPlan },
    {
      label: 'La fecha', hint: 'Es falsa o tiene datos mal', icon: 'calendar',
      onPress: () => openRoute(routes.reportar({ kind: 'gig', gigId: plan.gigId, planId: plan.id })),
    },
  ];

  return {
    openPerson,
    report,
    reportPlan,
    hasPeople: people.length > 0,
    openPlan: () => setOpen('plan'),
    sheets: (
      <>
        <ActionSheet visible={open === 'person'} onClose={() => setOpen(null)} title={picked?.person.alias} actions={personActions} />
        <ActionSheet
          visible={open === 'plan'} onClose={() => setOpen(null)}
          title={people.length > 0 ? 'Bloquear o reportar' : '¿Qué querés reportar?'} actions={planActions}
        />
      </>
    ),
  };
}
