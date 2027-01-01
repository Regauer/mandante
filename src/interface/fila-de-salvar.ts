/** Uma gravação por vez. Quem pede no meio de outra entra na fila e grava depois, com o que mudou até lá; vários automáticos na fila viram um só.
 * O pedido "de antes" (com a preparação do jogo aberta) não precisa de fila: se já há gravação, ela basta. Devolve se deu certo. */
export function filaDeSalvar(gravar: (auto: boolean, antes: boolean) => Promise<boolean>) {
  let ultima: Promise<boolean> | null = null, esperando: Promise<boolean> | null = null;
  return (auto: boolean, antes = false): Promise<boolean> => {
    if (ultima && antes) return ultima;
    if (auto && esperando) return esperando;
    const anterior = ultima;
    const minha: Promise<boolean> = Promise.resolve(anterior).then(() => { if (esperando === minha) esperando = null; return gravar(auto, antes); }).catch(() => false).then((deu) => { if (ultima === minha) ultima = null; return deu; });
    if (anterior && auto) esperando = minha;
    return (ultima = minha);
  };
}
