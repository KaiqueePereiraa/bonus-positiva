// Plano do WasFit Hub (591, 27/12/2026): o que a tela "Plano e pagamento", Configurações e o master mostram.
export const ROTULO_PLANO = { coordenador: 'Coordenador', estudio: 'Estúdio', os_dois: 'Coordenador + Estúdio', a_mao: 'Cobrada à mão', sem: 'Sem plano' };
export const PLANOS_HUB = ['coordenador', 'estudio', 'os_dois'];
const STATUS = { pendente: 'Em aberto', vencida: 'Vencida', paga: 'Paga', cancelada: 'Cancelada' };

export const reais = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const diaMesAno = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}/${String(d).slice(0, 4)}` : '');
const unidades = (n) => `${n} ${Number(n) === 1 ? 'unidade' : 'unidades'}`;

// "Coordenador + Estúdio · 2 unidades · R$ 1.100,00/mês" (unidades só nos planos do Hub; valor só quando há)
export function linhaPlano(e) {
  const plano = ROTULO_PLANO[e?.plano] ? e.plano : 'sem';
  const partes = [ROTULO_PLANO[plano]];
  const un = e?.unidades_cobradas ?? e?.unidades;
  if (PLANOS_HUB.includes(plano) && Number(un) > 0) partes.push(unidades(un));
  if (Number(e?.valor_mensal) > 0) partes.push(`${reais(e.valor_mensal)}/mês`);
  return partes.join(' · ');
}

// faturas (as mais novas primeiro, como vêm do banco): 2ª via só nas abertas
export function linhasFaturas(faturas) {
  return (faturas || []).map((f) => ({
    texto: `Vence ${diaMesAno(f.vencimento)} · ${reais(f.valor)} · ${STATUS[f.status] || f.status}`,
    link: ['pendente', 'vencida'].includes(f.status) && f.link ? f.link : null,
  }));
}

// ── 592/593: troca de plano, unidades e cancelamento ──────────────────────────────────────────────────────────────
export const TERMOS_VERSAO = '1.3';
export const MOTIVOS_CANCELAR = ['Preço', 'Não usamos', 'Faltou algo', 'Vamos fechar', 'Outro'];
const diaMes = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
const vespera = (d) => {
  if (!d) return '';
  const x = new Date(`${String(d).slice(0, 10)}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() - 1);
  return diaMes(x.toISOString().slice(0, 10));
};

function tituloDa(p) {
  if (p.tipo === 'cancelar') return 'Cancelar a assinatura do WasFit Hub';
  if (p.tipo === 'unidade_mais') return `Adicionar a unidade ${p.unidade_nome ?? ''}`.trim();
  if (p.tipo === 'unidade_menos') return `Desativar a unidade ${p.unidade_nome ?? ''}`.trim();
  return `Trocar para ${ROTULO_PLANO[p.plano_para] ?? 'outro plano'}`;
}

/** A prévia da troca (plano_troca_previa) em texto para a tela: título, linhas e o botão (null = não dá para trocar). */
export function textoPrevia(p) {
  const titulo = tituloDa(p);
  if (p.recusa) return { titulo, linhas: [p.recusa], botao: null };
  const mensal = `Mensalidade nova: ${reais(p.valor_para)} (era ${reais(p.valor_de)}).`;
  if (p.modo === 'pedido') {   // sem preço na tabela (academia à mão), nada de "R$ 0,00": o valor é combinado
    const valor = Number(p.valor_para) > 0 ? mensal : 'O valor novo é combinado com a WasFit.';
    return { titulo, linhas: [p.motivo, 'A troca é feita pela WasFit em até 1 dia útil.', ...(p.tipo === 'cancelar' ? [] : [valor])].filter(Boolean), botao: 'Pedir à WasFit' };
  }
  if (p.tipo === 'cancelar') {
    return { titulo, linhas: [`Vocês usam tudo até ${vespera(p.vale_em)}.`, ...(p.perde || []), `Dá para desfazer o cancelamento até ${vespera(p.vale_em)}.`], botao: 'Cancelar assinatura' };
  }
  if (p.direcao === 'subir') {
    const linhas = ['Vale agora.', mensal,
      Number(p.diferenca) > 0 ? `Hoje: ${reais(p.diferenca)}, com vencimento em 3 dias.` : 'Hoje: nada a pagar (a diferença é menor que R$ 5,00).'];
    if (p.proximo_vencimento) linhas.push(`O vencimento continua dia ${String(p.proximo_vencimento).slice(8, 10)}.`);
    if (Number(p.cota_estudio) > 0) linhas.push(`O Estúdio começa hoje com ${p.cota_estudio} criações neste mês; a partir do dia 1º, 12 por mês.`);
    return { titulo, linhas, botao: p.tipo === 'unidade_mais' ? 'Adicionar unidade' : 'Subir de plano' };
  }
  return { titulo, linhas: [`Vale a partir de ${diaMes(p.vale_em)}. Até lá vocês usam tudo.`, mensal, ...(p.perde || [])], botao: 'Agendar' };
}

