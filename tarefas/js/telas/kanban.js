// Kanban da WasFit espelhado — só para monitorar e cobrar (não opera o kanban).
// Cada etiqueta marcada/desmarcada na WasFit chega por webhook (função wasfit-etiquetas). Cada contato fica Normal / Atrasado /
// Crítico pelo tempo sem nenhuma ação (mudança de etiqueta), com os dias que o gestor define em Configurações → Kanban.
// Gestor: todas as consultoras, a lista do que está crítico/atrasado, as regras e quem é quem na WasFit.
// Consultora: só os contatos dela, crítico e atrasado primeiro.
import * as dados from '../dados.js?v=20261228112829';
import { esc, vazio, toast, erro, modal, dataHora, unidadeCurta } from '../ui.js?v=20261228112829';
import { texto as regraTexto, medianaNoHorario } from '../kanban-regras.js?v=20261228112829';
import { semFormula } from '../planilha-segura.js?v=20261228112829';
import { comoLigado, REGRA_SEM_PESSOA } from '../ia-sem-dona-regras.js?v=20261228112829';

const NIVEL = { critico: ['vermelho', '🔴 Crítico'], urgente: ['laranja', '🟠 Atrasado'], normal: ['verde', '🟢 Normal'], espera: ['azul', '⏳ Em espera'], fora: ['cinza', 'Não monitorada'] };
// minutos → "25 min", "2 h 10 min", "3 dias"
const minTxt = (m) => (m == null ? '—' : m < 60 ? `${Math.round(m)} min` : m < 48 * 60 ? `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}` : `${Math.floor(m / 1440)} dias`);
const pctDe = (n, t) => (t ? `${Math.round((100 * n) / t)}%` : '—');
// etapa = nome da etiqueta sem a consultora do fim ("Não respondeu 1 - Rayny" → "Não respondeu 1")
const etapaDe = (c) => String(c || '').replace(/\s*-\s*[^-]*$/, '').trim() || String(c || '');
function porEtapa(r) {
  const ordem = [];
  const soma = {};
  for (const c of r.colunas || []) { const e = etapaDe(c.coluna); if (!(e in soma)) { soma[e] = 0; ordem.push(e); } soma[e] += c.contatos; }
  const pessoa = (p) => { const o = {}; for (const [c, q] of Object.entries(p.por_coluna || {})) { const e = etapaDe(c); o[e] = (o[e] || 0) + q; } return o; };
  return { etapas: ordem.sort((a, b) => soma[b] - soma[a]), pessoa };
}
const tempo = (h) => (h == null ? '—' : h < 1 ? 'menos de 1 h' : h < 48 ? `${Math.floor(h)} h` : `${Math.floor(h / 24)} dias`);
const selo = (n) => `<span class="selo ${NIVEL[n][0]}">${NIVEL[n][1]}</span>`;

