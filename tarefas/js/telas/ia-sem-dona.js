// Cadastros da IA sem dona (495, 17/12/2026) — aberta pelo aviso "Cadastros da IA estão sem dona" (Painel e Resumo das 22h):
// #/ia-sem-dona/<unidades>. A coordenadora do Club clicou no aviso, caiu no Kanban da Central e não achou onde estavam as pessoas:
// elas estão na WasFit, em Funil de vendas. Aqui: o passo a passo, quem são (nome, telefone para procurar, cadastro, dias sem dona,
// unidade) e, se houver, os nomes de etiqueta que ainda não são de ninguém. O telefone vem da EVO na hora (só gestor e coordenador).
import * as dados from '../dados.js?v=20261217120619';
import { esc, carregando, vazio, toast, plural } from '../ui.js?v=20261217120619';
import { unidadesDoLink, linhasSemDona, PASSOS, avisoEtiquetas } from '../ia-sem-dona-regras.js?v=20261217120619';

export async function render(el, ctx, params = []) {
  const hoje = ctx.hoje();
  const visiveis = (ctx.unidades || []).map((u) => u.id);
  const pedidas = unidadesDoLink(params[0]).filter((u) => visiveis.includes(u));
  const un = pedidas.length ? pedidas : ctx.unidade ? [ctx.unidade] : visiveis;
  const nomeU = (id) => String(ctx.nomeUnidade ? ctx.nomeUnidade(id) : id).replace('Positiva ', '').replace('Acqua ', '');
  el.innerHTML = `
    <div class="cartao">
      <h2>Onde estão e o que fazer</h2>
      <p class="dica">Estas pessoas foram cadastradas pela IA neste mês e ainda não têm dona: não contam na carteira de nenhuma consultora.
        Elas não ficam aqui na Central: estão na WasFit.</p>
      <ol style="margin:10px 0 0 20px;line-height:1.7">${PASSOS.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
      <p class="dica" style="margin-top:10px">Quando a etiqueta da consultora é marcada, ela vira a dona e a pessoa sai desta lista na próxima leitura da EVO.</p>
    </div>
    <div id="sd-etiquetas"></div>
    <div class="cartao"><h2>Quem são${un.length ? ` — ${esc(un.map(nomeU).join(' + '))}` : ''}</h2><div id="sd-lista">${carregando('Buscando os cadastros na EVO…', 'medio')}</div></div>`;

  dados.kanbanEtiquetasPessoas().then((r) => {
    const a = avisoEtiquetas(r);
    const caixa = el.querySelector('#sd-etiquetas');
    if (a && caixa) caixa.innerHTML = `<div class="cartao aviso"><p>⚠ ${esc(a.texto)}</p>${r.pode_mudar ? `<div class="linha-acoes" style="margin-top:10px"><a class="btn sec peq" href="${esc(a.link)}">Ligar os nomes</a></div>` : ''}</div>`;
  }).catch(() => {});

  const caixa = el.querySelector('#sd-lista');
  if (!un.length) { caixa.innerHTML = vazio('Nenhuma unidade para mostrar.'); return; }
  let r;
  try {
    r = await dados.pessoasEvo({ tipo: 'comercial', mes: `${hoje.slice(0, 8)}01`, unidades: un, lista: 'oportunidades', periodo: 'atual', dono: '__sem_dono__', telefone: true });
  } catch (e) {
    caixa.innerHTML = `<p>Não foi possível buscar a lista agora. Pode ser a EVO demorando.</p><div class="linha-acoes" style="margin-top:12px"><button class="btn" id="sd-de-novo">Tentar de novo</button></div>`;
    caixa.querySelector('#sd-de-novo').addEventListener('click', () => render(el, ctx, params));
    return;
  }
  const linhas = linhasSemDona(r?.pessoas, hoje, nomeU);
  if (!linhas.length) { caixa.innerHTML = vazio('Nenhum cadastro da IA sem dona neste mês. 👏'); return; }
  caixa.innerHTML = `
    <p class="dica" style="margin-bottom:10px">${esc(plural(linhas.length, 'cadastro da IA sem dona', 'cadastros da IA sem dona'))}, o mais antigo primeiro.${r?.aviso ? ` ${esc(r.aviso)}` : ''}</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Nome</th><th>Telefone</th><th>Cadastro</th><th>Sem dona há</th><th>Unidade</th></tr></thead><tbody>
      ${linhas.map((x, i) => `<tr><td class="nome">${esc(x.nome)}<span class="sub">código EVO ${esc(x.codigo)}</span></td>
        <td>${x.telefone ? `${esc(x.telefone)} <button class="btn sec peq" data-copiar="${i}" title="Copiar o número para colar na busca da WasFit">Copiar</button>` : '<span class="sub">sem telefone na EVO: procure pelo nome</span>'}</td>
        <td>${esc(x.cadastro)}</td><td><b style="color:${x.dias >= 3 ? 'var(--texto-perigo)' : 'inherit'}">${esc(plural(x.dias, 'dia', 'dias'))}</b></td><td>${esc(x.unidade)}</td></tr>`).join('')}
    </tbody></table></div>`;
  caixa.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', async () => {
    const n = linhas[+b.dataset.copiar].busca;
    try { await navigator.clipboard.writeText(n); toast('Número copiado: cole na busca do Funil de vendas da WasFit.'); } catch { toast(`Não deu para copiar: procure ${n} na WasFit.`, 'erro'); }
  }));
}
