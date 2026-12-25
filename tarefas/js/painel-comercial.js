// Painel do gestor — o resumo do comercial e do kanban já pronto para agir (testado em tests/painel-comercial.test.js).
// Junta no "Precisa da sua atenção" o que antes estava espalhado em Desempenho comercial e Kanban; monta o quadro do mês
// por unidade e acha a carteira e o kanban de cada consultora para a tabela da equipe.
import { avaliarUnidades, avaliarTime, alertaCarteiras, pct } from './comercial-regras.js?v=20261225150139';

const br = (n) => String(n).replace('.', ',');
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const primeiro = (t) => semAcento(t).split(/\s+/)[0] || '';
const tempo = (m) => (m == null ? '' : m < 60 ? `${Math.round(m)} min` : m < 2880 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} dias`);

// Times visíveis com a unidade escolhida no topo
export function timesDaUnidade(comercial, unidade) {
  const ts = comercial?.times || [];
  return unidade ? ts.filter((t) => (t.unidades || []).includes(unidade)) : ts;
}

// Linhas do mês por unidade (time de uma unidade só vira uma linha com os totais do time)
export function linhasMes(comercial, unidade) {
  const linhas = [];
  for (const t of timesDaUnidade(comercial, unidade)) {
    // unidades: as que formam os números da linha (03/12/2026, números clicáveis: a lista pede as mesmas)
    const us = t.por_unidade?.length > 1 ? t.por_unidade.map((u) => ({ ...u, unidades: [u.id] }))
      : [{ id: t.id, nome: t.nome, atual: t.atual, anterior: t.anterior, unidades: t.unidades || [t.id] }];
    linhas.push(...avaliarUnidades(us).map((u) => ({ ...u, nome: String(u.nome).replace('Positiva ', '').replace('Acqua ', '') })));
  }
  return unidade ? linhas.filter((l) => l.id === unidade || !(comercial?.times || []).some((t) => t.por_unidade?.some((u) => u.id === l.id))) : linhas;
}

// Itens para o "Precisa da sua atenção" (cada um com o que fazer e onde abrir)
export function itensComercial(comercial, kanban, unidade) {
  const itens = [];
  for (const u of linhasMes(comercial, unidade)) {
    if (u.situacao === 'atencao') itens.push({ texto: `${u.nome} precisa de atenção: ${u.diagnostico}`, acao: 'Veja onde travou: oportunidades, experimental e o retorno das consultoras.', rota: '#/comercial', chave: `com-unidade:${u.id}`, periodo: 'semana' });
  }
  for (const t of timesDaUnidade(comercial, unidade)) {
    const a = alertaCarteiras(avaliarTime(t));
    if (a) itens.push({ texto: `${a.pior.nome} converte ${br(a.pior.taxa)}% da carteira e ${a.melhor.nome} ${br(a.melhor.taxa)}% (${br(a.gap)} pontos de diferença${(t.unidades || []).length > 1 ? `; equipe ${t.nome}` : ''}).`, acao: `Acompanhe o kanban de ${a.pior.nome} e veja o que ${a.melhor.nome} faz diferente.`, rota: '#/comercial', chave: `carteiras:${t.id}`, periodo: 'semana', valor: a.gap });
    const pu = unidade ? (t.por_unidade || []).find((u) => u.id === unidade) : null;   // com unidade escolhida, o funil é o dela (146)
    const sd = (pu?.funil_ia ?? t.funil_ia)?.atual?.sem_dona || 0;
    const unSd = (pu ? [pu.id] : t.unidades || [t.id]).join(',');
    // (495, 17/12) o link leva à tela "Cadastros da IA sem dona" (quem são, telefone e onde trocar: WasFit → Funil de vendas)
    if (sd > 0) itens.push({ texto: `${sd} cadastro${sd > 1 ? 's' : ''} da IA neste mês ainda sem dona — fora da carteira de todas (${pu ? String(pu.nome).replace('Positiva ', '').replace('Acqua ', '') : t.nome}).`, acao: 'Na WasFit, em Funil de vendas, passe cada contato para uma consultora: o link mostra quem são e onde procurar.', rota: `#/ia-sem-dona/${unSd}`, chave: `sem-dona:${pu ? pu.id : t.id}`, valor: sd,
      // (239) abre os cadastros da IA sem dona do mês (comercial_pessoas sem dono, só os da IA — igual a funil_ia.atual.sem_dona no mês atual)
      num: { n: sd, dados: { com: 'oportunidades', per: 'atual', un: unSd, dono: '__sem_dono__', ia: '1' } } });
  }
  const cr = kanban?.niveis?.critico || 0;
  if (cr > 0) {
    const quem = (kanban.pessoas || []).filter((p) => p.critico).sort((a, b) => b.critico - a.critico).slice(0, 3).map((p) => `${p.dona} (${p.critico})`).join(', ');
    itens.push({ texto: `${cr} contato${cr > 1 ? 's' : ''} crítico${cr > 1 ? 's' : ''} no kanban da WasFit${quem ? `: ${quem}` : ''}.`, acao: 'Cobre um retorno hoje.', rota: '#/kanban', chave: `kanban-critico:${unidade || 'todas'}`, valor: cr,
      num: { n: cr, dados: { kb: 'critico' } } });   // só o total do começo abre (todos os críticos, com os sem dona)
  }
  // com uma unidade escolhida no topo, só a fila dela (30/11: o Club mostrava a fila da Laranjeiras)
  const esTotal = kanban?.espera;
  const esUn = unidade ? (esTotal?.por_unidade || []).find((x) => x.unidade === unidade) : null;
  const es = unidade ? (esUn ? { ...esTotal, aguardando: esUn.aguardando, mais_antigo_min: esUn.mais_antigo_min, por_unidade: [] } : null) : esTotal;
  if (es?.aguardando && (es.mais_antigo_min || 0) >= 30) {
    const un = (es.por_unidade || []).filter((x) => x.aguardando).map((x) => `${x.nome} ${x.aguardando}`).join(' · ');
    itens.push({ texto: `${es.aguardando} contato${es.aguardando > 1 ? 's' : ''} esperando na fila "${es.tag || 'Em espera'}" — o mais antigo há ${tempo(es.mais_antigo_min)}${un ? ` (${un})` : ''}.`, acao: 'Alguém precisa assumir agora.', rota: '#/kanban', chave: `fila-espera:${unidade || 'todas'}`, valor: es.aguardando,
      num: { n: es.aguardando, dados: { kb: 'espera', ...(unidade ? { un: unidade } : {}) } } });   // a fila inteira (239: kanban_espera_contatos)
  }
  return itens;
}

