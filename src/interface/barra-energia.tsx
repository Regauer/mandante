/** Barrinha com a porcentagem ao lado: energia ou ritmo de jogo, com cor pelo nível. */
export function BarraEnergia({
  v,
  tipo = 'energia',
  rotulo,
}: {
  v: number;
  tipo?: 'energia' | 'ritmo';
  rotulo?: string;
}) {
  const n = Math.round(v);
  const cor =
    tipo === 'ritmo'
      ? n >= 80
        ? 'alto'
        : n >= 60
          ? 'bom'
          : 'baixo'
      : n >= 80
        ? 'bom'
        : n >= 65
          ? 'medio'
          : 'ruim';
  const nome = rotulo ?? (tipo === 'ritmo' ? 'Ritmo de jogo' : 'Energia');

  return (
    <span
      className={`energia ${tipo} ${cor}`}
      title={
        tipo === 'ritmo'
          ? `${nome}: ${n >= 80 ? 'afiado' : n >= 60 ? 'normal' : 'sem ritmo, rende menos'}`
          : `${nome}: ${n >= 80 ? 'descansado' : n >= 65 ? 'um pouco cansado' : 'cansado, corre risco de lesão'}`
      }
      role="img"
      aria-label={`${nome}: ${n}%`}
    >
      <i>
        <b style={{ width: `${n}%` }} />
      </i>
      <em>{n}%</em>
    </span>
  );
}
