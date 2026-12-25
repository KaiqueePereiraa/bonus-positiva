// Meu painel — a Central do professor (07/12/2026, Kaique: "criar a secao de bonus dos professores"; desenho
// docs/specs/2026-12-03-bonus-professores-design.md, seções 5 e 7). O gestor vê a mesma tela pelo "Ver como professor" (só olhar).
// Ordem do CLAUDE.md: o valor do mês e o que fazer agora vêm antes; a lista e os números são a prova.
//  • topo: o bônus do mês (até agora ou fechado), quanto vale a próxima compra no dia e a % do mês (régua ligada: a barra);
//  • o que fazer agora (no máximo 5): vem do banco (professor_o_que_fazer, 470), a mesma lista do aviso das 7h no WhatsApp —
//    feedback esperando a explicação, alunos para chamar, contestação decidida, conferência aberta, régua, quem não fechou;
//  • minhas experimentais: data, hora, atividade, 1º nome (da EVO na hora, não guardado) e a situação; do dia 1º ao 10 do mês seguinte,
//    "Esta não foi minha" e "Faltou uma experimental minha" (o banco recusa fora da janela e no "ver como" nada é enviado);
//  • você × equipe (sem nome de colega), marcos e meses anteriores.
//  • (314) "Alunos para chamar" — lista de 15 dias, quando a academia liga o "Contato pelo professor" (começa desligado): o aluno
//    dele que parou de vir, com o botão do WhatsApp (mensagem do 1º contato pronta; tocar = contato feito) e "Seus contatos: N feitos ·
//    M voltaram". No "ver como professor" o botão não abre nada.
// Textos: professor-regras.js (testado). Dados: meu_painel_professor (312), minha_lista_professor (314) e a função
// professores-bonus-nomes (nomes da EVO).
import * as dados from '../dados.js?v=20261225150513';
import { esc, toast, erro, modal, ehCelular } from '../ui.js?v=20261225150513';
import { contarGrupos, grupoSituacao, GRUPOS_SITUACAO, topoPainel, vsEquipe, marcos, janelaTexto, situacaoTexto, brl, mesNome, bonusValeNoMes, agendaNota,
  situacaoContato, diasPrimeiroContato } from '../professor-regras.js?v=20261225150513';
import { normalizarTelefone, montarMensagem, linkWhatsApp } from '../regras.js?v=20261225150513';
import { mensagemDoContato } from '../cadencia.js?v=20261225150513';
import { numLista, abrirLista, mostrarLista, nomeArquivo } from './_pessoas.js?v=20261225150513';
import { montarPedidosExplicacao } from './_explicar.js?v=20261225150513';   // 09/12/2026: pedidos de explicação do coordenador

