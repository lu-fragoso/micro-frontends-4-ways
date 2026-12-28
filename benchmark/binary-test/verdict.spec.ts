// A falha construida de proposito.
//
// Este portfolio ja publicou, duas vezes, testes que passavam por um motivo
// diferente do que o nome prometia. Os casos abaixo constroem cada modo de
// falha do teste binario e confirmam que ele fica vermelho — porque "o teste
// passou" so vale alguma coisa depois de alguem ter visto o teste falhar.

import { describe, expect, it } from 'vitest'
import {
  assertObservationIsSound,
  reflectsWithoutShellRebuild,
  type BinaryTestObservation,
} from './verdict.ts'

const SOUND_AND_POSITIVE: BinaryTestObservation = {
  independentBuildPossible: true,
  baselineMarkerVisible: true,
  baselineServedBytesContainMarker: true,
  markerVisibleAfterMfeOnlyDeploy: true,
  shellArtifactsChanged: false,
  servedBytesContainNewMarker: true,
}

const SOUND_AND_NEGATIVE: BinaryTestObservation = {
  ...SOUND_AND_POSITIVE,
  markerVisibleAfterMfeOnlyDeploy: false,
  servedBytesContainNewMarker: false,
}

describe('reflectsWithoutShellRebuild', () => {
  it('answers yes when the marker arrived and no shell artifact moved', () => {
    expect(reflectsWithoutShellRebuild(SOUND_AND_POSITIVE)).toBe(true)
  })

  it('answers no when the marker did not arrive', () => {
    expect(reflectsWithoutShellRebuild(SOUND_AND_NEGATIVE)).toBe(false)
  })

  // A armadilha nomeada no plano: um `true` que chega porque o shell foi
  // reconstruido e reservido junto. O booleano NAO pode sobreviver a isso.
  it('answers no when the shell artifacts changed, even with the marker visible', () => {
    expect(
      reflectsWithoutShellRebuild({ ...SOUND_AND_POSITIVE, shellArtifactsChanged: true }),
    ).toBe(false)
  })

  it('answers no when the micro frontend cannot be built on its own', () => {
    expect(
      reflectsWithoutShellRebuild({ ...SOUND_AND_POSITIVE, independentBuildPossible: false }),
    ).toBe(false)
  })
})

describe('assertObservationIsSound', () => {
  it('accepts both sound outcomes', () => {
    expect(() => {
      assertObservationIsSound(SOUND_AND_POSITIVE, 'form')
    }).not.toThrow()
    expect(() => {
      assertObservationIsSound(SOUND_AND_NEGATIVE, 'form')
    }).not.toThrow()
  })

  it('refuses to answer when the marker was invisible before the mutation', () => {
    expect(() => {
      assertObservationIsSound({ ...SOUND_AND_NEGATIVE, baselineMarkerVisible: false }, 'form')
    }).toThrow(/not visible before the mutation/)
  })

  it('refuses to answer when the baseline text search finds nothing', () => {
    expect(() => {
      assertObservationIsSound(
        { ...SOUND_AND_NEGATIVE, baselineServedBytesContainMarker: false },
        'form',
      )
    }).toThrow(/vacuous/)
  })

  // Um `true` do navegador sobre bytes que a origem nao serve so pode vir de
  // cache. E a forma mais provavel de este repositorio publicar uma mentira.
  it('refuses to answer when the browser reports a marker the origin does not serve', () => {
    expect(() => {
      assertObservationIsSound(
        {
          ...SOUND_AND_POSITIVE,
          markerVisibleAfterMfeOnlyDeploy: true,
          servedBytesContainNewMarker: false,
        },
        'form',
      )
    }).toThrow(/disagree/)
  })

  it('refuses to answer when the origin serves a marker the page never shows', () => {
    expect(() => {
      assertObservationIsSound(
        {
          ...SOUND_AND_NEGATIVE,
          markerVisibleAfterMfeOnlyDeploy: false,
          servedBytesContainNewMarker: true,
        },
        'form',
      )
    }).toThrow(/disagree/)
  })
})
