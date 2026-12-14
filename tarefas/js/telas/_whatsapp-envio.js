// Cartão "Número que envia as mensagens" (460, 14/12/2026), usado em Configurações → WhatsApp e na trilha (passo WhatsApp).
// O gestor geral cola o endereço do webhook do WasFit: ele vai direto para o cofre (whatsapp_envio_salvar) e nunca volta para a
// tela — depois de salvo, a linha mostra só quando e por quem. Unidade sem número próprio usa o número geral da academia.
// Com a chave "número oficial da WasFit" ligada (só a equipe WasFit liga, no painel master), a equipe recebe pelo número da
// WasFit e o cartão mostra o aviso; os alunos continuam recebendo pelo número da academia.
import { sb } from '../../../shared/sessao.js?v=20261214161817';
import { vendoComo, vendoComoProfessor, MSG_SO_OLHAR, MSG_SO_OLHAR_PROF } from '../dados.js?v=20261214161817';
import { esc, toast, erro, confirmar } from '../ui.js?v=20261214161817';

const chamar = async (nome, args) => {
  const { data, error } = await sb.rpc(nome, args);
  if (error) throw error;
  return data;
};
// "ver como": nada é salvo (mesma regra de dados.js)
const gravar = (nome, args) => {
  if (vendoComoProfessor()) throw new Error(MSG_SO_OLHAR_PROF);
  if (vendoComo()) throw new Error(MSG_SO_OLHAR);
  return chamar(nome, args);
};

export const whatsappEstado = () => chamar('whatsapp_envios_estado');
export const AVISO_OFICIAL = 'As mensagens da equipe saem pelo número da WasFit (definido pela equipe WasFit).';

// resumo de uma linha (Revisão da trilha)
export function resumoEnvio(e) {
  if (!e) return '—';
  if (e.oficial) return 'pelo número da WasFit';
  return e.academia || (e.unidades || []).some((u) => u.configurado) ? 'número configurado' : 'sem número: nenhuma mensagem sai';
}

const COMO = `No app da WasFit, em <b>Webhooks</b>, crie um webhook de envio no canal de WhatsApp da academia (ou da unidade), com
  telefone = campo <b>telefone</b>, nome = campo <b>nome</b> e mensagem = <b>{{mensagem}}</b>. Cole aqui o endereço dele (começa com
  https://). Depois de salvo, ninguém consegue ler o endereço de volta, nem você: para mudar, use "Trocar".`;
const diaMes = (ts) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(new Date(ts));
const quando = (l) => `configurado em ${diaMes(l.configurado_em)} ${l.por ? `por ${esc(l.por)}` : 'pela equipe WasFit'}`;
const paraUnidade = (k) => (k === 'a' ? null : k.slice(2));   // 'a' = número geral da academia; 'u:<id>' = unidade

