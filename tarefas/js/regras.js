// Regras de negócio puras da Central de Tarefas (sem DOM, sem Supabase).
// Roda no navegador e no Node (testes em tests/regras.test.js).
// Datas são sempre strings 'AAAA-MM-DD' no fuso America/Sao_Paulo.

export const FUSO = 'America/Sao_Paulo';

// ── Texto ────────────────────────────────────────────────────────────────

export function semAcento(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// "Nº do celular " -> "no do celular"
export function normalizarCabecalho(s) {
  return semAcento(s).toLowerCase().replace(/º|°/g, 'o').replace(/\s+/g, ' ').trim();
}

export function normalizarNome(s) {
  return semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim();
}

export function primeiroNome(nome) {
  const p = String(nome ?? '').trim().split(/\s+/)[0] || '';
  return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : '';
}

// ── Telefone e WhatsApp ──────────────────────────────────────────────────

// Devolve só dígitos com DDI 55, ou null se não for um celular/fixo brasileiro plausível.
export function normalizarTelefone(bruto) {
  let d = String(bruto ?? '').replace(/\D/g, '');
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) return d;
  if (d.startsWith('0')) d = d.replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) return '55' + d;
  return null;
}

// {nome} = primeiro nome; {link} = link do item (ex.: assinatura do contrato). Sem link, o trecho "neste link: {link}" vira ponto final.
export function montarMensagem(modelo, { nome, link } = {}) {
  const t = String(modelo ?? '').replaceAll('{nome}', primeiroNome(nome));
  if (!t.includes('{link}')) return t;
  if (link) return t.replaceAll('{link}', link);
  return t.replace(/\s*(?:neste |no |pelo )?link:?\s*\{link\}\s*/gi, '. ').replaceAll('{link}', '');
}

// No computador abre direto no WhatsApp Web; no celular, o app.
export function linkWhatsApp(telefone, texto, { celular = false } = {}) {
  if (!telefone) return null;
  const t = encodeURIComponent(texto ?? '');
  return celular
    ? `https://wa.me/${telefone}?text=${t}`
    : `https://web.whatsapp.com/send?phone=${telefone}&text=${t}`;
}

// ── Datas ────────────────────────────────────────────────────────────────

export function hojeSP(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora);
}

// O instante para formatar no fuso de São Paulo. Uma coluna "date" do banco chega como 'AAAA-MM-DD', e new Date('AAAA-MM-DD')
// é meia-noite em Londres: no fuso de São Paulo vira 21h do dia ANTES (25/12/2026: "Pagou em 19/12" para quem pagou em 20/12).
// Data sozinha vira meio-dia em São Paulo; instante com hora fica como está.
// O nome de um resultado da EVO (25/12/2026: um só para as listas do Painel, de "O que cada lista trouxe" e do Retorno em R$;
// antes cada uma tinha o seu e duas mostravam o código, como "nao_assinou" ou "voltou_sem_contato").
// os resultados com nome (o que a EVO confirmou); "_sem_contato" = resolveu sozinho, antes do contato da equipe
const RESULTADO = { pagou: 'Pagou', voltou: 'Voltou a treinar', matriculou: 'Matriculou', renovou: 'Renovou', assinou: 'Assinou o contrato' };
const NAO = { pagou: 'Não pagou', voltou: 'Não voltou', matriculou: 'Não se matriculou', renovou: 'Não renovou', assinou: 'Não assinou' };
export function nomeResultado(r) {
  const s = String(r || '');
  if (!s) return '';
  const sozinho = s.endsWith('_sem_contato');
  const base = sozinho ? s.slice(0, -'_sem_contato'.length) : s;
  const nao = base.startsWith('nao_');
  const k = nao ? base.slice(4) : base;
  const nome = (nao ? NAO[k] : RESULTADO[k]) || s;
  if (!sozinho || nome === s) return nome;
  return nao ? `${nome} (sem contato da equipe)` : `${nome} sozinho (sem contato da equipe)`;
}

