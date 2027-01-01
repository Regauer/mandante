/** Ícones de linha do menu (traço simples, herdam a cor do texto). */
const P: Record<string, string> = {
  painel: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  alvo: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 12h.01',
  tatica: 'M4 4h16v16H4zM12 4v16M4 12h4M16 12h4M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  elenco: 'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-2a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  base: 'M12 21V11M12 11c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5z',
  partidas: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M8 14h2M14 14h2M8 17h2',
  tabela: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4',
  mercado: 'M3 12l4-4 4 3 4-5 6 6M3 19h18M7 8v11M15 6v13',
  noticias: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5M8 16h3',
  patrocinios: 'M8.5 4L3.5 7l2 4.500L8 10.500V20h8v-9.500l2.500 1 2-4.500-5-3c-1 2.200-6 2.200-7 0zM10 14h4',
  financas: 'M12 3v18M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.6 5 3.3 5 1.4 5 3.5-2.2 3.2-5 3.2-5-1.3-5-3.2',
  diretoria: 'M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6M9 11h.01M15 11h.01',
  caixa: 'M3 6h18v12H3zM3 7l9 6 9-6',
  historico: 'M12 7v5l3 2M3.05 11a9 9 0 1 1 .5 4M3 4v5h5',
  observados: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  negociacoes: 'M21 11.5a8 8 0 0 1-8 8H4l2.2-2.7A8 8 0 1 1 21 11.5zM9 10h7M9 13.5h4',
  emprestimos: 'M4 8h13l-3.5-3.5M20 16H7l3.5 3.5',
  transferencias: 'M5 7h9M11 4l3 3-3 3M19 17h-9M13 14l-3 3 3 3',
  gestor: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.6-4 3.7-6 7.5-6s6.9 2 7.5 6',
  rapido: 'M7 4.5v15l12-7.5z',
  comissao: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M17 5l1 2.200 2.400.300-1.700 1.600.400 2.400-2.100-1.200',
  treino: 'M12 3l5 15H7zM5 21h14M9.200 12h5.600M10.400 8h3.200',
  selecao: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z',
  convocacao: 'M4 5h10M4 10h7M4 15h5M13.5 16.5l2.5 2.5 5-5.5',
  'selecao-tatica': 'M4 4h16v16H4zM12 4v16M4 12h4M16 12h4M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  'selecao-torneios': 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2L21 21',
  filtros: 'M4 6h16M7 12h10M10 18h4',
  trocar: 'M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3',
  dado: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM7.8 8.5a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0-1.4 0M14.8 8.5a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0-1.4 0M11.3 12a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0-1.4 0M7.8 15.5a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0-1.4 0M14.8 15.5a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0-1.4 0',
  comprar: 'M3 5h2.5l2 11h10l2-8H6.5M9.5 20h.01M16 20h.01',
  vender: 'M12.5 3.5H20V11l-8.5 9L3.5 12zM16 8h.01',
  contrato: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h4',
  lesao: 'M5 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 7V5h6v2M12 10v6M9 13h6',
  devolver: 'M9 14l-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-3',
  multa: 'M13 2L4.5 13.5H11L10 22l8.5-11.5H12z',
  config: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19 12l2-1.200-1.800-3.200-2.200.8-1.600-1L15 5h-4-2l-.4 2.400-1.600 1-2.200-.8L3 10.800 5 12l-2 1.200 1.800 3.200 2.200-.8 1.600 1L9 19h6l.4-2.400 1.600-1 2.200.8 1.800-3.200z',
  salvar: 'M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 3v5h7V3M8 21v-7h8v7',
  sair: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9',
  't-negociador': 'M3 12l4-4 5 4 5-4 4 4M7 13l4 4 2-1 4-3',
  't-motivador': 'M4 10v4h3l6 4V6L7 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  't-formador': 'M12 21V11M12 11c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5z',
  't-preparador': 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z',
  't-financista': 'M4 19h16M6 16v-4M10.5 16V8M15 16v-6M19 16V5',
  't-paizao': 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.400-7.500 10-7.500 10z',
  't-olheiro': 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20M8 10.5a2.500 2.500 0 0 1 2.500-2.500',
  't-vendedor': 'M4 12V5h7l9 9-6.500 6.500zM8 9h.010M12.500 11.500l3 3',
  't-marqueteiro': 'M8 4L4 7l2 4 2-1v10h8V10l2 1 2-4-4-3a4 4 0 0 1-8 0zM10 14h4',
  't-disciplinador': 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 8v5M12 16v.010',
  't-professor': 'M3 9l9-4 9 4-9 4zM7 11v5c3 2.500 7 2.500 10 0v-5M21 9v6',
  't-carismatico': 'M12 4l2.300 4.900 5.200.700-3.800 3.700.900 5.300L12 16l-4.600 2.600.900-5.300L4.500 9.600l5.200-.700z',
};

export function Icone({ nome, tamanho = 18 }: { nome: string; tamanho?: number }) {
  const d = P[nome];
  if (!d) return null;
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
