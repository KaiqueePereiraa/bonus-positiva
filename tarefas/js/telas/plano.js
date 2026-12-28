// Plano e pagamento (591, 27/12/2026): o plano do WasFit Hub da academia, as unidades que ele cobre, a próxima mensalidade e as
// faturas (2ª via nas abertas). Gestor e coordenador veem; quem troca é o gestor.
// 592/593: trocar de plano (subir vale na hora com a diferença do mês; descer e trocar de lado valem no próximo vencimento),
// adicionar, desativar e reativar unidade, cancelar a assinatura e desfazer. Toda troca passa pela prévia do banco e pelo
// aceite dos Termos (item 9.4; cancelamento 9.5). Com a troca automática desligada, vira pedido à WasFit.
import * as dados from '../dados.js?v=20261228110057';
import { esc, erro, carregando, vazio, modal, toast } from '../ui.js?v=20261228110057';
import {
  linhaPlano, linhasFaturas, diaMesAno, PLANOS_HUB, ROTULO_PLANO, reais, valorPlano,
  TERMOS_VERSAO, MOTIVOS_CANCELAR, textoPrevia, textoResultado, textoUnidade, podeCancelar, pagarDiferenca,
} from '../plano-regras.js?v=20261228110057';

const PAGAR_SITUACOES = ['aguardando_pagamento', 'feita'];
const DESFAZER_SITUACOES = ['pedido', 'agendada', 'aguardando_pagamento'];

