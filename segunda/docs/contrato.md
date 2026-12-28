# Contrato entre pantallas, componentes y estado

Expo SDK 58, Expo Router, TypeScript estricto (`noUncheckedIndexedAccess`). Alias `@/` → `src/`, `@/assets/` → `assets/`.

## Carpetas

| | |
| --- | --- |
| `src/app/` | rutas; cada una lee el estado y arma la pantalla |
| `src/features/` | piezas de un área: `fechas`, `planes`, `chat`, `seguridad` (bloquear y reportar), `sumar`, `perfil`, `instalar` (agregar al inicio, solo web) |
| `src/components/` | componentes compartidos |
| `src/store/` | estado, reglas, simulación y guardado. `engine.ts` son funciones puras |
| `src/data/` | tipos, catálogos, salas y agenda. `agenda.generated.ts` sale de `npm run agenda`; `agenda.fixture.ts` es solo para las pruebas |
| `agenda/` | extractor, lo descargado (`muestras/`) y la selección a mano (`seleccion.json`) |
| `scripts/` | armado de la agenda y dibujo de las portadas (`tapas.mjs` y `tapas/`) |
| `src/lib/` | fechas, rutas, moderación simulada, imágenes, enlaces de entradas |
| `e2e/` | recorridos con Playwright |

## Rutas (`@/lib/routes`)

Abrir pantallas con `openRoute(routes.fecha(gig.id))` y volver con `goBack()`, los dos de `@/lib/navigation`: ignoran el segundo toque durante la transición. `router` directo solo para `replace`, `navigate` y `dismissTo`.

| Helper | Ruta | Parámetros |
| --- | --- | --- |
| `fechas` `planes` `chats` `perfil` | pestañas | |
| `fecha(gigId)` | `/fecha/[id]` | `id` = **gigId** |
| `sumar`, `sumarLugar`, `sumarMapa(nombre?)` | `/sumar`, `/sumar/lugar`, `/sumar/mapa` | el borrador viaja en el store; `nombre` lleva al mapa lo que se buscó en la lista |
| `buscar(gigId, mode?)` | `/buscar/[id]` | `id` = **gigId**; `mode` conserva lo elegido en la fecha al pasar por el alta |
| `propuesta(planId)` | `/propuesta/[id]` | `id` = **planId** |
| `plan(planId)` | `/plan/[id]` | `id` = **planId** |
| `chat(chatId)` | `/chat/[id]` | `id` = **chatId** |
| `reportar(target)` | `/reportar` | `ReportTarget`; leer con `parseReportTarget(useLocalSearchParams<ReportParams>())` → `null` si es inválido; `selectCanReport(s, target)` comprueba que exista y sea propio |
| `onboarding(next?)` | `/onboarding` | `next` ruta interna; al terminar `router.replace(nextHref(next))` |
| `perfilEditar` `seguridad` `prueba` | | |

- `useLocalSearchParams<'/fecha/[id]'>()` para params tipados.
- `goBack()` vuelve, o va a Fechas si no hay historial. `goBackOr(ruta)` permite elegir otra.
- `useConfirmDiscard(hayCambios, título)` (`@/hooks/use-confirm-discard`): pregunta antes de salir de una pantalla con algo sin guardar; en web, también antes de recargar.
- `const requireProfile = useRequireProfile()` (`@/hooks/use-require-profile`): `if (!requireProfile(routes.buscar(id))) return;`. Sin perfil abre el alta y devuelve `false`.
- Primer inicio: las pestañas redirigen a `/onboarding` mientras `onboarding === 'pending'`. `skipOnboarding()` + `router.replace(routes.fechas)` permite solo mirar. "Solo mirar fechas" lleva siempre a Fechas; la cruz vuelve a donde se estaba.
- En web todas las pantallas van en un solo archivo (`asyncRoutes` apagado en `app.json`): ninguna depende de la conexión para abrirse una vez que cargó la app. La excepción es el código del mapa, que se baja al abrir `/sumar/mapa`; si falla, la pantalla avisa y ofrece reintentar o volver a la lista.
- Las pestañas muestran globos por propuestas y mensajes sin leer. `ProposalWatcher` avisa con un toast si llega una propuesta en otra pantalla.
- `/buscar/[id]`, `/propuesta/[id]` y `/plan/[id]` muestran el mismo `PlanFlow` según el estado del plan. Sin plan activo, `/buscar/[id]` ofrece empezar la búsqueda.
- En la fecha, mientras se puede buscar, el pie dice con quién se va a buscar y "Cambiar" lleva a las opciones. Sin conexión, en su lugar dice que hay que volver a conectarse.
- `PlanFlow` anuncia en iOS cada cambio de estado del plan si la pantalla está al frente. En Android y web lo hacen las regiones vivas de `StatusText`.

