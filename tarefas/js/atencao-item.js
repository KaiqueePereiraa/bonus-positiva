// Um item do "Precisa da sua atenção" lido do banco (resumo da Central novo, tarefa 6, 07/12/2026; desenho
// docs/specs/2026-12-07-resumo-central-design.md 6.1, 6.3 e 6.6). A lista vem pronta de atencao_lista() — a mesma do WhatsApp das 22h —
// com problema, causa, ação, quem e prazo; aqui só se escreve na tela:
//   • o número da frase (problema ou causa, o banco diz qual) vira o botão da lista de quem está nele;
//   • "Quem", "Até quando" (o banco diz o prazo; a tela escreve conforme a hora) e "aberto há N dias" (histórico do dia, 346);
//   • professor parado: as respostas Saiu, Férias e Continua na academia; passar os alunos: "Desfazer a resposta".
// Puro (sem banco nem página): testado em tests/atencao-item.test.js.
import { esc, dataHora } from './ui.js?v=20261228162350';
import { numLista } from './telas/_pessoas.js?v=20261228162350';
import { linkWhatsApp, normalizarTelefone } from './regras.js?v=20261228162350';

export const PROF_SIT = { saiu: 'Saiu', ferias: 'Férias', continua: 'Continua na academia' };
const DE_NOITE = 18;   // a partir das 18h o dia de trabalho acabou: o que era "hoje" passa a ser "até amanhã"

// a hora e o dia da semana em São Paulo (0 = domingo … 6 = sábado)
export function agoraSP(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23', weekday: 'short' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { hora: Number(p.hour), diaSemana: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}

// o dia (AAAA-MM-DD) em São Paulo de um horário gravado no banco (a resposta dada às 22h30 é do mesmo dia, não do seguinte, como seria em UTC)
export function diaSP(ts) {
  const d = ts ? new Date(ts) : null;
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d) : '';
}

// "amanha" (o prazo do WhatsApp das 22h) = de dia, "hoje"; à noite, "até amanhã"; sexta à noite e no fim de semana, "até segunda"
export function textoPrazo(prazo, hora, diaSemana) {
  if (prazo === 'semana') return 'nesta semana';
  if (prazo === 'mes') return 'neste mês';
  if (prazo !== 'amanha') return '';
  if (diaSemana === 6 || diaSemana === 0 || (diaSemana === 5 && hora >= DE_NOITE)) return 'até segunda';
  return hora >= DE_NOITE ? 'até amanhã' : 'hoje';
}

export const textoAberto = (n) => (Number(n) >= 2 ? `aberto há ${Number(n)} dias` : '');

// os botões de número que o Painel sabe abrir (telas/painel.js): contatos das listas, kanban, conversão e saldo da EVO e, desde a 532,
// os contratos de meta da semana (data-meta) e as experimentais de um professor (data-exp); desde a 554, os cinco avisos da auditoria (data-av)
export const NUMERO_ATENCAO = '[data-pp],[data-kb],[data-com],[data-sd],[data-meta],[data-exp],[data-av]';

// o número do item no texto do campo que o banco indica (o banco não diz a posição): a 1ª vez que ele aparece inteiro
export function partesNum(a) {
  const num = a?.num;
  if (!num || !(Number(num.n) > 0) || !num.campo) return null;
  const t = String(a[num.campo] ?? ''), s = String(num.n);
  for (let i = t.indexOf(s); i >= 0; i = t.indexOf(s, i + 1)) {
    if (/\d/.test(t.charAt(i + s.length)) || (i > 0 && /\d/.test(t.charAt(i - 1)))) continue;
    return { campo: num.campo, antes: t.slice(0, i), n: num.n, depois: t.slice(i + s.length) };
  }
  return null;
}

// os dados do botão do número; os alunos de quem saiu/não monta treino são achados pelo nome da carteira (professores-alunos)
function dadosNum(a) {
  const d = a.num?.dados || {};
  if (!d.treinos) return d;
  const ids = new Set((d.professores || []).map(String));
  const nomes = (a.professores || []).filter((p) => !ids.size || ids.has(String(p.id_professor))).map((p) => p.professor);
  return { treinos: d.treinos, un: d.un, profs: nomes.join('|') };
}

const plural = (n, um, varios) => `${n} ${Number(n) === 1 ? um : varios}`;

