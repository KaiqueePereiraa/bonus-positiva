// Endereço antigo. A aba Análises saiu do menu em 03/12/2026 (menu por objetivo): cada tela tem o seu item agora.
// Fica só para quem estava com a Central aberta antes da mudança (o menu velho ainda chama esta tela): manda para a tela nova.
import { rotaAntiga } from '../menu-regras.js?v=20261203100645';

export async function render(el, ctx, [aba] = []) {
  location.replace(`#/${rotaAntiga('analises', aba)}`);
}