## Componentes (`@/components`)

Los textos usan `Txt`; nunca `Text` suelto ni `fontWeight` (cada peso es una familia en `fonts`). Colores, espacios, radios: `@/theme`. Por debajo de `NARROW` (300 px, un teléfono con mucho zoom), lo que va al costado de una imagen pasa abajo. Sin hex en las pantallas.

| Componente | Props |
| --- | --- |
| `Screen` | `children, header?, footer?, footerField=false, scroll=true, keyboard=false, padded=true, topInset=true, bottomInset=true, offlineBanner=true, contentStyle?, scrollRef?, onScroll?, testID?`. En pestañas `bottomInset={false}`. `scroll={false}` con listas o mapas. `keyboard` si hay campos: el `footer` sube con el teclado (en web, ver Teclado en la web). `keyboard="footer"` si la pantalla trae su propio `KeyboardScroll`, para no descontar el teclado dos veces. Muestra el aviso de sin conexión cuando corresponde. `topInset={false}` para imagen hasta arriba (sumar `useSafeAreaInsets` a los botones). |
| `Header` | `title?, variant='stack'\|'root', children?, right?, onBack?, backIcon='back'\|'close'`. `root` para pestañas. `Logo` para Fechas. |
| `Button` | `label, onPress, variant='primary'\|'secondary'\|'destructive', icon?, disabled?, loading?, accessibilityHint?, testID?, style?`. Un solo `primary` por pantalla. `Button` y `TextButton` descartan el segundo toque de un doble toque si el botón recién apareció en ese lugar (`@/lib/double-tap`). |
| `IconButton` | `icon, label, onPress, variant='plain'\|'over'\|'primary', selected?, disabled?, color?, size?, testID?`. `over` sobre fotos. Con `icon="save"` y `selected` se rellena. |
| `TextButton` | `label, onPress, icon?, color='ink'\|'sub'\|'green'\|'danger', disabled?, accessibilityLabel?, testID?`. `accessibilityLabel` reemplaza a `label` en el lector de pantalla y tiene que incluir lo que se ve. |
| `Icon` | `name, size=21, color?, filled?`. plus back next arrow close check pin calendar clock save chat user group photo more flag block send filter edit info warning offline ticket share leave trash shield settings |
| `Txt` | `TextProps` + `variant='body'`: display title heading strong body small smallStrong caption; `color` = nombre de token. |
| `ListRow` | `title, subtitle?, icon?, left?, right?, onPress?, destructive?, disabled?, accessibilityLabel?, testID?` |
| `IconText` | `icon, text, detail?`. Dato con ícono: día, lugar, entradas. |
| `OptionRow` | `type='radio'\|'checkbox', label, hint?, icon?, left?, selected, onPress, disabled?, testID?`. Agrupar radios en `<View accessibilityRole="radiogroup">`. |
| `Chip` | `label, selected?, onPress, disabled?, role='checkbox'\|'radio', testID?` |
| `Choice` | `type='radio'\|'checkbox', selected, onPress, disabled?` y lo demás de `Pressable`. Base de `OptionRow` y `Chip`: en web también responde a la barra espaciadora. |
| `Divider` | línea fina entre filas |
| `TextField` | `TextInputProps` sin `style` + `label, hint?, error?, counter?` (con `maxLength`) |
| `FieldButton` | `label, value\|null, placeholder, icon?, error?, onPress, testID?`. Campo que abre otra pantalla. |
| `DateTimeField` | `label, value: ms\|null, onChange(ms), min: ms, max: ms, error?`. Interpreta lo elegido como hora de Buenos Aires. Abre una hoja con Hoy, Mañana, calendario del sistema y horas frecuentes. Con Otra, el calendario se pliega a una línea para dar lugar a la rueda. No elige nada de entrada: el botón dice qué falta y después el día y la hora completos. En Android usa los dos diálogos del sistema. En web `day` y `time` son campos del navegador. |
| `Avatar` | `id: AvatarId, color?, size=44, decorative?` (`decorative` si el alias está al lado). Para una persona pasar también `color={person.avatarColor}`: dos con el mismo avatar tienen otro fondo. |
| `GigImage` | `gig, variant='thumb'\|'hero', size=64`. `thumb` es vertical, 4:5. En web, si no cargó por falta de conexión, vuelve a pedirse al reconectar. `hero` llena su contenedor; `flyerHeight(gig)` da la proporción para verlo entero, hasta 1,5 de alto por ancho en las imágenes propias. Las fechas de la agenda usan su flyer (`flyers.generated.ts`, solo prueba privada) o, si falta, su portada (`covers`, en `assets/tapas`); las cargadas por el usuario, su imagen o la portada elegida. `image: null` queda solo en propias viejas y usa `suggestCover`. |
| `GigRow` | `gig, onPress, status?, statusColor?, detail?, bleed?, accessibilityHint?, testID?`. `bleed` para listas de borde a borde. Sin `status` muestra el contador; `status={null}` no muestra nada. |
| `Sheet` | `visible, onClose, title?, children, footer?, scrollRef?, onClosed?`. `footer` queda fijo aunque el contenido no entre. En iOS la manija se lee "Cerrar" y el gesto de escape también cierra: `accessibilityViewIsModal` deja el fondo fuera de VoiceOver. |
| `useCloseThen(onClose)` | devuelve `{closeThen, onClosed}` para navegar o confirmar una vez cerrado un `Sheet` |
| `ActionSheet` | `visible, onClose, title?, actions: {label, hint?, icon?, destructive?, onPress}[]`. Ejecuta la acción ya cerrada, así puede navegar o confirmar. |
| `useConfirm()` | `await confirm({title, message?, confirmLabel, cancelLabel?, destructive?}) → boolean`. Anda en iOS, Android y web; no usar `Alert.alert`. No llamarla con un `Sheet` propio abierto: esperar `onClosed`. |
| `useToast()` | `toast(message, {label, onPress}?)`. Aparece arriba del `footer` de `Screen`; un pie propio se declara con `useToastFooter(alto)`. |
| `EmptyState` | `title, message?, icon?, action?: {label, onPress}` |
| `ErrorState` | `title?, message?, onRetry` |
| `VenueMap` | `venues?, selected?: {lat,lng}\|null, onSelectVenue?(venue), onPick?({lat,lng}), interactive=true, onAvailable?(disponible), style?`. Darle alto. No pide GPS. `onAvailable` avisa solo en web si el mapa se pudo mostrar. En web, `venue-map-surface` aparece recién cuando se puede marcar (ver Mapa en la web). |