export const instanteSP = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00-03:00`) : new Date(v));

function partes(ymd) {
  const [a, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

function ymd(dt) {
  return dt.toISOString().slice(0, 10);
}

export function somarDias(data, n) {
  const dt = partes(data);
  dt.setUTCDate(dt.getUTCDate() + n);
  return ymd(dt);
}

// 0 = domingo … 6 = sábado
export function diaDaSemana(data) {
  return partes(data).getUTCDay();
}

export function ehDiaUtil(data, feriados = new Set()) {
  const s = diaDaSemana(data);
  return s !== 0 && s !== 6 && !feriados.has(data);
}

// A própria data se for útil; senão o dia útil anterior mais próximo.
export function diaUtilAteh(data, feriados = new Set()) {
  let d = data;
  while (!ehDiaUtil(d, feriados)) d = somarDias(d, -1);
  return d;
}

// Segunda a sexta da semana que contém `data`.
export function semanaDe(data) {
  const s = diaDaSemana(data);
  const segunda = somarDias(data, s === 0 ? -6 : 1 - s);
  return { inicio: segunda, fim: somarDias(segunda, 4) };
}

// Prazo semanal (inadimplência e risco): sexta da semana, ou o dia útil anterior se for feriado.
export function prazoSemanal(data, feriados = new Set()) {
  return diaUtilAteh(semanaDe(data).fim, feriados);
}

// Mês de referência sugerido para o "Por que não fechou?": o mês anterior ao de hoje.
export function mesReferenciaSugerido(hoje) {
  const [a, m] = hoje.split('-').map(Number);
  return m === 1 ? { ano: a - 1, mes: 12 } : { ano: a, mes: m - 1 };
}

// Prazo do "Por que não fechou?": dia 7 do mês seguinte à referência (fixo).
export function prazoNaoFechou({ ano, mes }, feriados = new Set()) {
  const [a, m] = mes === 12 ? [ano + 1, 1] : [ano, mes + 1];
  return diaUtilAteh(`${a}-${String(m).padStart(2, '0')}-07`, feriados);   // dia 7 no fim de semana → dia útil anterior
}

// ── Status ───────────────────────────────────────────────────────────────

// Espelha a view tarefas_status do banco (supabase/migrations/003_status.sql).
export function statusTarefa({ total, feitos, prazo, concluidaEm = null, agora = new Date() }) {
  const hoje = hojeSP(agora);
  const concluida = total > 0 && feitos >= total;
  let status;
  if (concluida) {
    const diaConclusao = concluidaEm ? hojeSP(new Date(concluidaEm)) : hoje;
    status = diaConclusao > prazo ? 'concluida_atraso' : 'concluida';
  } else if (hoje > prazo) {
    status = 'atrasada';
  } else {
    status = feitos === 0 ? 'nao_iniciada' : 'em_andamento';
  }
  return { status, prazoProximo: !concluida && hoje === prazo };
}

// Coluna do quadro "Minhas tarefas".
export function colunaQuadro(status) {
  return {
    nao_iniciada: 'para_fazer',
    em_andamento: 'em_andamento',
    concluida: 'concluidas',
    concluida_atraso: 'concluidas',
    atrasada: 'atrasadas',
  }[status];
}

// ── Divisão do risco de abandono ─────────────────────────────────────────

// alunos: [{ evo_id, consultorEvo }] na ordem da planilha
// consultoras: [{ id, nome_evo }] na ordem do rodízio
// ponteiro: posição da consultora que recebe a primeira vaga extra (sobra rotativa)
export function dividir(alunos, consultoras, ponteiro = 0) {
  const k = consultoras.length;
  if (k === 0) throw new Error('Nenhuma consultora ativa para dividir os alunos.');
  const n = alunos.length;
  const base = Math.floor(n / k);
  const extra = n % k;
  const p = ((ponteiro % k) + k) % k;

  const cota = consultoras.map((_, i) => base + (((i - p + k) % k) < extra ? 1 : 0));
  const recebidos = consultoras.map(() => 0);
  const daEvo = consultoras.map(() => 0);
  const indicePorNome = new Map(consultoras.map((c, i) => [normalizarNome(c.nome_evo), i]));
  const destino = new Array(n).fill(-1);

  // Fase 1: o aluno fica com a consultora do EVO até ela completar a cota.
  alunos.forEach((a, j) => {
    const i = indicePorNome.get(normalizarNome(a.consultorEvo));
    if (i !== undefined && recebidos[i] < cota[i]) {
      destino[j] = i;
      recebidos[i]++;
      daEvo[i]++;
    }
  });

  // Fase 2: o restante completa as vagas, em rodízio a partir do ponteiro.
  let cursor = p;
  alunos.forEach((_, j) => {
    if (destino[j] !== -1) return;
    while (recebidos[cursor] >= cota[cursor]) cursor = (cursor + 1) % k;
    destino[j] = cursor;
    recebidos[cursor]++;
    cursor = (cursor + 1) % k;
  });

  return {
    atribuicoes: alunos.map((a, j) => ({
      evo_id: a.evo_id,
      consultora_id: consultoras[destino[j]].id,
      origem: indicePorNome.get(normalizarNome(a.consultorEvo)) === destino[j] ? 'evo' : 'redistribuido',
    })),
    resumo: consultoras.map((c, i) => ({ consultora_id: c.id, total: recebidos[i], daEvo: daEvo[i], recebidos: recebidos[i] - daEvo[i] })),
    proximoPonteiro: (p + extra) % k,
  };
}

// ── Lista a fazer ────────────────────────────────────────────────────────
// Divisão igual entre n consultoras, na ordem do rodízio. A sobra começa por uma consultora diferente
// a cada lista (offset = listas já importadas na unidade % n). Mesma regra da função importar_lista_fazer.
export function dividirLista(total, n, offset = 0) {
  const contagem = Array.from({ length: n }, () => 0);
  if (n <= 0) return contagem;
  const inicio = ((offset % n) + n) % n;
  for (let i = 0; i < total; i++) contagem[(i + inicio) % n]++;
  return contagem;
}

// ── Risco de abandono: alunos registrados como Gympass/convênios ou benefício colaborador ──
export const CLASSES_RISCO = { gympass_convenios: 'Gympass / convênios', beneficio_colaborador: 'Benefício colaborador', contrato_vip: 'Contrato VIP', nao_quer_contato: 'Não quer mais contato' };

// Separa de uma lista importada os alunos já registrados (mesmo ID do EVO na unidade).
// Devolve { mantidos, retirados: [{ ...registro, classe }] }; a ordem original é preservada.
export function separarExcecoes(registros, excecoes) {
  const porId = new Map(excecoes.map((e) => [String(e.evo_id).trim(), e.classe]));
  const mantidos = [];
  const retirados = [];
  for (const r of registros) {
    const classe = porId.get(String(r.evo_id).trim());
    if (classe) retirados.push({ ...r, classe }); else mantidos.push(r);
  }
  return { mantidos, retirados };
}

// "Tudo o que você tem até o prazo" (Meu dia): listas abertas da consultora com contato pendente, do prazo mais perto
// ao mais longe — inclusive a Lista a fazer. Inadimplência de semanas futuras ainda não iniciada fica de fora (igual ao
// quadro "Minhas tarefas").
export function pendentesAtePrazo(tarefas, hoje) {
  return tarefas.filter((t) => colunaQuadro(t.status) !== 'concluidas' && (Number(t.total) || 0) > (Number(t.feitos) || 0)
      && !(t.controle_id === 'inadimplencia' && t.status === 'nao_iniciada' && t.prazo > somarDias(hoje, 7)))
    .sort((a, b) => a.prazo.localeCompare(b.prazo));
}

// Recado do "mínimo do dia" no Meu dia (aprovado pelo usuário em 18/11/2026): as opções A e D se revezam, uma por dia,
// para lembrar que o mínimo é só o piso — não a meta.
export const RECADOS_MINIMO = [
  { selo: 'mínimo do mínimo', frase: 'Esse número é só o piso para suas listas não atrasarem. Quem bate a meta faz muito mais do que isso. 💪' },
  { selo: 'mínimo do dia', frase: 'Fazer só o mínimo não bate a meta da semana. Use o mínimo como ponto de partida, não como chegada.' },
];
export function recadoMinimo(hoje) {
  const dia = Math.round(Date.parse(`${hoje}T12:00:00Z`) / 864e5);
  return RECADOS_MINIMO[((dia % 2) + 2) % 2];
}
