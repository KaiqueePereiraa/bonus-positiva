// Aba Professores (27/11/2026) — regras puras, testadas em tests/professores-regras.test.js.
// Retenção: % dos alunos do professor que saíram no mês, comparada com a média da unidade (mesmo mês) e com o mês anterior
// (mesmo período). Só avalia quem tem pelo menos MIN_ALUNOS alunos; folga de FOLGA pontos para não acusar ruído.
export const MIN_ALUNOS = 15;
export const FOLGA = 3;   // pontos percentuais
export const MIN_EXPERIMENTAIS = 5;

const pct = (a, b) => (b > 0 ? Math.round((1000 * a) / b) / 10 : null);
const br = (n) => String(n).replace('.', ',');

// Como a academia acompanha os professores (Kaique, 01/12/2026) — Configurações → "Como acompanhar os professores"
// (config_central professores_modo; sem configuração = carteira, a academia tradicional)
export const SEM_PROFESSOR = 'SEM PROFESSOR RESPONSÁVEL';
export const MODOS_PROFESSORES = [
  { id: 'grade', nome: 'Pela grade de aulas',
    descricao: 'Seus alunos ficam matriculados em turmas com horário fixo e só frequentam dentro da grade (ex.: natação). O professor do aluno é o da turma.' },
  { id: 'carteira', nome: 'Pela carteira do professor',
    descricao: 'Academia tradicional: tem aulas na grade, mas o aluno agenda quando quer, e a maioria faz musculação sem horário. O professor do aluno é o professor responsável do cadastro na EVO (aba Conexões).' },
];
export function textoModo(modo) {
  return modo === 'grade'
    ? 'Alunos do professor = quem esteve nas aulas dele nos 30 dias antes do mês e no mês (aluno com dois professores conta para os dois).'
    : 'Alunos do professor = a carteira dele: os alunos que têm ele como professor responsável no cadastro da EVO (aba Conexões), no mês. Quem saiu no mês conta para o professor que estava na ficha.';
}

// Kaique (01/12/2026): "vamos começar só a partir de novembro" — a EVO só guarda o professor responsável de hoje, então a carteira vale
// do mês antes da 1ª leitura em diante (carteira_desde, do banco); antes disso, e sem carteira lida, o mês fica sem dados
export function semCarteiraNoMes(u, mes) {
  return u?.modo === 'carteira' && (!u.carteira_desde || String(mes).slice(0, 10) < String(u.carteira_desde).slice(0, 10));
}

// "Ver alunos" (01/12/2026): linhas da lista do professor — código, nome, situação no mês e se está em risco (tela e planilha)
export function linhasAlunos(alunos) {
  const dm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : null);
  const sit = (a) => (a.situacao === 'cancelou' ? `Cancelou ${dm(a.data_saida) ? `em ${dm(a.data_saida)}` : 'no mês'}`
    : a.situacao === 'venceu' ? `Venceu ${dm(a.data_saida) ? `em ${dm(a.data_saida)}` : 'no mês'}` : 'Ativo');
  return (alunos || []).map((a) => [String(a.id_member), a.nome || '', sit(a), a.em_risco ? 'Sim' : '']);
}

export function avaliarUnidade(u, antes) {
  const media = pct(u.sairam, u.alunos);
  const ant = new Map((antes?.professores || []).map((p) => [p.professor, p]));
  const linhas = (u.professores || []).map((p) => {
    const taxa = pct(p.sairam, p.alunos);
    const a = ant.get(p.professor);
    const taxaAnt = a ? pct(a.sairam, a.alunos) : null;
    const conversao = pct(p.viraram_cliente, p.experimentais);
    let status = 'poucos';
    if (p.professor === SEM_PROFESSOR) {
      return { ...p, taxa, taxaAnt, conversao, status: 'sem_professor',
        leitura: `${p.alunos} aluno${p.alunos === 1 ? '' : 's'} sem professor responsável na EVO: defina o professor no cadastro (aba Conexões) para entrarem na carteira de alguém.` };
    }
    if (p.alunos >= MIN_ALUNOS && taxa != null && media != null) {
      status = taxa > media + FOLGA ? 'perde_mais' : taxa < media - FOLGA ? 'perde_menos' : 'na_media';
    }
    let leitura;
    if (status === 'perde_mais') leitura = `Perdeu ${br(taxa)}% dos alunos no mês, acima da média da unidade (${br(media)}%). Vale ver as aulas e conversar com quem saiu.`;
    else if (status === 'perde_menos') leitura = `Segura bem a turma: ${br(taxa)}% de saída contra ${br(media)}% da unidade.`;
    else if (status === 'na_media') leitura = `Saída dentro da média da unidade (${br(media)}%).`;
    else leitura = p.alunos ? `Poucos alunos para avaliar (${p.alunos}).` : 'Sem turmas no período (só experimentais).';
    return { ...p, taxa, taxaAnt, conversao, status, leitura };
  });
  const experimentais = linhas.reduce((t, p) => t + p.experimentais, 0);
  const viraram = linhas.reduce((t, p) => t + p.viraram_cliente, 0);
  return { unidade: u.unidade, alunos: u.alunos, sairam: u.sairam, media, conversaoUnidade: pct(viraram, experimentais), experimentais, linhas };
}

// Alerta para o Painel: professor que perde bem mais que a média (com alunos suficientes)
export function alertasProfessores(unidades) {
  return unidades.flatMap((u) => u.linhas.filter((p) => p.status === 'perde_mais')
    .map((p) => ({ unidade: u.unidade, professor: p.professor, taxa: p.taxa, media: u.media })));
}
