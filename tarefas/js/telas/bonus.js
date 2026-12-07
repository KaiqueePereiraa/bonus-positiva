// Bônus dentro da Central (07/12/2026, Kaique: "Agora construa a parte de bônus dentro da central de tarefas. Vai desativar aquela aba
// separada.").
// A página do Bônus (site/tarefas/bonus.html, desde 07/12 junto da Central; antes site/bonus/: abas, vendas, contestações, "minha venda não apareceu", disputas, ranking, regras,
// publicação, tempo real, planilhas e PDFs) abre aqui numa moldura, sem o cabeçalho dela. O menu, o nome, o tema e o "Sair" são os
// da Central. Nenhuma regra de cálculo mudou: é a mesma página, no mesmo lugar.
// Por que moldura e não reescrever a página nos componentes da Central: docs/specs/2026-12-07-bonus-na-central-design.md.
//
// - Quem vê o quê continua decidido pela própria página (papel no Bônus: consultor / coordenador / gestor; master pela academia ativa).
// - "Ver como consultora": a página lê a mesma escolha da Central (guardada nesta aba) e abre como ela, só para olhar.
// - Mês e aba ficam no endereço (#/bonus/mes=…&aba=…): o F5 e o "voltar" continuam no mesmo mês (bonus-moldura.js).
// - Altura: a moldura ocupa o resto da tela, abaixo do topo, e rola por dentro. Assim as janelas do Bônus (contestar, defesa,
//   detalhe da semana) abrem no meio da tela, também no celular.
import { enderecoDaMoldura, mesEAbaDaRota } from '../bonus-moldura.js?v=20261207175931';

const ESTILO = `body[data-rota="bonus"] .principal{height:100vh;height:100dvh}
body[data-rota="bonus"] .conteudo{flex:1 1 auto;min-height:0;padding:0;max-width:none;gap:0}
body[data-rota="bonus"] .conteudo>*{animation:none}
.moldura-bonus{display:block;flex:1 1 auto;width:100%;height:100%;min-height:420px;border:0;background:transparent}`;

function garantirEstilo() {
  if (document.getElementById('estilo-moldura-bonus')) return;
  const s = document.createElement('style');
  s.id = 'estilo-moldura-bonus';
  s.textContent = ESTILO;
  document.head.append(s);
}

export async function render(el, ctx, params = []) {
  garantirEstilo();
  const moldura = document.createElement('iframe');
  moldura.className = 'moldura-bonus';
  moldura.title = 'Bônus';
  moldura.src = enderecoDaMoldura(mesEAbaDaRota(params));
  el.replaceChildren(moldura);
}
