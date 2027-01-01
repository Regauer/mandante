/** Configurações do jogo: o básico à vista, o avançado a um clique. */
import { OPCOES_DINHEIRO } from '../aplicacao/comeco';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { useState, type ReactNode } from 'react';
import { PARADAS } from '../aplicacao/paradas';
import { Janela } from './componentes';
import { mudarPrefs, PADRAO, usePrefs, type Preferencias } from './preferencias';

function Escolha<K extends keyof Preferencias>({ chave, valor, opcoes, rotulo, ajuda }: { chave: K; valor: Preferencias[K]; opcoes: [Preferencias[K], string][]; rotulo: string; ajuda: string }) {
  return (
    <Linha rotulo={rotulo} ajuda={ajuda}>
      <div className="segmento" role="group" aria-label={rotulo}>{opcoes.map(([v, n]) => <button key={String(v)} aria-pressed={valor === v} onClick={() => mudarPrefs({ [chave]: v } as Partial<Preferencias>)}>{n}</button>)}</div>
    </Linha>
  );
}
function Linha({ rotulo, ajuda, children }: { rotulo: string; ajuda: string; children: ReactNode }) {
  return <div className="config-linha"><div><strong>{rotulo}</strong><small>{ajuda}</small></div>{children}</div>;
}
const LIGA: [boolean, string][] = [[true, 'Sim'], [false, 'Não']];

