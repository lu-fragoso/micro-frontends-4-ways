// Os pontos de entrada que esta forma anexa ao `window`.
//
// Declarados `unknown` DE PROPOSITO. O shell e os dois micro frontends sao
// compilados separadamente, em tres bundles que so se encontram no navegador:
// nada — nem o compilador, nem o runtime — verifica que a funcao que chegou no
// `window` tem a assinatura de `MountFn`. O `as` que o shell escreve para
// usa-la e uma AFIRMACAO dele, nao uma verificacao.
//
// Tipar estes campos como `MountFn` aqui daria ao leitor a impressao oposta, e
// seria a mesma classe de erro que este portfolio ja publicou duas vezes: um
// campo que parece verificado e nao e. E a diferenca gravada em
// `forms[].contractCheckedAt`.
export {}

declare global {
  interface Window {
    renderAgenda?: unknown
    renderExames?: unknown
    __MFE_BUS__?: unknown
  }
}
