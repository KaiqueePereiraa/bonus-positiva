// Meu dia → Meu ponto (11/12/2026; plano docs/superpowers/plans/2026-12-11-ponto-e-tempo-no-horario.md): os pontos dela de hoje e do mês,
// com as horas trabalhadas. Só aparece para quem tem código de ponto (academia que não usa o ponto não vê nada). No "Ver como
// consultora" mostra o dela (dados.meuPonto usa a pessoa do "ver como"; o banco confere se o coordenador pode ver).
import * as dados from '../dados.js?v=20261211164135';
import { esc } from '../ui.js?v=20261211164135';
import { horas, textoBatidas, resumoMes, linhasEspelho, textoMinhaSemana, textoMeuBanco, linhasDiasBanco } from '../ponto-gestor-regras.js?v=20261211164135';
import { textoVolta } from '../ponto-regras.js?v=20261211164135';

export async function montar(box) {
  if (!box) return;
  let r;
  try { r = await dados.meuPonto(); } catch (e) { console.error(e); return; }
  if (!r?.tem_codigo) { box.innerHTML = ''; return; }
  const h = r.hoje || {};
  const mes = r.mes || {};
  const t = mes.totais || {};
  const linhas = linhasEspelho(mes).reverse();   // o dia mais recente primeiro
  const pendencia = (t.sem_ponto || 0) + (t.incompletos || 0);
  const banco = r.banco ? linhasDiasBanco(r.banco).slice(0, 40) : [];   // banco de horas (419): até ontem; o celular da recepção não mostra
  box.innerHTML = `<div class="cartao"><h2>🕒 Meu ponto</h2>
    <p><b>Hoje:</b> ${h.batidas?.length ? `${esc(textoBatidas(h.batidas))} <span class="dica">· ${esc(horas(h.trabalhado_min))} trabalhadas</span>` : 'você ainda não bateu ponto hoje.'}</p>
    ${r.descanso?.volta_a_partir ? `<p style="margin-top:6px"><b>Descanso de 11 h:</b> você pode voltar ${esc(textoVolta(r.descanso.volta_a_partir))}.</p>` : ''}
    ${r.semana ? `<p class="dica" style="margin-top:6px">${esc(textoMinhaSemana(r.semana))}</p>` : ''}
    ${r.banco ? `<p style="margin-top:6px">${esc(textoMeuBanco(r.banco))}</p>${banco.length ? `<details style="margin-top:4px"><summary class="dica" style="cursor:pointer">De onde veio</summary>
      <div class="tabela-wrap" style="margin-top:8px"><table class="tabela"><thead><tr><th>Dia</th><th>O que foi</th><th>Horas</th></tr></thead><tbody>
      ${banco.map((l) => `<tr><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td></tr>`).join('')}</tbody></table></div></details>` : ''}` : ''}
    <p class="dica" style="margin-top:6px">No mês: ${esc(resumoMes(t))}.${pendencia ? ' Se esqueceu de bater, avise o coordenador para ele corrigir.' : ''}</p>
    ${linhas.length ? `<details style="margin-top:8px"><summary class="dica" style="cursor:pointer">Ver os dias do mês</summary>
      <div class="tabela-wrap" style="margin-top:8px"><table class="tabela"><thead><tr><th>Dia</th><th>Entrada</th><th>Intervalo</th><th>Volta</th><th>Saída</th><th>Trabalhado</th><th>Situação</th></tr></thead><tbody>
      ${linhas.map((l) => `<tr><td>${esc(l.data)} <span class="dica">${esc(l.semana)}</span></td><td>${esc(l.entrada)}</td><td>${esc(l.saida_intervalo)}</td>
        <td>${esc(l.volta_intervalo)}</td><td>${esc(l.saida)}</td><td>${esc(l.trabalhado)}</td><td>${esc(l.situacao)}</td></tr>`).join('')}
      </tbody></table></div><p class="dica" style="margin-top:6px">* corrigido pelo gestor.</p></details>` : ''}
  </div>`;
}