export function Configuracoes({ aoFechar, ultimoSave, condicoes, rivais, falencia, paradas }: { aoFechar: () => void; ultimoSave?: string | null; condicoes?: { ligadas: boolean; mudar: (v: boolean) => void }; rivais?: { valor: 'fixo' | 'normal' | 'dinamico'; mudar: (v: 'fixo' | 'normal' | 'dinamico') => void }; falencia?: { valor: ModoJogo['falencia']; mudar: (v: ModoJogo['falencia']) => void }; paradas?: { desligadas: string[]; mudar: (l: string[]) => void } }) {
  const p = usePrefs();
  const [aba, setAba] = useState<'basicas' | 'avancadas'>('basicas');
  return (
    <Janela aoFechar={aoFechar}>
      <div className="config">
        <h1>Configurações</h1>
        <div className="abas" role="tablist">
          <button role="tab" aria-selected={aba === 'basicas'} className={`chip ${aba === 'basicas' ? 'ativo' : ''}`} onClick={() => setAba('basicas')}>Básicas</button>
          <button role="tab" aria-selected={aba === 'avancadas'} className={`chip ${aba === 'avancadas' ? 'ativo' : ''}`} onClick={() => setAba('avancadas')}>Avançadas</button>
        </div>
        {aba === 'basicas' ? <>
          <h2>Carreira</h2>
          {'dispatchEvent' in window && <div className="cfg-linha"><button className="btn" onClick={() => window.dispatchEvent(new CustomEvent('rever-guia'))}>Rever o tutorial</button></div>}
          <Escolha chave="salvarAuto" valor={p.salvarAuto} rotulo="Salvamento automático" ajuda={ultimoSave ? `Último: ${ultimoSave}. Ao sair e na virada da temporada o jogo sempre salva.` : 'Ao sair e na virada da temporada o jogo sempre salva.'} opcoes={[['partida', 'A cada partida'], ['semana', 'Toda semana'], ['mes', 'Todo mês'], ['nunca', 'Desligado']]} />
          {condicoes && <Linha rotulo="Condições de jogo" ajuda="Chuva, calor, altitude, gramado e viagem passam a mexer nas partidas. Em “Iguais para todos”, nada disso conta. Vale para os próximos jogos desta carreira."><div className="segmento" role="group" aria-label="Condições de jogo">{([[false, 'Iguais para todos'], [true, 'Realistas']] as const).map(([v, n]) => <button key={n} aria-pressed={condicoes.ligadas === v} onClick={() => condicoes.mudar(v)}>{n}</button>)}</div></Linha>}
          {falencia && <Linha rotulo="Se o dinheiro acabar" ajuda={OPCOES_DINHEIRO.find((o) => o.valores.falencia === falencia.valor)?.explica ?? ''}><div className="segmento" role="group" aria-label="Se o dinheiro acabar">{OPCOES_DINHEIRO.map((o) => [o.valores.falencia!, o.nome] as const).map(([v, n]) => <button key={v} aria-pressed={falencia.valor === v} onClick={() => falencia.mudar(v)}>{n}</button>)}</div></Linha>}
          {rivais && <Linha rotulo="Jeito de jogar dos rivais" ajuda="Em “Bem variados”, cada time muda mais de plano e estuda a sua tática. Vale para os próximos jogos desta carreira."><div className="segmento" role="group" aria-label="Jeito de jogar dos rivais">{([['fixo', 'Sempre igual'], ['normal', 'Variam'], ['dinamico', 'Bem variados']] as const).map(([v, n]) => <button key={v} aria-pressed={rivais.valor === v} onClick={() => rivais.mudar(v)}>{n}</button>)}</div></Linha>}
          {paradas && <Linha rotulo="Em que o Continuar para" ajuda="Desligue o que não quer que interrompa. O recado chega do mesmo jeito."><div className="config-paradas">{PARADAS.map((x) => { const liga = !paradas.desligadas.includes(x.id); return <button key={x.id} className={`chip ${liga ? 'ativo' : ''}`} aria-pressed={liga} title={x.ajuda} onClick={() => paradas.mudar(liga ? [...paradas.desligadas, x.id] : paradas.desligadas.filter((y) => y !== x.id))}>{x.nome}</button>; })}</div></Linha>}
          <h2>Vídeo</h2>
          <Escolha chave="telaCheia" valor={p.telaCheia} rotulo="Tela" ajuda="A tecla F11 troca a qualquer hora." opcoes={[[true, 'Tela cheia'], [false, 'Janela']]} />
          <Escolha chave="texto" valor={p.texto} rotulo="Tamanho do texto" ajuda="Aumenta tudo na tela por igual." opcoes={[['normal', 'Normal'], ['grande', 'Grande'], ['enorme', 'Muito grande']]} />
          <Escolha chave="animacoes" valor={p.animacoes} rotulo="Animações dos menus" ajuda="Desligue se o computador ficar lento." opcoes={LIGA} />
          <h2>Som</h2>
          <Escolha chave="som" valor={p.som} rotulo="Som da partida" ajuda="Torcida, apito e bola." opcoes={LIGA} />
          <Escolha chave="sonsMenu" valor={p.sonsMenu} rotulo="Sons fora de campo" ajuda="Só em momentos importantes: contratação, título, conquista e aviso urgente." opcoes={LIGA} />
          <Linha rotulo="Volume" ajuda={`${p.volume}%`}><input type="range" min={0} max={100} step={5} value={p.volume} disabled={!p.som && !p.sonsMenu} aria-label="Volume" onChange={(e) => mudarPrefs({ volume: Number(e.target.value) })} /></Linha>
          <Escolha chave="momentos" valor={p.momentos} rotulo="Cenas dos grandes momentos" ajuda="Título, contratação e balanço da temporada." opcoes={[['todos', 'Todas'], ['titulos', 'Só títulos'], ['nenhum', 'Nenhuma']]} />
          <Escolha chave="avisos" valor={p.avisos} rotulo="Avisos no canto da tela" ajuda="Recados novos aparecem por alguns segundos." opcoes={LIGA} />
          <h2>Partida ao vivo</h2>
          <Escolha chave="vel" valor={p.vel} rotulo="Velocidade ao começar" ajuda="Em 1x o jogo inteiro leva uns 13 minutos; em 2x, 6 e meio; em 5x, 2 e meio. Durante a partida, arraste ou use as teclas 1 a 5." opcoes={[[1, '1x'], [2, '2x'], [3, '3x'], [4, '4x'], [5, '5x']]} />
          <Escolha chave="modo" valor={p.modo} rotulo="O que mostrar" ajuda="Como toda partida começa. Durante o jogo dá para trocar." opcoes={[['corrido', 'Jogo corrido'], ['momentos', 'Só os momentos']]} />
          <Escolha chave="camera" valor={p.camera} rotulo="Câmera" ajuda="De perto, ela acompanha a bola." opcoes={[['campo', 'Campo todo'], ['perto', 'Perto da bola']]} />
        </> : <>
          <h2>Partida ao vivo</h2>
          <Escolha chave="trocas" valor={p.trocas} rotulo="Jogador cansado" ajuda="O que acontece quando alguém do seu time perde o fôlego na partida." opcoes={[['nada', 'Eu decido'], ['sugerir', 'Me avise'], ['auto', 'Trocas automáticas']]} />
          <Escolha chave="pararLesao" valor={p.pararLesao} rotulo="Parar quando alguém se machuca" ajuda="O jogo para e mostra quem pode entrar." opcoes={LIGA} />
          <Escolha chave="pararExpulsao" valor={p.pararExpulsao} rotulo="Parar quando alguém é expulso" ajuda="O jogo para para você arrumar o time com dez." opcoes={LIGA} />
          <Escolha chave="chances" valor={p.chances} rotulo="Lances nos melhores momentos" ajuda="Quantas chances aparecem em cada jogo." opcoes={[['grandes', 'Só as grandes'], ['normal', 'Normal'], ['todas', 'Todas']]} />
          <Escolha chave="nomes" valor={p.nomes} rotulo="Nome embaixo das peças" ajuda="De quem está na jogada ou de todos." opcoes={[['bola', 'Quem tem a bola'], ['todos', 'Todos']]} />
          <Escolha chave="pecas" valor={p.pecas} rotulo="Tamanho das peças" ajuda="Menores deixam o campo mais aberto." opcoes={[['pequenas', 'Pequenas'], ['medias', 'Médias'], ['grandes', 'Grandes']]} />
          <Escolha chave="rastro" valor={p.rastro} rotulo="Rastro da bola" ajuda="Linha curta que mostra de onde veio o passe." opcoes={LIGA} />
          <Escolha chave="sinais" valor={p.sinais} rotulo="Sinais no campo" ajuda="Nome da jogada, fôlego baixo e ordens em volta dos seus jogadores." opcoes={LIGA} />
          <Escolha chave="linhas" valor={p.linhas} rotulo="Linhas táticas" ajuda="Desenha as linhas de quem defende e os triângulos em volta da bola. Também dá para ligar durante a partida." opcoes={LIGA} />
          <Escolha chave="impedimento" valor={p.impedimento} rotulo="Linha do impedimento" ajuda="Mostra a linha do penúltimo defensor quando o time ataca, e uma bandeira em quem está à frente dela: se receber agora, é impedimento." opcoes={LIGA} />
          <Escolha chave="replay" valor={p.replay} rotulo="Replay dos gols" ajuda="Repete o gol em câmera lenta quando está em 1x." opcoes={LIGA} />
          <Escolha chave="entrada" valor={p.entrada} rotulo="Apresentação dos times" ajuda="A abertura antes de cada partida." opcoes={LIGA} />
          <h2>Jogo</h2>
          <Escolha chave="cursor" valor={p.cursor} rotulo="Ponteiro do jogo" ajuda="Em “Não”, usa o ponteiro do Windows." opcoes={LIGA} />
          <Escolha chave="confirmarSaida" valor={p.confirmarSaida} rotulo="Perguntar antes de sair" ajuda="Confirma antes de voltar ao menu principal." opcoes={LIGA} />
        </>}
        <div className="linha-acoes"><button className="btn" onClick={() => mudarPrefs(PADRAO)}>Voltar ao padrão</button><button className="btn primario" onClick={aoFechar}>Pronto</button></div>
      </div>
    </Janela>
  );
}