`pickFlyer()` (`@/lib/flyer`) → `{status:'ok', uri, ratio} | {status:'cancelled'} | {status:'error'}`. Achica y recodifica. En el teléfono la copia a los documentos de la app y devuelve una ruta relativa: mostrarla siempre con `flyerUri(uri)` (`@/lib/flyer-files`). Las que nadie usa se borran al iniciar.

## Datos (`@/data/*`)

- `types`: `Gig, Venue, Person, Profile, ProfileInput, SubmissionDraft, Mode, GenreId, AvatarId…`
- `catalog`: `genres, ageRanges, frequencies, modes, arrivals, avatars` (`{value,label,hint?}[]`) `labelOf(options, value)` y `ageLabel(range)` "25 a 34 años".
- `covers`: `coverOptions` (`{value, label, genres}[]`), la serie de portadas propias. `coversFor(genres)` da las del género principal, `assignCovers(fechas)` las reparte en la agenda sin repetir cerca (lo usa `npm run agenda`) y `pickCover(genres, semilla)` elige una para una fecha suelta. Lo importan también los scripts con Node: sin alias ni imágenes. Una portada nueva se suma ahí, en `CoverId`, en `scripts/tapas/` y en `@/components/covers`; el id va en minúsculas, sin guiones, porque así lo acepta el servidor.
- `suggestCover(nombre, artistas, semilla)` (`@/data/gigs`): portada para una fecha cargada a mano. Si una banda ya está en la agenda usa la suya, o una de sus géneros si comparte fecha; si no, público, banda o guitarra.
- `venues`: salas reales; `searchVenues(texto)` busca por nombre, calle o barrio sin contar tildes, mayúsculas ni signos, y conoce abreviaturas y otros nombres (`aliases`); `similarVenues(texto)` da las parecidas cuando no hay coincidencias; `venuesForPin(punto, nombre)`, las que podrían ser un punto marcado a mano; `isInCaba(lat,lng)`, contra el perímetro oficial simplificado (acepta toda la costa; `CABA` es solo el rectángulo del mapa), `distanceMeters(a,b)`. Para sumar una sala hacen falta una fuente pública que confirme la dirección, actividad reciente y coordenadas del geocodificador de la Ciudad o de OpenStreetMap.
- `gig.startsAt` es un instante en ms; `gig.day` es la noche a la que pertenece, `YYYY-MM-DD` de Buenos Aires: lo que empieza de madrugada va con el día anterior (`nightKey`).
- `gig.minAge`, `gig.price`, `gig.notice` y `gig.origin` (`{site, url, fetchedAt, details?}`; `details` es el sitio de entradas cuando de ahí salieron los artistas o la edad) son opcionales: si la fuente no lo dice, no se muestra nada.
- `agendaGigs` son todas las publicadas y `agendaInfo` trae sitios, última actualización y último día. `EXPO_PUBLIC_AGENDA=fixture` cambia la agenda por la de las pruebas.
- `@/lib/dates`: `dayKey(ms), addDays, dayParts(key) → {weekday, weekdayShort, day, month, year}, formatDayLong` "Viernes 18 de septiembre", `formatDayRelative(key, now)` "Hoy", "Mañana" o el día largo, `formatHour` "20 h", `formatClock` "20:05", `formatDateTime` "Viernes 18 de septiembre · 20 h". `formatDayLong` y `formatDateTime` aceptan `now` y entonces suman el año si no es el actual: se usa en Sumar fecha y en las fechas propias. No usar `toLocaleString`.