let escolhido = null;
const dm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
const hh = (h) => (h ? String(h).slice(0, 5).replace(':', 'h') : '');
// só o primeiro nome do aluno, também no "ver como professor" (o gestor vê exatamente o que o professor vê; a função já corta para ele)
const primeiro = (n) => (/^\(/.test(String(n || '').trim()) ? String(n).trim() : String(n || '').trim().split(/\s+/)[0] || '—');
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
// dia 10 do mês seguinte (fim da conferência do mês)
const proximoDia10 = (mes) => { const d = new Date(`${String(mes).slice(0, 7)}-10T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); };
const chave = (u, p, d) => `${u}|${p ?? ''}|${String(d).slice(0, 10)}`;
const CAB = ['Código EVO', 'Nome', 'Unidade', 'Data', 'Hora', 'Atividade', 'Situação'];
const TITULOS = { experimentais: 'Suas experimentais', compras: 'Compras no mesmo dia', pagas: 'Compras pagas', pendentes: 'Pendentes', todas: 'Todas as suas experimentais' };

// 09/12/2026: os pedidos de explicação aparecem mesmo se o painel falhar (professor ainda sem vínculo com a agenda da EVO)
export async function render(el, ctx) {
  try { await renderPainel(el, ctx); } finally { montarPedidosExplicacao(el, ctx); }
}

async function renderPainel(el, ctx) {
  const [p, lc, fq] = await Promise.all([dados.meuPainelProfessor(escolhido), dados.minhaListaProfessor().catch(() => null),
    dados.professorOQueFazer().catch(() => null)]);
  escolhido = p.mes;
  const cfg = p.cfg || {};
  const ativo = !!p.ativo_no_mes;
  const eu = p.eu || {};
  const nomeUni = (id) => ctx.nomeUnidade(id).replace('Positiva ', '');
  const variasUnidades = new Set((p.linhas || []).map((l) => l.u)).size > 1 || (ctx.unidades || []).length > 1;
  const topo = topoPainel(eu, cfg, { ativo, fechado_em: p.fechado_em, mes: p.mes });
  const fazer = fq?.itens || [];   // 470: sem resposta do banco, o cartão não aparece
  const nota = agendaNota(p.agenda, [...new Set((p.linhas || []).map((l) => l.u))]);
  const eq = vsEquipe(eu, p.equipe);
  const mc = marcos(p.marcos, eu);
  const podeContestar = !!(p.janela?.aberta && p.janela.mes === p.mes && ativo);   // só o mês que fechou, do dia 1º ao 10, com o bônus valendo
  const contestadas = new Set((p.contestacoes || []).filter((c) => c.tipo === 'nao_foi_minha').map((c) => chave(c.unidade, c.id_prospect, c.data)));
  const lista = (n, nomeLista, texto) => numLista(n, { lista: nomeLista }, esc(texto));
  const plural = (n, um, varios) => `${n} ${Number(n) === 1 ? um : varios}`;
  const grupos = contarGrupos(p.linhas);   // 331: fechou no dia · fechou depois · não fechou (somam as experimentais)

  const regua = topo.regua ? `<div style="margin-top:12px">
      <div class="barra" role="progressbar" aria-valuenow="${topo.regua.pct}" aria-valuemin="0" aria-valuemax="100" style="position:relative">
        <div class="barra-fill" style="width:${Math.min(100, topo.regua.pct)}%;${topo.regua.passa ? '' : 'background:var(--warning)'}"></div>
        <span style="position:absolute;top:-3px;bottom:-3px;left:${topo.regua.alvo}%;width:2px;background:var(--dark)" title="Régua: ${topo.regua.alvo}%"></span></div>
      <p class="dica" style="margin-top:6px">${esc(topo.regua.texto)}</p></div>` : '';
  // celular primeiro: cada experimental é uma linha empilhada (nome e aula à esquerda; situação e botão à direita, descem no celular)
  const linhas = (p.linhas || []).map((l) => {
    const s = situacaoTexto(l.cat, l.parte, l.valor);
    const k = chave(l.u, l.p, l.d);
    const jaContestou = contestadas.has(k);
    return `<div data-grupo="${grupoSituacao(l.cat)}" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--line)">
      <div style="min-width:0"><b data-nome="${esc(k)}">…</b>
        <small style="display:block;color:var(--mid)">${esc(dm(l.d))} ${esc(hh(l.h))} · ${esc(l.a || 'aula')}${variasUnidades ? ` · ${esc(nomeUni(l.u))}` : ''}</small>
        ${l.era ? `<small style="display:block;color:var(--mid)">veio de ${esc(l.era)} (contestação aceita)</small>` : ''}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end"><span class="selo ${s.cor}">${esc(s.texto)}</span>
        ${podeContestar ? (jaContestou ? '<span class="dica">contestada</span>'
          : `<button class="btn sec" style="padding:6px 10px;font-size:12px" data-nao-foi="${esc(k)}">Esta não foi minha</button>`) : ''}</div>
    </div>`;
  }).join('');
  const contest = (p.contestacoes || []).map((c) => {
    const [cor, txt] = c.status === 'vale' ? ['verde', `Aceita${Number(c.valor) > 0 ? `: +${brl(c.valor)}` : ''}`]
      : c.status === 'nao_vale' ? ['vermelho', `Não aceita${c.motivo ? `: ${c.motivo}` : ''}`] : ['laranja', 'Esperando o coordenador'];
    return `<div class="linha-info"><span>${c.tipo === 'faltou' ? 'Faltou uma experimental' : 'Não foi minha'} · ${esc(dm(c.data))}${c.hora ? ` ${esc(hh(c.hora))}` : ''}${variasUnidades ? ` · ${esc(nomeUni(c.unidade))}` : ''}${c.texto ? `<small style="display:block;color:var(--mid);font-weight:500">${esc(c.texto)}</small>` : ''}</span>
      <b class="selo ${cor}" style="white-space:normal;text-align:right">${esc(txt)}</b></div>`;
  }).join('');
  const hist = (p.historico || []).filter((h) => h.mes !== p.mes).sort((a, b) => (a.mes < b.mes ? 1 : -1)).map((h) => `<div class="linha-info">
      <span>${(p.meses || []).includes(h.mes) ? `<button class="num-lista" data-mes="${esc(h.mes)}">${esc(cap(mesNome(h.mes)))}</button>` : esc(cap(mesNome(h.mes)))}</span>
      <b>${h.ativo ? `${esc(brl(h.total))} ${h.fechado_em ? `(fechado em ${esc(dm(String(h.fechado_em).slice(0, 10)))})` : '(prévia)'}` : 'sem bônus'}
        <small style="display:block;color:var(--mid);font-weight:500">${esc(plural(h.compras, 'compra', 'compras'))} no dia de ${esc(plural(h.experimentais, 'experimental', 'experimentais'))}${h.pendentes ? ` · pendente: ${h.pendentes}` : ''}</small></b></div>`).join('');

  el.innerHTML = `
    <div class="cartao">
      <div class="linha-acoes" style="justify-content:space-between;align-items:flex-end">
        <h2 style="margin:0">${esc(cap(mesNome(p.mes)))}${p.gestor ? ` · ${esc(p.professor)}` : ''}</h2>
        <label class="campo">Mês<select class="ctrl" id="mes">${(p.meses || [p.mes]).map((m) => `<option value="${esc(m)}" ${m === p.mes ? 'selected' : ''}>${esc(cap(mesNome(m)))} ${esc(String(m).slice(0, 4))}</option>`).join('')}</select></label>
      </div>
      <p style="font-size:22px;font-weight:900;margin-top:14px;line-height:1.25">${esc(topo.titulo)}</p>
      ${topo.linha2 ? `<p style="margin-top:6px">${esc(topo.linha2)}</p>` : ''}
      <p class="dica" style="margin-top:6px">${esc(topo.linha3)}</p>
      ${regua}
      ${eu.experimentais ? `<p class="dica" style="margin-top:10px">Ver quem: ${lista(eu.experimentais, 'experimentais', plural(eu.experimentais, 'experimental', 'experimentais'))}
        · ${eu.compras ? lista(eu.compras, 'compras', plural(eu.compras, 'compra no dia', 'compras no dia')) : '0 compra no dia'}
        ${eu.pendentes ? ` · ${lista(eu.pendentes, 'pendentes', plural(eu.pendentes, 'pendente', 'pendentes'))}` : ''}</p>` : ''}
    </div>
    ${fazer.length ? `<div class="cartao"><h2>O que fazer agora</h2>${fazer.map((f) => `<div class="faixa" style="display:block;margin-bottom:10px;${f.nivel === 'ok' ? 'background:#F4FAEC;border-color:#D5EDB8;color:var(--dark)' : f.nivel === 'acao' ? 'background:#F4F7FB;border-color:#D8E1EC;color:var(--navy)' : ''}">
        ${esc(f.texto)}${f.mes && f.mes !== p.mes ? ` <button class="btn sec" style="padding:4px 10px;font-size:12px;margin-left:6px" data-mes="${esc(f.mes)}">Abrir ${esc(mesNome(f.mes))}</button>` : ''}${f.feedback ? ' <button class="btn sec" style="padding:4px 10px;font-size:12px;margin-left:6px" data-fb-ir>Responder</button>' : ''}</div>`).join('')}</div>` : ''}
    ${cartaoContato(lc, nomeUni)}
    <div id="meu-ponto" style="display:contents"></div>
    <div class="cartao">
      <h2>Minhas experimentais de ${esc(mesNome(p.mes))}</h2>
      ${linhas ? `<div class="linha-acoes" style="margin-bottom:6px;flex-wrap:wrap">${Object.entries(GRUPOS_SITUACAO).map(([k, r]) =>
        `<button class="btn sec" style="padding:6px 10px;font-size:12px" data-grupo-filtro="${k}">${esc(r)}: <b>${grupos[k]}</b></button>`).join('')}
        <button class="btn sec" style="padding:6px 10px;font-size:12px" data-grupo-filtro="">Todas</button></div>
        <p class="dica" style="margin-bottom:6px">Fechou depois do dia = o aluno comprou, mas não no dia da aula: não paga. Toque num grupo para ver só esses alunos.</p>` : ''}
      ${linhas ? `<div>${linhas}</div>
        <p class="dica" id="aviso-nomes" style="margin-top:8px">Os nomes vêm da EVO agora (só o primeiro nome) e não ficam guardados.</p>${nota ? `<p class="dica" style="margin-top:4px">${esc(nota)}</p>` : ''}`
        : '<div class="vazio">Nenhuma experimental com você neste mês ainda.</div>'}
      ${ativo ? `<p class="dica" style="margin-top:10px">${esc(janelaTexto(p.janela?.aberta && !bonusValeNoMes(cfg, p.janela.mes) ? { aberta: false, mes: p.mes, ate: proximoDia10(p.mes) } : p.janela || {}))}</p>` : ''}
      ${podeContestar ? '<div class="linha-acoes" style="margin-top:10px"><button class="btn sec" id="faltou">Faltou uma experimental minha</button></div>' : ''}
    </div>
    ${contest ? `<div class="cartao"><h2>Suas contestações</h2>${contest}</div>` : ''}
    ${eq ? `<div class="cartao"><h2>Você × equipe</h2>
      <div class="linha-info"><span>Fechou no dia</span><b>${esc(eq.pct)}</b></div>
      <div class="linha-info"><span>Experimentais no mês</span><b>${esc(eq.exp)}</b></div>
      <p class="dica" style="margin-top:6px">A média é dos professores da academia com pelo menos 1 experimental no mês.</p></div>` : ''}
    ${mc.length ? `<div class="cartao"><h2>Seus marcos</h2>${mc.map((t) => `<div class="linha-info"><span>${esc(t)}</span></div>`).join('')}</div>` : ''}
    ${hist ? `<div class="cartao"><h2>Outros meses</h2>${hist}</div>` : ''}`;

  el.querySelector('#mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  // 14/12/2026 (Kaique: "professor, todo mundo entra no ponto"): o Meu ponto do professor, igual ao do Meu dia (só para quem tem código)
  import('./_meu-ponto.js?v=20261225150513').then((m) => m.montar(el.querySelector('#meu-ponto'))).catch((e) => console.error(e));
  el.querySelectorAll('[data-mes]').forEach((b) => b.addEventListener('click', () => { escolhido = b.dataset.mes; render(el, ctx); }));
  el.querySelectorAll('.num-lista[data-lista]').forEach((b) => b.addEventListener('click', () => {
    const nome = b.dataset.lista;
    abrirLista(`${TITULOS[nome] || 'Lista'} · ${mesNome(p.mes)}`, async () => {
      const r = await dados.professoresBonusNomes({ mes: p.mes, lista: nome });
      const ls = r.interessados || [];
      return { resumo: `${plural(ls.length, 'pessoa', 'pessoas')} nesta lista.`, aviso: r.aviso || '', cab: CAB,
        linhas: ls.map((x) => [String(x.id_prospect ?? '—'), primeiro(x.nome), nomeUni(x.unidade), dm(x.data), hh(x.hora), x.atividade || '—', situacaoTexto(x.situacao, x.parte, 0).texto]),
        arquivo: `${nomeArquivo(`${TITULOS[nome] || 'lista'} ${mesNome(p.mes)}`)}.csv` };
    }, 'Buscando os nomes na EVO…');
  }));
  // 470: o item do feedback leva ao cartão "Pedidos para você explicar" (no topo; no "ver como" ele não aparece)
  el.querySelectorAll('[data-fb-ir]').forEach((b) => b.addEventListener('click', () => {
    if (el.querySelector('.fb-pedidos')) el.querySelector('.fb-pedidos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else toast('Os pedidos aparecem para o professor no topo do painel dele.');
  }));
  el.querySelectorAll('[data-nao-foi]').forEach((b) => b.addEventListener('click', () => naoFoiMinha(p, b.dataset.naoFoi, ctx, el)));
  el.querySelector('#faltou')?.addEventListener('click', () => faltou(p, ctx, el));
  ligarContato(el, lc, nomeUni, () => render(el, ctx));
  // 331: mostra só um grupo das experimentais (as linhas e os nomes já estão na tela; não vai à EVO). N linhas para o número N.
  el.querySelectorAll('[data-grupo-filtro]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.grupoFiltro;
    el.querySelectorAll('[data-grupo]').forEach((r) => { r.style.display = !k || r.dataset.grupo === k ? '' : 'none'; });
    el.querySelectorAll('[data-grupo-filtro]').forEach((x) => { x.style.borderColor = k && x === b ? 'var(--dark)' : ''; });
  }));
  if (linhas) preencherNomes(el, p.mes);
}

// ── "Alunos para chamar" (lista de 15 dias, 314) ──
// aparece com a opção ligada ou quando ele ainda tem aluno/contato do mês (desligar no meio da semana não some com a lista)
function cartaoContato(lc, nomeUni) {
  if (!lc) return '';
  const alunos = lc.alunos || [], feitos = lc.feitos || [], voltaram = lc.voltaram || [];
  if (!lc.ligado && !alunos.length && !feitos.length) return '';
  const dias = diasPrimeiroContato(lc.cadencia);
  const variasUnidades = new Set(alunos.map((a) => a.unidade)).size > 1;
  const linhas = alunos.map((a) => {
    const s = situacaoContato(a);
    const tel = normalizarTelefone(a.celular);
    const botao = a.feito_em ? ''
      : tel ? `<button class="btn verde" style="padding:6px 12px;font-size:12px" data-wa="${esc(a.id)}">WhatsApp</button>`
        : `<span class="dica">sem celular na EVO</span> <button class="btn sec" style="padding:6px 10px;font-size:12px" data-feito="${esc(a.id)}">Já falei</button>`;
    return `<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--line)">
      <div style="min-width:0"><b>${esc(a.nome || '—')}</b>
        <small style="display:block;color:var(--mid)">${a.dias_sem_vir != null ? `${esc(a.dias_sem_vir)} dias sem vir` : `mais de ${dias} dias sem vir`}${variasUnidades ? ` · ${esc(nomeUni(a.unidade))}` : ''}</small></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end"><span class="selo ${s.cor}">${esc(s.texto)}</span>${botao}</div>
    </div>`;
  }).join('');
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  return `<div class="cartao">
    <h2>Alunos para chamar</h2>
    ${lc.gestor && !lc.tem_usuario ? '<p class="dica">Este professor ainda não tem usuário na Central: os alunos dele continuam com a recepção.</p>' : ''}
    ${alunos.length ? `<p class="dica">Alunos seus que não vêm há mais de ${dias} dias. Toque no WhatsApp: a mensagem já vai escrita e o contato fica marcado.</p>
      <div>${linhas}</div>`
      : `<div class="vazio">Nenhum aluno seu para chamar nesta semana.</div>`}
    <p class="dica" style="margin-top:10px">Seus contatos em ${esc(mesNome(lc.mes))}: ${numLista(feitos.length, { contato: 'feitos' }, esc(plural(feitos.length, 'feito', 'feitos')))}
      · ${numLista(voltaram.length, { contato: 'voltaram' }, esc(plural(voltaram.length, 'aluno voltou', 'alunos voltaram')))}
      <span style="display:block">Voltou = veio à academia até 7 dias depois da sua mensagem.</span></p>
  </div>`;
}

function ligarContato(el, lc, nomeUni, recarregar) {
  if (!lc) return;
  const marcar = async (b, id, abrir) => {
    if (dados.vendoComoProfessor()) { toast(dados.MSG_SO_OLHAR_PROF, 'erro'); return; }   // ver como professor: não abre nem marca
    const a = (lc.alunos || []).find((x) => x.id === id);
    if (!a) return;
    if (abrir) {
      const url = linkWhatsApp(normalizarTelefone(a.celular), montarMensagem(mensagemDoContato({ cadencia: lc.cadencia }, { dados: { contato: Number(a.contato) || 1 } }), { nome: a.nome }), { celular: ehCelular() });
      if (url) window.open(url, 'whatsapp');
    }
    b.disabled = true;
    try { await dados.professorMarcarContato(id); toast('Contato marcado.'); recarregar(); } catch (e) { b.disabled = false; erro(e); }
  };
  el.querySelectorAll('[data-wa]').forEach((b) => b.addEventListener('click', () => marcar(b, b.dataset.wa, true)));
  el.querySelectorAll('[data-feito]').forEach((b) => b.addEventListener('click', () => marcar(b, b.dataset.feito, false)));
  el.querySelectorAll('.num-lista[data-contato]').forEach((b) => b.addEventListener('click', () => {
    const qual = b.dataset.contato;
    const ls = qual === 'voltaram' ? lc.voltaram || [] : lc.feitos || [];
    const res = { voltou: 'Voltou', nao_voltou: 'Não voltou' };
    mostrarLista(`${qual === 'voltaram' ? 'Alunos que voltaram' : 'Seus contatos'} · ${mesNome(lc.mes)}`, {
      resumo: `${ls.length} ${ls.length === 1 ? 'aluno' : 'alunos'} nesta lista.`, daEvo: false, cab: ['Nome', 'Unidade', 'Mensagem', 'Resultado'],
      linhas: ls.map((x) => [x.nome || '—', nomeUni(x.unidade), dm(String(x.feito_em || '').slice(0, 10)), res[x.resultado] || (x.resultado ? '—' : 'ainda medindo (7 dias)')]),
      arquivo: `${nomeArquivo(`contatos ${mesNome(lc.mes)}`)}.csv` });
  }));
}

// os primeiros nomes chegam depois da tela (a EVO pode demorar); sem resposta, fica o traço e o aviso
async function preencherNomes(el, mes) {
  try {
    const r = await dados.professoresBonusNomes({ mes, lista: 'todas' });
    if (escolhido !== mes) return;
    const nomes = new Map((r.interessados || []).map((x) => [chave(x.unidade, x.id_prospect, x.data), primeiro(x.nome)]));
    el.querySelectorAll('[data-nome]').forEach((td) => { td.textContent = nomes.get(td.dataset.nome) || '—'; });
    if (r.aviso) el.querySelector('#aviso-nomes').textContent = r.aviso;
  } catch {
    el.querySelectorAll('[data-nome]').forEach((td) => { td.textContent = '—'; });
    const a = el.querySelector('#aviso-nomes');
    if (a) a.textContent = 'A EVO não respondeu agora: os nomes ficaram de fora. Os números e a situação de cada aula estão certos.';
  }
}

async function naoFoiMinha(p, k, ctx, el) {
  const l = (p.linhas || []).find((x) => chave(x.u, x.p, x.d) === k);
  if (!l) return;
  const nome = el.querySelector(`[data-nome="${CSS.escape(k)}"]`)?.textContent || '';
  const r = await modal('Esta experimental não foi minha', `<p>${esc(dm(l.d))} ${esc(hh(l.h))} · ${esc(l.a || 'aula')} · ${esc(nome)}</p>
      <label class="campo" style="margin-top:10px">O que aconteceu?<textarea class="ctrl" id="cont-texto" rows="3" style="width:100%" placeholder="Ex.: eu estava de folga; quem deu a aula foi outro professor"></textarea></label>
      <label class="campo" style="margin-top:10px">Quem deu a aula (se souber)<input class="ctrl" id="cont-prof" maxlength="80"></label>
      <p class="dica" style="margin-top:8px">Vai para o coordenador da unidade decidir. Você vê a resposta aqui.</p>`,
  { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Enviar', classe: 'verde', valor: 'ok' }], ler: true });
  if (r?.valor !== 'ok') return;
  const texto = String(r.campos['cont-texto'] || '').trim();
  if (texto.length < 5) { toast('Escreva o que aconteceu (uma frase curta).', 'erro'); return; }
  try {
    await dados.professoresBonusContestar({ tipo: 'nao_foi_minha', mes: p.mes, unidade: l.u, data: l.d, hora: l.h, idProspect: l.p, texto,
      professorCerto: r.campos['cont-prof'] });
    toast('Enviado ao coordenador.');
    render(el, ctx);
  } catch (e) { erro(e); }
}

async function faltou(p, ctx, el) {
  const fim = new Date(Date.UTC(+p.mes.slice(0, 4), +p.mes.slice(5, 7), 0)).toISOString().slice(0, 10);
  const unidades = ctx.unidades || [];
  const r = await modal('Faltou uma experimental minha', `<p class="dica">Uma experimental que você deu em ${esc(mesNome(p.mes))} e não está na lista.
      O coordenador confere na EVO e, se valer, ela entra na sua conta (e paga se a pessoa comprou no mesmo dia).</p>
      ${unidades.length > 1 ? `<label class="campo" style="margin-top:10px">Unidade<select class="ctrl" id="f-unidade">${unidades.map((u) => `<option value="${esc(u.id)}">${esc(u.nome)}</option>`).join('')}</select></label>` : ''}
      <div class="linha-acoes" style="margin-top:10px">
        <label class="campo">Dia<input class="ctrl" type="date" id="f-data" min="${esc(p.mes)}" max="${esc(fim)}"></label>
        <label class="campo">Hora<input class="ctrl" type="time" id="f-hora"></label></div>
      <label class="campo" style="margin-top:10px">Código EVO da pessoa (se souber)<input class="ctrl" id="f-codigo" inputmode="numeric" maxlength="12"></label>
      <label class="campo" style="margin-top:10px">O que aconteceu?<textarea class="ctrl" id="f-texto" rows="3" style="width:100%" placeholder="Ex.: a aula foi lançada na EVO depois e não apareceu aqui"></textarea></label>`,
  { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Enviar', classe: 'verde', valor: 'ok' }], ler: true });
  if (r?.valor !== 'ok') return;
  const data = r.campos['f-data'];
  const codigo = String(r.campos['f-codigo'] || '').replace(/\D/g, '');
  if (!data || data < p.mes || data > fim) { toast(`Escolha um dia de ${mesNome(p.mes)}.`, 'erro'); return; }
  try {
    await dados.professoresBonusContestar({ tipo: 'faltou', mes: p.mes, unidade: r.campos['f-unidade'] || unidades[0]?.id, data,
      hora: r.campos['f-hora'], idProspect: codigo || null, texto: r.campos['f-texto'] });
    toast('Enviado ao coordenador.');
    render(el, ctx);
  } catch (e) { erro(e); }
}