// Carteira do mês de uma consultora (pelo nome da Central) e o kanban dela (pelo primeiro nome, sem acento)
export function carteiraDe(comercial, nome) {
  for (const t of comercial?.times || []) {
    const p = avaliarTime(t).find((x) => x.nome === nome);
    if (p) return { contatos: p.atual.cadastros, vendas: p.atual.vendas, taxa: p.taxa ?? pct(p.atual.vendas, p.atual.cadastros), status: p.status,
      evo: p.evo, unidades: t.unidades || [t.id] };   // a chave dela no Comercial e as unidades do time (a lista pede as mesmas)
  }
  return null;
}
export function kanbanDe(kanban, nome) {
  const pn = primeiro(nome);
  if (!pn) return null;
  const ps = (kanban?.pessoas || []).filter((p) => primeiro(p.dona) === pn);
  if (!ps.length) return null;
  return ps.reduce((a, p) => ({ contatos: a.contatos + (p.contatos || 0), critico: a.critico + (p.critico || 0), atrasado: a.atrasado + (p.urgente || 0) }), { contatos: 0, critico: 0, atrasado: 0 });
}

// (03/12/2026, números clicáveis) os críticos/atrasados de uma consultora = os contatos dela no "Para cobrar" do kanban (mesma dona
// pelo primeiro nome, como kanbanDe; nivel 'critico' ou 'urgente'). A lista mostra o contato sem o celular.
export function alertasDe(kanban, nome, nivel) {
  const pn = primeiro(nome);
  return pn ? (kanban?.alertas || []).filter((a) => a.nivel === nivel && primeiro(a.dona) === pn) : [];
}
export const CAB_KANBAN = ['Contato', 'Coluna', 'Sem ação há', 'Na coluna há', 'Unidade'];
// (239) todos os alertas de um nível, de todas as donas (inclusive "Sem dona (IA)"): o total da frase de "Precisa da sua atenção"
export const alertasTodos = (kanban, nivel) => (kanban?.alertas || []).filter((a) => a.nivel === nivel);
// (239) quem está na fila de espera (kanban_espera_contatos: a lista inteira, sem o celular)
export const CAB_ESPERA = ['Contato', 'Unidade', 'Esperando há', 'Quem colocou na fila'];
export const linhasEspera = (lista, nomeUnidade = (u) => u) =>
  (lista || []).map((x) => [x.contato || '—', x.unidade ? nomeUnidade(x.unidade) : '—', tempo(x.minutos) || '—', x.colocou || '—']);
