// Retorno do mês — quanto a Central trouxe de volta: alunos que voltaram, cobranças recebidas, matrículas.
// Conta só o que aconteceu DEPOIS do contato da equipe (quem resolveu sozinho fica à parte, como comparação).
// (25/12/2026, 553) Todo número de pessoas abre a lista de quem está nele (retorno_pessoas): N linhas para o número N. R$, % e
// "listas montadas" não abrem (não são pessoas).
import * as dados from '../dados.js?v=20261227235759';
import { esc, toast, erro, nomeMesCap, NOMES_CONTROLE } from '../ui.js?v=20261227235759';
import { retornoTotais, parteRetorno, reais, resumoContatos } from '../painel-regras.js?v=20261227235759';
import { botaoRetorno, pedidoRetorno, textosRetorno, linhasRetorno, CAB_RETORNO, marcaLinhaRetorno, dicaForaRetorno } from '../retorno-pessoas.js?v=20261227235759';
import { numLista, abrirLista, nomeArquivo } from './_pessoas.js?v=20261227235759';
import { abasRelatorios } from './_comum.js?v=20261227235759';

let escolhido = null;

export async function render(el, ctx) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 36; k++) {   // 3 anos: dá para comparar o mesmo mês do ano passado (os dados escritos não são apagados)
    const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - k);
    meses.push({ ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1 });
  }
  escolhido ||= +hoje.slice(8, 10) <= 5 ? meses[1] : meses[0];   // começo do mês: mostra o mês que fechou
  // todas: as unidades da academia (o coordenador só recebe as dele em retorno_mes)
  const [r, todas] = await Promise.all([dados.retornoMes(escolhido.ano, escolhido.mes), dados.unidades().catch(() => null)]);
  const unidades = ctx.unidade ? r.unidades.filter((u) => u.id === ctx.unidade) : r.unidades;
  // (14/12/2026, auditoria de 12/12) o valor da plataforma é da academia inteira: com menos unidades na conta (filtro ou
  // coordenador), o "cada R$ 1" compara com a parte delas (valor ÷ unidades da academia × unidades mostradas)
  const parte = parteRetorno(unidades.length, r.unidades.length, todas?.length || 0);
  const t = retornoTotais({ ...r, unidades }, parte);
  const fechado = r.fim < hoje && r.fim.slice(0, 7) !== hoje.slice(0, 7);
  // o número vira botão (zero não abre): un = a unidade do número ('' = todas as que a pessoa vê); cons = a consultora da linha
  const nb = (n, numero, un = ctx.unidade || '', cons = '') => numLista(n || 0, botaoRetorno(numero, un, cons));
  const nc = (n, numero, u, c) => (c.id ? nb(n, numero, u.id, c.id) : n);   // sem o id (banco antes da 553): só o número

  el.innerHTML = `${abasRelatorios('retorno')}
    <div class="cartao nao-imprimir"><div class="linha-acoes">
      <label class="campo">Mês<select class="ctrl" id="mes">${meses.map((m) => `<option value="${m.ano}-${m.mes}" ${m.ano === escolhido.ano && m.mes === escolhido.mes ? 'selected' : ''}>${nomeMesCap(m.ano, m.mes)}</option>`).join('')}</select></label>
      <button class="btn sec" id="imprimir">Baixar PDF / imprimir</button></div></div>

    <div class="cartao retorno">
      <h2 style="font-size:20px">💰 Retorno de ${nomeMesCap(escolhido.ano, escolhido.mes)}${fechado ? '' : ' (até hoje)'} · ${esc(ctx.unidade ? ctx.nomeUnidade(ctx.unidade) : 'todas as unidades')}</h2>
      <div class="numeros" style="margin:14px 0">
        <div class="numero verde"><small>Trazido pela equipe com a Central</small><b>${reais(t.total)}</b><span>${t.mensalidade ? 'cobranças + alunos mantidos (estimativa)' : 'cobranças recebidas'}</span></div>
        <div class="numero azul"><small>Alunos que voltaram a treinar</small><b>${nb(t.voltou, 'voltou')}</b><span>depois do contato do risco</span></div>
        <div class="numero escuro"><small>Inadimplentes que pagaram</small><b>${nb(t.pagou, 'pagou')}</b><span>${reais(t.valor)} recebidos</span></div>
        <div class="numero"><small>Matrículas recuperadas</small><b>${nb(t.matriculou, 'matriculou')}</b><span>interessados, experimentais e ex-alunos</span></div>
        <div class="numero"><small>Renovações</small><b>${nb(t.renovou, 'renovou')}</b><span>depois do contato da renovação</span></div>
      </div>
      ${t.porReal ? `<p style="font-size:17px;margin:6px 0"><b>📈 Para cada R$ 1 pago na plataforma${parte < 1 ? ` (a parte ${unidades.length === 1 ? 'desta unidade' : 'destas unidades'})` : ''}, voltaram ${reais(t.porReal).replace('R$ ', 'R$ ')}.</b></p>` : ''}
      ${t.efeito ? `<p style="margin:6px 0">🔎 <b>Prova do efeito:</b> dos alunos em risco que receberam contato, <b>${t.efeito.com}%</b> voltaram; dos que ficaram sem contato, <b>${t.efeito.sem}%</b>.</p>` : ''}
      <p style="margin:6px 0">⏱️ ${t.listas} listas montadas sozinhas a partir da EVO e ${nb(t.contatos, 'contatos')} contatos feitos pela equipe. 🤖 ${nb(t.sozinhos, 'sozinhos')} pessoas resolveram sozinhas e saíram das listas antes do contato (não contam como resultado da equipe).</p>
      ${t.mensalidade ? `<p class="dica">Alunos mantidos, renovações e matrículas valem ${reais(t.mensalidade)} cada (mensalidade média informada), ou seja, uma mensalidade só: o valor é conservador.</p>` : ''}

      ${unidades.map((u) => {
        const x = u.resultados || {};
        return `<h3 style="margin:22px 0 8px">${esc(u.nome)}</h3>
          <p style="margin:0 0 8px">🏊 ${nb(x.voltou, 'voltou', u.id)} ${(x.voltou || 0) === 1 ? 'voltou' : 'voltaram'} · 💳 ${nb(x.pagou, 'pagou', u.id)} ${(x.pagou || 0) === 1 ? 'pagou' : 'pagaram'} (${reais(x.valor)}) · ✍️ ${nb(x.matriculou, 'matriculou', u.id)} ${(x.matriculou || 0) === 1 ? 'matrícula' : 'matrículas'} · ${nb(u.contatos, 'contatos', u.id)} ${u.contatos === 1 ? 'contato feito' : 'contatos feitos'}</p>
          ${u.consultoras.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Consultora</th><th>Contatos</th><th>Voltaram</th><th>Pagaram</th><th>R$ recebido</th><th>Matrículas</th></tr></thead><tbody>
            ${u.consultoras.map((c) => `<tr><td class="nome">${esc(c.nome)}${marcaLinhaRetorno(c) ? ` <small class="dica">(${esc(marcaLinhaRetorno(c))})</small>` : ''}</td><td>${nc(c.contatos, 'contatos', u, c)}</td><td>${nc(c.voltou, 'voltou', u, c)}</td><td>${nc(c.pagou, 'pagou', u, c)}</td><td>${reais(c.valor)}</td><td>${nc(c.matriculou, 'matriculou', u, c)}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="dica">Sem consultoras cadastradas.</p>'}`;
      }).join('')}
      ${dicaForaRetorno(unidades) ? `<p class="dica" style="margin-top:10px">${esc(dicaForaRetorno(unidades))}</p>` : ''}
    </div>

    ${ctx.ehSuper ? `<div class="cartao nao-imprimir"><h2>Valores para o cálculo</h2>
      <div class="filtros"><label class="campo">Mensalidade média do aluno (R$)<input class="ctrl" id="mensalidade" type="number" min="0" step="0.01" value="${t.mensalidade || ''}" placeholder="ex.: 289,90"></label>
        <label class="campo">Quanto vocês pagam pela plataforma por mês (R$)<input class="ctrl" id="plataforma" type="number" min="0" step="0.01" value="${t.plataforma || ''}" placeholder="ex.: 300"></label></div>
      <div class="linha-acoes" style="margin-top:10px"><button class="btn sec peq" id="salvar-valores">Salvar valores</button></div>
      <p class="dica" style="margin-top:6px">A mensalidade média transforma "alunos que voltaram" e "matrículas" em R$. O valor da plataforma mostra quanto voltou para cada R$ 1 investido.</p></div>` : ''}`;

  el.querySelector('#mes').onchange = (e) => { const [a, m] = e.target.value.split('-').map(Number); escolhido = { ano: a, mes: m }; render(el, ctx); };
  el.querySelector('#imprimir').onclick = () => window.print();
  const mostradas = unidades;
  el.querySelectorAll('.num-lista[data-rp]').forEach((b) => { b.onclick = () => abrirNumero(b, ctx, escolhido, mostradas); });
  // os valores valem para todas as unidades: só o administrador geral muda
  if (ctx.ehSuper) el.querySelector('#salvar-valores').onclick = async () => {
    const num = (id) => { const v = parseFloat(String(el.querySelector(id).value).replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : null; };
    try {
      await dados.salvarConfig('mensalidade_media', num('#mensalidade'));
      await dados.salvarConfig('plataforma_mensalidade', num('#plataforma'));
      toast('Valores salvos.');
      render(el, ctx);
    } catch (err) { erro(err); }
  };
}

// a janela de quem está no número (retorno_pessoas, 553): o mesmo mês, a mesma unidade (ou todas) e, na tabela, a consultora da linha
function abrirNumero(b, ctx, mes, unidades) {
  const d = b.dataset;
  const pedido = pedidoRetorno(d, mes);
  if (!pedido) return;
  const esperado = Number(b.textContent) || null;
  const nomeU = (id) => { const n = ctx.nomeUnidade(id); return n && n !== '—' ? n : id; };
  const cons = d.cons ? unidades.flatMap((u) => u.consultoras || []).find((c) => c.id === d.cons) : null;
  const quem = cons ? String(cons.nome || '').split(' ')[0] : (d.un ? nomeU(d.un) : 'todas as unidades');
  const tx = textosRetorno(d.rp, { quem, mes: nomeMesCap(mes.ano, mes.mes) });
  abrirLista(tx.titulo, async () => {
    const itens = await dados.retornoPessoas(pedido);
    return { resumo: resumoContatos(itens.length, esperado, tx.um, tx.varios, { repete: d.rp === 'contatos' }), cab: CAB_RETORNO,
      linhas: linhasRetorno(itens, { lista: (c) => NOMES_CONTROLE[c] || c, unidade: nomeU }), daEvo: false, arquivo: `${nomeArquivo(tx.titulo)}.csv` };
  }, 'Buscando as pessoas…');
}
