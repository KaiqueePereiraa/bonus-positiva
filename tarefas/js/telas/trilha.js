// Primeiros passos (trilha do 1º acesso, 27/11/2026): quando o administrador geral de uma academia nova entra e ela ainda não
// está configurada, a Central abre aqui. Cada passo fica salvo (conta_trilha) e dá para voltar de onde parou; tudo continua
// editável depois em Configurações e no Bônus → Configurações. O master também pode entrar na academia e ajudar.
// Banco: migração 401 (trilha_estado, trilha_salvar, trilha_academia, trilha_unidade_salvar/_remover, trilha_ativar).
// 21/12/2026 (Kaique: "pode corrigir"): pergunta se usa o app da WasFit (sem ele, WhatsApp e Kanban saem), logo por arquivo,
// nome da EVO obrigatório para consultora, convites guardados até ativar, mensagem pronta para o suporte da EVO, planos da EVO
// no Bônus (499) e o que mais dá para configurar na Revisão. Regras em ../trilha-regras.js.
import * as dados from '../dados.js?v=20261227235759';
import { esc, toast, erro, carregando, confirmar, modal } from '../ui.js?v=20261227235759';
import { montarEditorBonus } from '../../../shared/bonus-config-editor.js?v=20261227235759';
import { cartaoChaves } from './_evo-chave.js?v=20261227235759';
import { continuarPassoEvo } from '../evo-chave-regras.js?v=20261227235759';
import { blocoLigarBonus } from './_bonus-ligar.js?v=20261227235759';
import { montarEditorCadencia } from './_cadencia-editor.js?v=20261227235759';
import { textoCadencia, configComCadencia } from '../cadencia.js?v=20261227235759';
import { MODOS_PROFESSORES, limitePrazo, lerPrazo, resumoTrilhaProfessores } from '../professores-regras.js?v=20261227235759';
import { montarBonusProfessores } from './_professores-config.js?v=20261227235759';
import { cartaoEnvio, whatsappEstado, resumoEnvio } from './_whatsapp-envio.js?v=20261227235759';
import { usaWasfit, usaWasfitMarcado, passosVisiveis, passosPendentes, perfilDoConvite, juntarPendente, tirarPendente, enviarPendentes, mensagemSuporteEvo,
  checarLogo, caminhoLogo } from '../trilha-regras.js?v=20261227235759';
import { faltaNomeNaEvo, nomeForaDaEvo } from '../nomes-evo.js?v=20261227235759';
import { montarEmpresa } from './_empresa.js?v=20261227235759';   // 590 (27/12/2026): CNPJ obrigatório no passo Academia

const PASSOS = [
  { id: 'academia', titulo: 'Academia', frase: 'Nome, logo e unidades. Unidades que trabalham juntas formam uma equipe.' },
  { id: 'equipe', titulo: 'Equipe', frase: 'Convide as consultoras e os coordenadores. Cada pessoa recebe um e-mail para criar a senha.' },
  { id: 'evo', titulo: 'EVO', frase: 'Coloque a chave da EVO de cada unidade. Ela é testada na hora e guardada com segurança.' },
  { id: 'listas', titulo: 'Listas automáticas', frase: 'Escolha quais listas a Central monta sozinha com os dados da EVO.' },
  { id: 'professores', titulo: 'Professores', frase: 'O que a academia tem (natação, academia ou as duas) e o prazo do treino que gera atenção.' },
  { id: 'bonus', titulo: 'Bônus', frase: 'Valor de cada plano, metas da semana, divisão e extras.' },
  { id: 'whatsapp', titulo: 'WhatsApp', frase: 'Cadastre o número da academia que manda as mensagens da equipe e dos alunos.' },   // 462
  { id: 'kanban', titulo: 'Kanban da WasFit', frase: 'Ligue o kanban da WasFit à Central pelo endereço (webhook) de cada unidade.' },
  { id: 'revisao', titulo: 'Revisão', frase: 'Confira tudo e ative a academia.' },
];
const ROTINAS = [
  ['nao_fechou', 'Por que não fechou?', 'Interessados parados há 5 dias, todo dia útil.'],
  ['risco', 'Risco de abandono', null],   // texto vem da cadência da academia (textoCadencia), 02/12/2026
  ['renovacao', 'Renovação de contratos', 'A vencer e venceu sem renovar, toda segunda.'],
  ['relacionamento', 'Relacionamento', 'Primeiros 90 dias, quem cancelou e ex-alunos, toda segunda.'],
  ['inadimplencia', 'Inadimplentes', 'Dívida em aberto há mais de 3 dias, toda quinta.'],
  ['assinatura', 'Assinatura do contrato', 'Quem ainda não assinou o contrato, todo dia útil.'],
  ['resultados', 'Resultado dos contatos', 'Confere de madrugada quem pagou, voltou ou se matriculou (não manda mensagem).'],
  ['lembrete_experimental', 'Lembrete da aula experimental', 'Manda WhatsApp de verdade para os interessados (véspera e 2 horas antes), pelo número da unidade ou o geral da academia (passo WhatsApp).'],
];
const GRUPOS = ['', 'A', 'B', 'C', 'D', 'E', 'F'];
const nomeGrupo = (g) => (g ? `Equipe ${GRUPOS.indexOf(g)}` : 'Sozinha');
const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