## Estado (`@/store`)

`useStore(selector)`, `useActions()`, `useGetState()` (el estado del momento, para seguir después de un `await confirm`), `useNow()` (se actualiza solo; usarlo en vez de `Date.now()`), `useAppState()`. Se guarda solo. Las acciones son sincrónicas y toleran doble toque.

En web lo guardado se comparte entre pestañas (`storage.web.ts`). Antes de cada acción y de cada guardado se lee lo último, y la acción se aplica encima. Junto al estado se guarda `seen`, hasta qué acción de cada pestaña incluye: si dos guardan a la vez, la que ve que falta lo suyo lo repite. Si solo cambia el orden, vale lo último guardado. Los bloqueos y reportes se guardan en el momento y no se pierden al juntar dos versiones; desbloquear y empezar de cero también valen para todas las pestañas. Por eso una acción nueva tiene que ser una función del estado que recibe, dentro de `run` o `change`, sin leer `state` de afuera.

`s.network` es la condición que vale para todas las pantallas y reglas. En web, si el teléfono pierde internet de verdad (`connection.web.ts`, con `navigator.onLine`), vale `offline` y tapa lo elegido en Condiciones de prueba; al volver rige otra vez lo elegido, salen los reportes en cola y siguen las búsquedas. Los mensajes sin enviar se reintentan a mano. Lo elegido está en `s.chosenNetwork`, que lee solo esa pantalla, y es lo único que se guarda: el corte es de cada pestaña y se vuelve a mirar al abrir y al volver a la app. En nativo no se detecta.

Lo guardado lleva `VERSION` (hoy 2). Al pasar de la 1 se descartan planes, chats y guardadas de las fechas de ejemplo que ya no existen; el perfil, las fechas propias y los bloqueos quedan.

Al iniciar, `useStartup()` distingue `failed` (no se pudo leer: no se toca nada y se ofrece reintentar), `recovered` (estaba dañado: se aparta una copia, se empieza de cero y se avisa) y `newer` (lo guardó una versión más nueva: no se lee ni se escribe más y se ofrece actualizar). A `newer` también se pasa con la app abierta, si otra pestaña se actualizó. `useGetStartup()` da el estado del momento, para después de una espera.

### Selectores

| Selector | Devuelve |
| --- | --- |
| `selectAgenda(s, now, genre?)` | `{status:'ready'\|'offline'\|'error', days:{key,gigs}[], total}`. Solo los días con fechas; la pantalla arma las semanas con `weeksFrom`. Después de medianoche, lo que empezó anoche sale de la agenda, salvo que haya un plan: ese va bajo hoy hasta que termina. Sin pendientes ni terminadas; las canceladas siguen, con su estado. `error` → `ErrorState` con `onRetry={() => setNetwork('normal')}`. |
| `selectAgendaAge(now)` | `{over, stale}`: ya pasaron todas, o los datos tienen más de 7 días |
| `selectGig(s,id)` | `Gig\|null`, también propias o pasadas |
| `gigPhase(gig,now)` | `'upcoming'\|'started'\|'past'` (6 h) |
| `selectCanSearch(s,gig,now)` | aprobada y sin empezar |
| `seekersLabel(s,gig)` | `null` con 0, "Hay gente buscando" con 1 o 2, "N buscan segunda" desde 3. **Nunca mostrar `baseSeekers`.** Es simulado: el detalle lo aclara al lado. |
| `selectLineup(gig)` | quiénes tocan; vacío si es lo mismo que el nombre de la fecha |
| `selectIsSaved(s,gigId)`, `selectSavedGigs(s,now)` | |
| `selectOwnGigs(s)` | cargadas por el usuario, con `status` pending/approved/rejected/cancelled y `rejectionReason` |
| `selectPlan(s,id)`, `selectPlanForGig(s,gigId)` | la segunda, solo activo |
| `selectPlans(s)` | `{active, past}` |
| `selectPlanPeople(plan)` | personas de la propuesta en curso o del plan |
| `selectReportablePeople(plan)` | todas las del plan, para reportar aun después de salir o bloquear |
| `selectPendingProposals(s)` | planes `proposed` |
| `selectChats(s)`, `selectChat(s,id)` | la lista excluye los cerrados |
| `selectMessages(s,chatId)` | **usar esta, no `chat.messages`**: respeta cierre y bloqueos |
| `selectUnread(s,chatId)`, `selectTotalUnread(s)` | |
| `selectPerson(id)`, `selectBlockedPeople(s)` | |
| `selectCanLeave(s,plan)`, `needsReconfirm(plan,gig)` | |

