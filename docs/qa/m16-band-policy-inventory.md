# M16 #95 — inventario parcial de entradas políticas (M0/M2)

Revisión estática 2026-12-02, control `68c857150bce5a69eb0e499884ac671385006a39`; bloque de incursiones contrastado literalmente con la candidata dependiente #102 `de704fdf87cff60c085c354534f967dabd0aff63`. No es una certificación de aislamiento ni una nueva política. No marcar M0 ni M2 completados. R13/R21 y CI vigente siguen obligatorios. Las tarjetas 5.0, 5.7, 7.1, 7.7 y 6.3 describen mecanismos y dependencias futuras, no autorizan iniciar asamblea/rivalidad ni re-pin.

## Fronteras que preservar

| Entrada / responsabilidad | Mantener en supervivencia y coordinación | Separar antes de activar un interruptor |
| --- | --- | --- |
| BandSystem.daily | Orden de llamadas y cache de miembros, elección ordinaria para coordinar, planBuildings/directWork, territorios, reubicación y adopción | Sucesión real, golpes, rebelión, tributos, decisiones de guerra, incursiones, efectos institucionales de la jefatura. No saltar la clase entera. |
| considerRelocation / bestKnownFoodPlace | Escasez, hambre, seguridad, memoria personal, agua, mayoría y destino real; ledger foodFailureSince | No confundir voto de supervivencia con asamblea avanzada. Conservar umbrales y orden. |
| considerComarcaMigration | Agua, hambre, capacidad, conocimiento y seguidores; transferencia por coordinador | Hostile_stronger_neighbour y exile son motivos adicionales; auditar M7 sin borrar huida por necesidad. |
| considerExile / considerAdoption / Simulation.removeBandMembership | Integridad persona-hogar-banda y regreso de cautivos; adopción y pertenencia tienen consecuencias de permisos | Separar decisión punitiva por facción/tribunal de mutaciones canónicas. No bloquear reasignación de afiliación ni aplicar un perdón automático. |
| markTerritory / territoryOwnerAt | Titularidad, acceso, límites espaciales y permisos de construcción/almacén | considerTerritory/considerTerritorialRelations modifica opinión entre bandas, no propiedad; auditar lectores de standing antes de apagarlo. |
| assignJobs / assignJob | Oficios, recolección, producción, coordinación ordinaria, guardia si se permite defensa | Soldado remunerado por templo, rango avanzado, coerción y servidumbre: no apagar toda asignación de trabajos. |
| BandOrganizedRaids | Reutiliza órdenes, aptitud física, memoria, conocimiento, caminos y propiedad | Solo planificación por agravio o necesidad, grupos, marcas raidingBandId/raidingUntil, cola remota y cooldown; no desactivar gather/take/attack/sabotage por nombre de forma indiscriminada. |

## Entradas verificadas estáticamente