// os professores do aviso, um por linha: o nome à esquerda e as respostas (ou a resposta dada, com o Desfazer) ao lado
function linhasProfessores(a) {
  const ps = Array.isArray(a.professores) ? a.professores : [];
  const un = esc(a.unidade);
  let linhas = [];
  if (a.tipo === 'prof-parado') {
    linhas = ps.map((p) => `<div class="prof-resposta"><span class="ai-prof-nome">${esc(p.nome)} (${plural(p.alunos ?? 0, 'aluno', 'alunos')})</span><span class="ai-prof-botoes">${Object.entries(PROF_SIT)
      .map(([s, rot]) => `<button class="btn sec peq" data-prof-sit="${s}" data-un="${un}" data-prof="${esc(p.id_professor)}" data-nome="${esc(p.nome)}">${rot}</button>`).join('')}</span></div>`);
  } else if (a.tipo === 'prof-saiu' || a.tipo === 'prof-continua') {
    linhas = ps.map((p) => `<div class="prof-resposta"><span class="ai-prof-nome">${esc(p.nome)}</span><span class="ai-chip">respondido "${PROF_SIT[p.situacao] || PROF_SIT[a.tipo.slice(5)]}"</span><span class="ai-prof-botoes"><button class="btn sec peq" data-prof-desfazer="${un}" data-prof="${esc(p.id_professor)}" data-nome="${esc(p.nome)}" aria-label="Desfazer a resposta sobre ${esc(p.nome)}">Desfazer</button></span></div>`);
  }
  return linhas.length ? `<div class="ai-profs">${linhas.join('')}</div>` : '';
}

// o recado pronto para a consultora (620/621, aviso "as listas de X dão menos resultado"): com o celular dela, abre o WhatsApp com o
// texto (no computador, o WhatsApp Web); sem celular cadastrado, o botão copia o recado (painel.js e desempenho.js tratam o clique)
function botaoRecado(r, celular) {
  if (!r?.texto) return '';
  const para = esc(r.para || 'a consultora');
  const url = linkWhatsApp(normalizarTelefone(r.telefone), r.texto, { celular });
  return url ? `<a class="btn sec peq" href="${esc(url)}" target="_blank" rel="noopener">Enviar recado a ${para} pelo WhatsApp</a>`
    : `<button class="btn sec peq" data-copiar-recado="${esc(r.texto)}">Copiar recado para ${para}</button>`;
}

