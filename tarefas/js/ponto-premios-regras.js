// Ponto dos professores × Regulamento de Prêmios 2027 (484, 16/12/2026; plano docs/superpowers/plans/2026-12-16-ponto-premios-professores.md):
// regras puras das telas — "Prêmios do mês (professores)" em Equipe → Ponto, a lista de cada pessoa e o bloco do Meu ponto.
// Testado em tests/ponto-premios.test.js. A conta (atrasos, esquecimentos, faltas, situação) vem do banco (ponto_premios, meu_ponto_premios).
// Regulamento: perde o Prêmio de Assiduidade e Pontualidade com 1 falta, o 2º atraso ou o 2º esquecimento; com 3 atrasos ou
// 3 esquecimentos perde todos os prêmios do mês (o auxílio-transporte continua).

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const n0 = (v) => Number(v) || 0;
const nomeMes = (iso) => MESES[Number(String(iso || '').slice(5, 7)) - 1] || '';
const maiuscula = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// '07:00' → '7h'; '06:01' → '6h01'
const h = (t) => {
  const [hh, mm] = String(t || '').split(':');
  if (!hh) return '';
  return `${Number(hh)}h${mm && mm !== '00' ? mm : ''}`;
};
const ddmm = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;

const SITUACOES = {
  ok: { texto: 'Prêmios mantidos', cor: 'verde', ordem: 3 },
  sem_assiduidade: { texto: 'Sem assiduidade', cor: 'laranja', ordem: 1 },
  sem_premios: { texto: 'Sem nenhum prêmio', cor: 'vermelho', ordem: 0 },
};
export const textoSituacao = (s) => SITUACOES[s]?.texto || '—';
export const corSituacao = (s) => SITUACOES[s]?.cor || 'cinza';

// quem perdeu tudo primeiro, depois sem assiduidade, quem falta cadastrar (fica fora da conta) e quem está ok
export function linhasPremios(pessoas) {
  return (pessoas || []).map((p) => {
    const fora = !!p.falta_cadastro && (p.situacao || 'ok') === 'ok';
    return {
      id: p.id, nome: p.nome, unidade: p.unidade, atrasos: n0(p.atrasos), esquecimentos: n0(p.esquecimentos), faltas: n0(p.faltas),
      codigo: p.situacao, falta: p.falta_cadastro || null, ocorrencias: p.ocorrencias || [],
      situacao: fora ? `Fora da conta: ${p.falta_cadastro}` : textoSituacao(p.situacao),
      cor: fora ? 'cinza' : corSituacao(p.situacao),
      ordem: fora ? 2 : (SITUACOES[p.situacao]?.ordem ?? 3),
    };
  }).sort((a, b) => a.ordem - b.ordem || String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
}

// uma ocorrência em uma linha ("Atraso: bateu a entrada às 7h12 (o horário começa às 7h)")
export function textoOcorrencia(o) {
  const d = o?.detalhe || {};
  const turno = d.dois && n0(o.turno) > 0 && d.inicio ? `turno das ${h(d.inicio)} às ${h(d.fim)}` : '';
  if (o?.tipo === 'atraso') return `Atraso: bateu a entrada às ${h(d.hora)} (o horário começa às ${h(d.inicio)})`;
  if (o?.tipo === 'esquecimento') {
    const qual = { saida: 'não bateu a saída', entrada: 'não bateu a entrada', batida: 'faltou uma batida' }[d.qual] || 'veio e não bateu o ponto';
    return `Esquecimento: ${qual}${turno ? ` (${turno})` : ''}`;
  }
  if (n0(o?.turno) === 0) return 'Falta no dia inteiro';
  return turno ? `Falta no ${turno}` : 'Falta';
}

// a lista que o número abre: Dia, O que foi, Situação
export const linhasOcorrencias = (ocorrencias) => (ocorrencias || []).map((o) => [ddmm(o.dia), textoOcorrencia(o),
  o.situacao === 'desconsiderada' ? `Desconsiderada${o.motivo ? `: ${o.motivo}` : ''}` : 'Conta']);

export function csvPremios(dados, nomeUnidade = (u) => u || '') {
  return [['Pessoa', 'Unidade', 'Atrasos', 'Esquecimentos', 'Faltas', 'Situação'],
    ...linhasPremios(dados?.pessoas).map((l) => [l.nome, nomeUnidade(l.unidade) || '', String(l.atrasos), String(l.esquecimentos), String(l.faltas), l.situacao])];
}

// a frase do cartão: quem perdeu e o que falta cadastrar
export function conclusaoPremios(dados) {
  const ps = dados?.pessoas || [];
  if (!ps.length) return 'Nenhum professor com acesso à Central nesta unidade.';
  const m = nomeMes(dados.mes);
  const tudo = ps.filter((p) => p.situacao === 'sem_premios').length;
  const ass = ps.filter((p) => p.situacao === 'sem_assiduidade').length;
  const fora = ps.filter((p) => p.falta_cadastro && (p.situacao || 'ok') === 'ok').length;
  const partes = [];
  if (tudo && ass) partes.push(`Em ${m}: ${qtd(tudo, 'professor', 'professores')} sem nenhum prêmio e ${ass} sem o Prêmio de Assiduidade e Pontualidade.`);
  else if (tudo) partes.push(`Em ${m}: ${qtd(tudo, 'professor', 'professores')} sem nenhum prêmio.`);
  else if (ass) partes.push(`Em ${m}: ${qtd(ass, 'professor', 'professores')} sem o Prêmio de Assiduidade e Pontualidade.`);
  else if (ps.length > fora) partes.push(`Em ${m}: todos os professores${fora ? ' na conta' : ''} com os prêmios mantidos até agora.`);
  if (fora) partes.push(`${qtd(fora, 'professor', 'professores')} fora da conta (sem código ou horário): cadastre em Horários e ponto.`);
  return partes.join(' ');
}

// o bloco do Meu ponto do professor
export function textoMeusPremios(r) {
  if (!r?.vale) return '';
  const a = n0(r.atrasos), e = n0(r.esquecimentos), f = n0(r.faltas);
  const conta = [a ? qtd(a, 'atraso', 'atrasos') : '', e ? qtd(e, 'esquecimento', 'esquecimentos') : '', f ? qtd(f, 'falta', 'faltas') : '']
    .filter(Boolean).join(', ') || 'nenhum atraso, esquecimento ou falta';
  let sit;
  if (r.situacao === 'sem_premios') sit = 'Sem nenhum prêmio do mês (o auxílio-transporte continua).';
  else if (r.situacao === 'sem_assiduidade') sit = 'Sem o Prêmio de Assiduidade e Pontualidade; com 3 atrasos ou 3 esquecimentos, perde todos os prêmios do mês.';
  else {
    const prox = a === 1 && e === 1 ? 'atraso ou esquecimento' : a === 1 ? 'atraso' : e === 1 ? 'esquecimento' : '';
    sit = prox ? `Prêmios mantidos; no próximo ${prox}, perde o Prêmio de Assiduidade e Pontualidade.` : 'Prêmios mantidos.';
  }
  return `${maiuscula(nomeMes(r.mes))}: ${conta}. ${sit}`;
}
