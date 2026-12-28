// Guarda de divergencia entre o contrato compartilhado e a superficie de tipos
// que os pacotes publicam.
//
// Este arquivo nao emite codigo: ele existe para que `yarn typecheck` falhe se
// `01-build-time/mfe-*/types/index.d.ts` deixar de casar com
// `shared/contracts/mount.ts`. E tambem a demonstracao literal de
// `contractCheckedAt: "build"` — nesta forma o compilador do shell enxerga a
// assinatura do micro frontend e recusa o build quando ela muda.
import type { MountFn as PackagedAgendaMount } from 'mfe-agenda'
import type { MountFn as PackagedExamesMount } from 'mfe-exames'
import type { MountFn as SharedMountFn } from '@shared/contracts/mount.ts'

type AssertAssignable<Target, Source extends Target> = Source

export type AgendaMatchesShared = AssertAssignable<SharedMountFn, PackagedAgendaMount>
export type SharedMatchesAgenda = AssertAssignable<PackagedAgendaMount, SharedMountFn>
export type ExamesMatchesShared = AssertAssignable<SharedMountFn, PackagedExamesMount>
export type SharedMatchesExames = AssertAssignable<PackagedExamesMount, SharedMountFn>