// ref_fixo = "semana:AAAA-MM-DD" (o começo do ciclo): a conferência é 4 semanas depois (DD/MM)
function fimDoCiclo(ref) {
  const m = /^semana:(\d{4})-(\d{2})-(\d{2})$/.exec(String(ref || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 28));
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

// opções: feito (marcado como feito: riscado, com quem marcou e o Desfazer), nomeDe(id) → nome de quem marcou, hora e diaSemana (SP),
// comFeito (a tela marca "✓ Feito"? a tela Treinos não), rotaAtual (o "Abrir →" não aparece para a própria tela), celular (o recado
// abre o app do WhatsApp em vez do WhatsApp Web)
export function htmlItem(a, { feito = false, nomeDe = () => '', hora = 12, diaSemana = 3, comFeito = true, rotaAtual = null, celular = false } = {}) {
  const p = !feito && partesNum(a);
  const campo = (c) => {
    const t = c === 'problema' ? (a.problema ?? a.texto) : a[c];
    if (!t) return '';
    return p && p.campo === c ? `${esc(p.antes)}${numLista(p.n, dadosNum(a))}${esc(p.depois)}` : esc(t);
  };
  const prazo = textoPrazo(a.prazo, hora, diaSemana);
  // escalado (555): a causa já diz "Aberto há N dias; o aviso não mudou nada."
  const etiquetas = [a.quem ? `Quem: ${esc(a.quem)}` : '', prazo ? `Até quando: ${prazo}` : '', a.escalado ? '' : textoAberto(a.aberto_dias)].filter(Boolean);
  const volta = a.periodo === 'semana' ? 'na próxima semana' : a.periodo === 'mes' ? 'no próximo mês' : 'amanhã';
  const conferencia = fimDoCiclo(a.ref_fixo);   // 620/621: o ✓ Feito vale até a conferência do ciclo de 4 semanas
  const botaoFeito = !comFeito || !a.chave ? ''
    : feito ? `<button class="btn sec peq" data-desfazer="${esc(a.chave)}" data-ref="${esc(a.ref)}">Desfazer</button>`
      : `<button class="btn sec peq" data-feito="${esc(a.chave)}" data-ref="${esc(a.ref)}" title="${conferencia ? 'Já cuidei disso: o sistema confere em 4 semanas se melhorou' : 'Já cuidei disso: some até o padrão se repetir'}">✓ Feito</button>`;
  const botoes = [
    a.rota && !feito && a.rota !== rotaAtual ? `<a class="btn peq ai-abrir" href="${esc(a.rota)}">Abrir →</a>` : '',
    a.ver_como && !feito ? `<button class="btn sec peq" data-ver-como="${esc(a.ver_como)}">👁 Ver a tela dela</button>` : '',
    !feito ? botaoRecado(a.recado, celular) : '',
    botaoFeito,
  ].filter(Boolean).join('');
  // 28/12/2026 (Kaique: "tá tudo muito embolado"): cada parte no seu bloco — o problema em título, a causa (com o número que abre
  // a lista), a caixa "O que fazer", as etiquetas de quem e até quando, os professores e a linha de botões
  return `<li class="${feito ? 'feito' : ''}"><b class="ai-titulo">${campo('problema')}</b>${a.causa ? `<p class="ai-causa">${campo('causa')}</p>` : ''}${!feito && a.acao ? `<div class="ai-acao"><span class="ai-rotulo">O que fazer</span><p>${esc(a.acao)}</p></div>` : ''}${!feito && etiquetas.length ? `<div class="ai-etiquetas">${etiquetas.map((e) => `<span class="ai-chip">${e}</span>`).join('')}</div>` : ''}${!feito ? linhasProfessores(a) : ''}${feito ? `<p class="ai-causa">✓ Marcado como feito por ${esc(nomeDe(a.feito?.feito_por))} em ${dataHora(a.feito?.feito_em)}. ${conferencia ? `Volta em ${conferencia} se não melhorar.` : `Volta ${volta} se continuar${a.valor != null ? ', ou antes se piorar' : ''}.`}</p>` : ''}${botoes ? `<div class="ai-botoes">${botoes}</div>` : ''}</li>`;
}

// 555 (M1 da auditoria, 25/12/2026): o aviso aberto há 3+ dias úteis sem piorar vem do banco com "continua" e sai dos 5 de cima para
// a linha "Continuam abertos" (a mesma do WhatsApp das 22h e do app). O rótulo de cada um: o problema e, entre parênteses, o número do
// aviso — o mesmo botão do cartão, que abre a lista de quem está nele — e há quantos dias úteis está aberto. Número de pessoas que não
// abre lista não entra na linha (sai do começo do problema).
const semPonto = (t) => String(t ?? '').trimEnd().replace(/\.$/, '');
export function rotuloContinua(a) {
  const dias = `há ${Math.max(Number(a?.aberto_dias) || 1, 1)} dias`;
  const p = partesNum(a);
  if (p && p.campo === 'problema') return `${esc(p.antes)}${numLista(p.n, dadosNum(a))}${esc(semPonto(p.depois))} (${dias})`;
  let t = semPonto(a?.problema ?? a?.texto).trimStart();
  const m = t.match(/^\d+\s+(.+)$/);
  if (m) t = m[1].charAt(0).toUpperCase() + m[1].slice(1);
  const n = Number(a?.num?.n) > 0 ? numLista(a.num.n, dadosNum(a)) : '';
  return `${esc(t)} (${n ? `${n}, ` : ''}${dias})`;
}

// a linha inteira, com o botão que abre os cartões completos (com a ação, que muda quando o aviso escala)
export function htmlContinuam(lista, { aberto = false } = {}) {
  const l = (lista || []).filter((a) => a && (a.problema || a.texto));
  if (!l.length) return '';
  const rotulo = aberto ? 'Esconder' : l.length === 1 ? 'Ver o aviso' : `Ver os ${l.length} avisos`;
  return `<p class="dica continuam" style="margin-top:10px">⏸️ Continuam abertos, sem piorar: ${l.map(rotuloContinua).join(' · ')}
    <button class="btn sec peq" data-ver-continuam>${rotulo}</button></p>`;
}

// "Resolvido desde ontem" (346): até 3 e "e mais N"
export function textoResolvidos(rs, max = 3) {
  const l = (rs || []).filter((r) => r?.problema);
  if (!l.length) return '';
  return `${l.slice(0, max).map((r) => esc(r.problema)).join('; ')}${l.length > max ? ` e mais ${l.length - max}` : ''}`;
}
