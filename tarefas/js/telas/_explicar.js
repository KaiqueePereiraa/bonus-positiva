// Feedback dos alunos (09/12/2026): "Pedidos para você explicar" — o coordenador pediu a explicação desta pessoa (professor,
// consultora ou coordenador) sobre um retorno de aluno. Aparece no topo do Meu painel, do Meu dia e da tela Feedbacks dos alunos;
// a resposta vai para o coordenador aprovar antes de sair ao aluno. Some no "ver como" (os pedidos são da própria pessoa).
import * as dados from '../dados.js?v=20261210162836';
import { esc, dataCurta, toast, erro, NOMES_CONTROLE } from '../ui.js?v=20261210162836';

const cartao = (p, hoje) => `
  <div class="fb-pedido" data-fb-pedido="${esc(p.id)}" style="border-top:1px solid var(--borda,#e5e7eb);padding-top:12px;margin-top:12px">
    <p><b>${esc(p.nome)}</b> · ${esc(p.unidade_nome || '')}${p.controle_id && NOMES_CONTROLE[p.controle_id] ? ` · ${esc(NOMES_CONTROLE[p.controle_id])}` : ''}
      <span class="selo ${p.prazo && p.prazo < hoje ? 'vermelho' : 'laranja'}">${p.prazo && p.prazo < hoje ? 'Atrasado' : 'Responder'} até ${esc(dataCurta(p.prazo))}</span></p>
    <p style="white-space:pre-wrap;margin-top:6px">"${esc(p.texto)}"</p>
    ${p.nota ? `<p class="dica" style="margin-top:4px">Recado de ${esc(p.pedido_por_nome || 'quem pediu')}: ${esc(p.nota)}</p>` : `<p class="dica" style="margin-top:4px">Pedido por ${esc(p.pedido_por_nome || 'coordenador')}</p>`}
    <textarea class="ctrl" rows="3" maxlength="2000" style="width:100%;margin-top:8px" placeholder="Explique o que aconteceu. O coordenador revisa antes de responder ao aluno."></textarea>
    <div class="linha-acoes" style="margin-top:8px"><button class="btn peq" type="button" data-fb-explicar>Enviar explicação</button></div>
  </div>`;

export async function montarPedidosExplicacao(el, ctx) {
  if (dados.vendoComo() || dados.vendoComoProfessor()) return;
  const rota = location.hash;   // o #conteudo é de todas as telas: se a pessoa já saiu desta, o cartão não entra na seguinte
  let pedidos;
  try { pedidos = await dados.feedbacksParaMim(); } catch { return; }
  if (!pedidos?.length || !el.isConnected || location.hash !== rota) return;
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  el.querySelector('.fb-pedidos')?.remove();
  const sec = document.createElement('section');
  sec.className = 'cartao fb-pedidos';
  sec.style.marginBottom = '16px';
  sec.innerHTML = `<h2 style="margin:0">Pedidos para você explicar <span class="selo laranja">${pedidos.length}</span></h2>
    <p class="dica" style="margin-top:4px">Um aluno contou algo e o coordenador quer a sua explicação. Responda aqui; ele revisa e manda ao aluno.</p>
    ${pedidos.map((p) => cartao(p, hoje)).join('')}`;
  el.prepend(sec);
  sec.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fb-explicar]');
    if (!b) return;
    const box = b.closest('[data-fb-pedido]');
    const texto = box.querySelector('textarea').value.trim();
    if (texto.length < 3) { toast('Escreva a explicação.', 'erro'); return; }
    b.disabled = true;
    try {
      await dados.feedbackExplicar(box.dataset.fbPedido, texto);
      toast('Explicação enviada ao coordenador.');
      box.remove();
      const resta = sec.querySelectorAll('[data-fb-pedido]').length;
      if (!resta) sec.remove(); else sec.querySelector('h2 .selo').textContent = resta;
    } catch (err) { erro(err); b.disabled = false; }
  });
}
