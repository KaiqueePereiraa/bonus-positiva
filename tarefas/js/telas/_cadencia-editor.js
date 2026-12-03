// Editor da cadência do risco de abandono (plano D, 02/12/2026), usado na trilha (passo "Listas automáticas") e em
// Configurações → EVO → Risco de abandono. Cada contato: com mais de quantos dias sem vir ele sai e a mensagem do WhatsApp.
// O banco recusa cadência inválida (controle_salvar_config, migração 224) e a rotina escolhe o contato (functions/evo/cadencia.ts).
import { esc, toast, erro } from '../ui.js?v=20261203123052';
import { validarCadencia, lerCadencia, linhasDoEditor, cadenciaMudou } from '../cadencia.js?v=20261203123052';

const MAX_CONTATOS = 10;

// aoSalvar(lista) grava; o editor só confere antes (as mesmas regras do banco) e mostra o erro em português.
// Devolve { pendente(), gravar() }: a tela que usa o editor (a trilha) grava o que foi mexido e não salvo antes de seguir.
export function montarEditorCadencia(el, { cadencia, aoSalvar }) {
  let linhas = lerCadencia(cadencia).map((c) => ({ dias: String(c.dias), mensagem: c.mensagem }));
  let salvo = linhas;   // o que está gravado
  const ler = () => [...el.querySelectorAll('[data-contato]')].map((b) => ({
    dias: b.querySelector('[data-c="dias"]').value, mensagem: b.querySelector('[data-c="msg"]').value,
  }));

  const desenhar = () => {
    el.innerHTML = `<p class="dica" style="margin-bottom:10px">Na quarta em que o aluno passa dos dias de um contato, ele entra na lista com a mensagem desse contato.
        Contato feito não se repete. Use <b>{nome}</b> para o primeiro nome do aluno; a consultora ainda pode editar antes de enviar.</p>
      ${linhas.map((l, i) => `<div data-contato="${i}" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:10px">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px">
          <b>${i + 1}º contato</b><span class="dica">com mais de</span>
          <input class="ctrl" data-c="dias" inputmode="numeric" value="${esc(l.dias)}" style="width:72px" aria-label="Dias sem vir do ${i + 1}º contato">
          <span class="dica">dias sem vir</span>
          ${linhas.length > 1 ? `<button type="button" class="btn sec peq" data-tirar="${i}" style="margin-left:auto" title="Tirar este contato" aria-label="Tirar o ${i + 1}º contato">×</button>` : ''}
        </div>
        <textarea class="ctrl" data-c="msg" rows="3" maxlength="1000" aria-label="Mensagem do ${i + 1}º contato">${esc(l.mensagem)}</textarea></div>`).join('')}
      <p class="dica" style="margin-bottom:10px">Depois do último contato, o aluno sai da lista até voltar à academia.</p>
      <div class="linha-acoes">${linhas.length < MAX_CONTATOS ? '<button type="button" class="btn sec peq" data-mais="1">+ contato</button>' : ''}
        <button type="button" class="btn peq" data-salvar-cadencia="1">Salvar contatos</button></div>`;
  };

  // grava o que está na tela; false = não gravou (cadência com erro: avisa o que corrigir)
  const gravar = async () => {
    const lista = linhasDoEditor(ler());
    const problema = validarCadencia(lista);
    if (problema) { toast(problema, 'erro'); return false; }
    await aoSalvar(lista);
    linhas = lista.map((c) => ({ dias: String(c.dias), mensagem: c.mensagem }));
    salvo = linhas;
    desenhar();
    return true;
  };

  el.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !el.contains(b)) return;
    if (b.dataset.tirar !== undefined) {
      linhas = ler(); linhas.splice(Number(b.dataset.tirar), 1); desenhar();
    } else if (b.dataset.mais) {
      linhas = ler();
      const ultimo = Number(linhas.at(-1)?.dias);
      linhas.push({ dias: Number.isInteger(ultimo) && ultimo > 0 ? String(ultimo + 15) : '', mensagem: '' });
      desenhar();
      el.querySelector(`[data-contato="${linhas.length - 1}"] [data-c="msg"]`)?.focus();
    } else if (b.dataset.salvarCadencia) {
      b.disabled = true;
      try { if (!(await gravar())) b.disabled = false; }
      catch (err) { erro(err); b.disabled = false; }
    }
  };
  desenhar();
  return {
    pendente: () => cadenciaMudou(ler(), salvo),
    gravar,
  };
}
