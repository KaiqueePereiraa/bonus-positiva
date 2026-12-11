// Endereço antigo. A aba Análises saiu do menu em 03/12/2026 (menu por objetivo): cada tela tem o seu item agora.
// Só a Central aberta ANTES da mudança carrega esta tela (o app novo desvia os endereços analises/<aba> antes de carregar qualquer tela).
// O menu velho dessa aba não conhece as telas novas (ex.: #/professores) e mandaria para o Painel: troca o endereço sem avisar o
// app velho (replaceState não dispara hashchange) e recarrega, trazendo o app novo já na tela certa.
import { rotaAntiga } from '../menu-regras.js?v=20261211164135';

export async function render(el, ctx, [aba] = []) {
  history.replaceState(null, '', `${location.pathname}${location.search}#/${rotaAntiga('analises', aba)}`);
  location.reload();
}
