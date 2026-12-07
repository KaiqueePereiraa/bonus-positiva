// Tela "Bônus professores" (07/12/2026, Kaique: "acho que o dos professores tem que ser separado ali da recepção, né? Então talvez ser
// bônus recepção, bônus professores"). O cartão do bônus dos professores saiu do fim da tela Professores e ganhou item próprio em
// Equipe, logo abaixo do Bônus recepção. O cartão é o mesmo (telas/_bonus-professores.js): por professor, experimentais, compras no
// dia, régua e R$; contestações e planos não lidos para decidir (Vale / Não vale); "Ver o painel" e a planilha de pagar.
// Mês: os 6 últimos, como em Professores (o aviso do Painel abre já no mês: #/bonus-professores/AAAA-MM-01). Mês antes do início do
// bônus aparece como simulação ("se valesse"), sem a planilha de pagar: ver não muda o que é pago.
// Três estados, cada um com o que fazer: não carregou (tentar de novo), desligado (onde ligar) e ligado (o cartão).
import * as dados from '../dados.js?v=20261207191549';
import { esc, nomeMesCap } from '../ui.js?v=20261207191549';
import * as bonusProf from './_bonus-professores.js?v=20261207191549';

let escolhido = null;

export async function render(el, ctx, [mesPedido] = []) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 6; k++) { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); meses.push(d.toISOString().slice(0, 10)); }
  if (/^\d{4}-\d{2}-01$/.test(mesPedido || '') && mesPedido <= meses[0]) escolhido = mesPedido;
  escolhido ||= meses[0];
  if (!meses.includes(escolhido)) meses.push(escolhido);   // contestação antiga aberta pelo aviso do Painel: o mês dela entra na lista

  let g;
  try {
    g = await dados.professoresBonusGestor(escolhido);
  } catch {
    el.innerHTML = `<div class="cartao"><p>Não foi possível carregar o bônus dos professores. Pode ser a internet ou o servidor demorando.</p>
      <div class="linha-acoes" style="margin-top:12px"><button class="btn" id="bp-tentar">Tentar de novo</button></div></div>`;
    el.querySelector('#bp-tentar').addEventListener('click', () => render(el, ctx));
    return;
  }

  if (!g?.ligado) {
    el.innerHTML = `<div class="cartao"><h2>O bônus dos professores está desligado nesta academia</h2>
      <p class="dica" style="margin-top:6px">Ele paga um valor ao professor por aluno que compra no mesmo dia da aula experimental que ele deu
        (pela agenda da EVO). Os professores conferem e contestam pelo painel deles; você decide aqui.</p>
      <p style="margin-top:10px">${ctx.ehSuper
        ? 'Para ligar: <a href="#/configuracoes/professores">Configurações → Professores</a>, escolha o valor e o mês de início.'
        : 'Para ligar, peça ao gestor da academia: Configurações → Professores.'}</p></div>`;
    return;
  }

  const nome = (x) => nomeMesCap(+x.slice(0, 4), +x.slice(5, 7));
  el.innerHTML = `
    <div class="cartao"><div class="linha-acoes"><label class="campo">Mês<select class="ctrl" id="bp-mes">${meses.map((x) =>
      `<option value="${x}" ${x === escolhido ? 'selected' : ''}>${esc(nome(x))}</option>`).join('')}</select></label></div>
      <p class="dica" style="margin-top:8px">O bônus da equipe de vendas fica em <a href="#/bonus">Bônus recepção</a>. Retenção e aulas
        experimentais de cada professor: <a href="#/professores">Professores</a>.</p></div>
    ${bonusProf.cartao(g, ctx)}`;
  el.querySelector('#bp-mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  bonusProf.ligar(el, g, ctx, () => render(el, ctx));
}
