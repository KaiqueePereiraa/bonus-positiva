// Regras do Painel do gestor (puras; testadas em tests/painel.test.js). Recebem os números prontos do banco
// (painel_gestor) e devolvem frases simples com cor e "o que fazer".

export const reais = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function mediana(lista) {
  const v = [...lista].map(Number).sort((a, b) => a - b);
  if (!v.length) return 0;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const soma = (unidades, f) => unidades.reduce((s, u) => s + (Number(f(u)) || 0), 0);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Os 3 atalhos do topo: Cobrança, Retenção, Vendas (26/11: o de Equipe saiu — repetia a atenção e a tabela da equipe)
export function sinais(unidades) {
  const ativas = unidades.filter((u) => u.consultoras?.length);
  const pend = (c) => soma(ativas, (u) => u.pendentes?.[c]);
  const sem = (k) => soma(ativas, (u) => u.semana?.[k]);
  const mes = (k) => soma(ativas, (u) => u.mes?.[k]);

  const inad = pend('inadimplencia');
  const risco = pend('risco');
  const nf = pend('nao_fechou');
  const novos = pend('lead_novo') + pend('experimental_confirmar') + pend('experimental_pos') + pend('ex_alunos');
  const relac = pend('renovacao_vencer') + pend('renovacao_venceu') + pend('primeiros_90') + pend('cancelou');
  const rc = mes('risco_contato'), rcv = mes('risco_contato_voltou'), rs = mes('risco_sem_contato'), rsv = mes('risco_sem_contato_voltou');
  // QA 30/11: "não voltou sem contato" nunca é gravado (só "voltou sem contato"), então o "sem contato" dava sempre 100%
  // e sugeria que o contato atrapalha. Só compara quando existe algum "não voltou sem contato" registrado.
  const efeito = rc >= 10 && rs >= 10 && rs > rsv ? ` Com contato, ${Math.round(100 * rcv / rc)}% voltaram; sem contato, ${Math.round(100 * rsv / rs)}%.` : '';

  return [
    { area: 'Cobrança', rota: '#/inadimplencia', cor: inad ? 'amarelo' : 'verde',
      titulo: sem('pagou') ? `${plural(sem('pagou'), 'pagou', 'pagaram')} nesta semana` : 'Cobrança da semana',
      texto: `${sem('valor') ? `${reais(sem('valor'))} recebidos depois da cobrança. ` : ''}${inad ? `${plural(inad, 'inadimplente ainda sem contato', 'inadimplentes ainda sem contato')} da equipe.` : 'A equipe já falou com todos os inadimplentes.'}`,
      acao: inad ? 'Cobre da equipe que a lista de hoje seja feita até o fim do dia.' : '' },
    { area: 'Retenção', rota: '#/risco', cor: risco || relac ? 'amarelo' : 'verde',
      titulo: sem('voltou') ? `${plural(sem('voltou'), 'aluno voltou', 'alunos voltaram')} a treinar` : 'Alunos em risco',
      texto: `${risco ? `${plural(risco, 'aluno em risco ainda sem contato', 'alunos em risco ainda sem contato')} da equipe.` : 'A equipe já falou com todos os alunos em risco.'}${relac ? ` ${plural(relac, 'contato', 'contatos')} de renovação e relacionamento ${relac === 1 ? 'pendente' : 'pendentes'}.` : ''}${efeito}`,
      acao: risco ? 'Oriente a equipe a perguntar o motivo da falta, não só "sentimos sua falta".' : '' },
    { area: 'Vendas', rota: '#/nao-fechou', cor: nf || novos ? 'amarelo' : 'verde',
      titulo: mes('matriculou') ? `${plural(mes('matriculou'), 'matrícula recuperada', 'matrículas recuperadas')} no mês` : 'Oportunidades não fechadas',
      texto: `${novos ? `${plural(novos, 'contato de venda esperando a equipe (interessado, experimental ou ex-aluno)', 'contatos de venda esperando a equipe (interessados, experimentais e ex-alunos)')}. ` : ''}${nf ? `${plural(nf, 'interessado ainda sem motivo registrado pela equipe', 'interessados ainda sem motivo registrado pela equipe')}.` : 'Todos os interessados do mês já têm motivo registrado.'}`,
      acao: novos ? 'Interessado esfria rápido: confira se a equipe faz o contato hoje.' : nf ? 'Oriente a equipe a oferecer um horário de experimental já na primeira mensagem.' : '' },
  ];
}

// "Precisa da sua atenção": só o que pede uma ação do gestor. Cada item tem chave + período (dia, se não disser) + valor (quanto
// maior, pior) para o ✓ Feito: marcado, só volta no próximo período ou se o valor piorar (atencao-feitos.js)
// desligadas: rotinas automáticas da EVO ainda desligadas (nomes), para o gestor simular e ligar
// geral: administrador geral (EVO, WhatsApp e valores do Retorno só ele muda; o coordenador de unidade é avisado para falar com ele)
export function atencao(p, unidades, hora = 12, desligadas = [], geral = true) {
  const lista = [];
  const comGeral = 'Avise o administrador geral.';
  if (desligadas.length && geral) {
    lista.push({ texto: `${desligadas.length === 1 ? 'Uma lista automática ainda está desligada' : `${desligadas.length} listas automáticas ainda estão desligadas`}: ${desligadas.join(', ')}.`,
      acao: 'Em Configurações → EVO, clique em "Simular agora", confira os números e depois em "Ligar automático".', rota: '#/configuracoes',
      chave: 'rotinas-desligadas', periodo: 'semana', valor: desligadas.length });
  }
  for (const u of unidades) {
    if (!u.consultoras?.length) {
      if (u.automacao_ativa === false) continue;   // unidade desligada de propósito: sem alerta
      lista.push({ texto: `${u.nome} está sem consultoras cadastradas: as listas não são distribuídas.`, acao: 'Cadastre as consultoras e coloque-as na divisão das listas.', rota: '#/configuracoes', chave: `sem-consultoras:${u.id}`, periodo: 'semana' });
      continue;
    }
    for (const c of u.consultoras) {
      if (c.atrasados > 0) lista.push({ texto: `${c.nome} tem ${plural(c.atrasados, 'contato atrasado', 'contatos atrasados')}.`, acao: 'Converse e combine quando ela coloca em dia.', rota: '#/desempenho', chave: `atrasados:${c.id}`, valor: c.atrasados });
      else if (hora >= 14 && c.minimo >= 3 && c.feitos_hoje * 2 < c.minimo) lista.push({ texto: `${c.nome} fez ${c.feitos_hoje} de ${c.minimo} contatos do mínimo de hoje.`, acao: 'Veja se algo está travando o dia dela.', verComo: c.id, chave: `minimo-hoje:${c.id}`, impacto: c.minimo - c.feitos_hoje });
      if (c.pct_semana_passada != null && c.pct_semana_passada < 80) lista.push({ texto: `${c.nome} fez ${c.pct_semana_passada}% das listas da semana passada.`, rota: '#/desempenho', chave: `semana-pct:${c.id}`, periodo: 'semana' });
    }
    for (const t of u.erros_evo_hoje || []) lista.push({ texto: `A busca automática na EVO (${t}) falhou hoje em ${u.nome}.`, acao: geral ? 'Veja o histórico em Configurações → EVO.' : comGeral, rota: geral ? '#/configuracoes/evo' : undefined, chave: `evo:${u.id}:${t}` });
  }
  if (p.whatsapp_falhas_hoje > 0) lista.push({ texto: `${plural(p.whatsapp_falhas_hoje, 'mensagem de WhatsApp não foi entregue', 'mensagens de WhatsApp não foram entregues')} hoje.`, acao: geral ? 'Confira os números de WhatsApp em Configurações → WhatsApp.' : comGeral, rota: geral ? '#/configuracoes/whatsapp' : undefined, chave: `whatsapp:${unidades.length === 1 ? unidades[0].id : 'todas'}`, valor: p.whatsapp_falhas_hoje });
  const cfg = p.config || {};
  if (geral && !(Number(cfg.mensalidade_media) > 0)) lista.push({ texto: 'Informe a mensalidade média do aluno para a tela Retorno em R$ mostrar quanto valem os alunos recuperados.', rota: '#/retorno', chave: 'mensalidade', periodo: 'semana' });
  return lista;
}

// Quadrante esforço × retorno (% dos contatos que deram resultado — não é a conversão da carteira do Comercial)
export function quadrante(c, medContatos, medTaxa) {
  const muito = c.contatos_30d >= medContatos;
  const bom = c.decididos_30d ? c.positivos_30d / c.decididos_30d >= medTaxa : false;
  if (muito && bom) return { icone: '⭐', nome: 'Referência', acao: 'Peça para ela mostrar às colegas como aborda os alunos.' };
  if (muito && !bom) return { icone: '🎯', nome: 'Faz bastante, pouco retorno', acao: 'Treinar a abordagem: revisar a mensagem e o que ela oferece.' };
  if (!muito && bom) return { icone: '⏰', nome: 'Bom retorno, faz pouco', acao: 'Falta tempo ou organização: veja o que ocupa o dia dela.' };
  return { icone: '🚨', nome: 'Faz pouco e pouco retorno', acao: 'Conversa individual: entender o motivo e combinar metas diárias.' };
}

// Retorno do mês: valor estimado e "cada R$ 1"
export function retornoTotais(r) {
  const cfg = r.config || {};
  const mensalidade = Number(cfg.mensalidade_media) || 0;
  const plataforma = Number(cfg.plataforma_mensalidade) || 0;
  const t = { pagou: 0, valor: 0, voltou: 0, matriculou: 0, renovou: 0, sozinhos: 0, contatos: 0, listas: 0, rc: 0, rcv: 0, rs: 0, rsv: 0 };
  for (const u of r.unidades) {
    const x = u.resultados || {};
    t.pagou += +x.pagou || 0; t.valor += +x.valor || 0; t.voltou += +x.voltou || 0; t.matriculou += +x.matriculou || 0; t.renovou += +x.renovou || 0;
    t.sozinhos += +x.sozinhos || 0; t.contatos += +u.contatos || 0; t.listas += +u.listas_automaticas || 0;
    t.rc += +x.risco_contato || 0; t.rcv += +x.risco_contato_voltou || 0; t.rs += +x.risco_sem_contato || 0; t.rsv += +x.risco_sem_contato_voltou || 0;
  }
  const mantido = mensalidade * (t.voltou + t.matriculou + t.renovou);
  const total = t.valor + mantido;
  return { ...t, mensalidade, plataforma, mantido, total, porReal: plataforma > 0 ? total / plataforma : null,
    efeito: t.rc >= 10 && t.rs >= 10 && t.rs > t.rsv ? { com: Math.round(100 * t.rcv / t.rc), sem: Math.round(100 * t.rsv / t.rs) } : null };
}

// Diagnóstico da equipe no período (ranking): sobrecarga (a maioria abaixo de 80% do mínimo) x individual
export function diagnostico(lista, corte = 80) {
  const com = lista.filter((c) => c.pct != null);
  if (com.length === 0) return null;
  const abaixo = com.filter((c) => c.pct < corte);
  if (com.length >= 2 && abaixo.length * 2 > com.length) {
    return { cor: 'vermelho', titulo: 'Possível sobrecarga', texto: ` ${abaixo.length} de ${com.length} consultoras ficaram abaixo de ${corte}% do mínimo. Quando a maioria não dá conta, o problema costuma ser o volume — vale rever as listas.` };
  }
  if (abaixo.length) {
    return { cor: 'amarelo', titulo: 'Abaixo da equipe', texto: ` ${abaixo.map((c) => `${c.nome.split(' ')[0]} (${c.pct}%)`).join(', ')}. A equipe deu conta — veja as justificativas e converse.` };
  }
  return { cor: 'verde', titulo: 'Equipe no ritmo', texto: ` Todas cumpriram pelo menos ${corte}% do mínimo.` };
}

// Auditoria da justificativa: o que a consultora fez de fato no dia (vem de _atividade_do_dia no banco).
// a = { total, por_lista: [{ controle, titulo, n }], primeiro, ultimo, com_observacao, minutos_rajada }
export function resumoAtividade(a, nomes = {}) {
  if (!a || !a.total) return { texto: 'Nenhum contato marcado nesse dia.', alerta: '' };
  const listas = (a.por_lista || []).map((l) => `${l.titulo || nomes[l.controle] || l.controle} (${l.n})`).join(', ');
  const texto = `${a.total} ${a.total === 1 ? 'contato marcado' : 'contatos marcados'}: ${listas} · das ${a.primeiro} às ${a.ultimo}`
    + (a.com_observacao ? ` · ${a.com_observacao} com observação` : '');
  const alerta = a.minutos_rajada
    ? `${a.minutos_rajada} ${a.minutos_rajada === 1 ? 'minuto' : 'minutos'} com 5 ou mais contatos marcados de uma vez — confira se as mensagens foram enviadas de verdade.`
    : '';
  return { texto, alerta };
}

// Pendências do Bônus no "Precisa da sua atenção" (01/12/2026): avisos de "minha venda não apareceu" e contratos com valor zerado
// esperando a decisão do coordenador (bonus_pendencias, um objeto por mês)
export function itensBonus(pend) {
  if (!pend) return [];
  const rota = `../bonus/index.html?mes=${encodeURIComponent(pend.mes)}`;
  const l = [];
  if (pend.faltou > 0) l.push({ texto: pend.faltou === 1 ? `1 venda que uma consultora avisou que não apareceu espera sua decisão no Bônus (${pend.mes}).`
      : `${pend.faltou} vendas que as consultoras avisaram que não apareceram esperam sua decisão no Bônus (${pend.mes}).`,
    acao: 'No Bônus, abra Disputas → Vendas que faltaram: a conferência da EVO já diz o motivo.', rota, chave: `bonus-faltou:${pend.mes}`, periodo: 'dia', valor: pend.faltou });
  if (pend.zerados > 0) l.push({ texto: pend.zerados === 1 ? `1 contrato com valor zerado espera sua decisão no Bônus (${pend.mes}).`
      : `${pend.zerados} contratos com valor zerado esperam sua decisão no Bônus (${pend.mes}).`,
    acao: 'No Bônus, abra Disputas → Contratos com valor zerado e decida se vale.', rota, chave: `bonus-zerados:${pend.mes}`, periodo: 'dia', valor: pend.zerados });
  return l;
}
