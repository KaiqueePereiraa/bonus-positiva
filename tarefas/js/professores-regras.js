// Aba Professores (27/11/2026) — regras puras, testadas em tests/professores-regras.test.js e (treinos, 02/12/2026)
// tests/professores-treinos.test.js.
// Retenção: % dos alunos do professor que saíram no mês, comparada com a média da unidade (mesmo mês) e com o mês anterior
// (mesmo período). Só avalia quem tem pelo menos MIN_ALUNOS alunos; folga de FOLGA pontos para não acusar ruído.
export const MIN_ALUNOS = 15;
export const FOLGA = 3;   // pontos percentuais
export const MIN_EXPERIMENTAIS = 5;

const pct = (a, b) => (b > 0 ? Math.round((1000 * a) / b) / 10 : null);
const br = (n) => String(n).replace('.', ',');

// O que a academia tem (Kaique, 01/12 e 02/12/2026) — Configurações → Professores → "O que a academia tem"
// (config_central professores_modo; sem configuração = carteira, a academia tradicional). Kaique, 02/12: "Academias de natação não
// têm essa parte [de treinos]. Academias normais têm. E aí também vai ter uma academia que tem tudo … escolher os dois juntos."
export const SEM_PROFESSOR = 'SEM PROFESSOR RESPONSÁVEL';
export const MODOS_PROFESSORES = [
  { id: 'grade', nome: 'Natação (turmas)',
    descricao: 'Seus alunos ficam matriculados em turmas com horário fixo e só frequentam dentro da grade (ex.: natação). O professor do aluno é o da turma. Sem a parte de treinos.' },
  { id: 'carteira', nome: 'Academia (musculação e treinos)',
    descricao: 'Academia tradicional: tem aulas na grade, mas o aluno agenda quando quer, e a maioria faz musculação sem horário. O professor do aluno é o professor responsável do cadastro na EVO (aba Conexões). Inclui os treinos montados na EVO: quem monta, o prazo que cada professor coloca e quem deixa vencer.' },
  { id: 'ambos', nome: 'As duas',
    descricao: 'Tem natação e academia: a natação é acompanhada pela grade de aulas e a academia pela carteira e pelos treinos. Cada professor fica só na natação, só na academia ou nas duas (lista que aparece aqui depois de salvar).' },
];
const TEXTO_GRADE = 'quem esteve nas aulas dele nos 30 dias antes do mês e no mês (aluno com dois professores conta para os dois)';
const TEXTO_CARTEIRA = 'a carteira dele: os alunos que têm ele como professor responsável no cadastro da EVO (aba Conexões), no mês. Quem saiu no mês conta para o professor que estava na ficha';
export function textoModo(modo) {
  if (modo === 'grade') return `Alunos do professor = ${TEXTO_GRADE}.`;
  if (modo === 'ambos') return `Natação: alunos do professor = ${TEXTO_GRADE}. Academia: alunos do professor = ${TEXTO_CARTEIRA}. Cada professor aparece na parte do seu tipo.`;
  return `Alunos do professor = ${TEXTO_CARTEIRA}.`;
}

