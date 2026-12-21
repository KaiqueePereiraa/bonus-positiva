// Meu dia → Meu ponto (11/12/2026; plano docs/superpowers/plans/2026-12-11-ponto-e-tempo-no-horario.md): os pontos dela de hoje e do mês,
// com as horas trabalhadas. Só aparece para quem tem código de ponto (academia que não usa o ponto não vê nada). No "Ver como
// consultora" mostra o dela (dados.meuPonto usa a pessoa do "ver como"; o banco confere se o coordenador pode ver).
// 421 (11/12/2026): pedido de correção — os avisos dos últimos 7 dias ("ontem você não bateu a saída") já com o botão, "Pedir
// correção" de qualquer dia dos últimos 35, os pedidos dela com a situação (e o porquê da recusa) e "Cancelar". No "Ver como
// consultora" o coordenador só olha: os botões não aparecem (e o banco só aceita o pedido da própria pessoa).
// 422 (11/12/2026): "de acordo" — do dia 1 em diante, o mês passado com as horas e os dias, "Está certo" e "Pedir correção";
// depois de conferido, só a data (se o coordenador corrigir o mês depois, volta a pedir a conferência).
// 484 (16/12/2026): professor com a regra de prêmios ligada vê os prêmios do mês (atrasos, esquecimentos, faltas e o que ainda pode perder).
// 492 (16/12/2026): a falta que ainda pode ser justificada, com o prazo e "Justificar" (gera um link novo e abre a página do link; o do
// WhatsApp para de valer). No "Ver como consultora" o coordenador vê a lista, com o botão desativado.
import * as dados from '../dados.js?v=20261221144205';
import { esc, modal, confirmar, toast, erro } from '../ui.js?v=20261221144205';
import {
  horas, textoBatidas, resumoMes, linhasEspelho, textoMinhaSemana, textoMeuBanco, linhasDiasBanco,
  TIPOS, O_QUE_PEDIDO, MOTIVOS_PEDIDO, textoAviso, linhaPedido, validarPedido, diaMinPedido, opcoesBatidas, hojeSP, textoMesAnterior,
} from '../ponto-gestor-regras.js?v=20261221144205';
import { textoVolta } from '../ponto-regras.js?v=20261221144205';
import { textoMeusPremios, linhasOcorrencias } from '../ponto-premios-regras.js?v=20261221144205';
import { textoPrazo as prazoJust } from '../justificar-regras.js?v=20261221144205';

