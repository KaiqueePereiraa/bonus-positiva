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
import { enderecoDaMoldura, mesEAbaDaRota } from '../bonus-moldura.js?v=20261210172612';
import { carregando } from '../ui.js?v=20261210172612';

const ESTILO = `body[data-rota="bonus"] .principal{height:100vh;height:100dvh}
body[data-rota="bonus"] .conteudo{flex:1 1 auto;min-height:0;padding:0;max-width:none;gap:0}
body[data-rota="bonus"] .conteudo>*{animation:none}
.moldura-bonus-caixa{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:420px}
.moldura-bonus{display:block;flex:1 1 auto;width:100%;height:100%;min-height:420px;border:0;background:transparent}
.moldura-bonus-capa{position:absolute;inset:0;display:grid;place-items:center;background:var(--fundo);transition:opacity .2s ease-out}
.moldura-bonus-capa.saindo{opacity:0}`;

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
  // Enquanto a página do Bônus (grande) chega, o carregador da Central fica por cima da moldura; quando ela abre, a própria página
  // mostra o mesmo carregador até os dados chegarem. Sem resposta em 20 s, sai mesmo assim (a página mostra o aviso dela).
  const capa = document.createElement('div');
  capa.className = 'moldura-bonus-capa';
  capa.innerHTML = carregando('Carregando o Bônus…');
  let saiu = false, prazo = null;
  const tirarCapa = () => {
    if (saiu) return;
    saiu = true; clearTimeout(prazo);
    capa.classList.add('saindo'); setTimeout(() => capa.remove(), 220);
  };
  moldura.addEventListener('load', tirarCapa, { once: true });
  prazo = setTimeout(tirarCapa, 20000);
  const caixa = document.createElement('div');
  caixa.className = 'moldura-bonus-caixa';
  caixa.append(moldura, capa);
  el.replaceChildren(caixa);
}