export async function cartaoEnvio(el, { aoMudar = async () => {} } = {}) {
  let e = await whatsappEstado();
  const abertos = new Set();   // linhas com o campo "Trocar/Cadastrar" aberto

  const linha = (k, nome, l, conf) => {
    const aberto = abertos.has(k);
    const situacao = conf ? `<span class="selo verde">configurado</span><span class="sub">${quando(l)}</span>`
      : k !== 'a' && e.academia ? '<span class="selo cinza">usa o número geral</span>'
        : '<span class="selo vermelho">sem número</span>';
    return `<tr><td class="nome">${esc(nome)}</td><td>${situacao}</td>
      <td style="white-space:nowrap">${aberto ? '' : `<button class="btn sec peq" data-abrir="${esc(k)}">${conf ? 'Trocar' : 'Cadastrar'}</button>${conf ? ` <button class="btn sec peq" data-tirar="${esc(k)}">Tirar</button>` : ''}`}</td></tr>
      ${aberto ? `<tr><td colspan="3"><div class="linha-acoes" style="flex-wrap:wrap;gap:6px">
        <input class="ctrl" type="url" autocomplete="off" spellcheck="false" data-url="${esc(k)}" placeholder="https://… (endereço do webhook do WasFit)" style="flex:1;min-width:240px">
        <button class="btn verde peq" data-salvar-url="${esc(k)}">Salvar</button><button class="btn sec peq" data-fechar="${esc(k)}">Cancelar</button></div></td></tr>` : ''}`;
  };

  const desenhar = () => {
    const unidades = e.unidades || [];
    const porUnidade = unidades.length > 1 || unidades.some((u) => u.configurado);   // academia de uma unidade só: só a linha geral
    el.innerHTML = `<div class="cartao" style="margin-bottom:16px">
      <h2 style="font-size:14px;margin-bottom:8px">Número que envia as mensagens</h2>
      ${e.oficial ? `<div class="faixa" style="margin-bottom:12px"><div><b>${AVISO_OFICIAL}</b></div></div>
        <h3 style="font-size:13px;margin:4px 0 6px">Mensagens para os alunos</h3>
        <p class="dica" style="margin-bottom:8px">O lembrete da aula experimental e a resposta do feedback saem sempre pelo número da academia: o da unidade e, sem ele, o número geral.</p>`
      : '<p class="dica" style="margin-bottom:8px">As mensagens da equipe e dos alunos saem pelo número da unidade e, sem ele, pelo número geral da academia. Sem nenhum número, nada sai: os avisos ficam só no Painel.</p>'}
      <div class="tabela-wrap"><table class="tabela"><tbody>
        ${linha('a', porUnidade ? 'Número geral da academia' : 'Número da academia', e.academia, !!e.academia)}
        ${porUnidade ? unidades.map((u) => linha(`u:${u.id}`, u.nome, u, !!u.configurado)).join('') : ''}
      </tbody></table></div>
      <details style="margin-top:10px"><summary class="dica" style="cursor:pointer">Como pegar o endereço no WasFit</summary><p class="dica" style="margin-top:6px">${COMO}</p></details>
    </div>`;
    ligar();
  };

  const ligar = () => {
    el.querySelectorAll('[data-abrir]').forEach((b) => {
      b.onclick = () => { abertos.add(b.dataset.abrir); desenhar(); el.querySelector(`[data-url="${CSS.escape(b.dataset.abrir)}"]`)?.focus(); };
    });
    el.querySelectorAll('[data-fechar]').forEach((b) => { b.onclick = () => { abertos.delete(b.dataset.fechar); desenhar(); }; });
    el.querySelectorAll('[data-salvar-url]').forEach((b) => {
      b.onclick = async () => {
        const k = b.dataset.salvarUrl;
        const campo = el.querySelector(`[data-url="${CSS.escape(k)}"]`);
        const url = campo.value;
        campo.value = '';   // o endereço não fica na tela, dê certo ou não
        if (!url.trim()) return toast('Cole o endereço do webhook do WasFit.', 'erro');
        b.disabled = true;
        try {
          e = await gravar('whatsapp_envio_salvar', { p_unidade: paraUnidade(k), p_url: url });
          abertos.delete(k);
          toast('Número salvo.');
          desenhar();
          await aoMudar(e);
        } catch (err) { erro(err); b.disabled = false; }
      };
    });
    el.querySelectorAll('[data-tirar]').forEach((b) => {
      b.onclick = async () => {
        const k = b.dataset.tirar;
        const texto = k === 'a'
          ? 'As unidades sem número próprio deixam de mandar mensagens para a equipe e para os alunos. Tirar mesmo?'
          : 'A equipe e os alunos desta unidade (lembrete da aula experimental, resposta do feedback) passam a receber pelo número geral da academia; sem ele, nada sai. Tirar mesmo?';
        if (!(await confirmar('Tirar o número', texto, 'Tirar'))) return;
        try {
          e = await gravar('whatsapp_envio_remover', { p_unidade: paraUnidade(k) });
          toast('Número tirado.');
          desenhar();
          await aoMudar(e);
        } catch (err) { erro(err); }
      };
    });
  };

  desenhar();
  return e;
}