export async function montar(box) {
  if (!box) return;
  let r, pr, js;
  try {
    [r, pr, js] = await Promise.all([dados.meuPonto(), dados.meuPontoPremios().catch((e) => { console.error(e); return null; }),
      dados.meuPontoJustificativas().catch((e) => { console.error(e); return []; })]);
  } catch (e) { console.error(e); return; }
  if (!r?.tem_codigo) { box.innerHTML = ''; return; }
  const soOlhar = !!dados.vendoComo();
  const hoje = hojeSP();
  const h = r.hoje || {};
  const mes = r.mes || {};
  const t = mes.totais || {};
  const linhas = linhasEspelho(mes).reverse();   // o dia mais recente primeiro
  const pendencia = (t.sem_ponto || 0) + (t.incompletos || 0);
  const banco = r.banco ? linhasDiasBanco(r.banco).slice(0, 40) : [];   // banco de horas (419): até ontem; o celular da recepção não mostra
  const avisos = (r.avisos || []).map((a) => textoAviso(a, hoje));
  const pedidos = r.pedidos || [];
  const esperando = pedidos.filter((p) => p.situacao === 'aberto').length;
  const minimo = diaMinPedido(hoje);
  const pedir = (pre, rotulo = 'Pedir correção', classe = 'btn sec peq') =>
    (soOlhar ? '' : `<button class="${classe}" data-pedir="${esc(JSON.stringify(pre))}">${esc(rotulo)}</button>`);
  // os dias de um mês (o atual e, para conferir, o passado), do mais recente; "Pedir" nos dias que ainda dá para corrigir
  const tabelaDias = (ls, titulo) => (ls.length ? `<details style="margin-top:8px"><summary class="dica" style="cursor:pointer">${esc(titulo)}</summary>
      <div class="tabela-wrap" style="margin-top:8px"><table class="tabela"><thead><tr><th>Dia</th><th>Entrada</th><th>Intervalo</th><th>Volta</th><th>Saída</th><th>Trabalhado</th><th>Situação</th>${soOlhar ? '' : '<th></th>'}</tr></thead><tbody>
      ${ls.map((l) => `<tr><td>${esc(l.data)} <span class="dica">${esc(l.semana)}</span></td><td>${esc(l.entrada)}</td><td>${esc(l.saida_intervalo)}</td>
        <td>${esc(l.volta_intervalo)}</td><td>${esc(l.saida)}</td><td>${esc(l.trabalhado)}</td><td>${esc(l.situacao)}</td>${soOlhar ? ''
          : `<td>${l.dia >= minimo && l.dia <= hoje ? pedir({ dia: l.dia }, 'Pedir') : ''}</td>`}</tr>`).join('')}
      </tbody></table></div><p class="dica" style="margin-top:6px">* corrigido pelo gestor.</p></details>` : '');
  const ma = textoMesAnterior(r.mes_anterior);
  const mesPassado = !ma ? '' : ma.conferido ? `<p class="dica" style="margin:0 0 8px">✅ ${esc(ma.texto)}</p>`
    : `<div style="margin:0 0 12px;padding:10px 12px;border:1px solid var(--borda, #e5e7eb);border-radius:10px">
      <p style="margin:0"><b>${esc(ma.titulo)}</b></p>
      <p class="dica" style="margin:4px 0 0">${esc(ma.texto)} Se estiver tudo certo, toque em "Está certo". Se algo estiver errado, peça a correção${ma.mes < minimo ? ' (vale para os últimos 35 dias; para um dia mais antigo, fale com o coordenador)' : ''}.</p>
      ${tabelaDias(linhasEspelho(r.mes_anterior).reverse(), `Ver os dias de ${ma.nome}`)}
      <div class="linha-acoes" style="margin-top:8px">${soOlhar ? '' : `<button class="btn peq" data-mesok="${esc(ma.mes)}" data-nome="${esc(ma.nome)}">Está certo</button>`}
        ${ma.mes.slice(0, 7) < hoje.slice(0, 7) ? pedir({ dia: ma.mes >= minimo ? ma.mes : minimo }) : ''}</div></div>`;
  // 492: faltas para justificar (e as já mandadas, com a situação)
  const justs = js || [];
  const faltas = !justs.length ? '' : `<div style="margin:0 0 12px;padding:10px 12px;border:1px solid var(--borda, #e5e7eb);border-radius:10px">
      <p style="margin:0"><b>${justs.some((j) => j.pode_justificar || j.situacao === 'aguardando') ? 'Falta para justificar' : 'Sua justificativa de falta'}</b></p>
      ${justs.map((j) => `<p style="margin:6px 0 0">${esc(j.dias_txt)}: ${esc(j.situacao_txt)}${j.situacao === 'aguardando' && j.prazo ? ` <span class="dica">(responda até ${esc(prazoJust(j.prazo))})</span>` : ''}
        ${soOlhar ? (j.situacao === 'aguardando' || j.situacao === 'pausada' ? '<button class="btn sec peq" disabled>Justificar</button> <span class="dica">Só a própria pessoa justifica.</span>' : '')
          : j.pode_justificar ? `<button class="btn peq" data-justificar="${esc(j.id)}">Justificar</button>` : ''}</p>`).join('')}
      ${soOlhar ? '' : '<p class="dica" style="margin:6px 0 0">"Justificar" abre a página para mandar o atestado ou dizer o que aconteceu (o link que chegou no WhatsApp para de valer).</p>'}</div>`;
  box.innerHTML = `<div class="cartao"><h2>🕒 Meu ponto</h2>
    ${faltas}
    ${mesPassado}
    ${avisos.map((a) => `<p style="margin:0 0 8px"><b>${esc(a.texto)}</b> ${pedir(a.pre)}</p>`).join('')}
    <p><b>Hoje:</b> ${h.batidas?.length ? `${esc(textoBatidas(h.batidas))} <span class="dica">· ${esc(horas(h.trabalhado_min))} trabalhadas</span>` : 'você ainda não bateu ponto hoje.'}</p>
    ${r.descanso?.volta_a_partir ? `<p style="margin-top:6px"><b>Descanso de 11 h:</b> você pode voltar ${esc(textoVolta(r.descanso.volta_a_partir))}.</p>` : ''}
    ${r.semana ? `<p class="dica" style="margin-top:6px">${esc(textoMinhaSemana(r.semana))}</p>` : ''}
    ${pr?.vale ? `<p style="margin-top:6px"><b>Prêmios —</b> ${esc(textoMeusPremios(pr))}</p>${(pr.ocorrencias || []).length ? `<details style="margin-top:4px">
      <summary class="dica" style="cursor:pointer">Ver os dias</summary><div class="tabela-wrap" style="margin-top:8px"><table class="tabela"><thead><tr><th>Dia</th><th>O que foi</th><th>Situação</th></tr></thead><tbody>
      ${linhasOcorrencias(pr.ocorrencias).map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}` : ''}
    ${r.banco ? `<p style="margin-top:6px">${esc(textoMeuBanco(r.banco))}</p>${banco.length ? `<details style="margin-top:4px"><summary class="dica" style="cursor:pointer">De onde veio</summary>
      <div class="tabela-wrap" style="margin-top:8px"><table class="tabela"><thead><tr><th>Dia</th><th>O que foi</th><th>Horas</th></tr></thead><tbody>
      ${banco.map((l) => `<tr><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td></tr>`).join('')}</tbody></table></div></details>` : ''}` : ''}
    <p class="dica" style="margin-top:6px">No mês: ${esc(resumoMes(t))}.${pendencia ? ' Se esqueceu de bater, peça a correção.' : ''} ${pedir({}, 'Pedir correção de um dia')}</p>
    ${pedidos.length ? `<details style="margin-top:8px"${esperando ? ' open' : ''}><summary class="dica" style="cursor:pointer">Seus pedidos de correção${esperando ? ` (${esperando} esperando resposta)` : ''}</summary>
      <div class="tabela-wrap" style="margin-top:8px"><table class="tabela"><thead><tr><th>Dia</th><th>Pedido</th><th>Situação</th>${soOlhar ? '' : '<th></th>'}</tr></thead><tbody>
      ${pedidos.map((p) => { const l = linhaPedido(p); return `<tr><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td>${soOlhar ? ''
        : `<td>${p.situacao === 'aberto' ? `<button class="btn sec peq" data-cancelar="${Number(p.id)}">Cancelar</button>` : ''}</td>`}</tr>`; }).join('')}
      </tbody></table></div></details>` : ''}
    ${tabelaDias(linhas, 'Ver os dias do mês')}
  </div>`;
  box.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pedir) { await pedirCorrecao(JSON.parse(b.dataset.pedir), () => montar(box)); return; }
    if (b.dataset.justificar) {
      const aba = window.open('', '_blank');   // aberta no toque (depois da espera o navegador bloquearia)
      try {
        const link = await dados.meuPontoJustificar(b.dataset.justificar);
        if (aba) { aba.opener = null; aba.location.href = link; } else location.href = link;
      } catch (err) { aba?.close(); erro(err); }
      return;
    }
    if (b.dataset.mesok) {
      const nome = b.dataset.nome || 'o mês';
      if (!(await confirmar(`O seu ponto de ${nome} está certo?`, `Você confirma que as batidas e as horas de ${nome} estão certas. Se o coordenador corrigir algo depois, o Meu ponto pede para você conferir de novo.`, 'Está certo'))) return;
      try { await dados.meuPontoMesOk(b.dataset.mesok); toast(`Pronto: você conferiu o ponto de ${nome}.`); montar(box); } catch (err) { erro(err); }
      return;
    }
    if (b.dataset.cancelar) {
      if (!(await confirmar('Cancelar o pedido?', 'O coordenador deixa de ver este pedido. Você pode pedir de novo depois.', 'Cancelar o pedido'))) return;
      try { await dados.meuPontoPedidoCancelar(Number(b.dataset.cancelar)); toast('Pedido cancelado.'); montar(box); } catch (err) { erro(err); }
    }
  };
}

// O pedido de correção (também usado pelo "de acordo" do mês). pre: { dia, o_que, tipo, hora, batida, motivo, texto }.
// Se faltar algo ou o banco recusar, a janela abre de novo com o que ela já escreveu.
export async function pedirCorrecao(pre = {}, aoTerminar = () => {}) {
  if (dados.vendoComo()) return false;   // "Ver como consultora": só olhar
  const hoje = hojeSP();
  const v = { dia: pre.dia || hoje, o_que: pre.o_que || 'faltou', tipo: pre.tipo || 'entrada', hora: pre.hora || '', batida: pre.batida || '',
    motivo: pre.motivo || 'esqueci', texto: pre.texto || '' };
  const opc = (lista, sel) => lista.map((o) => `<option value="${esc(o.valor)}"${o.valor === sel ? ' selected' : ''}>${esc(o.texto)}</option>`).join('');
  const tipos = Object.entries(TIPOS).map(([valor, texto]) => ({ valor, texto }));
  const aberto = modal('Pedir correção do ponto', `
    <p class="dica">O coordenador da sua unidade confere e responde aqui no Meu ponto. A batida original fica guardada.</p>
    <div class="linha-acoes" style="margin:10px 0">
      <label class="campo">Dia<input id="pc-dia" type="date" min="${esc(diaMinPedido(hoje))}" max="${esc(hoje)}" value="${esc(v.dia)}"></label>
      <label class="campo">O que está errado<select id="pc-oque">${opc(O_QUE_PEDIDO, v.o_que)}</select></label></div>
    <div class="linha-acoes" style="margin:10px 0">
      <label class="campo" data-pc="batida">Qual batida<select id="pc-batida"><option value="">Carregando…</option></select></label>
      <label class="campo" data-pc="tipo">Batida certa<select id="pc-tipo">${opc(tipos, v.tipo)}</select></label>
      <label class="campo" data-pc="hora">Hora certa<input id="pc-hora" type="time" value="${esc(v.hora)}"></label></div>
    <label class="campo">Motivo<select id="pc-motivo">${opc(MOTIVOS_PEDIDO, v.motivo)}</select></label>
    <label class="campo" style="margin-top:8px">Por quê (o coordenador lê)<textarea id="pc-texto" rows="3" maxlength="300"
      placeholder="Ex.: esqueci de bater a saída; saí às 16h depois de fechar o caixa">${esc(v.texto)}</textarea></label>`,
  { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Enviar pedido', valor: 'enviar' }] });
  const m = [...document.querySelectorAll('.modal-fundo')].pop();   // o modal entra na página na hora (antes do await)
  const q = (s) => m?.querySelector(s);
  let batidas = [];
  const mostrar = () => {
    const o = q('#pc-oque')?.value;
    q('[data-pc="batida"]').style.display = o === 'faltou' ? 'none' : '';
    q('[data-pc="tipo"]').style.display = o === 'a_mais' ? 'none' : '';
    q('[data-pc="hora"]').style.display = o === 'a_mais' ? 'none' : '';
  };
  const carregar = async () => {
    const sel = q('#pc-batida');
    if (!sel) return;
    sel.innerHTML = '<option value="">Carregando…</option>';
    try { batidas = opcoesBatidas(await dados.meuPontoDia(q('#pc-dia').value)); } catch (e) { batidas = []; console.error(e); }
    if (!sel.isConnected) return;
    sel.innerHTML = batidas.length
      ? `<option value="">Escolha</option>${batidas.map((b) => `<option value="${Number(b.id)}"${String(b.id) === String(v.batida) ? ' selected' : ''}>${esc(b.texto)}</option>`).join('')}`
      : '<option value="">Nenhuma batida neste dia</option>';
  };
  if (m) {
    q('#pc-oque').addEventListener('change', mostrar);
    q('#pc-dia').addEventListener('change', carregar);
    q('#pc-batida').addEventListener('change', () => {
      const b = batidas.find((x) => String(x.id) === q('#pc-batida').value);
      if (b && q('#pc-oque').value === 'hora') { q('#pc-tipo').value = b.tipo; if (!q('#pc-hora').value) q('#pc-hora').value = b.hora; }
    });
    mostrar();
    carregar();
  }
  const r = await aberto;
  if (r?.valor !== 'enviar') return false;
  const c = r.campos;
  const deNovo = { dia: c['pc-dia'], o_que: c['pc-oque'], tipo: c['pc-tipo'], hora: c['pc-hora'], batida: c['pc-batida'], motivo: c['pc-motivo'], texto: c['pc-texto'] };
  const falta = validarPedido(c, hoje);
  if (falta) { toast(falta, 'erro'); return pedirCorrecao(deNovo, aoTerminar); }
  const oQue = c['pc-oque'];
  try {
    await dados.meuPontoPedir({ dia: c['pc-dia'], oQue, registro: oQue === 'faltou' ? null : Number(c['pc-batida']), tipo: oQue === 'a_mais' ? null : c['pc-tipo'],
      hora: oQue === 'a_mais' ? null : c['pc-hora'], motivo: c['pc-motivo'], texto: String(c['pc-texto'] || '').trim() });
  } catch (e) { erro(e); return pedirCorrecao(deNovo, aoTerminar); }
  toast('Pedido enviado. O coordenador responde e você vê a resposta aqui.');
  aoTerminar();
  return true;
}