export async function render(el, ctx) {
  el.innerHTML = carregando('Carregando o plano…', 'medio');
  const versaoTela = ctx?.versaoTela;
  let e;
  try { e = await dados.planoEstado(); } catch (err) { el.innerHTML = `<div class="cartao">${vazio('Não deu para carregar o plano agora.')}</div>`; erro(err); return; }
  if (ctx && ctx.versaoTela !== versaoTela) return;   // a pessoa já foi para outra tela
  const faturas = linhasFaturas(e.faturas);
  const hub = PLANOS_HUB.includes(e.plano);
  const aMais = hub && e.unidades_cobradas && e.unidades > e.unidades_cobradas;
  const pd = pagarDiferenca(e);   // 613: diferença em aberto de outra troca
  const pode = e.pode_trocar === true && e.modo !== 'nao';
  const t = e.troca_aberta;
  const unidades = e.unidades_lista || [];
  el.innerHTML = `<div class="cartao">
      <h2>Seu plano</h2>
      <p style="font-size:18px;margin:6px 0 4px"><b>${esc(linhaPlano(e))}</b></p>
      ${e.proximo_vencimento ? `<p class="dica">Próxima mensalidade: ${esc(diaMesAno(e.proximo_vencimento))}.</p>` : ''}
      ${aMais ? `<p class="faixa" style="margin-top:10px">A academia tem ${e.unidades} unidades e o plano cobre ${e.unidades_cobradas}. Fale com a WasFit para acertar.</p>` : ''}
      ${e.empresa_completa === false ? '<p class="faixa" style="margin-top:10px">Falta completar o CNPJ da academia. <a href="#/configuracoes/empresa">Completar agora</a></p>' : ''}
      ${e.motivo && (!hub || e.modo !== 'sozinha') ? `<p class="dica" style="margin-top:10px">${esc(e.motivo)}</p>` : ''}
      <div id="pl-troca">${t ? `<div class="faixa" style="margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <span style="flex:1;min-width:220px">${esc(textoResultado(t))}</span>
          ${t.link && PAGAR_SITUACOES.includes(t.situacao) ? `<a class="btn peq" href="${esc(t.link)}" target="_blank" rel="noopener">Pagar</a>` : ''}
          ${e.pode_trocar && DESFAZER_SITUACOES.includes(t.situacao) && !t.pedido_fazer ? '<button class="btn sec peq" id="pl-desfazer">Desfazer</button>' : ''}
        </div>` : ''}
      ${pd ? `<div class="faixa" style="margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <span style="flex:1;min-width:220px">${esc(pd.texto)}</span>
          <a class="btn peq" href="${esc(pd.link)}" target="_blank" rel="noopener">Pagar</a></div>` : ''}</div>
    </div>
    ${pode && !t ? `<div class="cartao" style="margin-top:14px">
      <h2>Trocar plano</h2>
      <p class="dica">Subir vale na hora (paga hoje só a diferença até o vencimento). Descer ou trocar de lado vale no próximo vencimento.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:10px">
        ${PLANOS_HUB.map((pl) => {
          const v = valorPlano(e.tabela, pl, e.unidades_cobradas || e.unidades);
          const atual = pl === e.plano;
          return `<div style="border:1px solid var(--line);border-radius:12px;padding:12px;${atual ? 'border-color:var(--marca, #2563eb)' : ''}">
            <b>${esc(ROTULO_PLANO[pl])}</b>
            <p class="dica" style="margin:4px 0 8px">${v != null ? `${esc(reais(v))}/mês` : 'Preço com a WasFit'}</p>
            ${atual ? '<span class="dica">Plano atual</span>' : `<button class="btn sec peq" data-plano="${pl}">Escolher</button>`}
          </div>`;
        }).join('')}
      </div>
    </div>` : ''}
    ${unidades.length ? `<div class="cartao" style="margin-top:14px">
      <h2>Unidades</h2>
      <ul style="list-style:none;padding:0;margin:0">${unidades.map((u) => {
        const s = textoUnidade(u);
        const podeAgir = pode && !t && !(s.acao === 'Desativar' && unidades.filter((x) => x.situacao === 'rodando').length <= 1);
        return `<li style="display:flex;justify-content:space-between;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">
          <span><b>${esc(u.nome)}</b>${u.grupo ? ` · grupo ${esc(u.grupo)}` : ''}<br><span class="dica">${esc(s.texto)}</span></span>
          ${podeAgir ? `<button class="btn sec peq" data-unidade="${esc(u.id)}" data-acao="${s.acao}">${esc(s.acao)}</button>` : ''}</li>`;
      }).join('')}</ul>
      ${pode && !t ? '<button class="btn sec" id="pl-un-mais" style="margin-top:12px">Adicionar unidade</button>' : ''}
      <p class="dica" style="margin-top:8px">A chave da EVO da unidade nova entra depois, em Configurações.</p>
    </div>` : ''}
    <div class="cartao" style="margin-top:14px">
      <h2>Faturas</h2>
      ${faturas.length ? `<ul style="list-style:none;padding:0;margin:0">${faturas.map((f) => `<li style="display:flex;justify-content:space-between;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">
          <span>${esc(f.texto)}</span>${f.link ? `<a class="btn sec peq" href="${esc(f.link)}" target="_blank" rel="noopener">2ª via</a>` : ''}</li>`).join('')}</ul>`
        : vazio('Nenhuma fatura ainda.')}
      ${pode && e.plano !== 'sem' && podeCancelar(t) ? '<p style="margin-top:14px"><button class="btn sec peq" id="pl-cancelar">Cancelar assinatura</button></p>' : ''}
    </div>`;

  const recarregar = () => render(el, ctx);
  el.querySelectorAll('[data-plano]').forEach((b) => b.addEventListener('click', () => trocar({ plano: b.dataset.plano }, recarregar)));
  el.querySelectorAll('[data-unidade]').forEach((b) => b.addEventListener('click', () => trocar(
    b.dataset.acao === 'Desativar' ? { unidade_menos: b.dataset.unidade } : { unidade_mais: { id: b.dataset.unidade } }, recarregar)));
  el.querySelector('#pl-un-mais')?.addEventListener('click', () => adicionarUnidade(recarregar));
  el.querySelector('#pl-cancelar')?.addEventListener('click', () => cancelar(recarregar));
  el.querySelector('#pl-desfazer')?.addEventListener('click', () => desfazer(t, recarregar));
}

