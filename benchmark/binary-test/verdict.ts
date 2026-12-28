// A logica do teste binario da §5.3, separada da execucao para poder ser
// testada com a falha construida em vez de esperada.
//
// A pergunta: *altero o `mfe-exames` e faco deploy so dele; o shell reflete a
// mudanca sem rebuild?*
//
// A armadilha especifica deste repositorio e um `true` que chega pelo motivo
// errado — porque o shell foi reservido junto, ou porque o navegador leu um
// cache velho. As duas portas estao fechadas por asercao de sanidade, nao por
// atencao: `assertObservationIsSound` DERRUBA a medicao em vez de publicar um
// numero que nao se sustenta.

export interface BinaryTestObservation {
  /** O script de build da forma consegue construir o `mfe-exames` sozinho? */
  readonly independentBuildPossible: boolean
  /** Antes da mutacao, o marcador v1 estava visivel na pagina composta? */
  readonly baselineMarkerVisible: boolean
  /** Antes da mutacao, os bytes servidos continham o literal do marcador v1? */
  readonly baselineServedBytesContainMarker: boolean
  /** Depois de reconstruir e redeployar SO o `mfe-exames`. */
  readonly markerVisibleAfterMfeOnlyDeploy: boolean
  /** Algum arquivo do artefato do shell mudou entre o build limpo e agora? */
  readonly shellArtifactsChanged: boolean
  /** Os bytes servidos pelas origens desta forma contem o marcador novo? */
  readonly servedBytesContainNewMarker: boolean
}

/**
 * Derruba a medicao quando a observacao nao pode sustentar nenhuma resposta.
 *
 * Tres condicoes, e cada uma corresponde a um modo de falha ja visto neste
 * portfolio:
 *
 * 1. Marcador invisivel ANTES da mutacao. Um `false` depois disso nao
 *    significaria "o shell nao refletiu": significaria que a sonda nao enxerga
 *    o marcador em forma nenhuma. Sem este controle, um seletor quebrado
 *    publicaria `false` para todas as formas e pareceria um achado.
 * 2. O literal do marcador ausente dos bytes servidos no baseline. A busca por
 *    texto seria vacua, e `servedBytesContainNewMarker` nunca poderia ser
 *    `true` — um campo que nao tem como variar nao mede nada.
 * 3. Navegador e origem discordando. Se a pagina mostra o marcador novo e
 *    NENHUM byte servido o contem, o navegador leu cache; se os bytes contem e
 *    a pagina nao mostra, a pagina nao esta carregando o artefato que a origem
 *    serve. Nos dois casos a resposta seria sobre outra coisa.
 */
export function assertObservationIsSound(
  observation: BinaryTestObservation,
  formId: string,
): void {
  if (!observation.baselineMarkerVisible) {
    throw new Error(
      `${formId}: the build marker was not visible before the mutation — the probe cannot see it at all, so neither answer would mean anything`,
    )
  }
  if (!observation.baselineServedBytesContainMarker) {
    throw new Error(
      `${formId}: the served bytes did not contain the baseline marker literal — the text search is vacuous and could never report a change`,
    )
  }
  if (observation.markerVisibleAfterMfeOnlyDeploy !== observation.servedBytesContainNewMarker) {
    throw new Error(
      `${formId}: the browser and the origin disagree (page shows new marker: ${String(observation.markerVisibleAfterMfeOnlyDeploy)}, served bytes contain it: ${String(observation.servedBytesContainNewMarker)}) — one of the two is reading something the other is not serving`,
    )
  }
}

/**
 * O booleano que a §5.3 pede.
 *
 * `shellArtifactsChanged` entra NEGADO e isso e metade do teste: refletir a
 * mudanca depois de reconstruir o shell nao e deploy independente, e uma
 * implementacao que reservisse o shell junto responderia `true` sem a
 * independencia que a resposta promete.
 */
export function reflectsWithoutShellRebuild(observation: BinaryTestObservation): boolean {
  return (
    observation.independentBuildPossible &&
    observation.markerVisibleAfterMfeOnlyDeploy &&
    !observation.shellArtifactsChanged
  )
}
