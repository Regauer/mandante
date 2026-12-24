/** Configurações do jogo: o básico à vista, o avançado a um clique. */
import { useState, type ReactNode } from 'react';
import { Janela } from './componentes';
import { mudarPrefs, PADRAO, usePrefs, type Preferencias } from './preferencias';

function Escolha<K extends keyof Preferencias>({
  chave,
  valor,
  opcoes,
  rotulo,
  ajuda,
}: {
  chave: K;
  valor: Preferencias[K];
  opcoes: [Preferencias[K], string][];
  rotulo: string;
  ajuda: string;
}) {
  return (
    <Linha rotulo={rotulo} ajuda={ajuda}>
      <div className="segmento" role="group" aria-label={rotulo}>
        {opcoes.map(([v, n]) => (
          <button
            key={String(v)}
            aria-pressed={valor === v}
            onClick={() => mudarPrefs({ [chave]: v } as Partial<Preferencias>)}
          >
            {n}
          </button>
        ))}
      </div>
    </Linha>
  );
}

function Linha({
  rotulo,
  ajuda,
  children,
}: {
  rotulo: string;
  ajuda: string;
  children: ReactNode;
}) {
  return (
    <div className="config-linha">
      <div>
        <strong>{rotulo}</strong>
        <small>{ajuda}</small>
      </div>
      {children}
    </div>
  );
}
const LIGA: [boolean, string][] = [
  [true, 'Sim'],
  [false, 'Não'],
];