// 612: o Asaas falhou e o Hub tenta de novo nas janelas da manhã (05h30, 06h30, 08h30); na 3ª falha a WasFit é avisada
const TENTA_DE_NOVO = 'O Asaas não respondeu. O Hub tenta de novo sozinho até a manhã seguinte; se não der, a WasFit resolve em até 1 dia útil.';

/** 613: o Cancelar não some quando a única coisa aberta é a diferença a pagar (o banco aceita cancelar assim). */
export const podeCancelar = (t) => !t || t.situacao === 'feita';

/** 613: diferença em aberto de outra troca (ex.: cancelamento marcado depois) continua com o Pagar à vista. */
export function pagarDiferenca(e) {
  const d = e?.diferenca_aberta;
  if (!d?.link || (e.troca_aberta && e.troca_aberta.id === d.id)) return null;
  return { texto: `Falta pagar a diferença de ${reais(d.valor)}${d.vence_em ? ` até ${diaMes(d.vence_em)}` : ''}.`, link: d.link };
}

/** O que aconteceu com a troca (a troca aberta de plano_estado, ou a resposta logo depois de pedir). */
export function textoResultado(t) {
  switch (t?.situacao) {
    case 'pedido':   // 611: com a troca automática desligada, a WasFit termina no Asaas o que já tinha começado
      if (t.pedido_fazer === 'valer') {
        return t.tipo === 'unidade_menos'
          ? `Chegou o dia de a unidade ${t.unidade_nome ?? ''} sair: a WasFit termina em até 1 dia útil.`
          : 'Chegou o dia da troca: a WasFit termina em até 1 dia útil.';
      }
      if (t.pedido_fazer === 'desfazer') return 'Seu pedido para desfazer foi para a WasFit; ela desfaz em até 1 dia útil.';
      if (t.pedido_fazer === 'reverter') return 'A diferença não foi paga: a WasFit volta o plano anterior em até 1 dia útil.';
      return 'Seu pedido foi para a WasFit; a troca é feita em até 1 dia útil.';
    case 'feita':
      return Number(t.diferenca) > 0 && t.vence_em
        ? `Pronto: o plano novo já vale. Pague a diferença de ${reais(t.diferenca)} até ${diaMes(t.vence_em)} pelo botão Pagar.`
        : 'Pronto: o plano novo já vale.';
    case 'agendada':
      return t.tipo === 'cancelar'
        ? `Cancelamento marcado: vocês usam tudo até ${vespera(t.vale_em)}. Dá para desfazer até lá.`
        : `Troca marcada para ${diaMes(t.vale_em)}. Dá para desfazer até ${vespera(t.vale_em)}.`;
    case 'aguardando_pagamento':
      if (t.vence_em) return `Pague a diferença de ${reais(t.diferenca)} até ${diaMes(t.vence_em)} pelo botão Pagar: a troca vale assim que o pagamento cair.`;
      return Number(t.tentativas) > 0 ? TENTA_DE_NOVO : 'Gerando a cobrança da diferença. Atualize a tela em alguns minutos.';
    case 'aguardando_asaas': return Number(t.tentativas) > 0 ? TENTA_DE_NOVO : 'A troca está sendo feita. Atualize a tela em alguns minutos.';
    case 'desfazendo': return 'Desfazendo a troca. Atualize a tela em alguns minutos.';
    case 'desfeita': return 'Troca desfeita.';
    case 'erro': return 'A troca não terminou. A WasFit já foi avisada e resolve em até 1 dia útil.';
    default: return '';
  }
}

/** Situação de uma unidade (plano_estado.unidades_lista) e o botão dela. */
export function textoUnidade(u) {
  if (u?.situacao === 'parada') return { texto: 'Parada: a diferença não foi paga. Para ela voltar, reative e pague a diferença.', acao: 'Reativar' };
  if (u?.situacao === 'desativada') return { texto: 'Desativada (os dados ficam guardados)', acao: 'Reativar' };
  return { texto: 'Rodando', acao: 'Desativar' };
}

/** Valor do plano pela tabela da academia: 1ª unidade + unidade a mais × (unidades − 1). Igual ao _plano_valor (591). */
export function valorPlano(tabela, plano, unidades) {
  const t = tabela?.[plano];
  if (!t || t.primeira == null) return null;
  return Number(t.primeira) + (Math.max(Number(unidades) || 1, 1) - 1) * (Number(t.extra) || 0);
}
