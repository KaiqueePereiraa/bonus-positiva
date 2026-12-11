// Seção "Equipe WasFit" do painel master (09/12/2026; desenho docs/specs/2026-12-09-equipe-wasfit-design.md, seção 3).
// Só dono e master veem (master.js só chama com podeVer(papel).equipe; o banco recusa os outros).
// Adicionar: e-mail que já tem cadastro vira Master depois de confirmar quem é (equipe_wasfit_promover em 2 passos, sem convite); e-mail novo recebe o
// convite por e-mail (convidar-usuario, caminho "equipe") e nasce na conta da equipe.
import { PAPEIS, acoesDaPessoa, situacao } from './equipe-regras.js?v=20261211164135';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CARREGANDO = '<span class="carregador mini" role="status"><span class="carregador-anel" aria-hidden="true"><img src="../assets/wasfit/logo-mark.png" alt=""></span><span>Carregando…</span></span>';
const COR = { ativo: 'verde', 'convite enviado': 'amarelo', desativado: 'inativa' };
const DICA_PAPEL = {
  suporte: 'Suporte: entra nas academias ativas e age como gestor geral lá dentro, sem ver valores nem cobranças. Use um e-mail novo.',
  master: 'Master: pode tudo o que o dono pode, menos mexer no dono. Se o e-mail já tem cadastro numa academia, a pessoa vira Master na hora (sem convite) e passa a ser gestor geral daquela academia.',
};

async function erroDe(error, data) {
  return data?.erro || (await error?.context?.json?.().catch(() => null))?.erro || error?.message || 'Não foi possível.';
}

export async function montarEquipe(el, sb) {
  const $ = (id) => document.getElementById(id);
  let pessoas = [];
  el.hidden = false;

  async function carregar() {
    $('eq-linhas').innerHTML = `<tr><td colspan="4" class="vazio">${CARREGANDO}</td></tr>`;
    const { data, error } = await sb.rpc('equipe_wasfit_lista');
    if (error) { $('eq-linhas').innerHTML = `<tr><td colspan="4" class="vazio">Não deu para carregar a equipe: ${esc(error.message)}</td></tr>`; return; }
    pessoas = data || [];
    $('eq-linhas').innerHTML = pessoas.map((p) => {
      const sit = situacao(p);
      const botoes = p.papel === 'dono' ? '<span class="dica">protegido</span>' : p.eu ? '<span class="dica">você</span>'
        : acoesDaPessoa(p).map((a) => {
          const rot = a === 'papel' ? (p.papel === 'master' ? 'Mudar para Suporte' : 'Mudar para Master')
            : { desativar: 'Desativar', reativar: 'Reativar', tirar: 'Tirar da equipe' }[a];
          return `<button class="btn sec" type="button" data-eq="${a}" data-id="${esc(p.id)}">${rot}</button>`;
        }).join('');
      return `<tr class="${p.ativo === false ? 'inativa' : ''}">
        <td><b>${esc(p.nome || p.email)}</b><span class="sub">${esc(p.email || '')}${p.academia ? ` · de ${esc(p.academia)}` : ''}</span></td>
        <td>${esc(PAPEIS[p.papel] || p.papel)}</td>
        <td><span class="saude ${COR[sit] || ''}">${esc(sit)}</span></td>
        <td class="acoes">${botoes}</td></tr>`;
    }).join('') || '<tr><td colspan="4" class="vazio">Ninguém na equipe ainda.</td></tr>';
  }

  $('eq-linhas').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-eq]');
    if (!b) return;
    const p = pessoas.find((x) => x.id === b.dataset.id);
    if (!p) return;
    const nome = p.nome || p.email;
    let chamada;
    if (b.dataset.eq === 'papel') {
      const novo = p.papel === 'master' ? 'suporte' : 'master';
      if (!confirm(`Mudar ${nome} para ${PAPEIS[novo]}?`)) return;
      chamada = sb.rpc('equipe_wasfit_papel', { p_id: p.id, p_papel: novo });
    } else if (b.dataset.eq === 'desativar') {
      if (!confirm(`Desativar ${nome}? A pessoa perde o acesso na hora. Nada é apagado e dá para reativar.`)) return;
      chamada = sb.rpc('equipe_wasfit_desativar', { p_id: p.id });
    } else if (b.dataset.eq === 'tirar') {
      if (!confirm(`Tirar ${nome} da equipe WasFit? Ele continua gestor geral da academia dele; mude em Usuários se precisar.`)) return;
      chamada = sb.rpc('equipe_wasfit_desativar', { p_id: p.id });
    } else {
      chamada = sb.rpc('equipe_wasfit_reativar', { p_id: p.id });
    }
    b.disabled = true;
    const { error } = await chamada;
    b.disabled = false;
    $('eq-msg').textContent = error ? error.message : '';
    if (!error) await carregar();
  });

  // ── Adicionar pessoa ──
  const dica = () => { $('eq-dica-papel').textContent = DICA_PAPEL[$('eq-papel').value] || ''; };
  $('eq-papel').addEventListener('change', dica);
  $('eq-add').addEventListener('click', () => { $('eq-form').reset(); $('eq-dlg-msg').textContent = ''; dica(); $('dlg-equipe').showModal(); });
  $('eq-form').addEventListener('submit', async (e) => {
    const botao = e.submitter;
    if (botao?.value !== 'adicionar') return;   // Cancelar fecha normalmente
    e.preventDefault();
    const nome = $('eq-nome').value.trim(), email = $('eq-email').value.trim().toLowerCase(), papel = $('eq-papel').value;
    if (nome.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) { $('eq-dlg-msg').textContent = 'Preencha o nome e o e-mail.'; return; }
    botao.disabled = true; $('eq-dlg-msg').textContent = 'Salvando…';
    try {
      let { data: pr, error: e1 } = await sb.rpc('equipe_wasfit_promover', { p_email: email, p_papel: papel });
      if (e1) throw new Error(e1.message);
      if (pr?.confirmar) {   // e-mail que já tem cadastro: mostra quem é antes de dar o master (revisão 09/12)
        if (!confirm(`Promover ${pr.nome || email}${pr.academia ? `, de ${pr.academia},` : ''} a Master da WasFit? Ele passa a ver e mudar todas as academias e vira gestor geral da academia dele.`)) {
          $('eq-dlg-msg').textContent = 'Nada mudou.';
          return;
        }
        ({ data: pr, error: e1 } = await sb.rpc('equipe_wasfit_promover', { p_email: email, p_papel: papel, p_confirmar: true }));
        if (e1) throw new Error(e1.message);
      }
      let aviso;
      if (pr?.existe) {
        aviso = `${email} já tinha cadastro${pr.academia ? ` em ${pr.academia}` : ''}: agora é Master e gestor geral de lá. Entra com a senha de sempre.`;
      } else {
        const redirectTo = new URL('../index.html', location.href).href;
        const { data: conv, error: e2 } = await sb.functions.invoke('convidar-usuario', { body: { email, nome, equipe: papel, redirectTo } });
        if (e2 || conv?.erro) throw new Error(await erroDe(e2, conv));
        aviso = `Convite enviado para ${email}: no e-mail tem o link para criar a senha.`;
      }
      $('dlg-equipe').close();
      await carregar();
      $('eq-msg').textContent = '';
      alert(aviso);
    } catch (err) {
      $('eq-dlg-msg').textContent = `Não deu certo: ${err?.message || err}`;
    } finally { botao.disabled = false; }
  });

  await carregar();
}