Copys: `planStatusLabel(plan)`, `noticeLabels[plan.notice]`, `refusalLabels[reason]`, `reportCategories`.

En Fechas, las flechas cambian también la lista: al primer día con fechas de esa semana, o al primero si no hay, y ahí dice "No hay fechas esta semana". Deslizar la tira no mueve la lista, ni bajar por la lista mueve la tira. Con un filtro y nada más adelante, ofrece la última fecha anterior.

`genreCounts(days)` (`@/features/fechas/agenda`) da las cantidades del filtro. Contarlas sobre la agenda sin filtrar.

### Plan

```
searching ─► proposed ─► waiting ─► confirmed ─► ended
    ▲  (rechazo o no se completó) │       │ quedan dos
    └────────────────────────────┘       ▼
                                      paused ─► confirmed (mode 'one')
```

`stalled`: buscando sin nadie más para proponer; borra `notice`. `endReason`: cancelled, left, blocked, dissolved, expired, done. `notice`: proposal-dissolved, group-changed, pair-dissolved; se descarta con `dismissNotice`. `memberIds` no incluye al usuario. **No mostrar `proposal.acceptedIds`** (delata a quien falta): decir "Esperando respuestas". No decir quién rechazó, salió o bloqueó.

### Cambios en una fecha

`s.gigChanges[gigId]` guarda un horario nuevo o una cancelación, y `selectGig` ya los trae aplicados. `plan.startsAt` es el horario que la persona aceptó: si la fecha tiene otro, `needsReconfirm` es verdadero y el plan pide `reconfirmPlan` o salir. Las respuestas del resto al cambio no se simulan.

### Acciones