Rutas: [Simulation.ts](https://github.com/Jonamarti/dynasty_game/blob/68c857150bce5a69eb0e499884ac671385006a39/src/sim/core/Simulation.ts), [Authority.ts](https://github.com/Jonamarti/dynasty_game/blob/68c857150bce5a69eb0e499884ac671385006a39/src/sim/social/Authority.ts), [SocialSystem.ts](https://github.com/Jonamarti/dynasty_game/blob/68c857150bce5a69eb0e499884ac671385006a39/src/sim/social/SocialSystem.ts), [Brain.ts](https://github.com/Jonamarti/dynasty_game/blob/68c857150bce5a69eb0e499884ac671385006a39/src/sim/ai/Brain.ts), [ActionSystem.ts](https://github.com/Jonamarti/dynasty_game/blob/68c857150bce5a69eb0e499884ac671385006a39/src/sim/systems/ActionSystem.ts), [WorldRaids.ts](https://github.com/Jonamarti/dynasty_game/blob/68c857150bce5a69eb0e499884ac671385006a39/src/sim/world/WorldRaids.ts).

| Entrada | Mutación / riesgo observado | Prueba de oportunidad necesaria antes de registrar módulo |
| --- | --- | --- |
| Simulation.setTaxRate (3461) | Escribe band.taxRate; hoy comprueba jefatura, tecnología y valor, no política modular. | Jefe autorizado, tasa válida; off rechazo localizado sin mutar; on tasa y tributo/impuesto efectivo en casos separados. |
| Simulation.declare (3509), submit (3551) | setStance, telemetría y crónica; usadas por callbacks de daily y órdenes públicas. | Dos bandas y jefes elegibles: guerra/paz y sumisión con precondiciones reales, off sin stance ni eventos. |
| SocialSystem.emit (450–470) → Simulation.breakPeace (3599) | Acuerdo roto por daño, clearStance, standing, opinión de testigos, crónica; emit también registra testigos y defensa. | Deed físico real: daño/testigo y respuesta permanecen; off no mutación diplomática; no desactivar emit entero. |
| Simulation.command (2324) | Gate actionEnabled antes del RNG; luego consentimiento, captivos/serf, standing, commandRng y preside. consentOnly también lo recorre. | Orden logística propia/ajena, parentesco/jefatura, caso de rango y sobreseñor; off conserva cooperación y permisos, evita autoridad institucional y efectos no permitidos. |
| Simulation.order (4409), Brain.score (1092), ActionSystem.execute (775) | Gates existentes de localBarter por verbo; las incursiones usan take/gather/attack, también verbos de supervivencia. Reanudación de orden (3999+) y compromisos (6861+) requieren cobertura. | Diferenciar origen/intención de la orden, compromiso previo y reanudación; negativa con razón antes de RNG/efectos, positivo de comida, defensa y construcción. No asumir suficiente ocultación de UI. |
| Authority.standingOver (264+) | Autoridad de cabeza de hogar, jefe ordinario y parentesco mezclada con overlord, chiefdom y desigualdad; Simulation.accrueRenown (2142). | Control de cooperación sin rango avanzado; mantener relación y parentesco. Separar prestigio avanzado de autoridad básica, sin cambiar perfil completo. |
| Simulation.assignJob (2860), BandSystem.assignJobs | Puertas de tecnología y trabajo, soldier/templo, compliance draw separado. | Trabajo de comida/construcción y guardia viable, soldado opcional off sin draw ni cargo. |
| Simulation.resolveVerdict (5477), hearComplaint, putToEnvoy, orderAmends, shame, keepDockets (3820–3940) | Juicio, parley, demandas, crónicas, renown y expulsión pueden eludir el gate diario. | Diferenciar reparación personal/grievances de ley, juicio y diplomacia. Revisar acciones complain/parley/make_amends y story. |
| Simulation.step (6346–6383) | daily comparte forestRng, callbacks, refreshTemples. BandSystem conserva mapas persistidos. | Mismo orden y streams en full; off no actualizar impuestos, golpes o guerras, pero sí reubicación, obras y comida. |
| Brain (2762–2790), WorldRaids.orderArrivingRaid (25+) | Captura a partir de marcas de incursión; llegada remota vuelve a escribir marcas y ordena verbos compartidos. WorldRaids.resolveCaravanInterception también transfiere bienes. | Off no generar captura organizada ni despachar, conservar restrain defensivo, heridas y propiedad. M7 requiere auditar coordinador, caravanas y compact/offmap antes de habilitar perfil raíz. |

## Pendiente antes de cerrar M0/M2

- Completar búsqueda de escritores/lectores de bandRelations, chiefId/chiefSince, taxRate, temple, renown, captiveOf, raidingBandId/raidingUntil, dockets, tecnología de instituciones, autoridad y acciones interrumpidas; clasificar productores frente a lectores y UI.
- Revisar restauración de checkpoint y ledgers, transferencias, acción comprometida/preexistente y perfil raíz rechazado; no inventar campos o migraciones antiguas.
- Definir dependencias de gobierno/diplomacia/incursión, decidir qué efectos ordinarios de standing permanecen. Registrar solo módulos con gates ejecutables completos y fixtures on/off positivos/negativos.
- Mantener M3–M7 y las correcciones funcionales #93 independientes. No alterar probabilidades, balance, baselines, RNG ni runtime.

## Follow-up 2026-12-02: royal policy candidate (depends on #109)

- `BandLeadership.selectBandChief` calls royal observation and succession at the existing term seam; `BandPoliticalLeadership.considerPoliticalCoup` reads the same royal predicate before cooldown/plot/leadership mutation. Ordinary chief election and ordinary rebellion remain separate.
- Crown-dependent readers identified directly: `Polity.reignsForLife/governs/civilisationLacks`, `Authority.standingOver`, `BandDiplomacy` stance and submission, `Simulation.takeCaptive/declare/submit/civilisationLacks/authorityContext`, `Hud.foreignRows`. Pass the startup config through those existing contexts rather than deleting technology knowledge. Law-derived government/ownership still active; this is not a switch for law, soldiers, inequality, chiefdom or all authority.
- GitHub code search returned zero results for known definitions. Direct review of the above and Brain, ActionSystem, SocialSystem, main, WorldState, CompactPerson, CompactAuthority, Hud and selected UI files did not establish exhaustive repo coverage. Remaining audit: all readers/writers outside those inspected, especially compact/offmap, research/tech prerequisites, public entry points for institutional justice, persisted pre-existing state and root profiles. Do not mark M0/M2 complete.

## Mechanical extraction: institutional justice

See `src/sim/social/JusticeProcedures.ts` in the candidate based on `b74543cfe4090bf008f2a39f0374e94e4117e401`: the procedures for complaints, parley, public shaming, docket maintenance and manual verdicts are now separate from the canonical Simulation command/exile entry points. `pendingVerdicts` remains owned by Simulation and its existing persistence paths. This is not a switch. A future isolation must still gate `complain` and `parley` score/order/commit/execution and public verdict APIs before queue, testimony, accounting, renown or sanction effects; direct witness learning, personal grievances, debt and voluntary amends stay available. Audit other writers of person.docket/carriedDemand/grievance.lodged and UI readers/restore before registration. No new state or full-profile changes intended; exact CI and pinned runtime required.


## Mechanical extraction: rank and prestige authority

`AuthorityRank.ts` owns the shared middle-rank predicate used by compliance and `Rank.ts`, plus the unchanged rank contribution. `AuthorityPrestige.ts` owns the relative household wealth/renown contribution. The existing accumulator in `standingOver` adds them separately at the same slots (no floating-point regrouping). Future isolation must cover `chiefTermDays`, `BandWorkDirection` head-directed work, the `command`/ `assignJob` rank practice paths and the visible rank model; distinguish elective coordination and household headship. Prestige isolation additionally needs `BandLeadership` election renown, `accrueRenown`, voluntary contribution and other renown writers, not erasure of physical household wealth. Neither optional system is registered by this mechanical slice.


## Mechanical extraction: institutional action handlers

`PoliticalDuesAction.ts` executes the already-gated render transport; `JusticeActions.ts` executes complaint/parley and selects the existing grievance. Common action movement, refusal/interruption/finish, module gate and dispatch stay in ActionSystem. Direct personal make_amends, witness observation, eating, physical storage and other transfers remain separate. A future justice module must still gate its actual producers in Brain/ActionCatalog, public orders/commands, committed execution, procedure callbacks, pending verdict APIs and daily docket maintenance; extraction is not yet a switch.

## Mechanical extraction: public diplomatic and fiscal procedures

`DiplomaticProcedures.ts` owns the existing government declaration, tributary submission and treaty-break effects. Simulation retains canonical authorization, public APIs and the witnessed deed callback. `BandPoliticalDues.ts` additionally owns setBandTaxRate and the deterministic tribute store selection. This is not a new switch. Daily policy, public API, treaty-break and raw stance writers/readers must be audited together before a diplomacy ablation. Do not disable SocialSystem.emit, territorial ownership, ordinary permission, temple sharing, physical capture/defense or food logistics by disabling treaties. No additional gating or policy change in this extraction.

## Mechanical extraction: institutional justice scoring

`InstitutionalJusticeScoring.ts` owns the existing complaint/parley opportunity generation, distinct from direct amends and personal peacemaking. Brain still owns its neighbour discovery, shared weighting, deterministic candidate ranking, score ordering, choice RNG and final action dispatch. This is not a switch. Combined with JusticeProcedures and JusticeActions, the institutional justice boundaries are now visible at score, execution and effect layers; catalog/public entries, persisted dockets and daily producers still need explicit audit and positive/negative gate fixtures before registration.

## Mechanical extraction: research lifecycle (preparation only)

`ResearchLifecycle.ts` owns the existing conception, practice settlement, abandoned ideas, trials/proof and refinement. KnowledgeSystem retains daily ordering, situated notice/eligible route readers, observation and teaching, acquisition from records, hearth/conversation lessons and the public advance facade. Person remains the owner of ideas/tech levels. Proof still generates existing food beliefs; do not treat them as optional food access. Before a research ablation, audit ActionSystem ponder/discuss/prototype, Brain/catalog, Person.noteDid practice, record reminders, research effects on techPower, current checkpoints and basic skill/technology learning. No new switch or M4 gate.

## Mechanical extraction: organized raid scoring (preparation only)

RaidCaptureScoring.ts owns the existing raid-specific capture opportunity; independent defence and restraint, physical holding, capture and escape remain shared. Raid producers, committed orders, other scoring paths, execution and persistence require a complete audit before an organized warfare switch. No M5 acceptance.

## Mechanical extraction: story transmission (preparation only)

`StoryTransmission.ts` owns the existing story count, selection loop and shared retelling, not the general conversation. Public entry guard, witnessed deed effects, direct amends, beliefs, place memory, companionship, work and family remain outside. Raw gossip selection in Memory/Brain/ActionCatalog, directed slander/praise, news travellers and other transmission channels still need inventory before a gossip switch. Current `CONVERSATION_MODES.greet.stories` is 1 despite older prose saying zero; this slice keeps the observed code contract and does not tune it. No M3 gate completed.

## Mechanical extraction: institutional serf ownership and upkeep

`SerfInstitution.ts` owns the post-capture institutional ownership assignment, extinct-house inheritance and trusted collective revolt. It delegates release through Simulation's existing escape path. Keep physical bind/hold/capture, ordinary captive labour, rescue/ransom, child adoption and individual escape distinct. Before any institutional coercion switch, audit the command refusal predicate, Brain's serf household delivery routing, state writers in life/estate/capture/escape and persistence, and existing law/crown dependencies; do not infer general coercion or all captivity is disabled. No new switch or M2 acceptance.

## Mechanical extraction: institutional storage preference (preparation only)

InstitutionalStorageScoring.ts isolates destination preference for serf-owned work, surplus temple deposits, soldier rations and elite status. Brain keeps ordinary home lookup, food/item capacity, property permission, larder ranking, scoring and telemetry. Audit temple/serf state producers, physical transfer and refusal paths, and soldier job/food biases before switches. Existing elite offset is uniform across eligible stores; investigate separately, do not tune in a parity extraction.

## Mechanical extraction: institutional food accounting (preparation only)

InstitutionalFoodAccounting.ts isolates temple-specific telemetry and ledger credit after actual same-band food transfer. Shared food_stored_own, owner/capacity checks, physical movement, refusal and finish remain in ActionSystem. Audit other temple feast/ledger and job paths before enabling switches. No M2 closure.

## Mechanical extraction: directed gossip execution (preparation only)

DirectedGossipAction.ts owns praise/slander timing and story/deed dispatch. Shared approach, interruption, refusal, completion, witness effects and actual tellStory stay with their existing owners. Audit explicit commands, autonomous scoring, committed orders, ordinary conversation story selection and cross-comarca news before a gossip switch; do not disable practical knowledge, family or firsthand observation.


## Mechanical extraction: directed gossip scoring (preparation only)

DirectedGossipScoring.ts isolates the existing slander/praise candidate generation while Brain retains companion selection and ordinary news-based conversation. The latter remains a separate audit target alongside explicit action entry and committed orders, story transmission and regional news before a gossip ablation. No M3 closure.

## Mechanical extraction: ordinary conversation news incentive (preparation only)

ConversationNewsScoring.ts owns the listener-blind strongest-story snapshot and known-event weight, with the original NEWS_PULL and NEWS_URGE coefficients. Brain keeps the ordinary social score, candidate ranking and family/need terms. No per-listener fallback, floor or RNG changes. This is a preparatory boundary, not a gossip switch: audit explicit and committed actions, SocialSystem story budget and public tellStory, cross-comarca news/captive/spouse callers, existing memory and persistence. SocialSystem.converse must continue settling relationships and sharing beliefs and useful places even in a future no-rumor profile.

## Mechanical extraction: requested witness testimony (preparation only)

WitnessTestimony.ts separates requested defence and investigation testimony from elective retelling: a fresh offender lead is passed even when no firsthand story remains; only matching firsthand witness memories are relayed for investigation. The shared SocialSystem.tellStory primitive remains unchanged. Do not remove testimony by globally gating that primitive. Defence, investigation, practical learning, firsthand observation and trader-news policy still need explicit opportunity tests before any module gate. No M3 closure.

## Mechanical extraction: parked trader news relay (preparation only)

TraderNewsRelay.ts selects the same single unshared theft after successful parked-camp exchange and retains the distinct read-only archive subject handle. WorldTrafficCoordinator still owns physical trade, its deed and two directional calls. Existing world-traffic test proves no news on failed barter and real cargo exchange on success. A future module must not disable actual trade or globally gate tellStory: SocialSystem.absorb also makes a spouse widowed only upon learning of their partner's death (body_found/murder), with consequences for family formation. Classify death notification, defensive testimony, firsthand knowledge and practical resource learning before any optional gossip policy. No M3 closure or support for reduced world-root/compact profiles.

## Mechanical extraction: family death-notification effect (preparation only)

DeathNotification.ts names the deceased from body_found/murder and preserves widowhood only after a newly accepted memory. The killer's direct knowledge path remains in emit. Ordinary conversations must still transmit death facts via intermediaries: filtering only for the current listener's spouse would cut the relay before it reaches that spouse. Future reduced profile needs an explicit death-report opportunity in story selection and matching incentives, without granting omniscience, dropping confidence floors, changing memory capacity or inventing a second family-state authority. Murder reports also retain existing witnessed/hearsay reputation and fear effects until a separately reviewed boundary is defined. No current selection gate or M3 closure.
