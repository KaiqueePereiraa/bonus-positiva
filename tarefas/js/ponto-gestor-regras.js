// Ponto — regras puras das telas do gestor (Equipe → Ponto; Configurações → Horários e ponto) e do Meu ponto (11/12/2026, plano
// docs/superpowers/plans/2026-12-11-ponto-e-tempo-no-horario.md). Testado em tests/ponto-gestor.test.js. Os números vêm do banco
// (ponto_hoje, ponto_espelho, ponto_resolver, meu_ponto); aqui só se escreve.
import { TIPOS, textoTipo } from './ponto-regras.js?v=20261224235418';
import { acoesJustificativa } from './ponto-justificativa-regras.js?v=20261224235418';

export { TIPOS, textoTipo };

export function horas(min) {
  if (min == null || Number.isNaN(Number(min))) return '—';
  const m = Math.round(Number(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

export const STATUS_HOJE = {
  trabalhando: { titulo: 'Trabalhando', cor: 'verde' },
  intervalo: { titulo: 'No intervalo', cor: 'azul' },
  saiu: { titulo: 'Já saiu', cor: 'cinza' },
  nao_chegou: { titulo: 'Não chegou', cor: 'vermelho' },
  ainda_nao: { titulo: 'Ainda não é a hora', cor: 'cinza' },
  sem_horario: { titulo: 'Sem horário próprio', cor: 'laranja' },   // 426
  folga: { titulo: 'Folga hoje', cor: 'cinza' },
};

// 426: sem horário próprio (o da academia é o de funcionamento), o dia sem batida não é folga: é "sem horário"
export const statusHoje = (p) => (p?.horario === null && p?.dia?.status === 'folga' ? 'sem_horario' : p?.dia?.status);

export function gruposHoje(pessoas) {
  return Object.entries(STATUS_HOJE).map(([status, s]) => ({
    status, titulo: s.titulo, cor: s.cor,
    pessoas: (pessoas || []).filter((p) => statusHoje(p) === status),
  }));
}

export const semCodigo = (pessoas, unidade) => (pessoas || []).filter((p) => !p.tem_codigo && (!unidade || p.unidade === unidade));

// botões de cada item do "Para resolver" (a ação já pronta; o gestor só toca)
export function acoesDoItem(it) {
  const foto = it.tem_foto ? [{ acao: 'foto', rotulo: 'Ver a foto' }] : [];
  switch (it.tipo) {
    case 'pendente': return [...foto, { acao: 'de_quem', rotulo: 'Dizer de quem é' }, { acao: 'descartar', rotulo: 'Descartar' }];
    case 'incompleto': return [{ acao: 'corrigir', rotulo: 'Lançar a saída' }, { acao: 'visto', rotulo: 'Já resolvi' }];
    // 492: professor da regra de prêmios — a falta é decidida pela justificativa (atestado com ou sem o crédito, lei ou falta)
    case 'sem_ponto': if (it.premio) return [{ acao: 'just_criar', rotulo: 'Decidir a falta' }, { acao: 'corrigir', rotulo: 'Lançar as batidas' }];
      return [{ acao: 'faltou', rotulo: 'Faltou mesmo' }, { acao: 'abonar', rotulo: 'Falta abonada (atestado)' },
      { acao: 'corrigir', rotulo: 'Lançar as batidas' }, { acao: 'varios', rotulo: 'Vários dias de uma vez' }];   // 429
    case 'atraso':
    case 'intervalo_longo': return [{ acao: 'conversei', rotulo: 'Já conversei' }];
    case 'sem_internet':
    case 'sem_rosto': return [...foto, { acao: 'conferido', rotulo: 'Conferido' }];
    case 'fora_ordem': return [{ acao: 'ver_dia', rotulo: 'Abrir o dia' }, { acao: 'visto', rotulo: 'Já resolvi' }];
    case 'tentativas': return [{ acao: 'ir_config', rotulo: 'Abrir Horários e ponto' }];
    // jornada e descanso (418): o "Já resolvi" usa o assunto e o dia que o banco mandou no item
    case 'horario': return [{ acao: 'ir_config', rotulo: 'Abrir Horários e ponto' }];
    case 'descanso_amanha':
    case 'semana_vai_passar': return mensagemDoItem(it) ? [{ acao: 'copiar', rotulo: 'Copiar mensagem' }] : [];
    case 'descanso_curto': return [{ acao: 'ver_dia', rotulo: 'Abrir o dia' }, { acao: 'resolvi', rotulo: 'Já resolvi' }];
    case 'semana_passou':
    case 'semana_abaixo':
    case 'folga': return [{ acao: 'resolvi', rotulo: 'Já resolvi' }];
    // banco de horas (419): o lançamento abre já preenchido; o gestor confere e confirma
    case 'banco_pagar': return [{ acao: 'paguei', rotulo: 'Paguei' }];
    // atraso repetido (420): "Já conversei" vale para o mês (assunto e dia vêm no item)
    case 'atraso_repetido': return [{ acao: 'conversei', rotulo: 'Já conversei' }, { acao: 'ver_atrasos', rotulo: 'Ver os atrasos' }];
    // pedido de correção (421): um item junta os pedidos da pessoa no dia; o gestor marca quais aprova ou recusa
    case 'pedido': return [{ acao: 'aprovar_pedido', rotulo: 'Aprovar' }, { acao: 'recusar_pedido', rotulo: 'Recusar' }, { acao: 'ver_dia', rotulo: 'Abrir o dia' }];
    case 'banco_vence': return [{ acao: 'deifolga', rotulo: 'Dei folga' }, { acao: 'paguei', rotulo: 'Paguei' }];
    // prêmios dos professores (484): turno sem batida num dia com batida em outro turno — a resposta vira esquecimento, falta ou nada
    // 492: "Faltou" e "Abonado" viraram "Decidir a falta" (a justificativa aplica o regulamento: crédito de saúde, lei, atestado ou falta)
    case 'premio_turno': return [{ acao: 'premio_esqueceu', rotulo: 'Veio e esqueceu' }, { acao: 'just_criar', rotulo: 'Decidir a falta' }];
    // justificativa de falta (492): documento para decidir, falta sem aviso e as faltas pausadas
    case 'justificativa':
    case 'justificativa_pausada': return acoesJustificativa(it);
    // 423: sem acordo, "Não vou descontar" tira as horas do banco (o "Já resolvi" só escondia o aviso e a dívida voltava)
    case 'banco_deve': {
      const combinar = /Já combinei/.test(it.acao || ''), perdoar = /Não vou descontar/.test(it.acao || '');
      // 425: padrão "repor" — repor (Já combinei), descontar ou perdoar
      if (combinar && perdoar) return [{ acao: 'resolvi', rotulo: 'Já combinei' }, { acao: 'descontei', rotulo: 'Descontei' }, { acao: 'naodescontar', rotulo: 'Não vou descontar' }];
      return perdoar
        ? [{ acao: 'descontei', rotulo: 'Descontei' }, { acao: 'naodescontar', rotulo: 'Não vou descontar' }]
        : [{ acao: 'descontei', rotulo: 'Descontei' }, { acao: 'resolvi', rotulo: combinar ? 'Já combinei' : 'Já resolvi' }];
    }
    default: return [];   // fotos_paradas: só avisa (quem resolve é o suporte da WasFit); dia_longo: some no dia seguinte
  }
}

export function quemResolve(it, nomeUnidade) {
  const u = it.unidade ? nomeUnidade(it.unidade) : '';
  return u ? `Coordenador de ${u}` : 'Gestor';
}

const reaisBR = (v) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const emReais = (v) => `R$ ${reaisBR(v)}`;
const comValor = (v) => (v != null && Number(v) > 0 ? ` ≈ R$ ${reaisBR(v)}` : '');   // só com salário preenchido (administrador geral)

// impacto só quando há número de verdade (CLAUDE.md: nunca inventar)
// 429: responder vários dias sem ponto de uma vez (atestado longo, férias): a mesma resposta do "Faltou mesmo" ou da falta abonada
export function respostaVariosDias(tipo, motivo) {
  if (tipo === 'faltou') return 'faltou';
  const m = String(motivo || '').trim();
  return m.length >= 3 ? `abonado: ${m}` : null;
}
export function textoVariosDias(r, nome, nota) {
  const dias = r?.dias || [], dm = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;
  const n = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;
  const fora = [
    r?.ja_respondidos ? n(r.ja_respondidos, 'dia que já tinha resposta (não muda)', 'dias que já tinham resposta (não mudam)') : '',
    r?.com_pedido ? n(r.com_pedido, 'dia com pedido de correção aberto (fica no pedido)', 'dias com pedido de correção aberto (ficam no pedido)') : '',
    r?.com_justificativa ? n(r.com_justificativa, 'dia com justificativa de falta aberta (decida em Ponto → Para resolver)', 'dias com justificativa de falta aberta (decida em Ponto → Para resolver)') : '',   // 494
  ].filter(Boolean);
  const txtFora = fora.length ? ` Fora: ${fora.join(' e ')}.` : '';
  if (!dias.length) return { vazio: true, titulo: 'Nenhum dia para responder', texto: `Não há dia sem ponto e sem resposta de ${nome} nesse período.${txtFora}` };
  const como = nota === 'faltou' ? 'falta' : `falta abonada (${String(nota).replace(/^abonado:\s*/, '')})`;
  return { vazio: false, titulo: `Marcar ${n(dias.length, 'dia', 'dias')} de ${nome} como ${como}?`,
    texto: `Dias: ${dias.map(dm).join(', ')}.${txtFora} Cada dia fica como se você tivesse respondido um por um.` };
}

export function impactoItem(it) {
  if (it.tipo === 'atraso' && it.minutos > 0) return `${it.minutos} min a menos de trabalho hoje`;
  if (it.tipo === 'intervalo_longo' && it.minutos > 0) return `${it.minutos} min a menos de trabalho no dia`;
  if (it.tipo === 'premio_turno' || (it.premio && ['justificativa', 'sem_ponto'].includes(it.tipo))) return 'decide o Prêmio de Assiduidade e Pontualidade do mês';   // 484, 492
  if (!(it.minutos > 0)) return '';
  // 428: dia com mais de 7 dias ainda sem resposta (o mais antigo de cada pessoa, os outros somados)
  if (it.antigo) return `${horas(it.minutos)} de horário que ainda não entrou no banco de horas`;
  switch (it.tipo) {
    case 'semana_passou': return `${horas(it.minutos)} de hora extra (+50%)`;
    case 'semana_vai_passar': return `${horas(it.minutos)} de hora extra se nada mudar`;
    case 'semana_abaixo': return `${horas(it.minutos)} a menos de trabalho na semana`;
    case 'descanso_curto': return `${horas(it.minutos)} de descanso que faltou (costuma virar hora extra)`;
    case 'descanso_amanha': return `evita ${horas(it.minutos)} de hora extra`;
    case 'dia_longo': return `${horas(it.minutos)} acima de 10 h no dia`;
    case 'banco_pagar': return `${horas(it.minutos)} de hora extra (+50%)${comValor(it.valor)}`;
    case 'atraso_repetido': return `${horas(it.minutos)} a menos de trabalho no mês`;
    case 'banco_vence': return `${horas(it.minutos)} viram hora extra (+50%) se não compensar${comValor(it.valor)}`;
    case 'banco_deve': return `${horas(it.minutos)} a descontar ou repor${comValor(it.valor)}`;
    default: return '';
  }
}

// "Até quando" do item, como o gestor lê
export function textoPrazo(prazo) {
  if (!prazo) return '';
  if (prazo === 'Hoje') return 'hoje';
  if (/^Atrasado/.test(prazo)) return 'atrasado (era até o 5º dia útil)';
  if (/dia útil|próxima folha|^Até \d{2}\/\d{2}$/.test(prazo)) return prazo.charAt(0).toLowerCase() + prazo.slice(1);
  if (/fechamento/i.test(prazo)) return 'até o fechamento do mês';
  return 'nesta semana';
}

const DIA_SEMANA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const diaTxt = (iso) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${DIA_SEMANA[(d.getUTCDay() + 6) % 7]} (${iso.slice(8, 10)}/${iso.slice(5, 7)})`;
};
const primeiroNome = (nome) => String(nome || '').trim().split(/\s+/)[0] || '';

// a mensagem pronta do item: a do banco (descanso de 11 h) ou, na semana que vai passar, a saída sugerida de cada dia
export function mensagemDoItem(it, hoje = diaSP(new Date())) {
  if (it?.mensagem) return it.mensagem;
  if (it?.tipo !== 'semana_vai_passar' || !it.sugestao?.length) return '';
  const partes = it.sugestao.map((g) => `${g.dia === hoje ? 'hoje' : diaTxt(g.dia)} saia às ${g.saida_nova} em vez de ${g.saida_prevista}`);
  return `Oi, ${primeiroNome(it.pessoa)}! Para a sua semana não passar do limite de horas: ${partes.join(' e ')}. Obrigado!`;
}

// ── cartão Semana (ponto_semana, 418) ──
export const GRUPOS_SEMANA = {
  passou: { titulo: 'Passaram do limite', cor: 'vermelho' },
  vai_passar: { titulo: 'Vão passar do limite', cor: 'laranja' },
  abaixo: { titulo: 'Abaixo do horário', cor: 'laranja' },
  horario: { titulo: 'Horário para ajustar', cor: 'vermelho' },
  dentro: { titulo: 'Dentro', cor: 'verde' },
  sem_batida: { titulo: 'Ainda sem batidas', cor: 'cinza' },
};

export function situacaoSemana(p) {
  if (p?.horario === null) return { grupo: 'horario', texto: 'Cadastre o horário' };   // 426: sem horário próprio
  if (p?.horario_jornada?.problemas?.length) return { grupo: 'horario', texto: 'Ajuste o horário' };
  const s = p?.semana;
  if (!s) return { grupo: 'sem_batida', texto: 'Ainda sem batidas' };
  const tol = s.tolerancia_min ?? 10;
  if (s.feitas_min > s.limite_min + tol) return { grupo: 'passou', texto: `Passou ${horas(s.feitas_min - s.limite_min)}` };
  if (s.projecao_min > s.limite_min + tol) return { grupo: 'vai_passar', texto: `Vai passar ${horas(s.projecao_min - s.limite_min)}` };
  const falta = s.previstas_min - s.projecao_min;
  if (falta >= 60) return { grupo: 'abaixo', texto: `${s.fechada ? 'Faltaram' : 'Vai faltar'} ${horas(falta)}` };
  return { grupo: 'dentro', texto: 'Dentro' };
}

// o porquê do "Horário para ajustar" (no título do selo e na lista)
export function motivoHorario(p) {
  if (p?.horario === null) return 'sem horário próprio: o da academia é o de funcionamento, não o turno dela';
  return (p?.horario_jornada?.problemas || []).join('; ');
}

export function gruposSemana(pessoas) {
  const com = (pessoas || []).map((p) => ({ ...p, situacao: situacaoSemana(p) }));
  return Object.entries(GRUPOS_SEMANA).map(([grupo, g]) => ({ grupo, titulo: g.titulo, cor: g.cor, pessoas: com.filter((p) => p.situacao.grupo === grupo) }));
}

// Meu ponto: a semana dela em uma frase
export function textoMinhaSemana(s) {
  if (!s) return '';
  // 426: sem horário próprio (ou com horário que não cabe), não há "do seu horário" para comparar
  if (s.horario_ok === false) return `Nesta semana: ${horas(s.feitas_min)} feitas (limite ${horas(s.limite_min)}). O coordenador ainda precisa cadastrar ou ajustar o seu horário.`;
  const base = `Nesta semana: ${horas(s.feitas_min)} feitas, de ${horas(s.previstas_min)} do seu horário (limite ${horas(s.limite_min)}).`;
  return s.projecao_min > s.limite_min + 10
    ? `${base} Se seguir o horário, a semana fecha com ${horas(s.projecao_min)}: fale com o coordenador para ajustar a saída.`
    : base;
}

export function situacaoDia(d) {
  switch (d.status) {
    case 'folga': return 'Folga';
    case 'sem_ponto': return d.resposta === 'abonado' ? 'Falta abonada' : d.resposta === 'faltou' ? 'Falta' : 'Sem ponto';   // 428
    case 'futuro': case 'ainda_nao': return '';
    case 'nao_chegou': return 'Não chegou';
    case 'incompleto': return d.esqueceu_saida ? 'Ficou aberto (sem saída)' : 'Ficou aberto';
    case 'trabalhando': return 'Trabalhando';
    case 'intervalo': return 'No intervalo';
    default: {
      // o intervalo conta pela duração (saída → volta) × o do horário dela (417); a hora em que saiu não importa;
      // até 5 min a menos de intervalo não vira aviso
      const t = [];
      // 420: atraso conta quando a entrada passou da tolerância (dado antigo, sem o campo: como era)
      if (d.atraso_fora ?? (d.fora_tolerancia && d.atraso_min > 0)) t.push(`Atraso de ${d.atraso_min} min`);
      // 423: só entrada e saída num dia de mais de 6 h: o banco conta o intervalo do horário como feito
      if (d.intervalo_presumido) t.push('Intervalo não batido (contado o do horário)');
      if (d.intervalo_longo) t.push(`Intervalo de ${horas(d.intervalo_feito_min)} (${d.intervalo_excesso_min} min a mais)`);
      if (d.saida_antes_fora ?? (d.fora_tolerancia && d.saida_antes_min > 0)) t.push(`Saiu ${d.saida_antes_min} min antes`);
      if (d.intervalo_curto_min > 5) t.push(`Intervalo de ${horas(d.intervalo_feito_min)} (${d.intervalo_curto_min} min a menos)`);
      return t.length ? t.join(' · ') : 'Completo';
    }
  }
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const COLUNAS = ['entrada', 'saida_intervalo', 'volta_intervalo', 'saida'];

// uma linha por dia; cada batida na coluna do tipo (duas do mesmo tipo no dia: as horas juntas); * = corrigida pelo gestor
export function linhasEspelho(esp) {
  return (esp?.dias || []).map((d) => {
    const col = Object.fromEntries(COLUNAS.map((c) => [c, []]));
    let corrigido = false;
    for (const b of d.batidas || []) {
      if (!col[b.tipo]) continue;
      col[b.tipo].push(`${b.hora}${b.corrigido ? '*' : ''}`);
      corrigido = corrigido || !!b.corrigido;
    }
    return {
      dia: d.dia, data: `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}`, semana: SEMANA[new Date(`${d.dia}T12:00:00Z`).getUTCDay()],
      ...Object.fromEntries(COLUNAS.map((c) => [c, col[c].join(' / ')])),
      trabalhado: horas(d.trabalhado_min), previsto: d.previsto_min ? horas(d.previsto_min) : '', situacao: situacaoDia(d), corrigido,
    };
  });
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// 428: dia sem ponto já respondido — "Faltou mesmo" ou falta abonada (esta não conta nas horas previstas)
const faltasDoMes = (t) => [t.faltas ? plural(t.faltas, 'falta', 'faltas') : '', t.abonados ? plural(t.abonados, 'falta abonada', 'faltas abonadas') : ''];
function resumoEspelho(t) {
  return [
    t.sem_ponto ? plural(t.sem_ponto, 'dia sem ponto', 'dias sem ponto') : '',
    ...faltasDoMes(t),
    t.incompletos ? plural(t.incompletos, 'dia aberto', 'dias abertos') : '',
    t.atrasos ? plural(t.atrasos, 'atraso', 'atrasos') : '',
    t.saidas_antes ? plural(t.saidas_antes, 'saída antes', 'saídas antes') : '',
    t.intervalos_longos ? `${plural(t.intervalos_longos, 'intervalo longo', 'intervalos longos')} (${t.intervalo_excesso_min} min a mais)` : '',
  ].filter(Boolean).join(' · ');
}

export function csvEspelho(esp) {
  const t = esp?.totais || {};
  const resumo = resumoEspelho(t);
  const ano = (esp?.mes || '').slice(0, 4);
  return [
    ['Data', 'Dia', 'Entrada', 'Saída para o intervalo', 'Volta do intervalo', 'Saída', 'Trabalhado', 'Previsto', 'Situação'],
    ...linhasEspelho(esp).map((l) => [`${l.data}/${ano}`, l.semana, l.entrada, l.saida_intervalo, l.volta_intervalo, l.saida, l.trabalhado, l.previsto, l.situacao]),
    ['Total', '', '', '', '', '', horas(t.trabalhado_min || 0), horas(t.previsto_min || 0), resumo],
    ['* corrigido pelo gestor (o original fica guardado). Hora do servidor, de Brasília.'],
    ...(esp?.conferido ? [[textoConferido(esp.conferido, esp.pessoa?.nome)]] : []),   // "de acordo" (422): só no mês fechado
  ];
}

export function urlPonto(loc) {
  return `${loc.origin}${loc.pathname.replace(/[^/]*$/, '')}ponto.html`;
}

export const celularDa = (cfg, unidade) => (cfg?.celulares || []).find((c) => c.unidade === unidade) || null;

const TZ = 'America/Sao_Paulo';
const diaSP = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
export const mesAtual = (agora = new Date()) => `${diaSP(agora).slice(0, 7)}-01`;

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// 428: o texto de um mês da lista ("2026-11-01" → "Novembro/2026"), para quando o dia antigo é de um mês fora dela
export const textoMesEscolha = (valor) => `${MESES[Number(String(valor).slice(5, 7)) - 1]}/${String(valor).slice(0, 4)}`;
// 428: a lista do espelho com o mês escolhido no fim quando ele é mais velho que os 6 (o "Abrir o dia" de um dia antigo e a volta depois de corrigir)
export function mesesComEscolhido(sel, agora = new Date()) {
  const ms = mesesParaEscolher(agora);
  if (!/^\d{4}-\d{2}-01$/.test(sel || '') || ms.some((m) => m.valor === sel) || sel > ms[0].valor) return ms;
  return [...ms, { valor: sel, texto: textoMesEscolha(sel) }];
}
export function mesesParaEscolher(agora = new Date(), n = 6) {
  let [a, m] = diaSP(agora).split('-').map(Number);
  const r = [];
  for (let i = 0; i < n; i++) {
    r.push({ valor: `${a}-${String(m).padStart(2, '0')}-01`, texto: `${MESES[m - 1]}/${a}` });
    m -= 1; if (m === 0) { m = 12; a -= 1; }
  }
  return r;
}

// semanas (segunda) para o cartão Semana: esta, a passada e as de antes
export function semanasParaEscolher(agora = new Date(), n = 4) {
  const hoje = new Date(`${diaSP(agora)}T12:00:00Z`);
  const seg = new Date(hoje.getTime() - ((hoje.getUTCDay() + 6) % 7) * 86400000);
  const ddmm = (d) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  return Array.from({ length: n }, (_, i) => {
    const a = new Date(seg.getTime() - i * 7 * 86400000), b = new Date(a.getTime() + 6 * 86400000);
    const faixa = `${ddmm(a)} a ${ddmm(b)}`;
    return { valor: a.toISOString().slice(0, 10), texto: i === 0 ? `Esta semana (${faixa})` : i === 1 ? `Semana passada (${faixa})` : faixa };
  });
}

// a correção é digitada na hora de Brasília (UTC−3, sem horário de verão)
export const isoDeLocal = (dia, hora) => `${dia}T${hora}:00-03:00`;
export const horaLocal = (ts) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));

// Meu ponto (consultora): as batidas de hoje e o resumo do mês
export const textoBatidas = (batidas) => (batidas || []).map((b) => `${textoTipo(b.tipo)} ${b.hora}`).join(' · ');
export function resumoMes(t = {}) {
  return [
    `${horas(t.trabalhado_min || 0)} de ${horas(t.previsto_min || 0)} previstas`,
    t.sem_ponto ? plural(t.sem_ponto, 'dia sem ponto', 'dias sem ponto') : '',
    ...faltasDoMes(t),
    t.incompletos ? plural(t.incompletos, 'dia aberto', 'dias abertos') : '',
    t.atrasos ? plural(t.atrasos, 'atraso', 'atrasos') : '',
  ].filter(Boolean).join(' · ');
}

// ── banco de horas (419) ──
// Os números vêm de ponto_banco / meu_ponto (o banco faz a conta dia a dia); aqui só se agrupa e se escreve.
export const ACORDOS_BANCO = [
  // 425: padrão (sem acordo salvo): a hora a menos fica no banco para repor; a hora a mais abate o que deve e o resto é pago no mês
  { valor: 'repor', texto: 'Padrão: a hora a menos fica no banco para repor; a hora a mais abate o que a pessoa deve e o resto é pago no mês' },
  { valor: 'nenhum', texto: 'Sem acordo de banco de horas: a hora a mais é paga e a hora a menos é descontada no mês' },
  { valor: 'mes', texto: 'Compensa no mesmo mês (acordo individual): o que sobrar no fim do mês é pago ou descontado' },
  { valor: '6meses', texto: 'Banco de até 6 meses (acordo individual por escrito)' },
  { valor: '12meses', texto: 'Banco de até 12 meses (convenção ou acordo coletivo)' },
];
export const textoAcordo = (a) => (ACORDOS_BANCO.find((x) => x.valor === a) || ACORDOS_BANCO[0]).texto;
export const TIPOS_LANCAMENTO = { pago: 'Paguei (hora extra na folha)', folga: 'Dei folga', desconto: 'Descontei na folha',
  nao_descontar: 'Não vou descontar (perdoado)', ajuste: 'Ajuste' };

export function horasComSinal(min) {
  const m = Math.round(Number(min) || 0);
  if (!m) return '0';
  return `${m > 0 ? '+' : '−'}${horas(Math.abs(m))}`;
}

const JANELA_VENCE = { mes: 10, '6meses': 30, '12meses': 30 };
const n0 = (v) => Number(v) || 0;
const ddmm = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;

// empresaDeve = tudo o que ela tem a mais (no banco, a pagar e acima de 10 h); elaDeve = o que ela deve (no banco e a descontar)
export function numerosBanco(b, agora = new Date()) {
  if (!b) return { empresaDeve: 0, elaDeve: 0, pagarAgora: 0, descontarAgora: 0, vence: null, conferir: 0, horario: false };
  const janela = JANELA_VENCE[b.acordo];
  let vence = null;
  if (janela) {
    const lim = diaSP(new Date(agora.getTime() + janela * 86400000));
    const dentro = (b.a_vencer || []).filter((v) => v.ate <= lim && n0(v.min) > 0);
    if (dentro.length) vence = { ate: dentro.map((v) => v.ate).sort()[0], min: dentro.reduce((s, v) => s + n0(v.min), 0) };
  }
  return {
    empresaDeve: n0(b.credito_min) + n0(b.a_pagar_min) + n0(b.extra_10h_aberto_min),
    elaDeve: n0(b.divida_min) + n0(b.a_descontar_min),
    pagarAgora: n0(b.a_pagar_min), descontarAgora: n0(b.a_descontar_min), vence,
    // 423: horário que passa do limite da semana: os dias esperam o ajuste do horário (não são "a conferir" do gestor)
    conferir: (b.pendentes || []).filter((d) => d.motivo !== 'horario').length,
    horario: (b.pendentes || []).some((d) => d.motivo === 'horario'),
  };
}

export const GRUPOS_BANCO = [
  { grupo: 'empresa', titulo: 'A empresa deve', cor: 'vermelho', tem: (n) => n.empresaDeve > 0 },
  { grupo: 'ela', titulo: 'Devem horas', cor: 'laranja', tem: (n) => n.elaDeve > 0 },
  { grupo: 'pagar', titulo: 'Para pagar já', cor: 'vermelho', tem: (n) => n.pagarAgora > 0 },
  { grupo: 'vence', titulo: 'Vencem logo', cor: 'laranja', tem: (n) => !!n.vence },
  { grupo: 'conferir', titulo: 'Com dias a conferir', cor: 'cinza', tem: (n) => n.conferir > 0 },
  { grupo: 'zerado', titulo: 'Zerado', cor: 'verde', tem: (n) => !n.empresaDeve && !n.elaDeve },
];

export function gruposBanco(pessoas, agora = new Date()) {
  const comN = (pessoas || []).map((p) => ({ ...p, numeros: numerosBanco(p.banco, agora) }));
  return GRUPOS_BANCO.map((g) => ({ grupo: g.grupo, titulo: g.titulo, cor: g.cor, pessoas: comN.filter((p) => g.tem(p.numeros)) }));
}

// a conclusão pronta no topo do cartão (quem a empresa deve, quem deve, e o que ainda não entrou)
export function conclusaoBanco(pessoas, agora = new Date()) {
  const comN = (pessoas || []).map((p) => ({ ...p, n: numerosBanco(p.banco, agora) }));
  const deve = comN.filter((p) => p.n.empresaDeve > 0).sort((a, b) => b.n.empresaDeve - a.n.empresaDeve);
  const devem = comN.filter((p) => p.n.elaDeve > 0).sort((a, b) => b.n.elaDeve - a.n.elaDeve);
  const conferir = comN.reduce((s, p) => s + p.n.conferir, 0);
  const ajustar = comN.filter((p) => p.n.horario);
  const partes = [];
  if (deve.length) {
    const quem = deve.slice(0, 2).map((p) => `${primeiroNome(p.nome)} tem ${horas(p.n.empresaDeve)}${
      p.n.vence ? ` (${horas(p.n.vence.min)} com prazo até ${ddmm(p.n.vence.ate)})`
        : p.n.pagarAgora > 0 ? ` (${horas(p.n.pagarAgora)} para pagar no fechamento)` : ''}`).join('; ');
    partes.push(`A empresa deve ${horas(deve.reduce((s, p) => s + p.n.empresaDeve, 0))} a ${plural(deve.length, 'pessoa', 'pessoas')}: ${quem}${
      deve.length > 2 ? ` e mais ${deve.length - 2}` : ''}.`);
  }
  if (devem.length) {
    partes.push(`${plural(devem.length, 'pessoa deve', 'pessoas devem')} horas: ${devem.slice(0, 2).map((p) => `${primeiroNome(p.nome)} deve ${horas(p.n.elaDeve)}`).join('; ')}${
      devem.length > 2 ? ` e mais ${devem.length - 2}` : ''}.`);
  }
  if (ajustar.length) {
    partes.push(`${plural(ajustar.length, 'pessoa está', 'pessoas estão')} com o horário para ajustar (${ajustar.slice(0, 3).map((p) => primeiroNome(p.nome)).join(', ')}${
      ajustar.length > 3 ? ` e mais ${ajustar.length - 3}` : ''}): o banco começa a contar depois do ajuste.`);
  }
  if (!partes.length) partes.push('Banco de horas zerado até ontem: ninguém tem hora a mais nem a menos.');
  if (conferir) partes.push(`${plural(conferir, 'dia', 'dias')} sem conferência do gestor ainda ${conferir === 1 ? 'não entra' : 'não entram'} na conta (dia sem ponto ou que ficou aberto).`);
  return partes.join(' ');
}

// Meu ponto: o banco dela numa frase
export function textoMeuBanco(b) {
  if (!b) return '';
  if ((b.pendentes || []).some((d) => d.motivo === 'horario')) return 'Seu banco de horas começa a contar quando o coordenador ajustar o seu horário.';
  const pend = (b.pendentes || []).length;
  const resto = pend ? ` ${plural(pend, 'dia', 'dias')} ainda sem conferência do gestor ${pend === 1 ? 'não entra' : 'não entram'} na conta.` : '';
  const receber = n0(b.credito_min) + n0(b.a_pagar_min) + n0(b.extra_10h_aberto_min);
  const descontar = n0(b.divida_min) + n0(b.a_descontar_min);
  if (!receber && !descontar) return `Seu banco de horas está zerado até ontem.${resto}`;
  if (b.acordo === 'repor') {
    return [receber ? `Hora extra a receber no fechamento do mês: ${horas(receber)}.` : '',
      descontar ? `Horas a repor: ${horas(descontar)} (as horas a mais que você fizer abatem primeiro).` : ''].filter(Boolean).join(' ') + resto;
  }
  if (b.acordo === 'nenhum' || !b.acordo) {
    return [receber ? `Hora extra a receber no fechamento do mês: ${horas(receber)}.` : '',
      descontar ? `Horas a descontar: ${horas(descontar)}.` : ''].filter(Boolean).join(' ') + resto;
  }
  const v = (b.a_vencer || []).filter((x) => n0(x.min) > 0).sort((x, y) => (x.ate < y.ate ? -1 : 1))[0];
  const pagar = n0(b.a_pagar_min) + n0(b.extra_10h_aberto_min);
  return `Seu banco de horas: ${horasComSinal(n0(b.saldo_min))}${v && n0(b.saldo_min) > 0 ? ` (${horas(v.min)} com prazo até ${ddmm(v.ate)})` : ''}.`
    + (pagar ? ` Hora extra a receber: ${horas(pagar)}.` : '') + (n0(b.a_descontar_min) ? ` A descontar: ${horas(b.a_descontar_min)}.` : '') + resto;
}

// de onde veio o saldo (lista clicável): os dias que mexeram e os lançamentos do gestor, do mais novo para o mais velho
export function linhasDiasBanco(b) {
  const dias = (b?.dias || []).map((d) => {
    const s = n0(d.saldo_min), x = n0(d.extra_10h_min);
    let txt;
    if (d.tipo === 'folga') txt = 'Folga ou feriado trabalhado';
    else if (d.tipo === 'falta') txt = 'Falta';
    else if (d.tipo === 'abonado') txt = `Falta abonada${d.nota ? `: ${String(d.nota).replace(/^abonado:?\s*/, '')}` : ''}`;
    else txt = s > 0 ? 'Hora a mais' : s < 0 ? 'Hora a menos (atraso, saída antes ou intervalo)' : 'Dia';
    if (x > 0) txt += ` (+${horas(x)} acima de 10 h no dia, paga como hora extra)`;
    return { dia: d.dia, ordem: 0, linha: [ddmm(d.dia), txt, horasComSinal(s)] };
  });
  const lanc = (b?.lancamentos || []).map((l) => ({ dia: l.dia, ordem: 1,
    linha: [ddmm(l.dia), `${TIPOS_LANCAMENTO[l.tipo] || l.tipo}: ${l.motivo || ''}`.trim()
      + (n0(l.sem_efeito_min) > 0 ? ` (${horas(l.sem_efeito_min)} sem efeito: era mais do que o saldo)` : ''), horasComSinal(l.minutos)] }));
  return [...dias, ...lanc].sort((a, c) => (a.dia === c.dia ? c.ordem - a.ordem : a.dia < c.dia ? 1 : -1)).map((x) => x.linha);
}

// minutos do lançamento (o banco põe o sinal de pago/folga/desconto; no ajuste o gestor diz se é a favor dela ou contra)
export function minutosDoLancamento(tipo, h, m, lado = 'favor') {
  const total = Math.max(0, Math.round(n0(h) * 60 + n0(m)));
  return tipo === 'ajuste' && lado === 'contra' ? -total : total;
}

// planilha para o contador: o mês escolhido de cada pessoa
export function csvBanco(r, nomeUnidade = () => '') {
  const comValor = !!r?.pode_salario;
  const [a, m] = String(r?.mes || '').split('-').map(Number);
  const mesTxt = a && m ? `${MESES[m - 1].toLowerCase()}/${a}` : '';
  const h = (v) => (n0(v) ? horas(n0(v)) : '0');
  const cab = ['Pessoa', 'Unidade', 'Mês', 'Hora extra a pagar', ...(comValor ? ['Valor estimado (R$, +50%)'] : []),
    'Folga ou feriado trabalhado (dias)', 'Folga ou feriado trabalhado (horas)', 'Acima de 10 h no dia', 'Faltas (dias)', 'Faltas (horas)',
    'Faltas abonadas (dias)', 'A descontar', 'Saldo do banco', 'Dias sem conferência'];
  const linhas = (r?.pessoas || []).map((p) => {
    const x = p.mes || {};
    return [p.nome, nomeUnidade(p.unidade) || '', mesTxt, h(x.pagar_min),
      ...(comValor ? [p.valor_hora ? reaisBR(n0(x.pagar_min) / 60 * n0(p.valor_hora) * 1.5) : ''] : []),
      String(n0(x.folga_dias)), h(x.folga_min), h(x.extra_10h_min), String(n0(x.faltas_dias)), h(x.faltas_min), String(n0(x.abonados_dias)),
      h(x.descontar_min), horasComSinal(r?.acordo === 'nenhum' ? 0 : n0(p.banco?.saldo_min)), String((p.banco?.pendentes || []).length)];
  });
  return [cab, ...linhas,
    [`Acordo: ${textoAcordo(r?.acordo)}. Conta até ontem, pela hora de Brasília. Folga ou feriado trabalhado costuma ter adicional maior: confira com o contador.`]];
}

// ── atrasos do mês (420) ──
// Os números vêm de ponto_atrasos / ponto_espelho_todos; aqui só se escreve.
const DIAS_LONGOS = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];
const mesMinusculo = (ym) => {
  const [a, m] = String(ym || '').split('-').map(Number);
  return a && m ? MESES[m - 1].toLowerCase() : 'o mês';
};
const hh = (v) => String(v || '').slice(0, 5);

// a conclusão pronta no topo do cartão
export function conclusaoAtrasos(r) {
  const ps = r?.pessoas || [];
  const mesTxt = mesMinusculo(r?.mes);
  if (!ps.length) return `Ninguém bateu ponto em ${mesTxt}.`;
  const com = ps.filter((p) => n0(p.atrasos) > 0).sort((a, b) => n0(b.atraso_total_min) - n0(a.atraso_total_min) || n0(b.atrasos) - n0(a.atrasos));
  const partes = [];
  if (!com.length) partes.push(`Ninguém chegou atrasado em ${mesTxt} além da tolerância de ${r?.tolerancia?.por_batida ?? 5} min.`);
  else {
    const p = com[0];
    const ant = p.atrasos_mes_anterior == null ? '' : n0(p.atrasos_mes_anterior) ? ` (${p.atrasos_mes_anterior} no mês passado)` : ' (nenhum no mês passado)';
    const ds = p.dia_semana && n0(p.dia_semana.n) >= 2
      ? `, ${p.dia_semana.n} deles ${p.dia_semana.isodow >= 6 ? 'no' : 'na'} ${DIAS_LONGOS[p.dia_semana.isodow - 1]}` : '';
    partes.push(`Quem mais atrasa: ${primeiroNome(p.nome)}, com ${plural(p.atrasos, 'atraso', 'atrasos')} em ${mesTxt}${ant}, média de ${horas(p.media_atraso_min)} por atraso${ds}.`);
    partes.push(`Foram ${horas(p.atraso_total_min)} a menos de trabalho no mês.`);
    if (com.length > 1) {
      partes.push(`Também ${com.length > 2 ? 'atrasaram' : 'atrasou'}: ${com.slice(1, 4).map((x) => `${primeiroNome(x.nome)} (${x.atrasos})`).join(', ')}${
        com.length > 4 ? ` e mais ${com.length - 4}` : ''}.`);
    }
  }
  const sa = ps.reduce((s, p) => s + n0(p.saidas_antes), 0);
  if (sa) partes.push(`Saídas antes do horário: ${plural(sa, 'vez', 'vezes')}.`);
  const il = ps.reduce((s, p) => s + n0(p.intervalos_longos), 0);
  if (il) partes.push(`Voltas tarde do intervalo: ${plural(il, 'vez', 'vezes')} (${horas(ps.reduce((s, p) => s + n0(p.intervalo_excesso_min), 0))} a mais).`);
  return partes.join(' ');
}

// uma linha por pessoa, na ordem do banco (quem perdeu mais tempo primeiro)
export function linhasAtrasos(r) {
  return (r?.pessoas || []).map((p) => ({
    id: p.id, nome: p.nome, unidade: p.unidade, atrasos: n0(p.atrasos),
    media: n0(p.atrasos) ? horas(p.media_atraso_min) : '—', mediaDia: n0(p.atrasos) ? horas(p.media_dia_min) : '—',
    total: n0(p.atrasos) ? horas(p.atraso_total_min) : '—', maior: n0(p.atrasos) ? horas(p.maior_atraso_min) : '—',
    anterior: `vs ${n0(p.atrasos_mes_anterior)}`,
    saidas: n0(p.saidas_antes) ? `${p.saidas_antes} (${horas(p.saida_antes_min)})` : '—',
    intervalo: n0(p.intervalos_longos) ? `${p.intervalos_longos} (${horas(p.intervalo_excesso_min)} a mais)` : '—',
    saldo: horasComSinal(p.saldo_min),
  }));
}

// os dias de uma pessoa (lista clicável): atraso, saída antes e volta tarde do intervalo
export function linhasDiasAtraso(p) {
  const sem = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  return (p?.dias || []).map((d) => {
    const dia = `${ddmm(d.dia)} ${sem[new Date(`${d.dia}T12:00:00Z`).getUTCDay()]}`;
    if (d.tipo === 'saida') return [dia, 'Saiu antes', `Saiu ${hh(d.hora)}; o horário é ${hh(d.previsto)}`, horas(d.min)];
    if (d.tipo === 'intervalo') return [dia, 'Voltou tarde do intervalo', `Ficou ${horas(d.feito)}; o intervalo é ${horas(d.previsto)}`, horas(d.min)];
    return [dia, 'Atraso', `Entrou ${hh(d.hora)}; o horário é ${hh(d.previsto)}`, horas(d.min)];
  });
}

// planilha: o relatório do mês, uma linha por pessoa
export function csvAtrasos(r, nomeUnidade = () => '') {
  const [a, m] = String(r?.mes || '').split('-').map(Number);
  const mesTxt = a && m ? `${MESES[m - 1].toLowerCase()}/${a}` : '';
  const h0 = (v) => (n0(v) ? horas(n0(v)) : '0');
  const tol = r?.tolerancia?.por_batida ?? 5;
  return [
    ['Pessoa', 'Unidade', 'Mês', 'Dias trabalhados', 'Atrasos', 'Média por atraso', 'Média por dia trabalhado', 'Total de atraso', 'Maior atraso',
      'Atrasos no mês passado', 'Saiu antes (vezes)', 'Saiu antes (total)', 'Voltou tarde do intervalo (vezes)', 'Intervalo a mais (total)', 'Saldo do mês'],
    ...(r?.pessoas || []).map((p) => [p.nome, nomeUnidade(p.unidade) || '', mesTxt, String(n0(p.dias_trabalhados)), String(n0(p.atrasos)),
      h0(p.media_atraso_min), h0(p.media_dia_min), h0(p.atraso_total_min), h0(p.maior_atraso_min), String(n0(p.atrasos_mes_anterior)),
      String(n0(p.saidas_antes)), h0(p.saida_antes_min), String(n0(p.intervalos_longos)), h0(p.intervalo_excesso_min), horasComSinal(p.saldo_min)]),
    [`Atraso conta quando a entrada passa da tolerância de ${tol} min do horário; saída antes, quando a saída passa. Saldo do mês = trabalhado − previsto até ontem, sem as faltas abonadas. Hora de Brasília.`],
  ];
}

// planilha para o DP: todos os dias de todas as pessoas
export function csvEspelhoTodos(r, nomeUnidade = () => '') {
  const linhas = [];
  for (const p of r?.pessoas || []) {
    const nome = p.pessoa?.nome || '', un = nomeUnidade(p.pessoa?.unidade) || '';
    const ano = String(p.mes || r?.mes || '').slice(0, 4);
    for (const l of linhasEspelho(p)) {
      linhas.push([nome, un, `${l.data}/${ano}`, l.semana, l.entrada, l.saida_intervalo, l.volta_intervalo, l.saida, l.trabalhado, l.previsto, l.situacao, '']);
    }
    const t = p.totais || {};
    linhas.push([nome, un, 'Total', '', '', '', '', '', horas(t.trabalhado_min || 0), horas(t.previsto_min || 0), resumoEspelho(t), textoConferido(p.conferido)]);
  }
  return [['Pessoa', 'Unidade', 'Data', 'Dia', 'Entrada', 'Saída para o intervalo', 'Volta do intervalo', 'Saída', 'Trabalhado', 'Previsto', 'Situação', 'Conferido'],
    ...linhas, ['* corrigido pelo gestor (o original fica guardado). Hora do servidor, de Brasília.']];
}

// ── pedido de correção (421) ──
// O banco escreve o pedido ("lançar a saída às 16:05") e confere tudo de novo; aqui ficam as opções, os avisos e a conferência rápida.
export const O_QUE_PEDIDO = [
  { valor: 'faltou', texto: 'Faltou uma batida (esqueci de bater)' },
  { valor: 'hora', texto: 'A hora de uma batida está errada' },
  { valor: 'a_mais', texto: 'Tem uma batida a mais (bati duas vezes)' },
];
export const MOTIVOS_PEDIDO = [
  { valor: 'esqueci', texto: 'Esqueci de bater' },
  { valor: 'bati_errado', texto: 'Bati errado' },
  { valor: 'atestado', texto: 'Atestado ou consulta' },
  { valor: 'outro', texto: 'Outro' },
];
export const hojeSP = (agora = new Date()) => diaSP(agora);
const somaDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const diaMinPedido = (hoje = hojeSP()) => somaDias(hoje, -35);

// aviso do Meu ponto (dias dos últimos 7 que pedem correção; o banco já tira os que têm pedido ou que o gestor resolveu)
export function textoAviso(a, hoje = hojeSP()) {
  const nome = DIA_SEMANA[(new Date(`${a.dia}T12:00:00Z`).getUTCDay() + 6) % 7];
  const quando = a.dia === somaDias(hoje, -1) ? 'Ontem' : `${/^(sábado|domingo)$/.test(nome) ? 'No' : 'Na'} ${nome} (${ddmm(a.dia)})`;
  switch (a.caso) {
    case 'sem_saida': return { texto: `${quando} você não bateu a saída. Peça a correção.`, pre: { dia: a.dia, o_que: 'faltou', tipo: 'saida' } };
    case 'sem_ponto': return { texto: `${quando} você não bateu ponto. Se trabalhou, peça a correção.`, pre: { dia: a.dia, o_que: 'faltou', tipo: 'entrada' } };
    case 'fora_ordem': return { texto: `${quando} uma batida ficou repetida ou faltando. Peça a correção.`, pre: { dia: a.dia, o_que: 'a_mais' } };
    default: {
      const u = a.ultima || {};
      return { texto: `${quando} o seu ponto ficou aberto${u.tipo ? `: a última batida foi a ${textoTipo(u.tipo).toLowerCase()}, às ${u.hora}` : ''}. Peça a correção.`,
        pre: { dia: a.dia, o_que: 'faltou', tipo: u.tipo === 'saida_intervalo' ? 'volta_intervalo' : 'saida' } };
    }
  }
}

// os pedidos dela: [dia, pedido, situação]
export function linhaPedido(p) {
  const t = String(p?.txt || '');
  const sit = p?.situacao === 'aberto' ? 'Esperando resposta'
    : p?.situacao === 'aprovado' ? `Aprovado${p.decidido_em ? ` em ${ddmm(diaSP(new Date(p.decidido_em)))}` : ''}`
      : p?.situacao === 'recusado' ? `Recusado${p.resposta ? `: ${p.resposta}` : ''}` : 'Cancelado';
  return [ddmm(p?.dia || ''), t.charAt(0).toUpperCase() + t.slice(1), sit];
}

// conferência antes de enviar (campos do modal pc-*); '' = pode enviar
export function validarPedido(c, hoje = hojeSP()) {
  const dia = c['pc-dia'] || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return 'Escolha o dia.';
  if (dia > hoje) return 'O dia não pode ser no futuro.';
  if (dia < diaMinPedido(hoje)) return 'A correção vale para os últimos 35 dias. Para um dia mais antigo, fale com o coordenador.';
  const o = c['pc-oque'];
  if (!O_QUE_PEDIDO.some((x) => x.valor === o)) return 'Diga o que está errado.';
  if (o !== 'faltou' && !c['pc-batida']) return 'Escolha a batida.';
  if (o !== 'a_mais' && !TIPOS[c['pc-tipo']]) return 'Escolha qual batida é a certa.';
  if (o !== 'a_mais' && !/^\d{2}:\d{2}$/.test(c['pc-hora'] || '')) return 'Diga a hora certa.';
  if (!MOTIVOS_PEDIDO.some((x) => x.valor === c['pc-motivo'])) return 'Escolha o motivo.';
  const t = String(c['pc-texto'] || '').trim();
  if (t.length < 3) return 'Escreva o porquê (o coordenador lê).';
  if (t.length > 300) return 'Escreva o porquê em até 300 letras.';
  return '';
}

// as batidas de um dia (meu_ponto_dia) para escolher qual está errada
export const opcoesBatidas = (dia) => (dia?.batidas || []).map((b) => ({ id: b.id, tipo: b.tipo, hora: b.hora, texto: `${textoTipo(b.tipo)} ${b.hora}` }));

// ── "de acordo" do mês (422) ──
// A pessoa confere o mês fechado no Meu ponto ("Está certo"); o espelho e o relatório do mês mostram se conferiu.
// c = { em, corrigido_depois } (null no mês que ainda não fechou). Com nome: o espelho da pessoa; sem nome: a coluna do relatório.
export function textoConferido(c, nome = '') {
  if (!c) return '';
  if (!c.em) return 'Não conferido';
  const quando = ddmm(diaSP(new Date(c.em)));
  const base = nome ? `Conferido por ${primeiroNome(nome)} em ${quando}` : `Conferido em ${quando}`;
  return c.corrigido_depois ? `${base}, mas o ponto foi corrigido depois (falta conferir de novo)` : base;
}

// o mês passado no Meu ponto: para conferir (com as horas) ou só a data em que ela conferiu
export function textoMesAnterior(m) {
  if (!m) return null;
  const mes = `${String(m.mes).slice(0, 7)}-01`, nome = mesMinusculo(m.mes), c = m.conferido || {};
  if (c.em && !c.corrigido_depois) return { conferido: true, mes, nome, texto: `Você conferiu o seu ponto de ${nome} em ${ddmm(diaSP(new Date(c.em)))}.` };
  return {
    conferido: false, mes, nome,
    titulo: c.em ? `O seu ponto de ${nome} foi corrigido depois que você conferiu: confira de novo` : `Confira o seu ponto de ${nome}`,
    texto: `${resumoMes(m.totais || {})}.`,
  };
}