const tempoKanban = (h) => (h == null ? '—' : h < 1 ? 'menos de 1 h' : h < 48 ? `${Math.floor(h)} h` : `${Math.floor(h / 24)} dias`);
export const linhasKanban = (alertas, nomeUnidade = (u) => u) =>
  (alertas || []).map((a) => [a.contato || '—', a.coluna || '—', tempoKanban(a.horas_sem_acao), tempoKanban(a.horas_na_coluna), a.unidade ? nomeUnidade(a.unidade) : '—']);

// ── (03/12/2026, migração 238) as listas dos números que vêm da EVO e do kanban inteiro ──
const ddmm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '—');
const cap = (t) => String(t || '').toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const somaDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ultimoDia = (ini) => { const d = new Date(`${ini}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1, 0); return d.toISOString().slice(0, 10); };
const mesAntes = (ini) => { const d = new Date(`${ini}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1, 1); return d.toISOString().slice(0, 10); };
const dias = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 864e5);

// o período de cada número do comercial, como desempenho_comercial: o mês até ontem (o último dia lido da EVO, que é lida às 5h e
// traz até ontem: 443, 14/12/2026); o anterior até o mesmo dia (mês fechado: inteiro). No dia 1 ainda não há dia do mês lido.
export function janelaComercial(mes, per, hoje) {
  const ontem = somaDias(hoje, -1);
  const ini = `${mes.slice(0, 7)}-01`, fim = ultimoDia(ini), corte = ontem < fim ? ontem : fim;
  if (per !== 'anterior') return { de: ini, ate: corte };
  const ini2 = mesAntes(ini), fim2 = ultimoDia(ini2);
  const corte2 = corte < fim ? [fim2, somaDias(ini2, dias(ini, corte))].sort()[0] : fim2;
  return { de: ini2, ate: corte2 };
}
export const CAB_COMERCIAL = ['Código EVO', 'Nome', 'Unidade', 'Cadastro', 'Virou cliente', 'Consultora', 'Como conheceu'];
export const linhasComercial = (pessoas, nomeUnidade = (u) => u) => (pessoas || []).map((x) => [String(x.id_prospect ?? '—'), x.nome || '—',
  x.unidade ? nomeUnidade(x.unidade) : '—', ddmm(x.data_cadastro), ddmm(x.virou_em), x.dono ? cap(x.dono) : x.ia ? 'IA (sem dona)' : '—', x.canal || '—']);
// d = { com: oportunidades|vendas, per: atual|anterior }; quem = a unidade ou a consultora
export function textosComercial(d, { quem, mes, hoje }) {
  const j = janelaComercial(mes, d.per, hoje), per = `entre ${ddmm(j.de)} e ${ddmm(j.ate)}`;
  const titulo = `${d.ia ? 'Cadastros da IA sem dona' : d.com === 'vendas' ? 'Vendas' : 'Oportunidades'} — ${quem} (${d.per === 'anterior' ? 'mês anterior até o mesmo dia' : 'este mês'})`;
  if (d.ia) return { titulo, um: `cadastro da IA sem dona: cadastro ${per}`, varios: `cadastros da IA sem dona: cadastros ${per}` };
  return d.com === 'vendas'
    ? { titulo, um: `venda: cadastrou ${per} e virou cliente no mesmo período`, varios: `vendas: cadastraram ${per} e viraram cliente no mesmo período` }
    : { titulo, um: `oportunidade: cadastro ${per}`, varios: `oportunidades: cadastros ${per}` };
}

const TIPO_SALDO = { enrollment: 'Matrícula', 're-enrollment': 'Rematrícula', cancelou: 'Cancelou', venceu: 'Venceu sem renovar' };
// (532) o número do aviso "não chega à Meta real da semana": os contratos de meta da semana da consultora (meta_semana_contratos),
// os mesmos que o aviso contou; o Black do Club vale meio contrato
export const CAB_META_SEMANA = ['Data', 'Aluno', 'Plano', 'Unidade', 'Vale'];
export const linhasMetaSemana = (contratos, nomeUnidade = (u) => u) => (contratos || []).map((c) => [c.data || '—', c.aluno || '—', c.plano || '—',
  nomeUnidade(c.unidade) || '—', c.meio ? 'meio contrato' : '1 contrato']);