| Acción | Resultado y semántica |
| --- | --- |
| `saveProfile(input)` | `{ok:true} \| {ok:false, errors}`. Sirve para alta y edición. `input.adult` debe ser `true`. También `validateProfile(input)`. |
| `saveSignup(step, form)` | guarda el alta a medio completar; se borra al crear el perfil |
| `skipOnboarding()` | solo mirar |
| `toggleSaved(gigId, saved?)` | sin `saved` alterna |
| `startSearch(gigId, mode)` | `{ok:true, planId} \| {ok:false, reason}`. Si ya hay plan activo devuelve ese. La propuesta llega en ~3,5 s. En pantallas, antes preguntar con `useSameNight()`: si hay otro plan activo esa noche avisa y deja seguir. No se propone a quien ya está en otro plan de esa noche. |
| `cancelSearch(planId)` | en searching, proposed o waiting. `false` si ya no había búsqueda: **no decir que se canceló**. En pantallas usar `useStopSearch`. |
| `acceptProposal(planId)` | `{ok} \| {ok:false, reason}`. Pasa a waiting; el resto responde en segundos y ahí se crea el chat. |
| `declineProposal(planId, proposalId)` | sigue buscando con otras personas; nadie se entera. En waiting retira la aceptación. `false` si esa propuesta ya no está. |
| `dismissNotice(planId)` | |
| `continueAsPair(planId)` | en paused; falta que acepte la otra persona (`plan.pairAccepted`) |
| `reconfirmPlan(planId)` | acepta el horario nuevo de la fecha |
| `leavePlan(planId)` | corta el acceso al chat. Para buscar otro grupo: `leavePlan` y `startSearch`. |
| `acceptChatNotice()` | aviso previo al primer chat (qué se analiza). Hasta aceptarlo (`s.chatNoticeAccepted`) no se envía. |
| `sendMessage(chatId, text, {confirmed}?)` | ver abajo |
| `retryMessage(chatId, id)`, `discardMessage(chatId, id)` | para mensajes `pending`; `discard` también `held` |
| `markRead(chatId)` | al abrir y cuando llegan mensajes |
| `blockPerson(id)`, `unblockPerson(id)` | inmediato, incluso sin conexión. De a dos termina el plan; en grupo separa, y si quedan dos pausa. No reporta. |
| `submitReport(target, category, text?)` | id. Independiente de bloquear. Sin conexión queda `queued`. Se guarda solo en el teléfono: no decir que alguien lo recibió. |
| `updateDraft(patch)`, `clearDraft()` | borrador de Sumar en `s.draft` (`imageUri`, con `imageRatio`, `cover`, `lineup` y `ticketUrl` son opcionales). El formulario lee todo de ahí, así que cualquier dato que llegue por `updateDraft` aparece cargado y editable, y lo opcional se despliega solo si trae algo |
| `submitGig({confirmDistinct}?)` | envía `s.draft`: `submitted {gigId}` · `invalid {errors}` · `duplicate {gigId}` (mismo nombre, lugar y horario: ofrecer sumarse; `confirmDistinct` no lo saltea) · `maybe-duplicate {gigId}` (preguntar y reenviar con `confirmDistinct`; en la misma sala y noche: mismo nombre a otra hora, una banda en común, aun con errores de tipeo, o cualquier nombre a 2 horas o menos; en otra sala del complejo Niceto, o si un lugar se marcó a mano, solo por nombre o banda) · `refused {reason}`. También `validateSubmission(draft, now)`. |
| `editSubmission(gigId)` | copia al borrador una propia pendiente o rechazada (`isEditable`). En pantallas usar `useCorrectGig`, que pregunta antes de reemplazar otro borrador. Al reenviarla conserva el id; una rechazada, también si se carga de nuevo igual sin pasar por Corregir. |
| `withdrawGig(gigId)` | borra una propia pendiente y su corrección a medio hacer. `false` si ya no estaba pendiente. En pantallas usar `useWithdrawGig`, que confirma. |
| `setNetwork('normal'\|'empty'\|'offline'\|'error')`, `setOthers('accept'\|'decline')`, `resolveSubmission(gigId,'approved'\|'rejected')`, `changeGig(gigId,'rescheduled'\|'cancelled')`, `simulateMemberLeaves(planId)`, `simulateBadMessage(planId)`, `reset()` | solo para Condiciones de prueba (salvo reintentar). `reset()` devuelve promesa; después `router.replace(routes.onboarding())`. |

`reason`: needs-profile, offline, error, unavailable.

`sendMessage` devuelve:

- `sent` / `pending` (sin conexión): limpiar el campo.
- `held`: retenido, no se entregó. Limpiar y mostrar el estado en el mensaje.
- `warn {message}`: no se envió. Conservar el texto y ofrecer cambiarlo o reenviar con `{confirmed:true}`.
- `blocked {message}`: enlaces, no se puede forzar. Conservar el texto.
- `rejected {reason}`: closed, paused, empty (sin ningún carácter visible), too-long (`MAX_MESSAGE` 500), notice, duplicate (doble toque: ignorar).

Lo escrito sin enviar queda en el campo de ese chat mientras la app está abierta (`drafts.ts`); en web, también si la página se recarga. Ahí `pruneDrafts` borra lo escrito para chats cerrados, archivados o que ya no existen, y para los que quedaron en pausa por un bloqueo. Al bloquear a alguien de un chat, `DraftCleaner` vacía lo escrito ahí aunque el grupo siga abierto, desde cualquier pantalla o pestaña, porque pudo estar dirigido a esa persona. En web cada pestaña anota los bloqueos que ya vio, así que también lo vacía si se recarga después de un bloqueo hecho en otra. Si alguien se baja por su cuenta, lo escrito queda. Si un `pending` no se puede reintentar, `unsentReason` dice por qué: archivado, en pausa o sin conexión.

`message.author`: `'me' | 'system' | {personId}`. `chat.status`: open, paused, closed, archived (solo lectura, 24 h después de la fecha; se borra a los 30 días).

### Sumar fecha