export function Configuracoes({
  aoFechar,
  ultimoSave,
  condicoes,
}: {
  aoFechar: () => void;
  ultimoSave?: string | null;
  condicoes?: { ligadas: boolean; mudar: (v: boolean) => void };
}) {
  const p = usePrefs();
  const [aba, setAba] = useState<'basicas' | 'avancadas'>('basicas');

  return (
    <Janela aoFechar={aoFechar}>
      <div className="config">
        <h1>Configurações</h1>
        <div className="abas" role="tablist">
          <button
            role="tab"
            aria-selected={aba === 'basicas'}
            className={`chip ${aba === 'basicas' ? 'ativo' : ''}`}
            onClick={() => setAba('basicas')}
          >
            Básicas
          </button>
          <button
            role="tab"
            aria-selected={aba === 'avancadas'}
            className={`chip ${aba === 'avancadas' ? 'ativo' : ''}`}
            onClick={() => setAba('avancadas')}
          >
            Avançadas
          </button>
        </div>
        {aba === 'basicas' ? (
          <>
            <h2>Carreira</h2>
            <Escolha
              chave="salvarAuto"
              valor={p.salvarAuto}
              rotulo="Salvamento automático"
              ajuda={
                ultimoSave
                  ? `Último: ${ultimoSave}. Ao sair e na virada da temporada o jogo sempre salva.`
                  : 'Ao sair e na virada da temporada o jogo sempre salva.'
              }
              opcoes={[
                ['partida', 'A cada partida'],
                ['semana', 'Toda semana'],
                ['mes', 'Todo mês'],
                ['nunca', 'Desligado'],
              ]}
            />
            {condicoes && (
              <Linha
                rotulo="Condições de jogo"
                ajuda="Chuva, calor, altitude, gramado e viagem passam a mexer nas partidas. Em “Iguais para todos”, nada disso conta. Vale para os próximos jogos desta carreira."
              >
                <div className="segmento" role="group" aria-label="Condições de jogo">
                  {(
                    [
                      [false, 'Iguais para todos'],
                      [true, 'Realistas'],
                    ] as const
                  ).map(([v, n]) => (
                    <button
                      key={n}
                      aria-pressed={condicoes.ligadas === v}
                      onClick={() => condicoes.mudar(v)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </Linha>
            )}
            <h2>Tela e som</h2>
            <Escolha
              chave="texto"
              valor={p.texto}
              rotulo="Tamanho do texto"
              ajuda="Aumenta tudo na tela por igual."
              opcoes={[
                ['normal', 'Normal'],
                ['grande', 'Grande'],
                ['enorme', 'Muito grande'],
              ]}
            />
            <Escolha
              chave="som"
              valor={p.som}
              rotulo="Som da partida"
              ajuda="Torcida, apito e bola, gravados em estádios de verdade."
              opcoes={LIGA}
            />
            <Escolha
              chave="sonsMenu"
              valor={p.sonsMenu}
              rotulo="Sons fora de campo"
              ajuda="Só em momentos importantes: contratação, título, conquista e aviso urgente."
              opcoes={LIGA}
            />
            <Linha rotulo="Volume" ajuda={`${p.volume}%`}>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={p.volume}
                disabled={!p.som && !p.sonsMenu}
                aria-label="Volume"
                onChange={(e) => mudarPrefs({ volume: Number(e.target.value) })}
              />
            </Linha>
            <Escolha
              chave="momentos"
              valor={p.momentos}
              rotulo="Cenas dos grandes momentos"
              ajuda="Título, contratação e balanço da temporada."
              opcoes={[
                ['todos', 'Todas'],
                ['titulos', 'Só títulos'],
                ['nenhum', 'Nenhuma'],
              ]}
            />
            <Escolha
              chave="avisos"
              valor={p.avisos}
              rotulo="Avisos no canto da tela"
              ajuda="Recados novos aparecem por alguns segundos."
              opcoes={LIGA}
            />
            <h2>Partida ao vivo</h2>
            <Escolha
              chave="vel"
              valor={p.vel}
              rotulo="Velocidade ao começar"
              ajuda="Em 1x o jogo inteiro leva uns 10 minutos; em 2x, 5; em 4x, 2 e meio. As teclas 1, 2 e 3 trocam durante a partida."
              opcoes={[
                [1, '1x'],
                [2, '2x'],
                [4, '4x'],
              ]}
            />
            <Escolha
              chave="modo"
              valor={p.modo}
              rotulo="O que mostrar"
              ajuda="Como toda partida começa. Durante o jogo dá para trocar."
              opcoes={[
                ['corrido', 'Jogo corrido'],
                ['momentos', 'Só os momentos'],
              ]}
            />
            <Escolha
              chave="camera"
              valor={p.camera}
              rotulo="Câmera"
              ajuda="De perto, ela acompanha a bola."
              opcoes={[
                ['campo', 'Campo todo'],
                ['perto', 'Perto da bola'],
              ]}
            />
          </>
        ) : (
          <>
            <h2>Partida ao vivo</h2>
            <Escolha
              chave="chances"
              valor={p.chances}
              rotulo="Lances nos melhores momentos"
              ajuda="Quantas chances aparecem em cada jogo."
              opcoes={[
                ['grandes', 'Só as grandes'],
                ['normal', 'Normal'],
                ['todas', 'Todas'],
              ]}
            />
            <Escolha
              chave="nomes"
              valor={p.nomes}
              rotulo="Nome embaixo das peças"
              ajuda="De quem está na jogada ou de todos."
              opcoes={[
                ['bola', 'Quem tem a bola'],
                ['todos', 'Todos'],
              ]}
            />
            <Escolha
              chave="pecas"
              valor={p.pecas}
              rotulo="Tamanho das peças"
              ajuda="Menores deixam o campo mais aberto."
              opcoes={[
                ['pequenas', 'Pequenas'],
                ['medias', 'Médias'],
                ['grandes', 'Grandes'],
              ]}
            />
            <Escolha
              chave="rastro"
              valor={p.rastro}
              rotulo="Rastro da bola"
              ajuda="Linha curta que mostra de onde veio o passe."
              opcoes={LIGA}
            />
            <Escolha
              chave="sinais"
              valor={p.sinais}
              rotulo="Sinais no campo"
              ajuda="Nome da jogada, fôlego baixo e ordens em volta dos seus jogadores."
              opcoes={LIGA}
            />
            <Escolha
              chave="linhas"
              valor={p.linhas}
              rotulo="Linhas táticas"
              ajuda="Desenha as linhas de quem defende e os triângulos em volta da bola. Também dá para ligar durante a partida."
              opcoes={LIGA}
            />
            <Escolha
              chave="replay"
              valor={p.replay}
              rotulo="Replay dos gols"
              ajuda="Repete o gol em câmera lenta quando está em 1x."
              opcoes={LIGA}
            />
            <Escolha
              chave="entrada"
              valor={p.entrada}
              rotulo="Apresentação dos times"
              ajuda="A abertura antes de cada partida."
              opcoes={LIGA}
            />
            <h2>Jogo</h2>
            <Escolha
              chave="animacoes"
              valor={p.animacoes}
              rotulo="Animações dos menus"
              ajuda="Desligue se o computador ficar lento."
              opcoes={LIGA}
            />
            <Escolha
              chave="cursor"
              valor={p.cursor}
              rotulo="Ponteiro do jogo"
              ajuda="Em “Não”, usa o ponteiro do Windows."
              opcoes={LIGA}
            />
            <Escolha
              chave="confirmarSaida"
              valor={p.confirmarSaida}
              rotulo="Perguntar antes de sair"
              ajuda="Confirma antes de voltar ao menu principal."
              opcoes={LIGA}
            />
          </>
        )}
        <div className="linha-acoes">
          <button className="btn" onClick={() => mudarPrefs(PADRAO)}>
            Voltar ao padrão
          </button>
          <button className="btn primario" onClick={aoFechar}>
            Pronto
          </button>
        </div>
      </div>
    </Janela>
  );
}