export function textosMetaSemana(r) {
  const quem = String(r?.nome || '').trim().split(/\s+/)[0] || 'a consultora';
  const n = (r?.contratos || []).length;
  const dm = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;
  return { titulo: `Contratos de meta da semana — ${quem}`,
    resumo: `${n} ${n === 1 ? 'contrato' : 'contratos'} de meta de ${quem} na semana (${dm(r?.ini)} a ${dm(r?.fim)}): valem ${r?.feitos ?? 0}; `
      + `a ${r?.alvo_nome || 'Meta real'} pede ${r?.alvo ?? '—'}.` };
}

export const CAB_SALDO = ['Código EVO', 'Nome', 'Unidade', 'Tipo', 'Data'];
export const linhasSaldoPessoas = (pessoas, nomeUnidade = (u) => u) => (pessoas || []).map((x) => [String(x.id_member ?? '—'), x.nome || '—',
  x.unidade ? nomeUnidade(x.unidade) : '—', TIPO_SALDO[x.tipo] || 'Entrou', ddmm(x.data)]);
const SALDO = { entradas: ['Entraram', 'pessoa entrou', 'pessoas entraram'], matriculas: ['Matrículas', 'matrícula (aluno novo)', 'matrículas (alunos novos)'],
  rematriculas: ['Rematrículas', 'rematrícula (ex-aluno que voltou)', 'rematrículas (ex-alunos que voltaram)'], saidas: ['Saíram', 'pessoa saiu', 'pessoas saíram'],
  cancelados: ['Cancelaram', 'pessoa cancelou', 'pessoas cancelaram'], vencidos: ['Venceram sem renovar', 'pessoa venceu sem renovar', 'pessoas venceram sem renovar'] };
export function textosSaldo(d, { quem, mes }) {
  const [t, um, varios] = SALDO[d.sd] || ['Pessoas', 'pessoa', 'pessoas'];
  const m = `em ${MESES[+String(mes).slice(5, 7) - 1]}`;
  return { titulo: `${t} ${m} — ${quem}`, um: `${um} ${m}`, varios: `${varios} ${m}` };
}

// todos os contatos de uma consultora no kanban (a mesma dona pelo primeiro nome, como kanbanDe), sem o celular
export const contatosKanbanDe = (lista, nome) => { const pn = primeiro(nome); return pn ? (lista || []).filter((a) => primeiro(a.dona) === pn) : []; };
const NIVEL = { critico: 'Crítico', urgente: 'Atrasado', normal: 'Normal', espera: 'Na fila de espera', fora: 'Coluna não monitorada' };
export const CAB_KANBAN_TODOS = ['Contato', 'Coluna', 'Situação', 'Sem ação há', 'Na coluna há', 'Unidade'];
export const linhasKanbanTodos = (lista, nomeUnidade = (u) => u) => (lista || []).map((a) => [a.contato || '—', a.coluna || '—', NIVEL[a.nivel] || a.nivel || '—',
  tempoKanban(a.horas_sem_acao), tempoKanban(a.horas_na_coluna), a.unidade ? nomeUnidade(a.unidade) : '—']);

// Entradas × saídas de alunos por unidade (EVO, contando pessoas): o mês atual até hoje e o saldo dos 3 meses fechados.
// Saldo negativo = a "caixa d'água" está esvaziando (saiu mais gente do que entrou).
export function linhasSaldo(registros, unidade, mesAtual) {
  const por = new Map();
  for (const r of registros || []) {
    if (unidade && r.unidade !== unidade) continue;
    const x = por.get(r.unidade) || { unidade: r.unidade, atual: null, antes: [] };
    if (r.mes.slice(0, 7) === mesAtual.slice(0, 7)) x.atual = r; else if (r.fechado) x.antes.push(r);
    por.set(r.unidade, x);
  }
  return [...por.values()].filter((x) => x.atual || x.antes.length).map((x) => {
    const antes = x.antes.sort((a, b) => b.mes.localeCompare(a.mes)).slice(0, 3);
    const saldo = (r) => (r ? r.entradas - r.saidas : null);
    const media = antes.length ? Math.round(antes.reduce((t, r) => t + r.saidas, 0) / antes.length) : null;
    const s = saldo(x.atual);
    const aviso = s == null ? null : s < 0 ? `Saiu mais gente do que entrou neste mês (${-s} a menos).`
      : media != null && x.atual.saidas > media ? `Saídas acima da média dos últimos meses (${x.atual.saidas} × ${media}).` : null;
    return { unidade: x.unidade, atual: x.atual, saldo: s, antes: antes.map((r) => ({ mes: r.mes, saldo: saldo(r), saidas: r.saidas, entradas: r.entradas })), mediaSaidas: media, aviso };
  });
}