// prévia do banco → aceite → pedir → (sozinha) a função asaas escreve → mostra o que aconteceu
async function trocar(p, recarregar, extra = {}) {
  let previa;
  try { previa = await dados.planoTrocaPrevia(p); } catch (err) { erro(err); return; }
  const tx = textoPrevia(previa);
  const item = previa.tipo === 'cancelar' ? '9.5' : '9.4';
  const corpo = `${tx.linhas.map((l) => `<p>${esc(l)}</p>`).join('')}
    ${tx.botao ? `<label style="display:flex;gap:8px;align-items:flex-start;margin-top:12px"><input type="checkbox" id="pl-aceite">
      <span>Li e aceito as condições da troca (<a href="../termos.html#item-${item.replace('.', '-')}" target="_blank" rel="noopener">Termos, item ${item}</a>).</span></label>` : ''}`;
  // valor false (não null): o ui.js fecha com o rótulo quando o valor é null, e o rótulo passaria por confirmação
  const acoes = tx.botao ? [{ rotulo: 'Voltar', classe: 'sec', valor: false }, { rotulo: tx.botao, valor: 'ok' }] : [{ rotulo: 'Entendi', valor: false }];
  const r = await modal(tx.titulo, corpo, {
    ler: true, acoes,
    validar: (c, v) => v !== 'ok' || (c['pl-aceite'] ? true : (toast('Marque que leu e aceita as condições da troca.', 'erro'), false)),
  });
  if (r?.valor !== 'ok') return;
  let feito;
  try { feito = await dados.planoTrocaPedir({ ...p, ...extra, aceite_termos: TERMOS_VERSAO }); } catch (err) { erro(err); return; }
  if (feito.situacao === 'aguardando_asaas' || feito.situacao === 'aguardando_pagamento') {
    const a = await dados.asaasTroca('trocar', feito.id);
    if (a?.ok === false && a.motivo === 'escrita_desligada') toast(textoResultado({ situacao: 'pedido' }));
    else if (a?.ok === false || a?.erro) toast('A troca foi pedida, mas o Asaas não respondeu agora. Veja na tela o que acontece com ela.', 'erro');   // 612
  } else if (feito.situacao === 'pedido') toast(textoResultado({ situacao: 'pedido' }));
  recarregar();
}

async function adicionarUnidade(recarregar) {
  const grupos = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const r = await modal('Adicionar unidade', `<label>Nome da unidade<input id="pl-un-nome" maxlength="80" placeholder="Ex.: Centro"></label>
    <label style="display:block;margin-top:10px">Grupo (unidades do mesmo grupo dividem o coordenador)
      <select id="pl-un-grupo"><option value="">Sem grupo</option>${grupos.map((g) => `<option>${g}</option>`).join('')}</select></label>`,
  { ler: true, acoes: [{ rotulo: 'Voltar', classe: 'sec', valor: false }, { rotulo: 'Ver o valor', valor: 'ok' }],
    validar: (c, v) => v !== 'ok' || (String(c['pl-un-nome'] || '').trim().length >= 2 ? true : (toast('Escreva o nome da unidade.', 'erro'), false)) });
  if (r?.valor !== 'ok') return;
  await trocar({ unidade_mais: { nome: String(r.campos['pl-un-nome']).trim(), grupo: r.campos['pl-un-grupo'] || null } }, recarregar);
}

async function cancelar(recarregar) {
  const r = await modal('Cancelar assinatura', `<p>Conte o motivo: ajuda a WasFit a melhorar.</p>
    <select id="pl-motivo">${MOTIVOS_CANCELAR.map((m) => `<option>${esc(m)}</option>`).join('')}</select>
    <textarea id="pl-motivo-texto" rows="3" maxlength="500" placeholder="Quer contar mais? (opcional)" style="margin-top:8px;width:100%"></textarea>`,
  { ler: true, acoes: [{ rotulo: 'Voltar', classe: 'sec', valor: false }, { rotulo: 'Continuar', valor: 'ok' }] });
  if (r?.valor !== 'ok') return;
  const texto = String(r.campos['pl-motivo-texto'] || '').trim();
  const motivo = texto ? `${r.campos['pl-motivo']}: ${texto}` : r.campos['pl-motivo'];
  await trocar({ cancelar: true }, recarregar, { motivo });
}

async function desfazer(t, recarregar) {
  const ok = await modal('Desfazer a troca', `<p>${esc(t.tipo === 'cancelar' ? 'O cancelamento é desfeito e a assinatura continua como antes.' : 'A troca é desfeita e o plano continua como está.')}</p>`,
    { acoes: [{ rotulo: 'Voltar', classe: 'sec', valor: false }, { rotulo: 'Desfazer', valor: true }] });
  if (!ok) return;
  let r;
  try { r = await dados.planoTrocaDesfazer(t.id); } catch (err) { erro(err); return; }
  if (r.situacao === 'desfazendo') await dados.asaasTroca('desfazer', t.id);
  toast(r.situacao === 'desfeita' ? 'Troca desfeita.' : textoResultado({ situacao: 'desfazendo' }));
  recarregar();
}
