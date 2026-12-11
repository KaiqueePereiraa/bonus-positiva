// Cartão da chave da EVO de cada unidade (plano A, 02/12/2026), usado na trilha (passo 3) e em Configurações → EVO.
// O gestor digita a chave aqui; ela vai direto para a função evo-chave (testa na EVO e guarda no cofre) e nunca volta para a
// tela: depois de salva, o cartão mostra só a situação (estadoDaChave). Os campos são limpos em qualquer resultado — menos
// quando a chave enxerga várias filiais (precisa_filial): aí ela ainda NÃO foi salva e o gestor escolhe a filial e salva de novo.
import * as dados from '../dados.js?v=20261211123217';
import { esc, toast, erro, confirmar } from '../ui.js?v=20261211123217';
import { estadoDaChave } from '../evo-chave-regras.js?v=20261211123217';

const AVISO = 'Peça ao suporte da EVO a chave de integração (API) desta unidade. Ela é testada na hora e fica guardada no cofre da plataforma: depois de salva, ninguém consegue ler de volta, nem você.';

export function cartaoChaves(el, { unidades = [], chaves = [], ativada = true, aoMudar = async () => {} }) {
  const abertos = new Set();   // unidades com o formulário de "Trocar a chave" aberto
  const chaveDe = (id) => (chaves || []).find((c) => c.unidade === id) || null;

  const bloco = (u) => {
    const s = estadoDaChave(chaveDe(u.id), ativada);
    const form = s.acoes.includes('salvar') || abertos.has(u.id);
    const botoes = s.acoes.map((a) => ({
      ligar: '<button class="btn verde peq" data-acao-chave="ligar">Ligar as rotinas desta unidade</button>',
      testar: '<button class="btn sec peq" data-acao-chave="testar">Testar de novo</button>',
      trocar: form ? '' : '<button class="btn sec peq" data-acao-chave="trocar">Trocar a chave</button>',
      remover: '<button class="btn perigo peq" data-acao-chave="remover">Remover</button>',
    })[a] || '').join('');
    return `<div class="cartao" data-u="${esc(u.id)}" style="margin-bottom:12px;box-shadow:none;border:1px solid var(--line)">
      <h3 style="margin-bottom:6px">${esc(u.nome)} <span class="selo ${s.classe}">${esc(s.selo)}</span></h3>
      <p class="dica">${esc(s.texto)}</p>
      ${s.dica ? `<p class="dica" style="margin-top:4px"><b>${esc(s.dica)}</b></p>` : ''}
      ${botoes ? `<div class="linha-acoes" style="margin-top:8px;flex-wrap:wrap">${botoes}</div>` : ''}
      ${form ? `<div class="linha-acoes" style="flex-wrap:wrap;align-items:flex-end;margin-top:10px">
          <label class="campo">Nome da academia na EVO (DNS)<input class="ctrl" type="text" data-campo="dns" autocomplete="off" data-1p-ignore data-lpignore="true" spellcheck="false" maxlength="80"></label>
          <label class="campo">Chave de integração da EVO (token)<input class="ctrl" type="password" data-campo="token" autocomplete="new-password" data-1p-ignore data-lpignore="true" spellcheck="false" maxlength="200"></label>
          <button class="btn verde" data-acao-chave="salvar">Salvar e testar</button>
          ${abertos.has(u.id) ? '<button class="btn sec" data-acao-chave="cancelar">Cancelar</button>' : ''}</div>
        <p class="dica" style="margin-top:6px">${esc(AVISO)}</p>
        <div data-filial></div>` : ''}
      <p data-msg hidden style="margin-top:6px;color:var(--texto-perigo, #B42318)"></p>
    </div>`;
  };

  const desenhar = () => {
    el.innerHTML = (unidades || []).length ? unidades.map(bloco).join('') : '<p class="dica">Cadastre as unidades no passo 1: cada unidade tem a chave dela.</p>';
  };
  const redesenharBloco = (caixa) => {
    const u = (unidades || []).find((x) => x.id === caixa.dataset.u);
    if (u) caixa.outerHTML = bloco(u);
  };
  const travar = (caixa, sim) => caixa.querySelectorAll('button, select').forEach((x) => { x.disabled = sim; });
  const aviso = (caixa, texto) => { const m = caixa.querySelector('[data-msg]'); m.textContent = texto || ''; m.hidden = !texto; };

  async function salvar(caixa, unidade, idBranch) {
    const dnsEl = caixa.querySelector('[data-campo="dns"]'), tokEl = caixa.querySelector('[data-campo="token"]');
    if (!dnsEl || !tokEl) return;
    const dns = dnsEl.value.trim(), token = tokEl.value.trim();
    aviso(caixa, '');
    if (!dns || !token) return aviso(caixa, 'Preencha o DNS e o token.');
    const limpar = () => { dnsEl.value = ''; tokEl.value = ''; };
    travar(caixa, true);
    let r;
    try {
      r = await dados.evoChave('salvar', { unidade, dns, token, ...(idBranch != null ? { id_branch: idBranch } : {}) });
    } catch (e) {
      limpar(); travar(caixa, false);
      return aviso(caixa, e?.message || 'Não deu para salvar agora. Tente de novo em instantes.');
    }
    if (r?.precisa_filial) {
      // a chave ainda NÃO foi salva: os campos ficam preenchidos para salvar de novo, agora com a filial
      // (revisão final) sem filial marcada de antemão: o gestor escolhe (a 1ª da lista marcada sozinha levava duas unidades à mesma filial)
      const atual = chaveDe(unidade)?.filial;
      caixa.querySelector('[data-filial]').innerHTML = `<p style="margin-top:10px"><b>Esta chave enxerga mais de uma filial. Qual é esta unidade?</b></p>
        <div class="linha-acoes" style="flex-wrap:wrap;align-items:flex-end"><select class="ctrl" data-campo="filial"><option value="">Escolha a filial…</option>${(r.filiais || []).map((f) =>
          `<option value="${esc(String(f.id))}" ${f.id === atual ? 'selected' : ''}>${esc(f.nome || 'Filial')} (filial ${esc(String(f.id))})</option>`).join('')}</select>
          <button class="btn verde" data-acao-chave="salvar-filial">Salvar com esta filial</button></div>`;
      travar(caixa, false);
      if (r.erro) aviso(caixa, r.erro);   // ex.: a filial escolhida já é de outra unidade
      return;
    }
    limpar();
    if (r?.ok) {
      toast(r.rotinas ? 'Chave salva e testada. As rotinas desta unidade foram ligadas.' : 'Chave salva e testada.');
      abertos.delete(unidade);
      await aoMudar();
      return;
    }
    travar(caixa, false);
    aviso(caixa, r?.erro || 'A chave não foi salva.');
  }

  el.onclick = async (e) => {
    const b = e.target.closest('button[data-acao-chave]');
    if (!b || !el.contains(b)) return;
    const caixa = b.closest('[data-u]');
    const unidade = caixa.dataset.u;
    const acao = b.dataset.acaoChave;
    if (acao === 'trocar' || acao === 'cancelar') {
      if (acao === 'trocar') abertos.add(unidade); else abertos.delete(unidade);
      return redesenharBloco(caixa);
    }
    if (acao === 'salvar') return salvar(caixa, unidade, null);
    if (acao === 'salvar-filial') {
      const v = caixa.querySelector('[data-campo="filial"]')?.value;
      if (!v) return aviso(caixa, 'Escolha a filial desta unidade.');
      return salvar(caixa, unidade, Number(v));
    }
    if (acao === 'remover' && !(await confirmar('Remover a chave?', 'As rotinas desta unidade serão desligadas.', 'Remover'))) return;
    travar(caixa, true);
    try {
      if (acao === 'ligar') {
        await dados.salvarUnidade(unidade, { automacao_ativa: true });   // a trava do banco confere a chave (a frase já vem em português)
        toast('Rotinas ligadas nesta unidade.');
      } else if (acao === 'testar') {
        b.textContent = 'Testando…';
        const r = await dados.evoChave('testar', { unidade });
        if (r?.ok) toast('A EVO respondeu: a chave está funcionando.'); else toast(r?.erro || 'A chave não passou no teste.', 'erro');
      } else if (acao === 'remover') {
        const r = await dados.evoChave('remover', { unidade });
        if (r?.ok) toast('Chave removida.'); else toast(r?.erro || 'A chave não foi removida.', 'erro');
      }
      await aoMudar();
    } catch (err) {
      erro(err);
      if (caixa.isConnected) { travar(caixa, false); if (acao === 'testar') b.textContent = 'Testar de novo'; }
    }
  };

  desenhar();
}