// Tipo de cada professor na academia "As duas" (config professores_tipos, nome em maiúsculas). Sem escolha = automático: deu aula
// na grade nos últimos 60 dias = natação; carteira ou treino nos últimos 90 = academia; as duas coisas (ou nenhuma) = as duas.
export const TIPOS_PROFESSOR = [{ id: 'natacao', nome: 'Natação' }, { id: 'academia', nome: 'Academia' }, { id: 'ambos', nome: 'As duas' }];
const nomeTipo = (id) => TIPOS_PROFESSOR.find((t) => t.id === id)?.nome || 'As duas';
export const opcoesTipo = (automatico) => [{ id: '', nome: `Automático (${nomeTipo(automatico).toLowerCase()})` }, ...TIPOS_PROFESSOR];
export function tiposParaSalvar(pares) {
  const saida = {};
  for (const [nome, tipo] of pares || []) {
    const n = String(nome ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (n && TIPOS_PROFESSOR.some((t) => t.id === tipo)) saida[n] = tipo;
  }
  return saida;
}
// Prazo do treino que gera atenção (config treino_prazo_atencao): inteiro de 7 a 365; fora disso, 45 (igual ao banco)
export function limitePrazo(v) {
  const s = String(v ?? '');
  return /^\d{1,3}$/.test(s) && +s >= 7 && +s <= 365 ? +s : 45;
}
// o que o gestor digitou no prazo do treino (Configurações → Professores e trilha): { dias } ou { erro }
export function lerPrazo(bruto) {
  const s = String(bruto ?? '').trim();
  return /^\d{1,3}$/.test(s) && +s >= 7 && +s <= 365 ? { dias: +s } : { erro: 'O prazo do treino precisa ser um número inteiro de 7 a 365 dias.' };
}
// Revisão da trilha (03/12/2026): o passo Professores em uma linha
export function resumoTrilhaProfessores(d) {
  const m = MODOS_PROFESSORES.find((x) => x.id === d?.modo);
  if (!m) return 'ainda não escolhido (padrão: Academia, prazo de 45 dias)';
  return m.id === 'grade' ? m.nome : `${m.nome} · treino com prazo acima de ${limitePrazo(d.prazo)} dias gera atenção`;
}

// "As duas": a mesma unidade vem duas vezes (grade e carteira); a comparação com o mês anterior e os avisos separam pelo modo
export const chaveUM = (u) => `${u.unidade}|${u.modo || 'carteira'}`;
export function unidadesDuas(lista) {
  const modos = new Map();
  for (const u of lista || []) modos.set(u.unidade, (modos.get(u.unidade) || new Set()).add(u.modo || 'carteira'));
  return new Set([...modos].filter(([, m]) => m.size > 1).map(([id]) => id));
}
// nome do professor para a tela ("CRIS TESTE DA SILVA" → "Cris Teste da Silva"; "da", "de", "e" em minúsculas)
export const nomeProfessor = (n) => (n === SEM_PROFESSOR ? 'Sem professor responsável'
  : String(n || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/ (De|Da|Do|Dos|Das|E) /g, (m) => m.toLowerCase()));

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

// Números clicáveis (Kaique, 03/12/2026: "Todo local que for ter números, poder ser clicáveis para olhar quem são essas pessoas"):
// cada número da linha do professor abre a parte da lista do "Ver alunos" que forma ele. A lista vem do banco (professores_alunos),
// com a mesma base e as mesmas saídas e riscos que contam os números (_professores_mes_grade/_carteira): N linhas para o número N.
export const LISTAS_RETENCAO = {
  alunos: { titulo: 'Alunos do professor no mês', tituloUnidade: 'Alunos da unidade no mês', filtro: () => true },
  sairam: { titulo: 'Saíram no mês', tituloUnidade: 'Saíram no mês', filtro: (a) => a.situacao !== 'ativo' },
  cancelaram: { titulo: 'Cancelaram no mês', filtro: (a) => a.situacao === 'cancelou' },
  venceram: { titulo: 'Venceram sem renovar no mês', filtro: (a) => a.situacao === 'venceu' },
  em_risco: { titulo: 'Entraram no Risco de abandono no mês', filtro: (a) => !!a.em_risco },
};
export const filtrarRetencao = (alunos, lista) => (LISTAS_RETENCAO[lista] ? (alunos || []).filter(LISTAS_RETENCAO[lista].filtro) : []);
// unidade: a lista da unidade inteira (o total do topo do cartão, 235)
export function resumoRetencao(lista, n, { mesNome = '', modo = 'carteira', unidade = false } = {}) {
  const um = n === 1;
  const da = unidade ? ' da unidade' : '';
  switch (lista) {
    case 'alunos': return `${n} ${um ? 'aluno' : 'alunos'} ${modo === 'grade' ? 'nas turmas' : 'na carteira'}${da} em ${mesNome} (os ativos e quem saiu no mês).`;
    case 'sairam': return `${n} ${um ? 'aluno' : 'alunos'}${da} ${um ? 'saiu' : 'saíram'} em ${mesNome}: ${um ? 'cancelou' : 'cancelaram'} ou o contrato venceu sem renovar.`;
    case 'cancelaram': return `${n} ${um ? 'aluno cancelou' : 'alunos cancelaram'} em ${mesNome}.`;
    case 'venceram': return `${n} ${um ? 'aluno' : 'alunos'} com o contrato vencido sem renovar em ${mesNome}.`;
    case 'em_risco': return `${n} ${um ? 'aluno entrou' : 'alunos entraram'} na lista de Risco de abandono em ${mesNome}.`;
    default: return '';
  }
}

// 28/12/2026 (documento do Felipe, OS-10): leituraCompleta = a leitura com os números do próprio professor — a saída dele e, na
// experimental, quantos viraram cliente; com MIN_EXPERIMENTAIS ou mais, comparado com a unidade (FOLGA_CONVERSAO pontos para
// "acima"/"abaixo"). A Central mostra a leituraCompleta; o app continua com a leitura de antes até a próxima versão do iPhone
// (o exemplo de demonstração dele, em revisão na Apple, é conferido byte a byte em tests/widget-professores.test.js).
export const FOLGA_CONVERSAO = 10;
function frasExperimental(p, conversao, conversaoUnidade) {
  if (!p.experimentais) return '';
  const base = ` Na aula experimental, ${p.viraram_cliente} de ${p.experimentais} ${p.viraram_cliente === 1 ? 'virou' : 'viraram'} cliente`;
  if (p.experimentais < MIN_EXPERIMENTAIS || conversao == null || conversaoUnidade == null) return `${base}.`;
  const onde = conversao > conversaoUnidade + FOLGA_CONVERSAO ? 'acima' : conversao < conversaoUnidade - FOLGA_CONVERSAO ? 'abaixo' : 'perto';
  return `${base} (${br(conversao)}%), ${onde} da unidade (${br(conversaoUnidade)}%).`;
}

export function avaliarUnidade(u, antes) {
  const media = pct(u.sairam, u.alunos);
  const ant = new Map((antes?.professores || []).map((p) => [p.professor, p]));
  const doGrupo = (u.professores || []).filter((p) => p.professor !== SEM_PROFESSOR);
  const convUnidade = pct(doGrupo.reduce((t, p) => t + (p.viraram_cliente || 0), 0), doGrupo.reduce((t, p) => t + (p.experimentais || 0), 0));
  const linhas = (u.professores || []).map((p) => {
    const taxa = pct(p.sairam, p.alunos);
    const a = ant.get(p.professor);
    const taxaAnt = a ? pct(a.sairam, a.alunos) : null;
    const conversao = pct(p.viraram_cliente, p.experimentais);
    let status = 'poucos';
    if (p.professor === SEM_PROFESSOR) {
      const leitura = `${p.alunos} aluno${p.alunos === 1 ? '' : 's'} sem professor responsável na EVO: defina o professor no cadastro (aba Conexões) para entrarem na carteira de alguém.`;
      return { ...p, taxa, taxaAnt, conversao, status: 'sem_professor', leitura, leituraCompleta: leitura };
    }
    if (p.alunos >= MIN_ALUNOS && taxa != null && media != null) {
      status = taxa > media + FOLGA ? 'perde_mais' : taxa < media - FOLGA ? 'perde_menos' : 'na_media';
    }
    let leitura;
    if (status === 'perde_mais') leitura = `Perdeu ${br(taxa)}% dos alunos no mês, acima da média da unidade (${br(media)}%). Vale ver as aulas e conversar com quem saiu.`;
    else if (status === 'perde_menos') leitura = `Segura bem a turma: ${br(taxa)}% de saída contra ${br(media)}% da unidade.`;
    else if (status === 'na_media') leitura = `Saída dentro da média da unidade (${br(media)}%).`;
    else leitura = p.alunos ? `Poucos alunos para avaliar (${p.alunos}).` : 'Sem turmas no período (só experimentais).';
    let leituraCompleta = status === 'na_media' ? `Saída de ${br(taxa)}% no mês, perto da média da unidade (${br(media)}%).` : leitura;
    if (status === 'perde_mais' || status === 'perde_menos' || status === 'na_media') leituraCompleta += frasExperimental(p, conversao, convUnidade);
    return { ...p, taxa, taxaAnt, conversao, status, leitura, leituraCompleta };
  });
  const experimentais = linhas.reduce((t, p) => t + p.experimentais, 0);
  const viraram = linhas.reduce((t, p) => t + p.viraram_cliente, 0);
  return { unidade: u.unidade, modo: u.modo, alunos: u.alunos, sairam: u.sairam, media, conversaoUnidade: pct(viraram, experimentais), experimentais, linhas };
}

// Alerta para o Painel: professor que perde bem mais que a média (com alunos suficientes)
// Rodapé da aula experimental (227, auditoria professores × EVO): dia em que a agenda da EVO veio vazia e nenhuma experimental foi
// lida (professores_painel → agenda) pode ter experimental faltando — avisa em vez de prometer "histórico desde 01/08".
export function avisoAgenda(agenda) {
  const sem = agenda?.dias_sem_agenda ?? 0;
  if (!(sem > 0)) return '';
  const lidos = agenda.dias_lidos ?? sem;
  return `Atenção: em ${sem} de ${lidos} dia${lidos === 1 ? '' : 's'} lido${lidos === 1 ? '' : 's'} do mês a agenda da EVO veio vazia — as experimentais desses dias podem não aparecer aqui.`;
}

// Funil da aula experimental da unidade (02/12, Kaique: "41 agendadas, 29 com presença e quantas foram convertidas"; 230,
// professores_painel → funil). Quem comprou conta como presença: na EVO a recepção costuma deixar "falta" em quem compra.
// num(n, lista) (236, números clicáveis): a tela passa como cada número vira botão da sua lista (funil_*); sem ele, o número puro.
// O % de quem veio não abre (não é gente).
export function funilExperimental(f, num = (n) => n) {
  const ag = f?.agendadas ?? 0;
  if (!(ag > 0)) return '';
  const cp = f.com_presenca ?? 0, vc = f.viraram_cliente ?? 0, co = f.compraram ?? 0, fal = ag - cp;
  let t = `Funil da aula experimental: ${num(ag, 'funil_agendadas')} ${ag === 1 ? 'agendada' : 'agendadas'} → ${num(cp, 'funil_vieram')} ${cp === 1 ? 'veio' : 'vieram'} → ${num(vc, 'funil_viraram')} `
    + `${vc === 1 ? 'virou' : 'viraram'} cliente${cp > 0 ? ` (${Math.round((vc * 100) / cp)}% de quem veio)` : ''}.`;
  if (co > 0) t += ` ${num(co, 'funil_compraram')} ${co === 1 ? 'conta' : 'contam'} como presença pela compra (a recepção costuma não lançar a presença de quem compra).`;
  if (fal > 0) t += ` ${num(fal, 'funil_faltaram')} ${fal === 1 ? 'faltou' : 'faltaram'}.`;
  return t;
}

// Números clicáveis da aula experimental (236, 03/12/2026): cada número abre os interessados que formam ele (professores_experimentais,
// com as mesmas regras de cada número): N linhas para o número N. O nome vem da ficha do interessado na EVO, na hora.
export const LISTAS_EXPERIMENTAL = {
  exp_fizeram: { titulo: 'Fizeram a aula experimental com o professor', tituloUnidade: 'Aulas experimentais com os professores' },
  exp_viraram: { titulo: 'Viraram cliente depois da aula experimental', tituloUnidade: 'Viraram cliente depois da aula experimental' },
  funil_agendadas: { titulo: 'Aulas experimentais agendadas no mês' },
  funil_vieram: { titulo: 'Vieram à aula experimental' },
  funil_viraram: { titulo: 'Viraram cliente depois da aula experimental' },
  funil_compraram: { titulo: 'Compraram sem a presença lançada' },
  funil_faltaram: { titulo: 'Faltaram à aula experimental' },
};
export function resumoExperimental(lista, n, { mesNome = '', unidade = false } = {}) {
  const um = n === 1;
  const int = `${n} ${um ? 'interessado' : 'interessados'}`;
  switch (lista) {
    case 'exp_fizeram': return unidade
      ? `${n} ${um ? 'aula experimental' : 'aulas experimentais'} com os professores da unidade em ${mesNome} (falta não conta; quem fez com dois professores aparece uma vez com cada um).`
      : `${int} ${um ? 'fez' : 'fizeram'} a aula experimental com o professor em ${mesNome} (falta não conta).`;
    case 'exp_viraram': return `${int} ${um ? 'virou' : 'viraram'} cliente em até 30 dias depois da aula experimental com ${unidade ? 'os professores da unidade' : 'o professor'} em ${mesNome}.`;
    case 'funil_agendadas': return `${int} com aula experimental agendada em ${mesNome}.`;
    case 'funil_vieram': return `${int} ${um ? 'veio' : 'vieram'} à aula experimental em ${mesNome} (conta quem comprou sem a presença lançada).`;
    case 'funil_viraram': return `${int} ${um ? 'virou' : 'viraram'} cliente em até 30 dias depois da aula experimental de ${mesNome}.`;
    case 'funil_compraram': return `${int} ${um ? 'comprou' : 'compraram'} sem a presença lançada na aula: ${um ? 'conta' : 'contam'} como presença pela compra.`;
    case 'funil_faltaram': return `${int} ${um ? 'agendou' : 'agendaram'} a aula experimental de ${mesNome} e não ${um ? 'veio' : 'vieram'}.`;
    default: return '';
  }
}
export const CAB_EXPERIMENTAL = ['Código EVO', 'Interessado', 'Professor da aula', 'Aula', 'Presença', 'Virou cliente'];
const PRESENCA = { veio: 'Veio', comprou: 'Comprou (presença pela compra)', faltou: 'Faltou' };
export function linhasExperimental(itens) {
  const dm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
  const prof = (p) => (p ? String(p).split(', ').map(nomeProfessor).join(', ') : 'Sem professor na agenda');
  const aula = (x) => [`${dm(x.data)}${x.hora ? ` ${x.hora}` : ''}`, x.atividade].filter(Boolean).join(' · ')
    + (x.aulas > 1 ? ` (+${x.aulas - 1} ${x.aulas === 2 ? 'aula' : 'aulas'})` : '');
  return (itens || []).map((x) => [String(x.id_prospect), x.nome || '', prof(x.professor), aula(x), PRESENCA[x.presenca] || '',
    x.virou ? `Sim${x.data_conversao ? `, em ${dm(x.data_conversao)}` : ''}` : 'Não']);
}

export function alertasProfessores(unidades) {
  return unidades.flatMap((u) => u.linhas.filter((p) => p.status === 'perde_mais')
    .map((p) => ({ unidade: u.unidade, modo: u.modo, professor: p.professor, taxa: p.taxa, media: u.media, impacto: p.sairam })));
}

// ── Treinos (plano E, 02/12/2026; Kaique: treinos montados por professor na semana e no mês, o prazo que cada um coloca, o treino
// vencido conta para o professor da carteira, prazo acima de 45 dias gera atenção, aluno ativo sem professor vira lista) ──
// Situação do professor pela mesma régua da retenção: só avalia quem tem MIN_ALUNOS+ alunos na carteira, folga de FOLGA pontos
// em relação à média da unidade (vencidos ÷ alunos ativos com professor).
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// Prazo longo (232, Kaique 03/12: "como mostra o prazo do treino, vamos fazer da forma que você recomendou"): MAIS DA METADE dos
// treinos do mês com prazo acima do limite da academia (o "acima" já vem contado com esse limite). Só para quem montou
// MIN_TREINOS_PRAZO+ treinos no mês (228): com 2 ou 3, um treino só decide, e no começo do mês todo mundo viraria "prazo longo".
// A mesma regra na leitura, na lista do Painel e no vermelho da tabela.
export const MIN_TREINOS_PRAZO = 5;
export const temPrazoLongo = (p) => (p.mes ?? 0) >= MIN_TREINOS_PRAZO && (p.acima ?? 0) * 2 > p.mes;
// 291 (04/12/2026; Kaique: "conseguimos saber quanto exercicios o professor mudou do ultimo treino para o atual treino?"): a integração
// da EVO não manda os exercícios dos treinos dos alunos, só as séries (A, B, C…) — docs/specs/2026-12-04-treinos-series-leitura.md.
// O banco manda, por professor e na unidade, sem_serie (treinos do mês sem nenhuma série cadastrada) e series_lidas (treinos do mês já
// lidos com a contagem; 0 = mês ainda não relido pela madrugada → a tela mostra "—", nunca zero). A leitura de cada professor mostra
// a partir de 1; o aviso do Painel, a partir de MIN_SEM_SERIE no mês. A regra de "em dia" não muda (decisão do Kaique).
export const MIN_SEM_SERIE = 3;
const semSerieLido = (p) => (p?.series_lidas ?? 0) > 0;
export const temSemSerie = (p) => semSerieLido(p) && (p.sem_serie ?? 0) >= MIN_SEM_SERIE;
export const textoSemSerie = (p) => (p?.mes && semSerieLido(p) ? `${p.sem_serie ?? 0} de ${p.mes}` : null);
const abrir = (n) => (n === 1 ? 'abra o treino' : n === 2 ? 'abra os 2' : 'abra 3 deles');
// A faixa dos prazos: a metade do meio dos treinos do mês (percentil 25 a 75 do banco, sempre o prazo de um treino de verdade).
// Mostra os dois grupos quando o professor tem dois (Mayara em novembro: metade entre 49 e 280 dias), coisa que um número só escondia.
export function faixaPrazo(p) {
  if (p?.prazo_de == null || p?.prazo_ate == null) return '';
  return p.prazo_de === p.prazo_ate ? `metade com ${p.prazo_de} dias` : `metade entre ${p.prazo_de} e ${p.prazo_ate} dias`;
}
const provaPrazo = (p) => `${p.acima} de ${p.mes}${faixaPrazo(p) ? `; ${faixaPrazo(p)}` : ''}`;
export function avaliarTreinos(u, limite = limitePrazo(u?.limite)) {
  const media = pct(u.vencidos, u.com_professor);
  const ordem = [...(u.professores || [])].sort((a, b) => b.mes - a.mes || b.alunos - a.alunos || String(a.professor).localeCompare(String(b.professor)));
  const linhas = ordem.map((p, i) => {
    const pctVencido = pct(p.vencido, p.alunos);
    let status = 'poucos';
    if (p.alunos >= MIN_ALUNOS && pctVencido != null && media != null) {
      status = pctVencido > media + FOLGA ? 'vence_mais' : pctVencido < media - FOLGA ? 'em_dia' : 'na_media';
    }
    let leitura;
    if (status === 'vence_mais') leitura = `${br(pctVencido)}% da carteira com treino vencido (${p.vencido} de ${p.alunos}), acima da média da unidade (${br(media)}%). Peça para renovar: a lista está em "Ver alunos".`;
    else if (status === 'em_dia') leitura = `Carteira com os treinos em dia: ${br(pctVencido)}% vencidos, contra ${br(media)}% da unidade.`;
    else if (status === 'na_media') leitura = `Treinos vencidos dentro da média da unidade (${br(media)}%).`;
    else leitura = p.alunos ? `Poucos alunos na carteira para avaliar (${p.alunos}).` : 'Sem alunos na carteira.';
    if (p.sem_treino) leitura += ` ${p.sem_treino} sem treino nos últimos 12 meses.`;
    if (!p.mes) leitura += ' Não montou treino neste mês.';
    if (temPrazoLongo(p)) leitura += ` Mais da metade dos treinos com prazo acima de ${limite} dias (${provaPrazo(p)}): pergunte o motivo.`;
    if (semSerieLido(p) && p.sem_serie > 0) leitura += ` ${p.sem_serie} de ${p.mes} treinos montados no mês sem nenhuma série cadastrada na EVO: ${abrir(p.sem_serie)} na EVO e confira.`;
    return { ...p, posicao: p.mes ? i + 1 : null, pctVencido, status, leitura };
  });
  const semProfessor = u.sem_professor > 0 ? { professor: SEM_PROFESSOR, alunos: u.sem_professor, status: 'sem_professor',
    leitura: `${u.sem_professor} aluno${u.sem_professor === 1 ? ' ativo' : 's ativos'} sem professor responsável na EVO: coloque o professor na ficha (aba Conexões). A lista está em "Ver alunos".` } : null;
  return {
    unidade: u.unidade, limite, media, incompleto: (u.meses_lidos ?? 0) < 12, meses_lidos: u.meses_lidos, lidos_desde: u.lidos_desde, lido_em: u.lido_em,
    alunos_ativos: u.alunos_ativos, sem_professor: u.sem_professor, montados_mes: u.montados_mes, montados_semana: u.montados_semana,
    acima: u.acima, sem_serie: u.sem_serie ?? 0, series_lidas: u.series_lidas ?? 0, linhas, semProfessor,
    prazoLongo: linhas.filter((p) => temPrazoLongo(p)).sort((a, b) => b.acima - a.acima),
    venceMais: linhas.filter((p) => p.status === 'vence_mais').sort((a, b) => b.vencido - a.vencido),
    semSerie: linhas.filter((p) => temSemSerie(p)).sort((a, b) => b.sem_serie - a.sem_serie),
  };
}

// Avisos do Painel ("Precisa da sua atenção"): um por unidade e assunto, para não lotar. O valor é o que faz o aviso voltar antes do
// tempo se piorar: professores na lista (prazo longo, deixa vencer) e alunos sem professor.
export function itensTreinos(unidades, nomeUnidade, mes) {
  const noMes = mes ? ` em ${MESES[+String(mes).slice(5, 7) - 1]}` : '';
  return (unidades || []).flatMap((u) => {
    const av = avaliarTreinos(u);
    const nome = nomeUnidade(u.unidade);
    const base = { rota: '#/treinos' };   // 06/12/2026: tela própria (Treinos dos alunos)
    const itens = [];
    const esp = u.novos_espera;   // 294: aluno novo que já veio e espera o 1º treino há 3+ dias (retrato de hoje)
    if (esp?.esperando > 0) {
      const n = esp.esperando;
      const ps = esp.professores || [];
      const semProf = ps.some((p) => p.professor === SEM_PROFESSOR);
      const quem = ps.slice(0, 3).map((p) => `${p.professor === SEM_PROFESSOR ? 'sem professor responsável' : nomeProfessor(p.professor)} (${p.esperando})`).join(', ');
      itens.push({ ...base, chave: `treinos_novo_espera:${u.unidade}`, periodo: 'semana', valor: n, impacto: n,
        texto: `${n === 1 ? '1 aluno novo já veio à academia e está' : `${n} alunos novos já vieram à academia e estão`} sem treino há ${NOVO_ESPERA_DIAS} dias ou mais (${nome}): ${quem}${ps.length > 3 ? ` e mais ${ps.length - 3}` : ''}.`,
        acao: `Peça hoje ${ps.length === 1 && !semProf ? 'ao professor' : 'a cada professor'} para montar o 1º treino ${n === 1 ? 'desse aluno' : 'desses alunos'}: a lista está em Treinos dos alunos → 1º treino do aluno novo → "esperando hoje".${semProf ? ' Aluno sem professor: coloque o professor na ficha da EVO (aba Conexões) e peça o treino.' : ''}` });
    }
    if (av.venceMais.length) {
      const v = av.venceMais;
      itens.push({ ...base, chave: `treinos_vencer:${u.unidade}`, periodo: 'semana', valor: v.length, impacto: v.reduce((s, p) => s + p.vencido, 0),
        texto: v.length === 1
          ? `${nomeProfessor(v[0].professor)} tem ${br(v[0].pctVencido)}% da carteira com treino vencido (${v[0].vencido} aluno${v[0].vencido === 1 ? '' : 's'}; ${nome}: média ${br(av.media)}%).`
          : `${v.length} professores deixam mais treinos vencerem que a média (${nome}: ${br(av.media)}%): ${v.map((p) => `${nomeProfessor(p.professor)} (${br(p.pctVencido)}%, ${p.vencido} alunos)`).join(', ')}.`,
        acao: 'Peça para renovar os treinos vencidos nesta semana: a lista de cada um está em Treinos dos alunos → Ver alunos.' });
    }
    if (av.semProfessor) {
      const n = av.semProfessor.alunos;
      itens.push({ ...base, chave: `treinos_sem_prof:${u.unidade}`, periodo: 'semana', valor: n, impacto: n,
        texto: `${n} aluno${n === 1 ? ' ativo está' : 's ativos estão'} sem professor responsável na EVO (${nome}).`,
        acao: 'Nesta semana, abra Treinos dos alunos ("Ver alunos" na linha "Sem professor responsável") e coloque o professor na ficha da EVO (aba Conexões).' });
    }
    if (av.prazoLongo.length) {
      const l = av.prazoLongo;
      const lista = l.slice(0, 3).map((p) => `${nomeProfessor(p.professor)} (${provaPrazo(p)})`).join(', ');
      itens.push({ ...base, chave: `treinos_prazo:${u.unidade}`, periodo: 'mes', valor: l.length,
        texto: `${l.length === 1 ? '1 professor montou' : `${l.length} professores montaram`} mais da metade dos treinos com prazo acima de ${av.limite} dias${noMes} (${nome}): ${lista}${l.length > 3 ? ` e mais ${l.length - 3}` : ''}.`,
        acao: `${l.length === 1 ? 'Pergunte ao professor' : 'Pergunte a cada um'} o motivo do prazo longo e combine treinos de até ${av.limite} dias ainda neste mês.` });
    }
    if (av.semSerie.length) {   // 291
      const l = av.semSerie;
      itens.push({ ...base, chave: `treinos_sem_serie:${u.unidade}`, periodo: 'mes', valor: l.length, impacto: l.reduce((s, p) => s + p.sem_serie, 0),
        texto: l.length === 1
          ? `${nomeProfessor(l[0].professor)} montou ${l[0].sem_serie} de ${l[0].mes} treinos sem nenhuma série cadastrada na EVO${noMes} (${nome}).`
          : `${l.length} professores montaram treinos sem nenhuma série cadastrada na EVO${noMes} (${nome}): ${l.slice(0, 3).map((p) => `${nomeProfessor(p.professor)} (${p.sem_serie} de ${p.mes})`).join(', ')}${l.length > 3 ? ` e mais ${l.length - 3}` : ''}.`,
        acao: 'Abra 3 desses treinos na EVO (Treinos dos alunos → número da coluna Sem série) para confirmar que estão sem exercícios; se estiverem, peça ao professor para montar os exercícios de cada aluno ainda nesta semana.' });
    }
    return itens;
  });
}

const dmy = (d) => `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}/${String(d).slice(0, 4)}`;
const ddmm = (d) => `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}`;
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// 233 (Kaique, 03/12/2026: "cada item desse com números tem que ser clicável para mostrar a lista de quem são as pessoas que estão
// ali, justamente para o gestor poder saber quem é ou querer auditar ele próprio"): cada número da tabela Treinos abre a lista dele,
// do mesmo tamanho do número (o banco confere: professores_treinos.sql, teste 19). Treino = uma linha por treino montado;
// aluno = uma linha por aluno ativo da carteira de hoje.
export const LISTAS_TREINO = {
  montados_semana: { tipo: 'treino', titulo: 'Treinos montados na semana' },
  montados_mes: { tipo: 'treino', titulo: 'Treinos montados no mês' },
  acima: { tipo: 'treino', titulo: 'Treinos com prazo acima do limite' },
  prazos: { tipo: 'treino', titulo: 'Treinos do mês por prazo' },
  sem_serie: { tipo: 'treino', titulo: 'Treinos sem nenhuma série na EVO' },   // 291
  // 292–295: 1º treino do aluno novo (uma linha por aluno que entrou)
  novos: { tipo: 'novo', titulo: 'Alunos que entraram no mês' },
  novo_montado: { tipo: 'novo', titulo: 'Alunos novos com o 1º treino montado' },
  novo_rapido: { tipo: 'novo', titulo: 'Alunos novos com o treino em até 2 dias' },
  novo_esperando: { tipo: 'novo', titulo: 'Alunos novos do mês que vieram e estão sem treino' },
  novo_nao_veio: { tipo: 'novo', titulo: 'Alunos novos que ainda não vieram' },
  novo_ja_tinha: { tipo: 'novo', titulo: 'Voltaram com o treino de antes valendo' },
  novo_nao_lido: { tipo: 'novo', titulo: 'Alunos novos com a catraca ainda não lida' },
  novo_espera_hoje: { tipo: 'novo', titulo: 'Esperando o 1º treino hoje (3+ dias)' },
  novo_fora: { tipo: 'novo', titulo: 'Alunos novos fora da conta (contrato sem treino)' },   // 297
  carteira: { tipo: 'aluno', titulo: 'Alunos na carteira', tituloUnidade: 'Alunos ativos da unidade' },
  em_dia: { tipo: 'aluno', titulo: 'Alunos com treino em dia' },
  treino_vencido: { tipo: 'aluno', titulo: 'Alunos com treino vencido' },
  sem_treino: { tipo: 'aluno', titulo: 'Alunos sem treino nos últimos 12 meses' },
  sem_professor: { tipo: 'aluno', titulo: 'Alunos sem professor responsável' },
  // 298: aluno sem nenhum treino que só tem contrato da lista da academia (no Club, o Domínio) — fora dos números da carteira
  carteira_fora: { tipo: 'aluno', titulo: 'Sem treino e só com contrato sem professor', tituloUnidade: 'Fora da conta: sem treino e só com contrato sem professor' },
  // 299: VIP (todos os contratos de hoje com categoria VIP na EVO) — se conta ou não nos treinos é a escolha do gestor
  carteira_vip: { tipo: 'aluno', titulo: 'Alunos VIP na carteira', tituloUnidade: 'Alunos VIP da unidade' },
};
// a metade do meio de n treinos em fila pelo prazo: do treino a 1/4 ao treino a 3/4 (o mesmo percentil do banco, 232)
export function metadeDoMeio(n) {
  return n > 0 ? { de: Math.ceil(n * 0.25), ate: Math.ceil(n * 0.75) } : null;
}
// linhas dos treinos montados (tela e planilha): código, aluno, quando foi montado, prazo e até quando vale; interessado não tem
// ficha de aluno. Em "metade", marca a metade do meio (a lista já vem do menor prazo para o maior; sem prazo fica fora da conta).
// Em "sessoes" (291, lista Sem série), a coluna Sessões feitas: a prova de que o aluno não usou o treino.
export function linhasTreinosMontados(treinos, { metade = false, sessoes = false } = {}) {
  const l = treinos || [];
  const faixa = metade ? metadeDoMeio(l.filter((t) => t.prazo != null).length) : null;
  let pos = 0;
  return l.map((t) => {
    const interessado = t.id_member == null && t.id_prospect != null;
    const linha = [interessado ? `Interessado ${t.id_prospect}` : String(t.id_member ?? ''), interessado ? 'Interessado (ainda não é aluno)' : t.nome || '',
      t.criado ? dmy(t.criado) : '—', t.prazo == null ? '—' : `${t.prazo} dias`, t.validade ? dmy(t.validade) : '—'];
    if (sessoes) linha.push(t.sessoes_feitas == null ? '—' : String(t.sessoes_feitas));
    if (!metade) return linha;
    if (t.prazo != null) pos += 1;
    return [...linha, t.prazo != null && faixa && pos >= faixa.de && pos <= faixa.ate ? '✓' : ''];
  });
}
const SEM_SERIE_FRASE = 'que a EVO informa, pela integração, sem nenhuma série cadastrada. Abra alguns na EVO para conferir se estão mesmo sem exercícios.';
// a frase no topo de cada lista: o que o número conta (unidade: a lista da unidade inteira, o total do topo do cartão, 235)
export function resumoLista(lista, n, { mesNome = '', semana_de, ate, limite, unidade = false } = {}) {
  if (RESUMO_NOVOS[lista]) return RESUMO_NOVOS[lista](n, mesNome);
  const meio = metadeDoMeio(n);
  if (unidade) {
    if (lista === 'carteira') return `${pl(n, 'aluno ativo', 'alunos ativos')} hoje na unidade (com e sem professor responsável). Do maior prazo de treino para o menor.`;
    if (lista === 'carteira_fora') return CARTEIRA_FORA_FRASE(n);
    if (lista === 'carteira_vip') return CARTEIRA_VIP_FRASE(n);
    if (lista === 'montados_mes') return `${pl(n, 'treino montado', 'treinos montados')} em ${mesNome} na unidade.`;
    if (lista === 'acima') return `${pl(n, 'treino', 'treinos')} de ${mesNome} com prazo acima de ${limite} dias na unidade, do maior prazo para o menor.`;
    if (lista === 'sem_serie') return `${pl(n, 'treino montado', 'treinos montados')} em ${mesNome} na unidade ${SEM_SERIE_FRASE}`;
  }
  switch (lista) {
    case 'montados_semana': return `${pl(n, 'treino montado', 'treinos montados')} de ${ddmm(semana_de)} a ${ddmm(ate)}.`;
    case 'montados_mes': return `${pl(n, 'treino montado', 'treinos montados')} em ${mesNome}.`;
    case 'acima': return `${pl(n, 'treino', 'treinos')} de ${mesNome} com prazo acima de ${limite} dias, do maior prazo para o menor.`;
    case 'sem_serie': return `${pl(n, 'treino montado', 'treinos montados')} em ${mesNome} ${SEM_SERIE_FRASE}`;
    case 'prazos': return `${pl(n, 'treino', 'treinos')} de ${mesNome}, do menor prazo para o maior.${meio ? ` A metade do meio (✓) vai do ${meio.de}º ao ${meio.ate}º.` : ''}`;
    case 'carteira': return `${pl(n, 'aluno ativo', 'alunos ativos')} na carteira hoje. Do maior prazo de treino para o menor.`;
    case 'em_dia': return `${pl(n, 'aluno ativo', 'alunos ativos')} com o treino em dia hoje. Do maior prazo de treino para o menor.`;
    case 'treino_vencido': return `${pl(n, 'aluno ativo', 'alunos ativos')} com o treino vencido hoje. Do maior prazo de treino para o menor.`;
    case 'sem_treino': return `${pl(n, 'aluno ativo', 'alunos ativos')} sem treino nos últimos 12 meses.`;
    case 'carteira_fora': return CARTEIRA_FORA_FRASE(n);
    case 'carteira_vip': return CARTEIRA_VIP_FRASE(n);
    case 'sem_professor': return `${pl(n, 'aluno ativo', 'alunos ativos')} sem professor responsável na EVO: coloque o professor na ficha de cada um (aba Conexões).`;
    default: return '';
  }
}

// ── 1º treino do aluno novo (292–295, 04/12/2026; Kaique: "gostei desse dias até o primeiro treino do aluno novo. Isso aí mostra quanto
// tempo o professor demora, né? Até montar esse treino") ── O relógio começa na 1ª vinda pela catraca (o aluno que some depois da
// matrícula não é atraso do professor) e para no 1º treino que serve. O banco manda, por unidade, "novos" (quem entrou no mês: a
// velocidade de cada professor, com a mediana de dias) e "novos_espera" (HOJE: entrou nos últimos 60 dias, já veio e está sem treino há
// NOVO_ESPERA_DIAS+ dias — o aviso não some na virada do mês). docs/specs/2026-12-04-treinos-aluno-novo.md
export const NOVO_RAPIDO_DIAS = 2;
export const NOVO_ESPERA_DIAS = 3;
// mês sem ninguém que entrou: no mês atual é "ainda"; num mês passado, falta o registro (as entradas por aluno só existem desde a 1ª
// leitura do Saldo — na Positiva, novembro de 2026) e a tela não pode dizer que ninguém entrou
export const textoSemEntradas = (mes, hoje) => (String(mes).slice(0, 7) === String(hoje).slice(0, 7) ? 'Nenhum aluno entrou neste mês ainda.'
  : 'Sem registro de quem entrou neste mês: a plataforma guarda as entradas de cada aluno só a partir da 1ª leitura do Saldo da EVO.');
export const textoMediana = (d) => (d == null ? null : d === 0 ? 'no mesmo dia da 1ª vinda' : `em até ${pl(d, 'dia', 'dias')} da 1ª vinda`);
export function avaliarNovos(novos, espera) {
  const n = novos || {};
  const esperaHoje = espera?.esperando ?? 0;
  if (!(n.alunos > 0) && !(esperaHoje > 0)) return null;
  const porProf = new Map();
  const linha = (professor) => {
    if (!porProf.has(professor)) porProf.set(professor, { professor, montados: 0, ate_2_dias: 0, dias_mediana: null, esperaHoje: 0 });
    return porProf.get(professor);
  };
  for (const p of n.professores || []) if (p.montados > 0) Object.assign(linha(p.professor), { montados: p.montados, ate_2_dias: p.ate_2_dias ?? 0, dias_mediana: p.dias_mediana ?? null });
  for (const p of espera?.professores || []) if (p.esperando > 0) linha(p.professor).esperaHoje = p.esperando;
  const linhas = [...porProf.values()].sort((a, b) => (a.professor === SEM_PROFESSOR) - (b.professor === SEM_PROFESSOR)
    || b.esperaHoje - a.esperaHoje || b.montados - a.montados || String(a.professor).localeCompare(String(b.professor)));
  return { alunos: n.alunos ?? 0, montados: n.montados ?? 0, ate_2_dias: n.ate_2_dias ?? 0, dias_mediana: n.dias_mediana ?? null, ja_tinha: n.ja_tinha ?? 0,
    esperando: n.esperando ?? 0, nao_veio: n.nao_veio ?? 0, nao_lido: n.nao_lido ?? 0, esperaHoje, linhas };
}
export const COLUNAS_NOVOS = ['Código EVO', 'Aluno', 'Entrou em', 'Tipo', '1ª vinda', '1º treino em', 'Dias', 'Situação'];
const SIT_NOVO = { montado: 'Treino montado', ja_tinha: 'Já tinha treino', esperando: 'Esperando treino', nao_veio: 'Ainda não veio', nao_lido: 'Catraca ainda não lida' };
export function linhasNovos(itens) {
  const dias = (a) => (a.dias == null ? '—' : a.situacao === 'esperando' ? `esperando há ${pl(a.dias, 'dia', 'dias')}`
    : a.primeira_vinda ? `${pl(a.dias, 'dia', 'dias')} até o treino` : `${pl(a.dias, 'dia', 'dias')} do início até o treino`);
  const sit = (a) => (a.situacao === 'fora' ? `Fora da conta: ${a.contrato || 'contrato da lista'}` : SIT_NOVO[a.situacao] || '—');   // 297
  // 480 (15/12/2026, Kaique: "Deixa ela na lista, mas coloca um aviso [...] que essa pessoa já é inativa e aí pula ela ou não")
  const inativa = (a) => (a.saiu_em ? ` · ⚠ Pessoa inativa desde ${dmy(a.saiu_em)} (saiu sem o 1º treino)` : '');
  return (itens || []).map((a) => [String(a.id_member), a.nome || '', a.inicio ? dmy(a.inicio) : '—', a.tipo === 're-enrollment' ? 'Rematrícula' : 'Matrícula',
    a.primeira_vinda ? dmy(a.primeira_vinda) : '—', a.treino_em ? dmy(a.treino_em) : '—', dias(a), sit(a) + inativa(a)]);
}
// 480: na janela da lista, quantos já estão inativos (ninguém sai da lista; o gestor decide se pede o treino ou pula)
export function avisoInativos(itens) {
  const n = (itens || []).filter((a) => a?.saiu_em).length;
  if (!n) return '';
  return n === 1
    ? '⚠ 1 pessoa desta lista já está inativa na EVO (saiu da academia sem o 1º treino): está marcada na coluna Situação. Veja se ainda vale pedir o treino ou pule.'
    : `⚠ ${n} pessoas desta lista já estão inativas na EVO (saíram da academia sem o 1º treino): estão marcadas na coluna Situação. Veja se ainda vale pedir o treino ou pule.`;
}
// 297 (07/12/2026, Kaique: "precisa ter um campo para a pessoa falar os contratos que não entram nessa conta igual temos contratos de
// cross e as pessoas não tem treino"): a lista da academia (config treinos_contratos_fora) = partes do nome do contrato. O banco tira da
// conta do 1º treino quem entrou só em contratos com essas partes e manda, por unidade, "novos_fora": quantos saíram, por quais
// contratos, a lista e quantas entradas ainda não têm o nome do contrato lido (a leitura do Saldo grava às 6h40).
export const palavrasFora = (texto) => [...new Set(String(texto ?? '').split(/[,;\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
export function textoFora(f) {
  if (!f || !(f.palavras || []).length) return '';
  const partes = [];
  if (f.fora > 0) partes.push(`fora da conta (contrato sem treino: ${(f.contratos || []).map((k) => k.nome).join(', ')})`);
  if (f.sem_contrato > 0) partes.push('contrato dos alunos novos ainda não lido (a leitura das 6h40 traz): até lá ninguém sai da conta');
  return partes.join(' · ');
}
// 298 (07/12/2026, Kaique: "conta os alunos do domínio que já possuem o treino. Agora, aqueles que nem possuem, não conta"): o banco
// manda, por unidade, "carteira_fora": quantos alunos da carteira de hoje estão sem nenhum treino e só com contratos da lista da academia
// (saem de alunos, sem treino e sem professor), as palavras da lista e quantos alunos ainda não têm os contratos lidos (a leitura da
// carteira, de madrugada, grava). Quem tem treino conta normalmente, qualquer que seja o contrato.
export function textoCarteiraFora(f) {
  const palavras = f?.palavras || [];
  if (!palavras.length) return '';
  if (!f.lido_em) return 'contrato de cada aluno ainda não lido (a leitura da carteira, de madrugada, traz): até lá todos contam';
  const partes = [];
  if (f.fora > 0) partes.push(`sem treino e só com contrato ${palavras.join(' ou ')}: fora da conta`);
  if (f.fora > 0 && f.sem_contrato > 0) partes.push(`${f.sem_contrato} com o contrato ainda não lido ${f.sem_contrato === 1 ? 'conta' : 'contam'} normalmente`);
  return partes.join(' · ');
}
const CARTEIRA_FORA_FRASE = (n) => `${pl(n, 'aluno ativo', 'alunos ativos')} sem treino nos últimos 12 meses e só com contrato que não pede treino com professor (a lista da academia, em "Como é contado" do 1º treino): ${n === 1 ? 'fica' : 'ficam'} fora de alunos, sem treino e sem professor. Quem ganhar um treino volta a contar sozinho.`;
// 299 (07/12/2026, Kaique: "eu gostaria que a gente pudesse fazer essa divisão igual a Evo faz, de quem é aluno e de quem é VIP. E aí, o
// gestor ele escolhe se o VIP ele fica ativado ou não... Por padrão, o VIP vai vir desativado"): o banco manda, por unidade,
// "carteira_vip": quantos VIP há na carteira de hoje (todos os contratos de hoje com categoria VIP na EVO), se contam (config
// treinos_vip da academia; sem ela, não contam) e quantos alunos ainda não foram lidos (a leitura da carteira, de madrugada, grava).
// O texto vem depois do número (clicável) no topo do cartão.
export function textoCarteiraVip(v) {
  if (!v) return '';
  if (v.vip > 0) return v.conta ? 'VIP contando (escolha do gestor)' : 'VIP fora da conta (escolha do gestor)';
  if (!v.conta && v.sem_leitura > 0) return 'VIP de cada aluno ainda não lido (a leitura da carteira, de madrugada, traz): até lá todos contam';
  return '';
}
// 340 (07/12/2026, Kaique: "O VIP não entra nos cartões dos professores, só entraria se a pessoa marcar para contar VIP"): a mesma escolha
// vale para o cartão de cada unidade na tela Professores (alunos, saídas e em risco). conta = "vip_conta" da unidade (undefined = grade)
export function textoVipProfessores(conta) {
  if (conta == null) return '';
  const onde = '(escolha do gestor da academia, em Treinos dos alunos → Treinos por professor → Como é contado)';
  return conta ? `Aluno VIP (todos os contratos de hoje numa categoria VIP da EVO) conta em alunos, saídas e em risco dos professores ${onde}.`
    : `Aluno VIP (todos os contratos de hoje numa categoria VIP da EVO) fica fora de alunos, saídas e em risco dos professores ${onde}.`;
}
const CARTEIRA_VIP_FRASE = (n) => `${pl(n, 'aluno VIP ativo', 'alunos VIP ativos')} hoje (todos os contratos de hoje com categoria VIP na EVO, como o painel da EVO separa aluno e VIP), com a situação do treino de cada um. Se o VIP conta nos treinos é a escolha do gestor da academia, em "Como é contado".`;
const alunosNovos = (n) => pl(n, 'aluno novo', 'alunos novos');
const RESUMO_NOVOS = {
  novos: (n, m) => `${pl(n, 'aluno entrou', 'alunos entraram')} em ${m} (matrícula ou rematrícula), com a situação do 1º treino de cada um.`,
  novo_montado: (n, m) => `${alunosNovos(n)} de ${m} com o 1º treino montado. Dias = da 1ª vinda à academia até o treino.`,
  novo_rapido: (n, m) => `${alunosNovos(n)} de ${m} com o 1º treino montado em até ${NOVO_RAPIDO_DIAS} dias da 1ª vinda à academia.`,
  novo_esperando: (n, m) => `${alunosNovos(n)} de ${m} que já ${n === 1 ? 'veio' : 'vieram'} à academia e ${n === 1 ? 'está' : 'estão'} sem treino: peça o treino ao professor.`,
  novo_nao_veio: (n, m) => `${alunosNovos(n)} de ${m} que ainda não ${n === 1 ? 'veio' : 'vieram'} à academia desde o início do plano (o relógio do treino só começa na 1ª vinda).`,
  novo_ja_tinha: (n, m) => `${pl(n, 'aluno voltou', 'alunos voltaram')} em ${m} (rematrícula) com um treino de antes ainda valendo: não precisa${n === 1 ? '' : 'm'} de treino novo.`,
  novo_nao_lido: (n, m) => `${alunosNovos(n)} de ${m} com a catraca ainda não lida (a leitura roda toda madrugada).`,
  novo_fora: (n, m) => `${alunosNovos(n)} de ${m} que ${n === 1 ? 'entrou' : 'entraram'} só em contrato que não pede treino com professor (a lista da academia, em "Como é contado"): ${n === 1 ? 'fica' : 'ficam'} fora da conta do 1º treino.`,
  novo_espera_hoje: (n) => `${alunosNovos(n)} (${n === 1 ? 'entrou' : 'entraram'} nos últimos 60 dias) já ${n === 1 ? 'veio' : 'vieram'} à academia e ${n === 1 ? 'está' : 'estão'} sem treino há ${NOVO_ESPERA_DIAS} dias ou mais: peça hoje o 1º treino ao professor.`,
};

// lista da unidade inteira (235): a coluna Professor logo depois do nome (cada item traz o professor do banco)
export function linhasComProfessor(linhas, itens) {
  return (linhas || []).map((l, i) => [l[0], l[1], nomeProfessor(itens?.[i]?.professor), ...l.slice(2)]);
}

// "Ver alunos" dos treinos: código, nome, a situação do treino e o prazo do treino atual (tela e planilha). 290 (Kaique, 04/12/2026:
// "coloca mais uma coluna com a quantidade de tempo que foi o treino do maior tempo para os menores"): o banco manda o prazo e já
// ordena do maior para o menor (sem treino no fim); aqui não se reordena, porque a lista da unidade casa a coluna Professor pela posição
export const COLUNAS_TREINO_ALUNOS = ['Código EVO', 'Aluno', 'Treino', 'Prazo do treino'];
export function linhasTreinoAlunos(alunos) {
  const sit = (a) => (a.treino === 'vencido' ? `Vencido em ${dmy(a.validade)}` : a.treino === 'sem_treino' ? 'Sem treino nos últimos 12 meses'
    : a.treino === 'fora' ? `Sem treino · fora da conta (${a.contrato || 'contrato da lista'})`   // 298
    : a.validade ? `Em dia (vale até ${dmy(a.validade)})` : 'Em dia');
  const prazo = (a) => (a.prazo == null ? '—' : pl(a.prazo, 'dia', 'dias'));
  const vip = (a) => (a.vip ? ` · VIP${a.contrato ? ` (${a.contrato})` : ''}` : '');   // 299
  return (alunos || []).map((a) => [String(a.id_member), a.nome || '', sit(a) + vip(a), prazo(a)]);
}

// Agenda das turmas (natação): desde quando e quantos dias já foram lidos (turmas_dias = dias distintos, 597). 27/12/2026: o aviso de que
// o histórico ainda carrega só aparece quando faltam mais de 10% dos dias desde a 1ª leitura até ontem (antes ficava para sempre).
export function textoAgendaTurmas(desde, dias, hoje) {
  if (!desde) return 'A agenda das turmas está sendo lida agora.';
  const [, m, d] = String(desde).split('-');
  const n = Number(dias) || 0;
  const esperado = Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 864e5);
  const base = `Agenda das turmas lida desde ${d}/${m} (${n} ${n === 1 ? 'dia' : 'dias'})`;
  return esperado > 0 && n < esperado * 0.9
    ? `${base} — o histórico ainda está carregando: os meses mais antigos podem vir incompletos.`
    : `${base}.`;
}