export async function render(el, ctx, params = []) {
  let t = await dados.trilhaEstado();
  if (!t.pode_editar) {
    el.innerHTML = '<div class="cartao"><p>Os primeiros passos da academia são feitos pelo administrador geral.</p></div>';
    return;
  }
  const feito = (id) => (t.feitos || []).includes(id);
  // sem o app da WasFit, WhatsApp e Kanban saem da trilha: passo escondido vai para o próximo que aparece
  const visiveis = () => passosVisiveis(PASSOS, usaWasfit(t));
  const ajustar = (id) => (visiveis().some((p) => p.id === id) ? id
    : PASSOS.slice(PASSOS.findIndex((p) => p.id === id)).find((p) => visiveis().some((v) => v.id === p.id))?.id || 'revisao');
  let atual = ajustar(PASSOS.some((p) => p.id === params[0]) ? params[0] : t.configurada ? 'revisao' : t.passo || 'academia');

  const irPara = (id) => { atual = ajustar(id); history.replaceState(null, '', `#/trilha/${atual}`); desenhar(); window.scrollTo(0, 0); };
  const proximo = () => { const vs = visiveis(); irPara(vs[Math.min(vs.findIndex((p) => p.id === atual) + 1, vs.length - 1)].id); };
  const concluir = async (dadosPasso = {}) => { t = await dados.trilhaSalvar(atual, dadosPasso, true); proximo(); };

  function topo() {
    const vs = visiveis();
    const i = vs.findIndex((p) => p.id === atual);
    return `<div class="cartao" style="margin-bottom:14px">
      <p style="margin-bottom:10px">${t.configurada ? '✅ <b>Academia ativa.</b> Você pode rever qualquer passo; tudo também fica em Configurações e no Bônus → Configurações.'
        : `Bem-vindo ao WasFit Hub! Em ${vs.length} passos a <b>${esc(t.conta?.nome || 'sua academia')}</b> fica pronta. Pode parar quando quiser: continua daqui.`}</p>
      <div class="linha-acoes" style="flex-wrap:wrap;gap:6px">${vs.map((p, k) => `<button class="btn ${p.id === atual ? 'verde' : 'sec'} peq" data-passo="${p.id}">${feito(p.id) ? '✓ ' : `${k + 1}. `}${esc(p.titulo)}</button>`).join('')}</div>
      <p class="dica" style="margin-top:10px"><b>Passo ${i + 1} de ${vs.length} — ${esc(vs[i].titulo)}.</b> ${esc(vs[i].frase)}</p>
      ${t.configurada ? '' : '<p style="margin-top:8px"><button class="btn sec peq" data-depois="1">Fazer depois</button> <span class="dica">a trilha volta a abrir no próximo acesso</span></p>'}</div>`;
  }
  const rodape = (rotulo = 'Salvar e continuar', pular = true) => `<div class="linha-acoes" style="margin-top:14px">
    <button class="btn verde" data-salvar="1">${rotulo}</button>${pular ? '<button class="btn sec" data-pular="1">Pular por agora</button>' : ''}</div>`;

  // ── 1. Academia ──
  async function passoAcademia(box) {
    let linhas = (t.unidades || []).map((u) => ({ id: u.id, nome: u.nome, grupo: u.grupo || '' }));
    if (!linhas.length) linhas = [{ id: null, nome: '', grupo: '' }];
    const removidas = [];
    const desenharUn = () => {
      box.querySelector('#tr-unidades').innerHTML = linhas.map((u, k) => `<tr data-k="${k}">
        <td><input class="ctrl" data-campo="nome" value="${esc(u.nome)}" placeholder="Nome da unidade (ex.: Centro)"></td>
        <td><select class="ctrl" data-campo="grupo">${GRUPOS.map((g) => `<option value="${g}" ${g === u.grupo ? 'selected' : ''}>${nomeGrupo(g)}</option>`).join('')}</select></td>
        <td>${t.configurada ? '' : '<button class="btn sec peq" data-tirar="1">Tirar</button>'}</td></tr>`).join('');
    };
    const usa = usaWasfitMarcado(t);   // sem resposta ainda = nenhuma opção marcada (cliente do app da WasFit no Asaas: Sim, 27/12/2026)
    // logo: arquivo (vai para a pasta "logos", 499) ou, se preferir, o endereço https de uma imagem
    const campoLogo = (tipo, id, rotulo, atual) => `<div class="campo" style="margin-top:12px"><span>${rotulo} <span class="dica">opcional — PNG, JPG ou WEBP até 1 MB</span></span>
        <div class="linha-acoes" style="flex-wrap:wrap;align-items:center;gap:10px;margin-top:4px">
          <img data-ver="${id}" alt="" style="max-height:44px;max-width:180px;${atual ? '' : 'display:none'}" src="${esc(atual)}">
          <input type="file" accept="image/png,image/jpeg,image/webp" data-logo="${tipo}" data-alvo="${id}"></div>
        <details style="margin-top:6px"><summary class="dica" style="cursor:pointer">ou cole o endereço da imagem</summary>
          <input class="ctrl" id="${id}" value="${esc(atual)}" placeholder="https://…/logo.png" style="margin-top:6px"></details></div>`;
    const https = (v) => (/^https:/.test(v || '') ? v : '');
    box.innerHTML = `<div class="cartao">
      <label class="campo">Nome da academia<input class="ctrl" id="tr-nome" value="${esc(t.conta?.nome || '')}" maxlength="80"></label>
      <fieldset class="campo" style="border:0;padding:0;margin:14px 0"><legend><b>A academia usa o app da WasFit (atendimento no WhatsApp)?</b></legend>
        <label style="display:block;margin:6px 0;cursor:pointer"><input type="radio" name="tr-usa-wasfit" value="sim" ${usa === true ? 'checked' : ''}> <b>Sim.</b>
          <span class="dica">A Central manda os avisos da equipe pelo WhatsApp e acompanha o kanban da WasFit.</span></label>
        <label style="display:block;margin:6px 0;cursor:pointer"><input type="radio" name="tr-usa-wasfit" value="nao" ${usa === false ? 'checked' : ''}> <b>Não.</b>
          <span class="dica">Os avisos ficam só na Central e os passos WhatsApp e Kanban saem daqui. Dá para mudar depois neste passo.</span></label></fieldset>
      ${campoLogo('claro', 'tr-logo', 'Logo (para fundo claro)', https(t.conta?.logo_claro))}
      ${campoLogo('escuro', 'tr-logo-esc', 'Logo para o modo escuro', https(t.conta?.logo_escuro))}
      <div id="tr-empresa"></div>
      <h3 style="margin:16px 0 6px">Unidades</h3>
      <p class="dica">Unidades com a mesma equipe dividem as listas entre as consultoras e, no Bônus, têm a meta e o bônus de equipe juntos. Unidade que trabalha sozinha: "Sozinha".</p>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Equipe</th><th></th></tr></thead><tbody id="tr-unidades"></tbody></table></div>
      <button class="btn sec peq" id="tr-mais-un" style="margin-top:8px">+ Unidade</button>
      ${t.configurada ? '<p class="dica" style="margin-top:6px">Academia já ativa: unidade nova entra em <a href="#/plano">Plano e pagamento</a> (o valor muda por unidade).</p>' : ''}
      ${rodape('Salvar e continuar', false)}</div>`;
    desenharUn();
    const empresa = await montarEmpresa(box.querySelector('#tr-empresa'));
    box.querySelector('#tr-unidades').addEventListener('input', (e) => {
      const tr = e.target.closest('tr'); if (!tr) return;
      linhas[+tr.dataset.k][e.target.dataset.campo] = e.target.value;
    });
    box.querySelector('#tr-unidades').addEventListener('click', (e) => {
      if (!e.target.dataset.tirar) return;
      const k = +e.target.closest('tr').dataset.k;
      if (linhas[k].id) removidas.push(linhas[k].id);
      linhas.splice(k, 1);
      if (!linhas.length) linhas.push({ id: null, nome: '', grupo: '' });
      desenharUn();
    });
    box.querySelector('#tr-mais-un').onclick = () => { linhas.push({ id: null, nome: '', grupo: '' }); desenharUn(); };
    box.querySelectorAll('[data-logo]').forEach((inp) => inp.addEventListener('change', async () => {
      const arq = inp.files?.[0];
      if (!arq) return;
      const problema = checarLogo(arq);
      if (problema) { inp.value = ''; return toast(problema, 'erro'); }
      if (!t.conta?.id) return toast('Não deu para achar a academia. Recarregue a página e tente de novo.', 'erro');
      inp.disabled = true;
      try {
        const url = await dados.subirLogo(caminhoLogo(t.conta.id, inp.dataset.logo, arq), arq);
        box.querySelector(`#${inp.dataset.alvo}`).value = url;
        const ver = box.querySelector(`[data-ver="${inp.dataset.alvo}"]`); ver.src = url; ver.style.display = '';
        toast('Logo enviada. Clique em "Salvar e continuar" para guardar.');
      } catch (err) { erro(err); }
      inp.disabled = false;
    }));
    box.querySelector('[data-salvar]').onclick = async (e) => {
      const nome = box.querySelector('#tr-nome').value.trim();
      const validas = linhas.filter((u) => u.nome.trim());
      if (nome.length < 2) return toast('Escreva o nome da academia.', 'erro');
      if (!validas.length) return toast('Cadastre pelo menos uma unidade.', 'erro');
      const resposta = box.querySelector('input[name="tr-usa-wasfit"]:checked')?.value;
      if (!resposta) return toast('Responda se a academia usa o app da WasFit.', 'erro');
      e.target.disabled = true;
      if (!(await empresa.salvar())) { e.target.disabled = false; return; }
      try {
        await dados.trilhaAcademia(nome, box.querySelector('#tr-logo').value.trim(), box.querySelector('#tr-logo-esc').value.trim());
        for (const id of removidas) await dados.trilhaUnidadeRemover(id);
        for (const u of validas) u.id = await dados.trilhaUnidadeSalvar(u.id, u.nome.trim(), u.grupo || null);
        await concluir({ unidades: validas.length, usa_wasfit: resposta === 'sim' });
      } catch (err) { erro(err); e.target.disabled = false; }
    };
  }

  // ── 2. Equipe ──
  // 21/12/2026: antes de ativar, o convite fica guardado (dados.equipe.pendentes) e sai ao ativar — quem entrava antes via a
  // Central vazia. Nome da EVO obrigatório para consultora (é por ele que o Bônus acha as vendas). Academia ativa: sai na hora.
  async function passoEquipe(box) {
    const [todos, nomes] = await Promise.all([dados.perfis().catch(() => []), dados.nomesVendasEvo().catch(() => [])]);
    const perfis = todos.filter((p) => p.ativo);
    const un = t.unidades || [];
    const nomeUn = (id) => un.find((u) => u.id === id)?.nome || '—';
    const ativa = !!t.configurada;
    const pendentes = t.dados?.equipe?.pendentes || [];
    const papel = (p) => (p.papel_tarefas === 'admin' ? 'Coordenador' : 'Consultora');
    box.innerHTML = `<div class="cartao">
      <h3 style="margin-bottom:6px">Quem já está na equipe (${perfis.length})</h3>
      ${perfis.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pessoa</th><th>Papel</th><th>Unidade</th></tr></thead><tbody>
        ${perfis.map((p) => `<tr><td class="nome">${esc(p.nome || p.email)}<span class="sub">${esc(p.email || '')}</span></td><td>${p.super_admin ? 'Admin geral' : p.papel_tarefas === 'admin' ? 'Coordenador' : 'Consultora'}</td><td>${esc(nomeUn(p.unidade))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="dica">Ninguém ainda.</p>'}
      ${pendentes.length ? `<h3 style="margin:16px 0 6px">${ativa ? 'Convites que não saíram' : 'Convites guardados'} (${pendentes.length})</h3>
        <p class="dica">${ativa ? 'Estes convites não saíram quando a academia foi ativada. Mande de novo (se for o limite de e-mails, espere uma hora).'
          : 'Saem por e-mail quando você ativar a academia (último passo): assim a equipe já entra com a Central pronta.'}</p>
        <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pessoa</th><th>Papel</th><th>Unidade</th><th>Nome na EVO</th><th></th></tr></thead><tbody>
        ${pendentes.map((p) => `<tr><td class="nome">${esc(p.perfil?.nome || p.email)}<span class="sub">${esc(p.email)}${p.erro ? ` · não saiu: ${esc(p.erro)}` : ''}</span></td>
          <td>${papel(p.perfil || {})}</td><td>${esc(nomeUn(p.perfil?.unidade))}</td><td>${esc(p.perfil?.nome_evo || '—')}</td>
          <td><button class="btn sec peq" data-tirar-convite="${esc(p.email)}">Tirar</button></td></tr>`).join('')}</tbody></table></div>
        <button class="btn sec peq" id="cv-mandar" style="margin-top:8px">${ativa ? 'Mandar de novo' : 'Mandar os convites agora'}</button>` : ''}
      <h3 style="margin:16px 0 6px">Convidar</h3>
      <div class="linha-acoes" style="flex-wrap:wrap;align-items:flex-end">
        <label class="campo">Nome<input class="ctrl" id="cv-nome" placeholder="Nome e sobrenome"></label>
        <label class="campo">E-mail<input class="ctrl" id="cv-email" type="email" placeholder="pessoa@email.com"></label>
        <label class="campo">Papel<select class="ctrl" id="cv-papel"><option value="consultora">Consultora</option><option value="admin">Coordenador</option></select></label>
        <label class="campo">Unidade<select class="ctrl" id="cv-unidade">${un.map((u) => `<option value="${esc(u.id)}">${esc(u.nome)}</option>`).join('')}</select></label>
        <label class="campo">Nome na EVO<input class="ctrl" id="cv-evo" list="tr-nomes-evo" placeholder="COMO ESTÁ NA EVO"></label>
        <button class="btn verde" id="cv-enviar">${ativa ? 'Enviar convite' : 'Adicionar à equipe'}</button></div>
      ${nomes.length ? `<datalist id="tr-nomes-evo">${nomes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}
      <p class="dica" style="margin-top:8px"><b>Nome na EVO:</b> escreva igual aparece nas vendas da EVO (é por ele que o Bônus e a Central acham as vendas e os cadastros).
        Obrigatório para consultora; coordenador só se também vende.${nomes.length ? ' Ao escrever, aparecem os nomes que já estão na EVO.' : ''}</p>
      <p class="dica" style="margin-top:6px">${ativa ? 'O convite chega por e-mail com o link para criar a senha.' : 'Cada pessoa recebe um e-mail com o link para criar a senha quando a academia for ativada.'}
        Para mudar papéis, unidades e a ordem da divisão depois: Configurações → Usuários.</p>
      ${rodape('Continuar', true)}</div>`;
    const guardar = async (lista) => { t = await dados.trilhaSalvar('equipe', { pendentes: lista }, false); };
    const mandar = async (lista) => {
      const r = await enviarPendentes(lista, dados.convidar);
      await guardar(r.falhas);
      if (r.enviados.length) toast(`${r.enviados.length} convite(s) enviado(s).`);
      if (r.falhas.length) toast(`${r.falhas.length} convite(s) não saíram: ${r.falhas[0].erro}`, 'erro');
    };
    box.querySelector('#cv-enviar').onclick = async (e) => {
      const nome = box.querySelector('#cv-nome').value.trim(), email = box.querySelector('#cv-email').value.trim();
      const papelEsc = box.querySelector('#cv-papel').value, unidade = box.querySelector('#cv-unidade').value;
      if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Preencha o nome e um e-mail válido.', 'erro');
      if (!unidade) return toast('Cadastre as unidades no passo 1 antes de convidar.', 'erro');
      const ordem = Math.max(0, ...perfis.map((p) => p.ordem_rodizio || 0), ...pendentes.map((p) => p.perfil?.ordem_rodizio || 0)) + 1;
      const perfil = perfilDoConvite({ nome, papel: papelEsc, unidade, evo: box.querySelector('#cv-evo').value, ordem });
      const falta = faltaNomeNaEvo(perfil);
      if (falta) { toast(falta, 'erro'); box.querySelector('#cv-evo').focus(); return; }
      if (perfil.nome_evo && nomeForaDaEvo({ ...perfil, nome_bonus: perfil.nome_evo }, nomes)
        && !(await confirmar('Esse nome não aparece na EVO', `Não achei "${perfil.nome_evo}" nas vendas nem nos cadastros da EVO dos últimos meses. Se estiver diferente da EVO, o Bônus não acha as vendas. Continuar mesmo assim?`, 'Continuar'))) return;
      e.target.disabled = true;
      try {
        if (ativa) { await dados.convidar(email, perfil); toast(`Convite enviado para ${email}.`); }
        else {
          const r = juntarPendente(pendentes, { email, perfil }, todos.map((p) => p.email));
          if (r.erro) { toast(r.erro, 'erro'); e.target.disabled = false; return; }
          await guardar(r.lista);
          toast(`${nome} entra na equipe quando a academia for ativada.`);
        }
        await passoEquipe(box);
      } catch (err) { erro(err); e.target.disabled = false; }
    };
    box.querySelectorAll('[data-tirar-convite]').forEach((b) => { b.onclick = async () => {
      b.disabled = true;
      try { await guardar(tirarPendente(pendentes, b.dataset.tirarConvite)); await passoEquipe(box); } catch (err) { erro(err); b.disabled = false; }
    }; });
    box.querySelector('#cv-mandar')?.addEventListener('click', async (e) => {
      if (!ativa && !(await confirmar('Mandar os convites agora?', 'A academia ainda não está ativa: quem entrar agora vê a Central vazia até você ativar (último passo). Mandar mesmo assim?', 'Mandar agora'))) return;
      e.target.disabled = true;
      try { await mandar(pendentes); await passoEquipe(box); } catch (err) { erro(err); e.target.disabled = false; }
    });
    ligarRodape(box, () => concluir({ pessoas: perfis.length }));
  }

  // ── 3. EVO (plano A, 02/12/2026: o gestor coloca a chave de cada unidade; ela é testada na hora e vai para o cofre) ──
  function passoEvo(box) {
    box.innerHTML = `<div class="cartao">
      <p>Para a Central ler as vendas, os alunos e as listas, cada unidade precisa da <b>chave de integração (API) da EVO</b>.
        Coloque abaixo a chave de cada unidade: ela é testada na hora e fica guardada no cofre da plataforma.</p>
      <details style="margin-top:10px" ${(t.chaves || []).some((c) => c.ok) ? '' : 'open'}><summary style="cursor:pointer"><b>Não tem a chave?</b> Peça ao suporte da EVO (mensagem pronta)</summary>
        <p class="dica" style="margin:8px 0 6px">Mande esta mensagem ao suporte da EVO (chat ou e-mail). Eles respondem com o <b>DNS</b> e o <b>token</b> de cada
          unidade: o DNS vai no campo "Nome da academia na EVO" e o token no campo "Chave de integração".</p>
        <textarea class="ctrl" id="tr-msg-evo" rows="4" readonly style="width:100%">${esc(mensagemSuporteEvo(t.conta?.nome, t.unidades || []))}</textarea>
        <button class="btn sec peq" id="tr-copiar-msg" style="margin-top:6px">Copiar a mensagem</button></details>
      <div id="tr-chaves" style="margin-top:12px"></div>
      ${rodape('Salvar e continuar', true)}</div>`;
    box.querySelector('#tr-copiar-msg').onclick = async () => {
      try { await navigator.clipboard.writeText(box.querySelector('#tr-msg-evo').value); toast('Mensagem copiada. Cole no chat ou no e-mail do suporte da EVO.'); }
      catch { box.querySelector('#tr-msg-evo').select(); toast('Não deu para copiar sozinho: a mensagem ficou selecionada, copie com Ctrl+C.', 'erro'); }
    };
    cartaoChaves(box.querySelector('#tr-chaves'), {
      unidades: t.unidades || [], chaves: t.chaves || [], ativada: !!t.configurada,
      aoMudar: async () => { t = await dados.trilhaEstado(); passoEvo(box); },
    });
    // (revisão final) chave digitada e não salva segura o passo; sem chave conectada, segue sem ✓
    ligarRodape(box, async () => {
      const digitadas = [...box.querySelectorAll('#tr-chaves [data-u]')]
        .filter((c) => [...c.querySelectorAll('[data-campo="dns"], [data-campo="token"]')].some((i) => i.value.trim())).length;
      const conectadas = (t.chaves || []).filter((c) => c.ok).length;
      const r = continuarPassoEvo(digitadas, conectadas);
      if (r.bloquear) { toast(r.bloquear, 'erro'); box.querySelector('[data-salvar]').disabled = false; return; }
      if (r.feito) return concluir({ com_chave: conectadas });
      t = await dados.trilhaSalvar('evo', { com_chave: 0 }, false); proximo();
    });
  }

  // ── 4. Listas automáticas ──
  function passoListas(box) {
    const ligadas = t.listas || {};
    // o lembrete manda WhatsApp pelo app da WasFit: sem o app ele fica desligado (21/12/2026)
    const semApp = (id) => id === 'lembrete_experimental' && !usaWasfit(t);
    // risco (plano D, 02/12/2026): os contatos (dias sem vir + mensagem de cada um) se ajustam aqui mesmo
    const textoRisco = () => `${textoCadencia(ctx.controles?.risco?.config?.cadencia)}, toda quarta.`;
    box.innerHTML = `<div class="cartao">
      <p class="dica" style="margin-bottom:10px">Elas só começam a rodar quando as chaves da EVO estiverem prontas. Dá para ligar ou desligar quando quiser em Configurações → EVO.</p>
      ${ROTINAS.map(([id, titulo, texto]) => `<label style="display:flex;gap:10px;align-items:flex-start;margin-bottom:${id === 'risco' ? 4 : 10}px">
        <input type="checkbox" data-rotina="${id}" ${ligadas[id] && !semApp(id) ? 'checked' : ''} ${semApp(id) ? 'disabled' : ''} style="margin-top:3px">
        <span><b>${esc(titulo)}</b><br><span class="dica"${id === 'risco' ? ' id="tr-risco-texto"' : ''}>${esc(id === 'risco' ? textoRisco() : texto)}</span>
          ${semApp(id) ? '<br><span class="dica"><b>Desligado:</b> precisa do app da WasFit (WhatsApp), e a academia não usa. Mude no passo 1 se passar a usar.</span>' : ''}</span></label>
        ${id === 'risco' ? `<div style="margin:0 0 12px 26px"><button type="button" class="btn sec peq" id="tr-ajustar-cadencia">Ajustar os contatos e as mensagens</button>
          <div id="tr-cadencia" style="margin-top:10px" hidden></div></div>` : ''}`).join('')}
      ${rodape('Salvar e continuar', true)}</div>`;
    const cadBox = box.querySelector('#tr-cadencia');
    let editor = null;
    box.querySelector('#tr-ajustar-cadencia').onclick = (e) => {
      // .btn tem display próprio, que vence o atributo hidden: esconde pelo estilo (um 2º clique apagaria o que foi digitado)
      e.currentTarget.style.display = 'none'; cadBox.hidden = false;
      editor = montarEditorCadencia(cadBox, {
        cadencia: ctx.controles?.risco?.config?.cadencia,
        aoSalvar: async (lista) => {
          const config = configComCadencia(ctx.controles?.risco?.config, lista);
          await dados.atualizarControle('risco', { config });
          if (ctx.controles?.risco) ctx.controles.risco.config = config;
          box.querySelector('#tr-risco-texto').textContent = textoRisco();
          toast('Contatos do risco salvos. Valem a partir da próxima quarta.');
        },
      });
    };
    ligarRodape(box, async () => {
      // contatos mexidos e não salvos: "Salvar e continuar" grava também; cadência com erro avisa e o passo não segue
      if (editor?.pendente() && !(await editor.gravar())) { box.querySelector('[data-salvar]').disabled = false; return; }
      const marcadas = [];
      for (const [id] of ROTINAS) {
        const v = box.querySelector(`[data-rotina="${id}"]`).checked;
        if (v) marcadas.push(id);
        if (!!ligadas[id] !== v) await dados.salvarConfig(`evo_auto_${id}`, v);
      }
      await concluir({ ligadas: marcadas });
    });
  }

  // ── 5. Professores (Kaique, 03/12/2026: o prazo de 45 dias é o padrão da plataforma; aqui a academia mantém ou troca) ──
  async function passoProfessores(box) {
    const cfg = await dados.config();
    const modo = ['grade', 'ambos'].includes(cfg.professores_modo) ? cfg.professores_modo : 'carteira';
    const limite = limitePrazo(cfg.treino_prazo_atencao);
    box.innerHTML = `<div class="cartao">
      <p>Define como as telas Professores e Treinos dos alunos acompanham cada professor: a retenção dos alunos e, na academia, os treinos montados na EVO.</p>
      ${MODOS_PROFESSORES.map((m) => `<label style="display:block;margin:14px 0;cursor:pointer">
        <input type="radio" name="tr-prof-modo" value="${m.id}" ${m.id === modo ? 'checked' : ''}> <b>${esc(m.nome)}</b>
        <span class="dica" style="display:block;margin:4px 0 0 24px">${esc(m.descricao)}</span></label>`).join('')}
      <div id="tr-prof-prazo-box" style="margin:6px 0 4px;${modo === 'grade' ? 'display:none' : ''}">
        <label class="campo">Prazo do treino que gera atenção (dias)<input class="ctrl" type="number" id="tr-prof-prazo" min="7" max="365" step="1" value="${limite}" style="max-width:120px"></label>
        <p class="dica">Treino montado com prazo (validade − início) maior que esse número aparece no Painel para você perguntar o motivo ao professor.
          O padrão é 45 dias: mantenha ou troque. Dá para mudar depois em Configurações → Professores.</p>
      </div>
      <div id="tr-prof-bonus" style="margin-bottom:14px"></div>
      ${rodape('Salvar e continuar', true)}</div>`;
    montarBonusProfessores(box.querySelector('#tr-prof-bonus'));   // 07/12/2026: começa desligado; a academia pode ligar aqui (botão próprio)
    const caixa = box.querySelector('#tr-prof-prazo-box');
    box.querySelectorAll('input[name="tr-prof-modo"]').forEach((r) => r.addEventListener('change', () => {
      caixa.style.display = r.value === 'grade' && r.checked ? 'none' : '';
    }));
    ligarRodape(box, async () => {
      const v = box.querySelector('input[name="tr-prof-modo"]:checked')?.value || 'carteira';
      const lido = lerPrazo(box.querySelector('#tr-prof-prazo').value);
      if (v !== 'grade' && lido.erro) { toast(lido.erro, 'erro'); box.querySelector('[data-salvar]').disabled = false; return; }
      await dados.salvarConfig('professores_modo', v);
      if (v !== 'grade' && lido.dias !== limite) await dados.salvarConfig('treino_prazo_atencao', lido.dias);
      await concluir({ modo: v, prazo: v === 'grade' ? null : lido.dias });
    });
  }

  // ── 6. Bônus ──
  async function passoBonus(box) {
    box.innerHTML = `<div class="cartao"><p style="margin-bottom:12px">Monte as regras do Bônus: valor de cada plano (como aparece na EVO), o que conta para a meta,
      a divisão entre quem cadastra e quem converte, as faixas da semana e os extras. Com as regras salvas, ligue o Bônus logo abaixo.
      Dá para mudar quando quiser em Configurações → Bônus.</p><p class="dica" id="tr-planos-evo" style="margin-bottom:10px"></p><div id="tr-bonus">${carregando()}</div>
      <div id="tr-ligar" style="margin-top:14px"></div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn sec" data-pular="1">${feito('bonus') ? 'Continuar' : 'Pular por agora'}</button></div></div>`;
    const [versoes, planosEvo] = await Promise.all([dados.bonusConfigLer(true).catch(() => []), dados.bonusPlanosEvo().catch(() => [])]);
    const editor = montarEditorBonus(box.querySelector('#tr-bonus'), {
      versoes, unidades: t.unidades || [], hoje: hojeSP(), podeSalvar: true, planosEvo,
      salvar: (mes, regras) => dados.bonusConfigSalvar(mes, regras),
      // (02/12/2026, plano B) fica no passo depois de salvar, para o gestor ligar o Bônus ali mesmo (antes ia direto ao próximo)
      aoSalvar: async (_v, mes) => { toast('Regras do Bônus salvas.'); try { t = await dados.trilhaSalvar('bonus', { salvo: mes }, true); await desenhar(); } catch (err) { erro(err); } },
    });
    blocoLigarBonus(box.querySelector('#tr-ligar'), { ligado: !!t.conta?.bonus_ativo, temRegras: !!t.tem_bonus_config,
      aoMudar: async () => { t = await dados.trilhaEstado(); passoBonus(box); } });
    box.querySelector('[data-pular]').onclick = async () => { try { if (feito('bonus')) proximo(); else { t = await dados.trilhaSalvar('bonus', { pulado: true }, false); proximo(); } } catch (err) { erro(err); } };
    buscarPlanosEvo(box.querySelector('#tr-planos-evo'), planosEvo, editor);
  }

  // planos da EVO (499): com a chave e sem nenhum plano ainda, pede o catálogo na hora e põe na lista do editor quando chegar
  async function buscarPlanosEvo(aviso, planosEvo, editor) {
    const temChave = (t.chaves || []).some((c) => c.ok);
    if (planosEvo.length) { aviso.textContent = `Ao escrever o nome do plano, aparecem os ${planosEvo.length} planos da EVO para escolher.`; return; }
    if (!temChave) { aviso.textContent = 'Sem a chave da EVO (passo 3), escreva o nome de cada plano como ele aparece nas vendas da EVO.'; return; }
    let r = null;
    try { r = await dados.trilhaBuscarPlanos(); } catch { /* segue: escreve à mão */ }
    if (!r?.pedido && r?.motivo !== 'aguarde') { aviso.textContent = 'Escreva o nome de cada plano como ele aparece nas vendas da EVO.'; return; }
    aviso.innerHTML = `${carregando('Buscando os planos na EVO (leva até 1 minuto)…', 'mini')}`;
    for (let k = 0; k < 12; k++) {
      await new Promise((ok) => setTimeout(ok, 8000));
      if (!document.body.contains(aviso)) return;   // o gestor saiu do passo
      const lista = await dados.bonusPlanosEvo().catch(() => []);
      if (lista.length) {
        editor?.definirPlanosEvo?.(lista);
        aviso.textContent = `Chegaram os ${lista.length} planos da EVO: ao escrever o nome do plano, eles aparecem para escolher.`;
        return;
      }
    }
    aviso.textContent = 'A EVO não respondeu agora. Escreva o nome de cada plano como ele aparece nas vendas da EVO (a lista chega amanhã cedo).';
  }

  // ── 7. WhatsApp (462, 14/12/2026): o número da academia que manda as mensagens; sem ele, nada sai ──
  async function passoWhatsapp(box) {
    box.innerHTML = `<div id="tr-wa">${carregando()}</div><div class="cartao">
      <p class="dica" style="margin-bottom:8px">Este passo precisa do app da WasFit. Se precisar, a equipe da WasFit faz este passo com você.</p>
      <p class="dica">Academia nova começa em <b>modo teste</b>: enquanto ele estiver ligado, as mensagens da equipe vão só para o
        WhatsApp do gestor. O envio real, o teste e a lista dos envios ficam em Configurações → WhatsApp.</p>
      ${rodape('Salvar e continuar', true)}</div>`;
    await cartaoEnvio(box.querySelector('#tr-wa'));
    ligarRodape(box, () => {
      // endereço colado e não salvo se perderia: pede para salvar (ou cancelar) antes
      if ([...box.querySelectorAll('#tr-wa input[data-url]')].some((i) => i.value.trim())) {
        throw new Error('Clique em "Salvar" ao lado do endereço (ou em "Cancelar") antes de continuar.');
      }
      return concluir({});
    });
  }

  // ── 8. Kanban ──
  async function passoKanban(box) {
    const ganchos = await dados.kanbanWebhooks().catch(() => []);
    box.innerHTML = `<div class="cartao">
      <p>Com o kanban ligado, a Central sabe em que etapa está cada contato e há quanto tempo está parado. No app da WasFit, em cada
        <b>etiqueta</b> do kanban, cole o endereço da unidade como webhook e marque <b>"ao marcar"</b> e <b>"ao desmarcar"</b>.</p>
      <div class="tabela-wrap" style="margin-top:12px"><table class="tabela"><thead><tr><th>Unidade</th><th>Endereço (webhook)</th><th></th></tr></thead><tbody>
        ${ganchos.length ? ganchos.map((g) => `<tr><td class="nome">${esc(g.unidade)}${g.equipe ? `<span class="sub">equipe: ${esc(g.equipe)}</span>` : ''}</td>
          <td style="word-break:break-all;font-size:12px">${esc(g.url)}</td><td><button class="btn sec peq" data-copiar="${esc(g.url)}">Copiar</button></td></tr>`).join('')
          : '<tr><td colspan="3" class="dica">Cadastre as unidades no passo 1: cada unidade ganha o endereço dela.</td></tr>'}</tbody></table></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="kb-colado" ${t.dados?.kanban?.colado ? 'checked' : ''}> Já colei os endereços nas etiquetas</label>
      <p class="dica" style="margin-top:6px">Se precisar, a equipe da WasFit faz este passo com você.</p>
      <p class="dica" style="margin-top:6px">Os dias de atrasado e crítico de cada etapa e quem é quem no kanban ficam em Configurações → Comercial e kanban.</p>
      ${rodape('Salvar e continuar', true)}</div>`;
    box.querySelectorAll('[data-copiar]').forEach((b) => { b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copiar); toast('Endereço copiado.'); } catch { toast('Não deu para copiar: selecione e copie o endereço.', 'erro'); } }; });
    ligarRodape(box, () => concluir({ colado: box.querySelector('#kb-colado').checked }));
  }

  // ── 9. Revisão ──
  async function passoRevisao(box) {
    const d = t.dados || {};
    const usa = usaWasfit(t);
    const wa = usa ? await whatsappEstado().catch(() => null) : null;
    const pendentes = d.equipe?.pendentes || [];
    const resumo = {
      academia: `${esc(t.conta?.nome || '—')} · ${(t.unidades || []).length} unidade(s): ${(t.unidades || []).map((u) => `${esc(u.nome)}${u.grupo ? ` (${nomeGrupo(u.grupo)})` : ''}`).join(', ') || '—'}`,
      equipe: `${t.equipe?.pessoas || 0} pessoa(s): ${t.equipe?.consultoras || 0} consultora(s) e ${t.equipe?.coordenadores || 0} coordenador(es)`
        + (pendentes.length ? (t.configurada ? ` · <b>${pendentes.length} convite(s) não saíram</b>: mande de novo no passo Equipe` : ` · ${pendentes.length} convite(s) guardado(s): saem ao ativar`) : ''),
      evo: `${(t.chaves || []).filter((c) => c.ok).length} de ${(t.unidades || []).length} unidade(s) conectada(s)`,
      listas: `${Object.values(t.listas || {}).filter(Boolean).length} lista(s) automática(s) ligada(s)`,
      professores: esc(resumoTrilhaProfessores(d.professores)),
      bonus: t.conta?.bonus_ativo ? 'ligado' : t.tem_bonus_config ? 'regras salvas, Bônus desligado' : 'regras ainda não salvas',
      whatsapp: esc(resumoEnvio(wa)),
      kanban: d.kanban?.colado ? 'endereços colados no kanban' : 'endereços ainda não colados',
    };
    box.innerHTML = `<div class="cartao">
      <div class="tabela-wrap"><table class="tabela"><tbody>
        ${visiveis().filter((p) => p.id !== 'revisao').map((p) => `<tr><td class="nome">${feito(p.id) ? '<span class="selo verde">feito</span>' : '<span class="selo cinza">pendente</span>'} ${esc(p.titulo)}</td>
          <td>${resumo[p.id]}</td><td><button class="btn sec peq" data-passo="${p.id}">Rever</button></td></tr>`).join('')}
        ${usa ? '' : `<tr><td class="nome"><span class="selo cinza">não se aplica</span> WhatsApp e Kanban</td>
          <td>A academia não usa o app da WasFit: os avisos ficam no Painel da Central.</td><td><button class="btn sec peq" data-passo="academia">Mudar</button></td></tr>`}</tbody></table></div>
      <h3 style="margin:18px 0 6px">Também dá para configurar quando quiser</h3>
      <ul class="dica" style="margin:0 0 0 18px;line-height:1.7">
        <li><b>Horários e ponto</b> (Configurações → Horários e ponto): horário de funcionamento, horário de cada pessoa e o ponto da equipe pelo celular.</li>
        <li><b>Escala</b> (menu Equipe → Escala): quem trabalha em cada fim de semana.</li>
        <li><b>Professores</b> (Configurações → Professores; cada professor entra em Usuários): prazo do treino e bônus dos professores.</li>
        <li><b>Comparação entre as consultoras</b> (Configurações → Unidades e grupos): ranking e destaques vêm ligados; desligue por unidade se preferir.</li>
        <li><b>Mensagens</b> (Configurações → Mensagens): o texto que já vem escrito quando a consultora abre o WhatsApp do aluno.</li>
      </ul>
      ${t.configurada ? `<p style="margin-top:14px">✅ Academia ativa${t.concluida_em ? ` desde ${esc(new Date(t.concluida_em).toLocaleDateString('pt-BR'))}` : ''}. Para mudar algo: Configurações e Bônus → Configurações.</p>`
        : `<p class="dica" style="margin-top:12px">Ao ativar, a trilha some e a Central abre no Painel do gestor. O que ficou pendente continua em Configurações.</p>
           <div class="linha-acoes" style="margin-top:12px"><button class="btn verde" id="tr-ativar">Ativar a academia</button></div>`}</div>`;
    box.querySelector('#tr-ativar')?.addEventListener('click', async (e) => {
      const pend = passosPendentes(PASSOS, t.feitos, usa);
      // unidade sem chave testada não liga as rotinas ao ativar (plano A, 02/12/2026): o gestor fica sabendo antes
      const semChave = (t.unidades || []).filter((u) => !(t.chaves || []).some((c) => c.unidade === u.id && c.ok)).map((u) => u.nome);
      const falta = [pend.length ? `Ainda falta: ${pend.join(', ')}. Dá para fazer depois em Configurações.` : '',
        semChave.length ? `Sem chave: ${semChave.join(', ')}. As listas automáticas não rodam nessas unidades até a chave entrar.` : ''].filter(Boolean).join(' ');
      if (falta && !(await confirmar(pend.length ? 'Ativar com passos pendentes?' : 'Ativar sem todas as chaves?', `${falta} Ativar mesmo assim?`, 'Ativar'))) return;
      e.target.disabled = true;
      try {
        const r = await dados.trilhaAtivar();
        try { sessionStorage.removeItem('trilha_depois'); } catch { /* segue */ }
        const n = (r?.chaves || []).filter((c) => c.rotinas).length;
        // convites guardados saem agora; o que falhar fica guardado no passo Equipe para mandar de novo
        let conv = '';
        if (pendentes.length) {
          e.target.textContent = 'Mandando os convites…';
          const env = await enviarPendentes(pendentes, dados.convidar);
          try { await dados.trilhaSalvar('equipe', { pendentes: env.falhas }, false); } catch { /* a lista abaixo mostra quem faltou */ }
          conv = `<p>Convites enviados: ${env.enviados.length}.</p>${env.falhas.length ? `<p><b>Não saíram (${env.falhas.length}):</b> ${env.falhas.map((f) => `${esc(f.perfil?.nome || '')} (${esc(f.email)})`).join(', ')}.
            Motivo: ${esc(env.falhas[0].erro)}. Mande de novo em Configurações → Usuários → Convidar pessoa.</p>` : ''}`;
        }
        // a página recarrega em seguida: o aviso fica numa janela até o gestor ler (um toast sumiria no recarregar)
        await modal('Academia ativada!', `<p>Rotinas ligadas em ${n} unidade(s).</p>${conv}`, { acoes: [{ rotulo: 'Ir para o painel', valor: true }] });
        history.replaceState(null, '', '#/painel');
        location.reload();
      } catch (err) { erro(err); e.target.disabled = false; }
    });
  }

  function ligarRodape(box, salvar) {
    const s = box.querySelector('[data-salvar]');
    if (s) s.onclick = async () => { s.disabled = true; try { await salvar(); } catch (err) { erro(err); s.disabled = false; } };
    const p = box.querySelector('[data-pular]');
    if (p) p.onclick = async () => { try { t = await dados.trilhaSalvar(atual, {}, false); proximo(); } catch (err) { erro(err); } };
  }

  async function desenhar() {
    el.innerHTML = `${topo()}<div id="tr-passo">${carregando()}</div>`;
    el.querySelectorAll('[data-passo]').forEach((b) => { b.onclick = () => irPara(b.dataset.passo); });
    el.querySelector('[data-depois]')?.addEventListener('click', () => {
      try { sessionStorage.setItem('trilha_depois', '1'); } catch { /* segue */ }
      location.hash = '#/painel';
    });
    const box = el.querySelector('#tr-passo');
    try {
      await ({ academia: passoAcademia, equipe: passoEquipe, evo: passoEvo, listas: passoListas, professores: passoProfessores, bonus: passoBonus, whatsapp: passoWhatsapp, kanban: passoKanban, revisao: passoRevisao })[atual](box);
      box.querySelectorAll('[data-passo]').forEach((b) => { b.onclick = () => irPara(b.dataset.passo); });
    } catch (err) { erro(err); }
  }
  await desenhar();
}