Obligatorios: nombre, lugar, día y hora. Sin imagen va una portada: el formulario muestra la que da `draftCover(s)` y "Cambiar portada" abre la serie, que se elige con un toque y se guarda en `draft.cover`. Al enviar queda en `gig.image` la que se veía y vuelve al corregirla. Si hay imagen, gana la imagen; la portada viaja con ella en `gig.image.cover`, vuelve al quitarla y la reemplaza si el archivo se pierde. El lugar se elige con un toque en la lista; "No está en la lista" abre el mapa, que no acepta casas ni puntos fuera de CABA. Si el punto o el nombre se parecen a una sala de la lista, la ofrece; si el nombre es dudoso ("Casa de Marta"), pregunta si está abierto al público. Toda fecha enviada nace con quien la cargó buscando segunda: el formulario lo informa, no lo pregunta. Si la fecha ya existe, la acción principal busca segunda ahí con la preferencia del perfil y vacía el borrador; "Es otra fecha" queda como segunda opción salvo que los datos sean idénticos. Lo enviado queda `pending`, lo ve solo quien lo cargó y la pantalla aclara que en esta versión no se comparte ni se revisa.

Mientras está pendiente se puede corregir o borrar desde la fecha. Después de corregir, "Ver la fecha" vuelve a la que ya estaba abierta. Mis planes lista en "Fechas que sumaste" las propias que no estén ya en un plan o en Guardadas, también las aprobadas; al empezar pasan a Anteriores.

El nombre, el lugar y quiénes tocan no admiten contactos, enlaces ni insultos: `publicTextError` dice cuál de esas cosas parece. El nombre y el lugar necesitan una letra o un número. Un texto demasiado largo no se corta: se avisa.

En web, la imagen se guarda sobre fondo blanco (`white-background.web.ts`), porque un PNG transparente en JPEG queda negro. En el teléfono falta probarlo.

Leer el flyer para completar los datos necesita servidor: está en el plan y la app no lo ofrece.

## Teclado en la web

- `KeyboardProvider` (`keyboard.web.tsx`) escucha `visualViewport`. Con un campo enfocado y al menos 120 px menos de alto, achica `body` a lo visible y lo corre con `transform` hasta donde Safari movió la página. Pantallas, hojas y la franja de la demo quedan adentro sin hacer nada más. La cuenta está en `keyboard-frame.ts`.
- `useKeyboardOpen()` dice si está abierto. Mientras tanto `useSafeAreaInsets().bottom` vale 0 y `useWindowDimensions().height` ya descuenta el teclado.
- `useKeyboardTight()` dice si quedan menos de 260 px, como con el teléfono acostado. Ahí se esconden `Header`, los avisos de arriba, la franja de la demo y el pie de `Screen`: queda solo lo que se escribe, y al cerrar el teclado vuelve todo. Si se escribe en el pie, como en el chat, pasale `footerField` a `Screen`.
- `KeyboardKeep` envuelve los botones que no deben cerrar el teclado: Enviar, Enviar igual y Sumar banda. Si el botón se puede apagar, pasale también `disabled`. `KeyboardDragArea` lo cierra al arrastrar una lista.
- Los campos llevan letra de 16 o más: con menos, Safari agranda la página al enfocarlos.
- `useSheetFocus` (`sheet-focus.web.ts`) suelta el foco apenas se cierra una hoja. El `Modal` de react-native-web lo retiene durante el fundido y se llevaba lo que se escribía en otro campo.
- En nativo nada de esto actúa: sigue `react-native-keyboard-controller`.

## Mapa en la web

- Servicio: OpenFreeMap, sin clave ni registro. Dominio para la política de contenido: `connect-src https://tiles.openfreemap.org`; además `worker-src 'self'`. La atribución llega con sus datos y tiene que verse siempre.
- `venue-map.web.tsx` es la parte liviana (estados, zoom, avisos). `street-map.ts` y `street-map-style.ts` van aparte con MapLibre GL (BSD de 3 cláusulas).
- El worker está copiado en `public/mapa`. Al actualizar `maplibre-gl`: copiar `dist/maplibre-gl-worker.mjs` con el número de versión en el nombre, sin la línea `sourceMappingURL`, y cambiar `MAP_VERSION`.
- Las salas cercanas se agrupan con un número; tocarlo acerca. Donde no llegaron las calles no se puede marcar.
- Al abrir tiene que llegar algún mosaico con calles o agua: si no, es una falla. Si falta alguno a la vista, avisa con Reintentar, y el aviso se va solo cuando ya no falta. Un punto fuera de la Ciudad no acerca el mapa. Si las letras tardan más de 6 segundos, usa las del teléfono.
- El mapa ocupa todo el alto libre hasta que hay campos para completar; con un punto marcado se achica para que entren Nombre y Dirección. Al cambiar de alto queda fijo el borde de arriba y solo se mueve si el punto quedaría tapado. "Usar este lugar" está deshabilitado hasta que haya un punto o una sala elegida; con un punto incompleto, tocarlo muestra qué falta.
- Los créditos van completos en una franja opaca de lado a lado, abajo del mapa. En pantallas angostas ocupan dos renglones y los botones de zoom suben y van en fila.
- Mientras se escribe, el mapa se esconde si no llega a 120 px. Con el teléfono acostado, "Usar este lugar" va después de los campos.
- En las pruebas, `e2e/mapa.ts` contesta por el servicio: no usan internet.