export async function render(el, ctx) {
  nomeUn = (id) => (id ? unidadeCurta(ctx.nomeUnidade(id)) : '—');
  if (!ctx.ehAdmin || dados.vendoComo()) return consultora(el);
  const r = await dados.kanbanWasfit();
  const n = r.niveis || {};
  const pe = porEtapa(r);
  el.innerHTML = `
    <div class="cartao"><p class="dica">Espelho do kanban da WasFit: cada etiqueta marcada ou desmarcada chega aqui na hora. A dona do contato é a consultora
      do nome no fim da etiqueta da coluna dele ("Novo lead - Ana" → Ana); se a etiqueta não tem nome de pessoa, quem mexeu nele por último. "Ação" = mudança de etiqueta — conversar sem mover o contato no kanban conta como sem ação.
      ${r.eventos_7d === 1 ? '1 movimento' : `${r.eventos_7d} movimentos`} nos últimos 7 dias.</p></div>
    ${!r.contatos ? `<div class="cartao">${vazio('Ainda não chegou nenhum contato com etiqueta do kanban. Confira se as etiquetas da WasFit têm o webhook desta plataforma, com "Disparar ao marcar" e "ao desmarcar" ligados.')}</div>` : `
    <div class="numeros" style="margin:0 0 14px">
      <div class="numero vermelho"><small>🔴 Críticos</small><b>${n.critico || 0}</b><span>passaram do limite crítico</span></div>
      <div class="numero" style="border-top-color:#F39C12"><small>🟠 Atrasados</small><b>${n.urgente || 0}</b><span>passaram do limite de atraso</span></div>
      <div class="numero verde"><small>🟢 Normais</small><b>${n.normal || 0}</b><span>dentro do padrão</span></div>
      <div class="numero azul"><small>Contatos no kanban</small><b>${r.contatos}</b><span>${n.fora ? `${n.fora} em colunas não monitoradas` : 'com etiqueta de coluna'}</span></div>
    </div>
    ${fila(r.espera)}
    <div class="cartao"><h2>Por consultora</h2>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Dona</th><th>Contatos</th><th>🔴 Críticos</th><th>🟠 Atrasados</th><th>🟢 Normais</th>${pe.etapas.map((e) => `<th>${esc(e)}</th>`).join('')}</tr></thead><tbody>
      ${r.pessoas.map((p) => `<tr><td class="nome">${esc(/^sem dona/i.test(p.dona || '') ? `${p.dona} — agora no kanban` : p.dona)}</td><td>${p.contatos}</td>
        <td>${p.critico ? `<span class="selo vermelho">${p.critico}</span>` : '0'}</td><td>${p.urgente ? `<span class="selo laranja">${p.urgente}</span>` : '0'}</td><td>${p.normal}</td>
        ${(() => { const o = pe.pessoa(p); return pe.etapas.map((e) => `<td>${o[e] || '—'}</td>`).join(''); })()}</tr>`).join('')}
      </tbody></table></div></div>
    <div class="cartao"><h2>Para cobrar — críticos e atrasados</h2>
      ${r.alertas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Nível</th><th>Contato</th><th>Coluna</th><th>Sem ação há</th><th>Na coluna há</th><th>Dona</th></tr></thead><tbody>
        ${r.alertas.map((x) => `<tr><td>${selo(x.nivel)}</td><td class="nome">${esc(x.contato || '—')}<span class="sub">${esc(x.numero || '')}</span></td><td>${esc(x.coluna)}</td>
          <td><b>${tempo(x.horas_sem_acao)}</b></td><td>${tempo(x.horas_na_coluna)}</td><td>${esc(x.dona)}</td></tr>`).join('')}
      </tbody></table></div>` : vazio('Nada crítico nem atrasado agora. 👏')}</div>`}
    ${resumoRegras(r)}`;
  el.querySelectorAll('[data-espera-lista]').forEach((b) => b.addEventListener('click', () => listaEspera(r.espera, b.dataset.campo, b.dataset.valor, b.dataset.rotulo)));
}

// "Quem é quem" e os webhooks são configuração: moraram aqui até 26/11 e foram para Configurações → Comercial e kanban
// (revisão de design: endereços secretos não ficam numa aba de análise). Montados e ligados por lá com esta função.
export function configWasfit(r, ganchos, etiquetas = null) {
  return `${quadroEtiquetas(etiquetas)}${quadroUsuarios(r)}${quadroWebhooks(ganchos)}`;
}
export function ligarConfigWasfit(el, ganchos, recarregar) {
  // (495) o nome do fim da etiqueta → a pessoa ("__nao__" = não é uma pessoa)
  el.querySelectorAll('[data-etiqueta]').forEach((s) => s.addEventListener('change', async () => {
    if (!s.value) return;
    try { await dados.kanbanEtiquetaLigar(s.dataset.etiqueta, s.value === '__nao__' ? null : s.value); toast('Ligação salva.'); recarregar(); } catch (e) { erro(e); }
  }));
  el.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(ganchos[+b.dataset.copiar].url); toast('Endereço copiado.'); } catch (e) { erro(e); }
  }));
  el.querySelectorAll('[data-usuario]').forEach((s) => s.addEventListener('change', async () => {
    try { await dados.kanbanLigarUsuario(+s.dataset.usuario, s.value || null); toast('Ligação salva.'); recarregar(); } catch (e) { erro(e); }
  }));
}

// Fila "Em espera": a IA marca a etiqueta quando o contato precisa de uma pessoa. Quem espera agora e quanto cada consultora
// demora para assumir (1ª ação dela no contato depois que entrou na fila), nos últimos 30 dias.
function fila(e) {
  if (!e) return '';
  const tag = esc(e.tag || 'Em espera');
  if (!e.aguardando && !e.atendidos) return `<div class="cartao"><h2>⏳ Fila "${tag}"</h2>${vazio(`Ainda não chegou nenhum contato com a etiqueta "${tag}". Quando a IA marcar, aparece aqui quanto tempo cada um esperou e quem assumiu.`)}</div>`;
  return `<div class="cartao"><h2>⏳ Fila "${tag}" — a IA passou, quem assumiu e em quanto tempo</h2>
    <div class="numeros" style="margin:10px 0">
      <div class="numero ${e.aguardando ? 'vermelho' : 'verde'}"><small>Esperando agora</small><b>${e.aguardando}</b><span>${e.aguardando ? `o mais antigo há ${minTxt(e.mais_antigo_min)}` : 'ninguém na fila'}</span></div>
      <div class="numero azul"><small>Assumidos (30 dias)</small><b>${e.atendidos}</b><span>${e.pela_ia} colocados na fila pela IA</span></div>
      ${(() => { const h = medianaNoHorario(e.atendidos_lista); return h.n
        ? `<div class="numero escuro"><small>Tempo típico até assumir (no horário de quem assumiu)</small><b>${minTxt(h.mediana)}</b><span>relógio corrido: ${minTxt(e.mediana_min)} · média ${minTxt(e.media_min)}</span></div>`
        : `<div class="numero escuro"><small>Tempo típico até assumir (relógio corrido)</small><b>${minTxt(e.mediana_min)}</b><span>mediana · média ${minTxt(e.media_min)} · conta a noite também</span></div>`; })()}
      <div class="numero"><small>Assumidos em até 15 min</small><b>${pctDe(e.ate_15, e.atendidos)}</b><span>em até 1 h: ${pctDe(e.ate_60, e.atendidos)}</span></div>
    </div>
    ${e.atendidos ? `<div class="linha-acoes" style="margin:0 0 12px"><button class="btn sec peq" data-espera-lista data-campo="" data-valor="" data-rotulo="Todos">📋 Ver lista dos ${e.atendidos} atendimentos (de onde vêm as médias)</button></div>` : ''}
    ${e.por_unidade?.length ? `<div class="tabela-wrap" style="margin-bottom:12px"><table class="tabela"><thead><tr><th>Unidade</th><th>Esperando agora</th><th>Mais antigo</th><th>Assumidos (30 dias)</th><th>Tempo típico</th><th>Média</th><th>Até 1 h</th><th></th></tr></thead><tbody>
      ${e.por_unidade.map((u) => `<tr><td class="nome">${esc(u.nome)}</td><td>${u.aguardando ? `<b style="color:var(--texto-perigo)">${u.aguardando}</b>` : '0'}</td><td>${minTxt(u.mais_antigo_min)}</td>
        <td>${u.atendidos}</td><td><b>${minTxt(u.mediana_min)}</b></td><td>${minTxt(u.media_min)}</td><td>${pctDe(u.ate_60, u.atendidos)}</td>
        <td>${u.atendidos ? `<button class="btn sec peq" data-espera-lista data-campo="unidade" data-valor="${esc(u.unidade)}" data-rotulo="${esc(u.nome)}">Ver lista</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${e.por_pessoa?.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Quem assumiu</th><th>Assumidos</th><th>Tempo típico</th><th>Média</th><th>Até 15 min</th><th>Até 1 h</th><th>Maior espera</th><th>No horário dela</th><th>No horário: até 1 h</th><th></th></tr></thead><tbody>
      ${e.por_pessoa.map((p) => `<tr><td class="nome">${esc(p.nome || '—')}</td><td>${p.assumidos}</td><td><b>${minTxt(p.mediana_min)}</b></td><td>${minTxt(p.media_min)}</td>
        <td>${pctDe(p.ate_15, p.assumidos)}</td><td>${pctDe(p.ate_60, p.assumidos)}</td><td>${minTxt(p.maior_min)}</td>
        ${noHorario(p)}
        <td><button class="btn sec peq" data-espera-lista data-campo="quem" data-valor="${esc(p.nome || '')}" data-rotulo="${esc(p.nome || '—')}">Ver lista</button></td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${e.lista?.length ? `<h3 style="margin:16px 0 8px">Esperando agora</h3><div class="tabela-wrap"><table class="tabela"><thead><tr><th>Contato</th><th>Unidade</th><th>Esperando há</th><th>Quem colocou</th></tr></thead><tbody>
      ${e.lista.map((x) => `<tr><td class="nome">${esc(x.contato || '—')}<span class="sub">${esc(x.numero || '')}</span></td><td>${esc(nomeUn(x.unidade))}</td>
        <td><b style="color:${x.minutos > 60 ? 'var(--texto-perigo)' : 'inherit'}">${minTxt(x.minutos)}</b></td><td>${esc(x.colocou)}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    <p class="dica">Tempo até assumir = da hora em que o contato entrou em "${tag}" até a 1ª ação de uma pessoa nele (mudar etiqueta). "Tempo típico" é a mediana: metade dos contatos foi assumida mais rápido que isso. O número grande do topo conta só o horário de quem assumiu (a mesma conta do Painel, que olha a última semana fechada); o "relógio corrido" e as tabelas por unidade contam também a noite.
      <b>No horário dela</b> = o mesmo tempo contando só as horas em que quem assumiu estava trabalhando, pelo horário dela em Configurações → Horários e ponto
      (ex.: chegou às 20h, ela entra às 7h e assumiu às 7h20 = 20 min). Cada dia conta no máximo o turno menos o intervalo; feriados não contam.
      Quem bate ponto: nos dias com batida conta o tempo entre as batidas dela (fora o intervalo batido); contato assumido num dia de trabalho sem batida fica "sem ponto" e sai dessa conta.</p></div>`;
}

// (11/12/2026) tempo típico e "até 1 h" contando só o horário de quem assumiu; sem ligação na Central não há horário
function noHorario(p) {
  // (414) assumiu num dia de trabalho sem bater ponto: fora da conta, aparece à parte (o dia está no "Para resolver" do Ponto)
  const sp = Number(p.horario_sem_ponto) || 0;
  const semPonto = sp ? `<span class="sub">${sp} sem ponto — fora da conta</span>` : '';
  if (!p.horario_assumidos) return `<td colspan="2" class="dica">${sp ? `todos sem ponto (${sp}): veja Equipe → Ponto` : 'sem ligação na Central'}</td>`;
  const padrao = p.horario_padrao ? '<span class="sub">horário padrão — confira</span>' : '';
  return `<td><b>${minTxt(p.horario_mediana_min)}</b>${padrao}${semPonto}</td><td>${pctDe(p.horario_ate_60, p.horario_assumidos)}</td>`;
}

// Auditoria: cada atendimento da fila que entrou na conta (últimos 30 dias), filtrado por unidade ou por quem assumiu,
// com a média e o tempo típico recalculados em cima da própria lista; dá para baixar em CSV (abre no Excel).
// nome da unidade pela tabela unidades (01/12/2026, estrutura geral: era um mapa fixo das 3 unidades da Positiva)
let nomeUn = (id) => id || '—';
function listaEspera(e, campo, valor, rotulo) {
  const todos = e?.atendidos_lista || [];
  const lista = campo ? todos.filter((x) => String(x[campo] ?? '') === valor) : todos;
  const mins = lista.map((x) => Number(x.minutos)).sort((a, b) => a - b);
  const media = mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : null;
  const mediana = mins.length ? (mins.length % 2 ? mins[(mins.length - 1) / 2] : (mins[mins.length / 2 - 1] + mins[mins.length / 2]) / 2) : null;
  const medianaH = medianaNoHorario(lista).mediana;
  const corpo = `<p class="dica" style="margin-bottom:8px">${lista.length} atendimento(s) nos últimos 30 dias · tempo típico <b>${minTxt(mediana)}</b> · média <b>${minTxt(media)}</b>${medianaH == null ? '' : ` · no horário de quem assumiu: típico <b>${minTxt(medianaH)}</b>`}.
      Conta do momento em que a IA pôs o contato na fila até a 1ª ação de uma pessoa nele.</p>
    <div class="tabela-wrap" style="max-height:60vh;overflow:auto"><table class="tabela"><thead><tr><th>Contato</th><th>Unidade</th><th>Entrou na fila</th><th>Assumiu</th><th>Quem</th><th>Tempo</th><th>No horário dela</th></tr></thead><tbody>
    ${lista.map((x) => `<tr><td class="nome">${esc(x.contato || '—')}<span class="sub">${esc(x.numero || '')}</span></td><td>${esc(nomeUn(x.unidade))}</td>
      <td>${esc(dataHora(x.entrou_em))}</td><td>${esc(dataHora(x.assumiu_em))}</td><td>${esc(x.quem || '—')}</td>
      <td><b style="color:${x.minutos > 60 ? 'var(--texto-perigo)' : 'inherit'}">${minTxt(x.minutos)}</b></td>
      <td>${x.min_horario == null ? (x.sem_ponto ? 'sem ponto' : '—') : minTxt(x.min_horario)}</td></tr>`).join('') || '<tr><td colspan="7" class="dica">Nenhum atendimento.</td></tr>'}
    </tbody></table></div>`;
  modal(`Fila "${e?.tag || 'Em espera'}" — ${rotulo}`, corpo, { acoes: [{ rotulo: 'Baixar planilha (CSV)', classe: 'sec', valor: 'csv' }, { rotulo: 'Fechar', valor: 'fechar' }] })
    .then((v) => {
      if (v !== 'csv') return;
      const cel = (t) => `"${semFormula(t).replace(/"/g, '""')}"`;   // nome do contato vem do WhatsApp: não pode virar fórmula
      const linhas = [['Contato', 'Número', 'Unidade', 'Entrou na fila', 'Assumiu', 'Quem assumiu', 'Minutos', 'Minutos no horário dela'].map(cel).join(';'),
        ...lista.map((x) => [x.contato, x.numero, nomeUn(x.unidade), dataHora(x.entrou_em), dataHora(x.assumiu_em), x.quem, String(x.minutos).replace('.', ','),
          x.min_horario == null ? (x.sem_ponto ? 'sem ponto' : '') : String(x.min_horario).replace('.', ',')].map(cel).join(';'))];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + linhas.join('\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = `fila-espera-${String(rotulo).toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
}

// Regras do monitoramento: só o resumo aqui; o gestor muda em Configurações → Kanban
function resumoRegras(r) {
  const padrao = r.regras.find((x) => x.coluna === '*');
  const outras = r.regras.filter((x) => x.coluna !== '*');
  return `<div class="cartao"><h2>Regras do monitoramento</h2>
    <p><b>${esc(regraTexto(padrao))}</b>${outras.length ? `<span class="dica"> · ${outras.length === 1 ? '1 etapa' : `${outras.length} etapas`} com regra própria (ex.: Perdido, Novo aluno e Disparo sem monitorar)</span>` : ''}</p>
    <p class="dica">Ação = mudança de etiqueta na WasFit. <a href="#/configuracoes/kanban">Mudar os dias em Configurações → Comercial e kanban →</a></p></div>`;
}

// Quem é quem: usuário da WasFit → pessoa da Central (para a consultora ver os contatos dela)
// (495, 17/12/2026) a dona do cadastro da IA é a consultora do nome no fim da etiqueta (quem distribui não vira dona). A Central liga
// sozinha pelo nome ou pelo usuário da WasFit; nome de código (ex.: "Sol") pelos movimentos ou aqui. Sem pessoa primeiro.
function quadroEtiquetas(r) {
  if (!r?.etiquetas?.length) return '';
  const opcoes = (e) => {
    const lista = [...(r.equipe || [])];
    if (e.profile_id && !lista.some((p) => p.id === e.profile_id)) lista.push({ id: e.profile_id, nome: `${e.pessoa || '—'} (inativa)` });
    return `${e.como === 'sem' ? '<option value="" selected disabled>— escolha a pessoa —</option>' : ''}
      ${lista.map((p) => `<option value="${esc(p.id)}" ${p.id === e.profile_id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}
      <option value="__nao__" ${e.como === 'ninguem' ? 'selected' : ''}>Não é uma pessoa</option>`;
  };
  return `<div class="cartao"><h2>Nome nas etiquetas → consultora</h2>
    <p class="dica">Desde 17/12/2026 a dona do cadastro da IA é a consultora do nome no fim da etiqueta ("Novo lead - Ana" → Ana), e não quem
      marcou: quem distribui os contatos não vira dona. A Central liga sozinha pelo nome ou pelo usuário da WasFit; nome de código
      (ex.: "Sol") liga pelos movimentos ou aqui. ${esc(REGRA_SEM_PESSOA)}${r.pode_mudar ? '' : ' Só o gestor geral muda.'}</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Nome no fim da etiqueta</th><th>Movimentos (90 dias)</th><th>Pessoa</th><th>Como foi ligado</th></tr></thead><tbody>
    ${r.etiquetas.map((e) => `<tr><td class="nome">${esc(e.nome)}</td><td>${e.movimentos ?? 0}</td>
      <td><select class="ctrl" data-etiqueta="${esc(e.nome)}" ${r.pode_mudar ? '' : 'disabled'}>${opcoes(e)}</select></td>
      <td>${e.como === 'sem' ? `<b style="color:var(--texto-perigo)">${esc(comoLigado(e))}</b>` : esc(comoLigado(e))}</td></tr>`).join('')}
    </tbody></table></div></div>`;
}

function quadroUsuarios(r) {
  if (!r.usuarios?.length) return '';
  return `<div class="cartao"><h2>Quem é quem na WasFit</h2>
    <p class="dica">Cada usuário da WasFit precisa estar ligado à pessoa da Central para ela ver os próprios contatos. A ligação é feita sozinha pelo primeiro nome; corrija aqui se precisar.</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Usuário na WasFit</th><th>Pessoa na Central</th></tr></thead><tbody>
    ${r.usuarios.map((u) => `<tr><td class="nome">${esc(u.nome)}</td><td><select class="ctrl" data-usuario="${u.usuario_id}">
      <option value="">— ninguém —</option>${r.equipe.map((p) => `<option value="${p.id}" ${p.id === u.profile_id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}
      </select></td></tr>`).join('')}
    </tbody></table></div></div>`;
}

// Endereços do webhook (só o super admin): um por unidade — cada etiqueta do kanban daquela unidade na WasFit usa o da unidade
function quadroWebhooks(lista) {
  if (!lista?.length) return '';
  return `<div class="cartao"><h2>Webhook de cada unidade</h2>
    <p class="dica">Na WasFit, em cada etiqueta do kanban: cole o endereço da unidade, ligue "Disparar ao marcar" e "ao desmarcar". Não precisa de um por consultora:
      cada aviso já diz quem mexeu. Unidades unidas em Configurações → Unidades e grupos contam como uma equipe só (a consultora de uma pode
      assumir cliente da outra); cada unidade continua com o seu endereço. Unidade nova ganha o dela sozinha. Não compartilhe estes endereços.</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Endereço</th><th></th></tr></thead><tbody>
    ${lista.map((w, i) => `<tr><td class="nome">${esc(w.unidade)}${w.equipe ? `<span class="sub">equipe ${esc(w.equipe)}</span>` : ''}</td><td><code style="font-size:12px;word-break:break-all">${esc(w.url)}</code></td>
      <td><button class="btn peq sec" data-copiar="${i}">Copiar</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
}

// Consultora: os contatos dela no kanban, crítico e atrasado primeiro
async function consultora(el) {
  const r = await dados.meuKanban();
  if (!r.ligada) { el.innerHTML = `<div class="cartao">${vazio('Seu usuário da WasFit ainda não está ligado ao seu nome aqui. Peça ao gestor para ligar em "Configurações" → "Comercial e kanban" → "Quem é quem".')}</div>`; return; }
  const n = r.niveis || {};
  const padrao = (r.regras || []).find((x) => x.coluna === '*');
  el.innerHTML = `
    <div class="numeros" style="margin:0 0 14px">
      <div class="numero vermelho"><small>🔴 Críticos</small><b>${n.critico || 0}</b><span>resolva primeiro</span></div>
      <div class="numero" style="border-top-color:#F39C12"><small>🟠 Atrasados</small><b>${n.urgente || 0}</b><span>antes de virar crítico</span></div>
      <div class="numero verde"><small>🟢 Normais</small><b>${n.normal || 0}</b><span>em dia</span></div>
    </div>
    <div class="cartao"><h2>Seus contatos no kanban</h2>
      <p class="dica">Tempo sem nenhuma ação (mudança de etiqueta na WasFit). ${padrao ? `Regra: ${regraTexto(padrao)}.` : ''} Mova o contato no kanban sempre que avançar com ele.</p>
      ${r.lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Nível</th><th>Contato</th><th>Coluna</th><th>Sem ação há</th></tr></thead><tbody>
        ${r.lista.map((x) => `<tr><td>${selo(x.nivel)}</td><td class="nome">${esc(x.contato || '—')}<span class="sub">${esc(x.numero || '')}</span></td><td>${esc(x.coluna)}</td><td><b>${tempo(x.horas_sem_acao)}</b></td></tr>`).join('')}
      </tbody></table></div>` : vazio('Nenhum contato seu no kanban agora.')}</div>`;
}
