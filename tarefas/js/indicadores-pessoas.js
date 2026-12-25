// Números clicáveis de "O que cada lista trouxe" (11/12/2026, Kaique: "Todo número de qualquer coisa tem que ser clicável e saber quem
// são as pessoas"). Os contatos de cada número já estão na página (itensComResultado e os itens do "Por que não fechou?"); aqui só se
// escolhe quem está em cada número, com a MESMA regra da conta (analises.js: resultadoDe, contarMotivos, motivosPorConsultora,
// gruposReais), para a lista ter exatamente N linhas. Puro (sem banco nem página): testado em tests/indicadores-pessoas.test.js.
import { POSITIVO, grupoReal } from './analises.js?v=20261225150139';
import { instanteSP } from './regras.js?v=20261225150139';

// "O que os contatos trouxeram": sit = contatos | decididos | positivos | aguardando (feito pela equipe; "resolveu sozinho" fica fora)
export function doResultado(itens, controle, sit) {
  const meus = (itens || []).filter((i) => i.controle_id === controle && i.feito_em && !String(i.resultado || '').endsWith('_sem_contato'));
  if (sit === 'decididos') return meus.filter((i) => i.resultado);
  if (sit === 'positivos') return meus.filter((i) => i.resultado && i.resultado === POSITIVO[controle]);
  if (sit === 'aguardando') return meus.filter((i) => !i.resultado);
  return meus;
}

// motivos do "Por que não fechou?": só quem tem motivo e foi feito (como contarMotivos). motivo/consultora null = todos
const preenchidos = (itens) => (itens || []).filter((i) => i.motivo_id && i.feito_em);
export function doMotivo(itens, { motivo = null, consultora = null } = {}) {
  return preenchidos(itens).filter((i) => (motivo == null || String(i.motivo_id) === String(motivo)) && (!consultora || i.responsavel_id === consultora));
}

// as consultoras na ordem das linhas de motivosPorConsultora (quem não tem nenhuma justificativa sai), para achar a dona de cada linha
export const consultorasDaMatriz = (itens, pessoas) => (pessoas || []).filter((p) => doMotivo(itens, { consultora: p.id }).length > 0);

// "O que aconteceu de fato" (gruposReais): os do grupo; soDeOutro = só os que vieram de "Outro motivo"
export function doGrupoReal(itens, motivos, grupo, { soDeOutro = false } = {}) {
  return preenchidos(itens).filter((i) => { const g = grupoReal(i, motivos); return g.id === grupo && (!soDeOutro || g.deOutro); });
}

export const CAB_IND = ['Código EVO', 'Nome', 'Lista', 'Unidade', 'Consultora', 'Situação'];
const RESULTADO = { pagou: 'Pagou', voltou: 'Voltou a treinar', matriculou: 'Matriculou', renovou: 'Renovou', assinou: 'Assinou o contrato' };
const dia = (ts) => (ts ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(instanteSP(ts)) : '');   // resultado_em é date: instanteSP (regras.js)
const NAO = { nao_pagou: 'Não pagou', nao_voltou: 'Não voltou', nao_matriculou: 'Não se matriculou', nao_renovou: 'Não renovou', nao_assinou: 'Não assinou' };
// uma linha por contato. nomes = { lista(controle), unidade(id), consultora(id), motivo(id) }
export function linhasIndicadores(itens, { lista = (c) => c, unidade = (u) => u, consultora = (id) => id, motivo = (id) => id } = {}) {
  return (itens || []).map((i) => {
    let sit;
    if (i.motivo_id) sit = `${motivo(i.motivo_id)}${i.feito_em ? ` · registrado em ${dia(i.feito_em)}` : ''}`;
    else if (i.resultado) sit = `${RESULTADO[i.resultado] || NAO[i.resultado] || i.resultado}${i.resultado_em ? ` em ${dia(i.resultado_em)}` : ''}`;
    else sit = i.feito_em ? `Contato em ${dia(i.feito_em)} · a EVO ainda não confirmou` : 'Em aberto';
    const un = i.tarefas?.unidade || i.unidade;
    return [i.evo_id || '—', i.nome || '—', lista(i.controle_id), un ? unidade(un) : '—', i.responsavel_id ? consultora(i.responsavel_id) : '—', sit];
  });
}