## Instalar desde la web

- `public/manifest.json` usa rutas relativas. `public/index.html` las lleva desde la raíz, porque la misma página se sirve en cualquier ruta; `publicar-web.mjs copiar` les agrega `/segunda` y `armar` comprueba que exista todo lo que piden.
- Vista previa al compartir el enlace: `public/compartir.png` (1200 × 630), hecha con `node scripts/compartir.mjs`. Tiene que ser PNG y pesar menos de 300 kB. `copiar` le pone la dirección completa, porque WhatsApp no acepta una relativa.
- Logo: los trazos están en `src/components/logo-paths.ts` y no dependen de una fuente. Los usan `Logo`, `scripts/logo.mjs` y `scripts/compartir.mjs`. Si cambian, correr `logo.mjs`, `iconos.mjs` y `compartir.mjs`, en ese orden.
- Íconos: `node scripts/logo.mjs` dibuja los de `assets` y `node scripts/iconos.mjs` achica `assets/icon.png` para la web. El mismo dibujo sirve para `maskable`: entra en el círculo del 80 %. El frente de Android entra en el del 66 %.
- La barra de estado de iPhone va en `black`, no en `black-translucent`: con esa, iOS 26 y 27 dejan una franja sin pintar abajo (bugs.webkit.org 313800). El estilo queda fijo al agregar el ícono: si se cambia, hay que borrarlo y agregarlo de nuevo.
- `useInstall()` (`install.web.ts`) dice cómo se instala en ese navegador, o `way: null` en una computadora o si ya está instalada. `InstallOffer` va en el primer paso del alta y no vuelve una vez cerrada; `InstallRow` queda en Perfil. En nativo no muestran nada.
- En iPhone, Safari y el ícono no comparten lo guardado. En Android sí, y por eso la pestaña sabe si ya se instaló.
- Sin service worker.

## Versión nueva en la web

- `app-version.web.ts` compara el archivo principal que pide la página publicada con el que está corriendo: al abrir, al volver, cada 15 minutos y si falla la carga del mapa o una pantalla.
- Si nadie tocó nada desde que se abrió, o desde que se volvió a una pestaña principal, recarga sola. Si no, `UpdateBanner` lo avisa dentro de `Screen`.
- Solo recarga sola con el inicio en `ready`: si no, taparía un aviso sobre lo guardado.
- Antes de recargar pide la página y comprueba que llegue la app. Sin conexión no recarga: el aviso lo dice y ofrece reintentar.
- Después guarda el estado. Si no pudo, no recarga. Fuera de `StoreProvider`, como en `ErrorBoundary`, se guarda con `flushAppStore`. Si ya recargó por esa versión y sigue la vieja, avisa y no repite.
- `useUnsaved(hay)` (`@/lib/unsaved`) declara algo escrito que se perdería: mientras tanto no se ofrece recargar. `useConfirmDiscard` ya lo incluye. Una pantalla nueva con campos que no se guarden solos tiene que usar uno de los dos.
- `publicar-web.mjs armar` anota en `_expo/propios.json` los JS de esa versión, y `subir` conserva además los de la publicada antes, para quien la tenga abierta. Sin esa lista, `subir` se detiene.
- Un cambio solo en `index.html` o en `public/` no cuenta como versión nueva.

## Reglas de producto

Alias y avatar de catálogo, nunca fotos ni nombres reales. El alias no acepta insultos sueltos y necesita al menos una letra o un número. No mostrar ni preguntar género de la persona. Grupo primero y por defecto. Solo texto en el chat. Bloquear y reportar siempre a mano y separados. El filtro del chat reconoce solo casos graves y se le pasan otros: no prometer que detecta todo, ni estafas. No decir que hay verificación, revisión o moderación reales. El alta, Perfil y el detalle aclaran que las fechas son reales y la gente es simulada. Cada fecha muestra su fuente y enlaza a la página original. Sin logos ni fotos de salas o bandas, ni nada que sugiera un acuerdo con ellas. Flyers, solo en la prueba privada: antes de compartir o publicar, `npm run flyers -- --quitar`. Sin emojis, degradés, brillos, tarjetas dentro de tarjetas ni textos decorativos. Lima solo para acción y estado.
