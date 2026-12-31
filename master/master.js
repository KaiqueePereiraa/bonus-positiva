// Painel master da WasFit (26/11/2026): todas as academias do sistema — cadastradas, ativas e inativas, saúde (licença e
// uso), receita mensal — com "Entrar" e "Editar". Só a equipe WasFit (o banco recusa os outros com "Só a equipe WasFit.").
// 09/12/2026 (Equipe WasFit): o suporte vê a lista, a busca e o "Entrar" (sem valores, cobrança, Editar, Nova academia e
// Histórico por mês); dono e master veem tudo e a seção "Equipe WasFit" (equipe.js).
import { sb, carregarPerfil, sair } from '../shared/sessao.js?v=20261230220427';
import { saude, resumo, filtrar, FILTROS, FILTROS_PLANO, contarPlanos, haQuanto, reais, linhasHistorico, mesDaCobranca, situacaoAsaas, textoLigarAsaas, textoDesligarAsaas, linhaPedido, textoFeito, textoRecusar, estadoEscrita } from './master-regras.js?v=20261230220427';
import { ROTULO_PLANO, PLANOS_HUB } from '../tarefas/js/plano-regras.js?v=20261230220427';   // 591
import { seloLicenca } from '../tarefas/js/conta-regras.js?v=20261230220427';
import { podeVer } from './equipe-regras.js?v=20261230220427';
import { montarEquipe } from './equipe.js?v=20261230220427';
import { montarEstudio } from './estudio.js?v=20261230220427';
import { montarAvisos } from './avisos.js?v=20261230220427';   // 640 (28/12/2026): Avisos para as academias, só dono e master
import { cnpjValido, formatarCnpj, limparCnpj } from '../tarefas/js/cnpj-regras.js?v=20261230220427';   // 590

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (v, um, varios) => `${v} ${v === 1 ? um : varios}`;
const SAUDE = { verde: 'Saudável', amarelo: 'Atenção', vermelho: 'Em risco', inativa: 'Inativa' };
let contas = [];
let trilhas = new Map();   // conta_id → passo da trilha do 1º acesso (master_trilhas)
let filtro = 'todas';
let pode = podeVer(null);   // o que o papel na equipe deixa ver (master_painel().papel)
let equipeMontada = false;
let avisosMontados = false;

const logoDe = (c) => {
  const escuro = document.documentElement.dataset.tema === 'escuro';
  const l = escuro ? (c.logo_claro || c.logo_escuro) : (c.logo_escuro || c.logo_claro);
  return l ? (/^https?:/.test(l) ? l : `../${l}`) : null;
};

function numeros(r) {
  const card = (rot, val, sub, cor = '') => `<div class="numero ${cor}"><small>${rot}</small><b>${val}</b><span>${sub}</span></div>`;
  $('numeros').innerHTML = [
    card('Academias cadastradas', r.total, `${n(r.unidades, 'unidade', 'unidades')} · ${n(r.usuarios, 'usuário ativo', 'usuários ativos')}`),
    card('Ativas', r.ativas, r.inativas ? `${n(r.inativas, 'inativa', 'inativas')}` : 'nenhuma inativa', 'verde'),
    card('Em uso nesta semana', r.emUso, r.paradas ? `${n(r.paradas, 'parada', 'paradas')} (sem contatos em 7 dias)` : `${r.contatos7d.toLocaleString('pt-BR')} contatos em 7 dias`),
    card('Precisam de atenção', r.emRisco, r.emRisco ? 'licença, uso ou acesso' : 'tudo em dia', r.emRisco ? 'laranja' : ''),
    card('Licença', r.licencaVencida + r.licencaVencendo, `${r.licencaVencida} vencida${r.licencaVencida === 1 ? '' : 's'} · ${r.licencaVencendo} vencendo${r.semLicenca ? ` · ${r.semLicenca} sem data` : ''}`, r.licencaVencida ? 'vermelho' : r.licencaVencendo ? 'laranja' : ''),
    pode.dinheiro ? card('Receita mensal', reais(r.receitaMensal), r.semValor ? `${n(r.semValor, 'academia', 'academias')} sem valor cadastrado` : 'academias ativas') : '',
  ].join('');
}

// 591 (27/12/2026): quantas academias em cada plano (cada número filtra a lista) e, para dono/master, os preços dos planos.
let catalogo = null;
function planos() {
  const box = $('planos');
  const cont = contarPlanos(contas);
  box.hidden = false;
  box.innerHTML = `<div class="hist-cabeca"><h2 id="pl-titulo">Planos</h2></div>
    <div class="filtros" role="group" aria-label="Academias por plano">${FILTROS_PLANO.map(([id, rot]) => `<button type="button" data-plano="${id}" class="${id === filtro ? 'ativo' : ''}"
      title="Mostrar as academias deste plano">${esc(rot)} <span class="cont">${cont[id.slice(6)]}</span></button>`).join('')}</div>
    ${pode.editar ? `<details id="pl-precos"><summary><b>Preços dos planos</b> <span class="dica">valem para quem for ligado ao Asaas daqui em diante</span></summary>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Plano</th><th>1ª unidade (R$)</th><th>Cada unidade a mais (R$)</th></tr></thead><tbody>
      ${PLANOS_HUB.map((p) => `<tr><td>${esc(ROTULO_PLANO[p])}</td>
        <td><input type="number" min="0" step="0.01" data-cat="${p}:primeira" value="${catalogo?.[p]?.primeira ?? ''}"></td>
        <td><input type="number" min="0" step="0.01" data-cat="${p}:extra" value="${catalogo?.[p]?.extra ?? ''}"></td></tr>`).join('')}
      </tbody></table></div>
      <p class="dica">Preço zerado: a academia ligada a esse plano não troca de plano sozinha (vira pedido para a WasFit).</p>
      <div class="linha"><button class="btn sec" type="button" id="pl-salvar">Salvar preços</button></div></details>` : ''}`;
  box.querySelectorAll('[data-plano]').forEach((b) => { b.onclick = () => { filtro = filtro === b.dataset.plano ? 'todas' : b.dataset.plano; const agora = Date.now(); planos(); filtros(agora); linhas(agora); }; });
  const salvar = box.querySelector('#pl-salvar');
  if (salvar) salvar.onclick = async () => {
    const p = {};
    for (const plano of PLANOS_HUB) {
      const v = (k) => Number(box.querySelector(`[data-cat="${plano}:${k}"]`).value || 0);
      p[plano] = { primeira: v('primeira'), extra: v('extra') };
    }
    salvar.disabled = true;
    const { error } = await sb.rpc('master_catalogo_salvar', { p });
    salvar.disabled = false;
    if (error) { $('msg').textContent = error.message; return; }
    catalogo = p;
    $('msg').textContent = '';
    alert('Preços salvos. Valem para as academias ligadas ao Asaas daqui em diante; quem já está ligado continua com a tabela que tem.');
  };
}

function filtros(agora) {
  const lista = [...FILTROS, ...FILTROS_PLANO.filter(([id]) => id === filtro)];   // 591: o filtro de plano aparece quando escolhido no cartão Planos
  $('filtros').innerHTML = lista.map(([id, rot]) => `<button type="button" role="tab" aria-selected="${id === filtro}" data-f="${id}" class="${id === filtro ? 'ativo' : ''}">${rot} <span class="cont">${filtrar(contas, id, agora).length}</span></button>`).join('');
}

function linhas(agora) {
  const lista = filtrar(contas, filtro, agora);
  $('linhas').innerHTML = lista.map((c) => {
    const s = saude(c, agora);
    const sl = seloLicenca(c.dias_licenca, c.licenca_vence);
    const logo = logoDe(c);
    return `<tr class="${c.ativa === false ? 'inativa' : ''}">
      <td class="nome">${logo ? `<img src="${esc(logo)}" alt="">` : `<span class="sem-logo">${esc((c.nome || '?').slice(0, 1))}</span>`}
        <div><b>${esc(c.nome)}</b><span class="sub">${c.casa ? 'sua academia' : `desde ${new Date(c.criado_em).toLocaleDateString('pt-BR')}`}${c.atual ? ' · você está aqui' : ''}</span></div></td>
      <td>${c.apagada_em ? '<span class="saude inativa">Apagada</span>' : c.encerrada_em ? `<span class="saude vermelho">Encerrada</span><span class="sub">apaga em ${new Date(`${c.apagar_em}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>`
        : `<span class="saude ${s.nivel}">${SAUDE[s.nivel]}</span><span class="sub" title="${esc(s.motivos.join(' · '))}">${esc(s.motivos[0])}</span>`}</td>
      <td>${planoHtml(c)}${!pode.dinheiro ? '' : `<span class="sub">${Number(c.valor_mensal) > 0 ? `${reais(c.valor_mensal)}/mês` : 'sem valor'}</span>`}${pode.dinheiro && c.cobranca_aberta ? `<span class="sub" style="color:${c.cobranca_aberta.status === 'vencida' ? 'var(--texto-perigo)' : 'inherit'}">${c.cobranca_aberta.status === 'vencida' ? 'cobrança vencida' : 'cobrança aberta'} · ${reais(c.cobranca_aberta.valor)}</span>` : ''}${c.bloqueio_motivo ? `<span class="sub" style="color:var(--texto-perigo)">bloqueada: ${esc(c.bloqueio_motivo)}</span>` : ''}</td>
      <td>${sl ? `<span class="selo ${sl.cor}" title="${esc(sl.dica)}">${esc(sl.texto)}</span>` : '<span class="dica">sem data</span>'}</td>
      <td>${configHtml(trilhas.get(c.id))}</td>
      <td>${n(c.unidades || 0, 'unidade', 'unidades')}<span class="sub">${n(c.usuarios || 0, 'usuário', 'usuários')} · ${n(c.consultoras || 0, 'consultora', 'consultoras')}</span></td>
      <td><b>${(c.contatos_7d || 0).toLocaleString('pt-BR')}</b> <span class="dica">em 7 dias</span><span class="sub">${(c.contatos_30d || 0).toLocaleString('pt-BR')} em 30 dias</span></td>
      <td>${haQuanto(c.ultimo_login, agora)}</td>
      <td class="acoes">${pode.editar || (c.ativa !== false && !c.encerrada_em) ? `<button class="btn ${c.atual ? '' : 'sec'}" data-entrar="${esc(c.id)}">${c.atual ? 'Continuar' : 'Entrar'}</button>` : ''}${pode.editar ? `<button class="btn sec" data-editar="${esc(c.id)}">Editar</button>` : ''}</td></tr>`;
  }).join('') || `<tr><td colspan="9" class="vazio">Nenhuma academia neste filtro.</td></tr>`;
}

// 591: plano do Hub (rótulo), unidades que paga e os selos "mais unidades do que paga" e "preço combinado"
function planoHtml(c) {
  const rot = ROTULO_PLANO[c.plano_hub] || (c.plano ? esc(c.plano) : '—');
  const pagas = c.unidades_cobradas ? `<span class="sub">paga ${n(c.unidades_cobradas, 'unidade', 'unidades')}</span>` : '';
  const selos = [c.unidades_a_mais ? '<span class="saude amarelo" title="A academia tem mais unidades do que o plano cobre">mais unidades do que paga</span>' : '',
    pode.dinheiro && c.fora_da_tabela ? '<span class="saude inativa" title="A mensalidade no Asaas é diferente da tabela desta academia">preço combinado</span>' : ''].filter(Boolean);
  return `<b>${rot}</b>${c.plano_hub && c.plano && c.plano_hub !== 'a_mao' ? `<span class="sub">${esc(c.plano)}</span>` : ''}${pagas}${selos.map((s) => `<span class="sub">${s}</span>`).join('')}`;
}

// Trilha do 1º acesso: configurada, ou "passo X de 8" (+ pedido de chave da EVO, que a WasFit coloca)
const PASSOS = { academia: 'academia', equipe: 'equipe', evo: 'EVO', listas: 'listas', professores: 'professores', bonus: 'Bônus', kanban: 'kanban', revisao: 'revisão' };
function configHtml(t) {
  if (!t) return '<span class="dica">—</span>';
  if (t.configurada) return '<span class="saude verde">Configurada</span>';
  const pe = t.pedido_evo ? '<span class="sub">⚠️ pediu as chaves da EVO</span>' : '';
  if (!t.n_feitos) return `<span class="saude amarelo">Não começou</span><span class="sub">trilha do 1º acesso</span>${pe}`;
  return `<span class="saude amarelo">Passo ${t.n_feitos + 1} de ${t.n_passos}</span><span class="sub">em: ${esc(PASSOS[t.passo] || t.passo || '—')}</span>${pe}`;
}

// 592/593 (27/12/2026): pedidos de troca de plano que a WasFit faz à mão (a seção some sem pedidos) e, para dono/master,
// a troca automática no Asaas: testar no ambiente de teste e só então ligar
async function trocas() {
  const box = $('trocas');
  const [{ data: lista, error }, est] = await Promise.all([sb.rpc('master_trocas'),
    pode.editar ? sb.rpc('master_asaas_escrita_estado') : Promise.resolve({ data: null })]);
  if (error) { box.hidden = true; return; }
  const abertos = (lista || []).filter((t) => t.situacao === 'pedido' || t.situacao === 'erro');
  const e = pode.editar ? estadoEscrita(est?.data) : null;
  if (!abertos.length && !e) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<div class="hist-cabeca"><h2 id="tr-titulo">Troca de plano</h2></div>
    ${e ? `<div class="linha" style="flex-wrap:wrap;gap:8px;align-items:center">
      <span><b>Troca automática no Asaas:</b> ${e.ligada ? 'ligada' : 'desligada'}. <span class="dica">${esc(e.texto)}</span></span>
      <button class="btn sec" type="button" id="tr-testar">Testar no ambiente de teste</button>
      ${e.ligada ? '<button class="btn sec" type="button" id="tr-desligar">Desligar troca automática</button>'
        : `<button class="btn" type="button" id="tr-ligar"${e.podeLigar ? '' : ' disabled'} title="${e.podeLigar ? '' : 'Rode o teste antes'}">Ligar troca automática</button>`}
    </div>` : ''}
    ${abertos.length ? `<h3>Pedidos para a WasFit fazer (${abertos.length})</h3>
      <ul class="tr-pedidos">${abertos.map((t) => `<li data-id="${esc(t.id)}">${esc(linhaPedido(t))}
        ${pode.editar ? `<span class="linha" style="display:inline-flex;gap:6px;margin-left:8px">
          <button class="btn" type="button" data-tr="feito">Feito</button><button class="btn sec" type="button" data-tr="recusar">Recusar</button></span>` : ''}</li>`).join('')}</ul>`
      : '<p class="dica">Nenhum pedido de troca esperando a WasFit.</p>'}`;
  box.querySelectorAll('[data-tr]').forEach((b) => {
    b.onclick = async () => {
      const id = b.closest('li').dataset.id;
      const feito = b.dataset.tr === 'feito';
      const t = abertos.find((x) => String(x.id) === id) || {};
      const nota = prompt(feito ? textoFeito(t) : textoRecusar(t));
      if (nota === null) return;
      b.disabled = true;
      const { error: err } = await sb.rpc('master_troca_pedido_fechar', { p_id: id, p_feito: feito, p_nota: nota });
      if (err) { b.disabled = false; $('msg').textContent = err.message; return; }
      trocas();
    };
  });
  const testar = box.querySelector('#tr-testar');
  if (testar) testar.onclick = async () => {
    testar.disabled = true;
    testar.textContent = 'Testando…';
    const { data: r, error: err } = await sb.functions.invoke('asaas', { body: { acao: 'teste_sandbox' } });
    if (err) $('msg').textContent = err.message || 'Não foi possível rodar o teste.';
    else if (r?.motivo === 'sem_chave_teste') $('msg').textContent = 'Falta a chave do ambiente de teste do Asaas (ASAAS_SANDBOX_API_KEY).';
    else $('msg').textContent = r?.ok ? 'Teste aprovado no ambiente de teste do Asaas.' : 'O teste falhou: veja o motivo no bloco da troca automática.';
    trocas();
  };
  const ligar = box.querySelector('#tr-ligar');
  const desligar = box.querySelector('#tr-desligar');
  const mudar = async (botao, ligarSim) => {
    if (ligarSim && !confirm('Ligar a troca automática? A partir daqui, a troca de plano pedida pela academia muda a assinatura e cria a cobrança da diferença no Asaas de verdade.')) return;
    botao.disabled = true;
    const { error: err } = await sb.rpc('master_asaas_escrita', { p_ligar: ligarSim });
    if (err) { botao.disabled = false; $('msg').textContent = err.message; return; }
    trocas();
  };
  if (ligar) ligar.onclick = () => mudar(ligar, true);
  if (desligar) desligar.onclick = () => mudar(desligar, false);
}

async function historico() {
  const corpo = $('hist-linhas');
  const { data, error } = await sb.rpc('master_historico', { p_meses: +$('hist-meses').value || 12 });
  if (error) { corpo.innerHTML = `<tr><td colspan="7" class="vazio">Não deu para carregar o histórico: ${esc(error.message)}</td></tr>`; return; }
  const sinal = (v) => (v > 0 ? `+${v}` : `${v}`);
  corpo.innerHTML = linhasHistorico(data).map((m) => `<tr>
      <td><b>${m.rotulo}</b>${m.estimado ? ' <span class="dica" title="Calculado pela situação de hoje">*</span>' : ''}</td>
      <td>${m.novas}</td>
      <td>${m.encerradas}${m.reabertas ? `<span class="sub">${n(m.reabertas, 'reaberta', 'reabertas')}</span>` : ''}</td>
      <td class="${m.saldo > 0 ? 'pos' : m.saldo < 0 ? 'neg' : ''}">${sinal(m.saldo)}</td>
      <td>${m.ativas}</td>
      <td><div class="barra-receita"><span style="width:${m.barra}%"></span></div><b>${reais(m.receita)}</b>${m.variacao ? `<span class="sub ${m.variacao > 0 ? 'pos' : 'neg'}">${m.variacao > 0 ? '+' : '−'}${reais(Math.abs(m.variacao))} no mês</span>` : ''}</td>
      <td>${reais(m.recebido)}</td></tr>`).join('') || '<tr><td colspan="7" class="vazio">Sem meses para mostrar.</td></tr>';
}

async function carregar() {
  const [{ data, error }, tr] = await Promise.all([sb.rpc('master_painel'), sb.rpc('master_trilhas')]);
  if (error) throw error;
  contas = data?.contas || [];
  pode = podeVer(data?.papel);
  $('nova').hidden = !pode.editar;
  $('historico').hidden = !pode.editar;
  $('rodape-receita').hidden = !pode.dinheiro;
  trilhas = new Map(((tr && !tr.error && tr.data) || []).map((t) => [t.conta_id, t]));
  const agora = Date.now();
  numeros(resumo(contas, agora));
  if (pode.editar && !catalogo) { const { data: cat } = await sb.rpc('master_catalogo'); catalogo = cat || null; }
  planos();
  filtros(agora);
  linhas(agora);
  $('atualizado').textContent = `Atualizado ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${n(contas.length, 'academia', 'academias')} no sistema`;
  $('conteudo').setAttribute('aria-busy', 'false');
  if (pode.editar) historico();
  trocas().catch(() => { $('trocas').hidden = true; });   // 592: pedidos de troca (a equipe toda vê; só dono/master fecha)
  montarEstudio($('estudio'), sb).catch((e) => { $('msg').textContent = e?.message || 'Não foi possível carregar o Estúdio.'; });   // só o dono recebe dados
  if (pode.editar && !avisosMontados) { avisosMontados = true; montarAvisos($('avisos'), sb).catch((e) => { $('msg').textContent = e?.message || 'Não foi possível carregar os avisos.'; }); }
  if (pode.equipe && !equipeMontada) { equipeMontada = true; montarEquipe($('equipe'), sb).catch((e) => { $('msg').textContent = e?.message || 'Não foi possível carregar a equipe.'; }); }
}

async function entrar(c, b) {
  b.disabled = true;
  try {
    if (!c.atual) {
      const { error } = await sb.rpc('master_entrar_conta', { p_conta: c.id });
      if (error) throw error;
      try { localStorage.removeItem('central_unidade'); } catch { /* sem armazenamento */ }   // a unidade era da outra academia
    }
    try { sessionStorage.setItem('wasfit_academia_escolhida', '1'); } catch { /* sem armazenamento */ }
    location.href = '../index.html';
  } catch (e) { b.disabled = false; $('msg').textContent = e?.message || 'Não foi possível entrar nesta academia.'; }
}

function editar(c) {
  const d = $('editar');
  $('ed-titulo').textContent = `Editar ${c.nome}`;
  $('ed-ativa').value = String(c.ativa !== false);
  $('ed-plano').value = c.plano || '';
  $('ed-valor').value = c.valor_mensal ?? '';
  $('ed-vence').value = c.licenca_vence || '';
  $('ed-cnpj').value = c.cnpj ? formatarCnpj(c.cnpj) : '';   // 590
  // 460 (14/12/2026): número oficial da WasFit para a equipe — só dono/master (o botão Editar só aparece para eles; o banco
  // também recusa quem não é master)
  $('ed-wa-oficial').checked = !!c.whatsapp_oficial;
  cobrancaHtml(c);
  // LGPD: cópia de tudo e encerramento (a academia fica inativa; os dados são apagados sozinhos 30 dias depois)
  const dm = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '');
  $('ed-encerrar').innerHTML = c.casa ? '' : `<h3 class="sub-titulo">Encerrar academia</h3>
    <p class="dica">${c.encerrada_em ? `Encerrada. Os dados serão apagados em <b>${dm(c.apagar_em)}</b>. Até lá, dá para baixar tudo ou reabrir.`
      : 'A academia fica inativa e tem 30 dias para receber a cópia dos dados; depois tudo é apagado sozinho (pessoas, listas, cadastros e kanban).'}</p>
    <div class="linha"><button class="btn sec" type="button" data-acao="exportar">Baixar todos os dados</button>
      ${c.encerrada_em ? '<button class="btn sec" type="button" data-acao="reabrir">Reabrir academia</button>' : '<button class="btn perigo" type="button" data-acao="encerrar">Encerrar academia</button>'}</div>`;
  $('ed-encerrar').onclick = async (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.acao === 'exportar') {
        const { data, error } = await sb.rpc('master_exportar_conta', { p_conta: c.id });
        if (error) throw error;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        a.download = `wasfit-gestao-${c.slug || 'academia'}-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      } else {
        const encerrar = b.dataset.acao === 'encerrar';
        if (encerrar && prompt(`Para encerrar "${c.nome}", digite ENCERRAR. Os dados serão apagados em 30 dias.`) !== 'ENCERRAR') return;
        const { error } = await sb.rpc('master_encerrar_conta', { p_conta: c.id, p_encerrar: encerrar });
        if (error) throw error;
        $('editar').close('cancelar');
        await carregar();
      }
    } catch (err) { $('msg').textContent = err?.message || 'Não foi possível.'; }
    finally { b.disabled = false; }
  };
  d.onclose = async () => {
    if (d.returnValue !== 'salvar') return;
    const valor = $('ed-valor').value === '' ? null : Number($('ed-valor').value);
    const { error } = await sb.rpc('master_conta_salvar', { p_conta: c.id, p_ativa: $('ed-ativa').value === 'true', p_plano: $('ed-plano').value,
      p_licenca_vence: $('ed-vence').value || null, p_valor_mensal: valor });
    if (error) { $('msg').textContent = error.message; return; }
    // 590: CNPJ pelo master (pode repetir o de outra academia: mesma empresa, duas contas)
    const cnpj = limparCnpj($('ed-cnpj').value);
    if (cnpj && cnpj !== (c.cnpj || '')) {
      if (!cnpjValido(cnpj)) { $('msg').textContent = 'CNPJ com os dígitos errados: não foi salvo.'; return; }
      const { data: rc, error: eC } = await sb.rpc('master_empresa_salvar', { p_conta: c.id, p: { cnpj } });
      if (eC || !rc?.ok) { $('msg').textContent = eC?.message || 'CNPJ não foi salvo.'; return; }
      if (rc.repetido) alert('CNPJ salvo. Outra academia já usa este CNPJ (mesma empresa, duas contas).');
    }
    if (pode.editar && $('ed-wa-oficial').checked !== !!c.whatsapp_oficial) {
      const { error: eWa } = await sb.rpc('master_whatsapp_oficial', { p_conta: c.id, p_ligar: $('ed-wa-oficial').checked });
      if (eWa) { $('msg').textContent = eWa.message; return; }
    }
    $('msg').textContent = '';
    await carregar();
  };
  d.showModal();
}

// ── início ──
const perfil = await carregarPerfil().catch(() => null);
if (!perfil) location.replace('../index.html');
else {
  $('quem').textContent = perfil.email;
  try { await carregar(); }
  catch (e) {
    if (/master admin|equipe WasFit/i.test(e?.message || '')) location.replace('../index.html');   // não é da equipe WasFit: volta para o login
    else { $('atualizado').textContent = ''; $('msg').textContent = 'Não foi possível carregar as academias. Atualize a página.'; }
  }
}
$('filtros').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filtro = b.dataset.f; const agora = Date.now(); planos(); filtros(agora); linhas(agora); });
$('linhas').addEventListener('click', (e) => {
  const bE = e.target.closest('[data-entrar]'), bD = e.target.closest('[data-editar]');
  if (bE) entrar(contas.find((c) => c.id === bE.dataset.entrar), bE);
  if (bD) editar(contas.find((c) => c.id === bD.dataset.editar));
});
// Achar a academia pelo e-mail (suporte: "o gestor X pediu ajuda")
$('busca').addEventListener('submit', async (e) => {
  e.preventDefault();
  const termo = $('busca-email').value.trim();
  if (termo.length < 3) { $('busca-res').innerHTML = '<li class="dica">Digite pelo menos 3 letras do e-mail.</li>'; return; }
  const { data, error } = await sb.rpc('master_buscar_email', { p_email: termo });
  if (error) { $('busca-res').innerHTML = `<li class="dica">${esc(error.message)}</li>`; return; }
  $('busca-res').innerHTML = (data || []).map((x) => `<li><span><b>${esc(x.pessoa || x.email)}</b> · ${esc(x.email)} <span class="dica">${esc(x.papel)}${x.ativo ? '' : ' · inativo'}</span></span>
    <span><span class="dica">${esc(x.conta)}</span> <button class="btn sec" type="button" data-entrar="${esc(x.conta_id)}">Entrar</button></span></li>`).join('')
    || '<li class="dica">Ninguém com esse e-mail.</li>';
});
$('busca-res').addEventListener('click', (e) => { const b = e.target.closest('[data-entrar]'); if (b) entrar(contas.find((c) => c.id === b.dataset.entrar) || { id: b.dataset.entrar }, b); });
$('sair').addEventListener('click', () => { try { sessionStorage.removeItem('wasfit_academia_escolhida'); } catch { /* */ } sair(); });
$('tema').addEventListener('click', () => {
  const escuro = document.documentElement.dataset.tema !== 'escuro';
  if (escuro) document.documentElement.dataset.tema = 'escuro'; else delete document.documentElement.dataset.tema;
  try { localStorage.setItem('wasfit_tema', escuro ? 'escuro' : 'claro'); } catch { /* sem armazenamento */ }
  linhas(Date.now());   // logos trocam com o tema
});

// ── Nova academia: cria a conta, convida o gestor (admin geral) e volta para a academia de casa ──
$('nova').addEventListener('click', () => { $('nova-form').reset(); $('nv-msg').textContent = ''; $('dlg-nova').showModal(); });
$('nova-form').addEventListener('submit', async (e) => {
  const botao = e.submitter;
  if (botao?.value !== 'criar') return;   // Cancelar fecha normalmente
  e.preventDefault();
  const nome = $('nv-nome').value.trim(), gnome = $('nv-gnome').value.trim(), gemail = $('nv-gemail').value.trim().toLowerCase();
  if (!nome || !gnome || !/^\S+@\S+\.\S+$/.test(gemail)) { $('nv-msg').textContent = 'Preencha o nome da academia, o nome e o e-mail do gestor.'; return; }
  const cnpj = limparCnpj($('nv-cnpj').value);   // 590: opcional
  if (cnpj && !cnpjValido(cnpj)) { $('nv-msg').textContent = 'Confira o CNPJ: os dígitos não batem (ou deixe em branco).'; return; }
  const casa = contas.find((c) => c.casa);
  botao.disabled = true; $('nv-msg').textContent = 'Criando…';
  try {
    const valor = $('nv-valor').value === '' ? null : Number($('nv-valor').value);
    const { data: id, error: e1 } = await sb.rpc('master_criar_conta', { p_nome: nome, p_plano: $('nv-plano').value, p_valor_mensal: valor, p_licenca_vence: $('nv-vence').value || null });
    if (e1) throw e1;
    if (cnpj) await sb.rpc('master_empresa_salvar', { p_conta: id, p: { cnpj } });   // 590: falhar aqui não impede o convite
    const { error: e2 } = await sb.rpc('master_entrar_conta', { p_conta: id });   // o convite entra na academia ativa do master
    if (e2) throw e2;
    try {
      const redirectTo = new URL('../index.html', location.href).href;
      const { data: conv, error: e3 } = await sb.functions.invoke('convidar-usuario', { body: { email: gemail, redirectTo,
        perfil: { nome: gnome, acesso_tarefas: true, papel_tarefas: 'admin', ativo: true } } });
      if (e3 || conv?.erro) throw new Error(conv?.erro || (await e3?.context?.json?.().catch(() => null))?.erro || e3?.message || 'Não foi possível convidar.');
      const { error: e4 } = await sb.rpc('master_definir_admin_geral', { p_usuario: conv.id });
      if (e4) throw e4;
    } finally {
      if (casa) await sb.rpc('master_entrar_conta', { p_conta: casa.id });   // volta para a sua academia
    }
    $('dlg-nova').close();
    $('msg').textContent = '';
    await carregar();
    alert(`Academia "${nome}" criada. O convite foi para ${gemail}: no 1º acesso, ${gnome.split(' ')[0]} faz a trilha de configuração.`);
  } catch (err) {
    $('nv-msg').textContent = `Não deu certo: ${err?.message || err}. Se a academia já foi criada, ela aparece na lista — use "Entrar" para convidar o gestor por Configurações → Usuários.`;
    await carregar().catch(() => {});
  } finally { botao.disabled = false; }
});

// ── Cobrança ──
// Sem assinatura do Asaas ligada: o master cria a cobrança e marca como paga (paga = licença +1 mês e desbloqueia).
// 27/12/2026 (Asaas): com assinatura ligada, a situação vem do Asaas (conferência diária e aviso de pagamento) e a cobrança à mão some;
// "Ligar ao Asaas" lê as assinaturas do WasFit Hub no Asaas (só leitura) e liga uma a esta academia; "Desligar" desfaz.
const ST_COB = { pendente: ['amarelo', 'Pendente'], vencida: ['vermelho', 'Vencida'], paga: ['verde', 'Paga'], cancelada: ['inativa', 'Cancelada'] };
const COR_ASAAS = { verde: 'verde', laranja: 'amarelo', vermelho: 'vermelho', cinza: 'inativa' };
const CARREGANDO = (t) => `<span class="carregador mini" role="status"><span class="carregador-anel" aria-hidden="true"><img src="../assets/wasfit/logo-mark.png" alt=""></span><span>${t}</span></span>`;   // 09/12: logo da WasFit em todo carregando
const nomeDivisoes = (d = []) => (d.includes('coordenador') && d.includes('estudio') ? 'Coordenador + Estúdio' : d.includes('estudio') ? 'Estúdio' : d.includes('coordenador') ? 'Coordenador' : 'sem divisão');
const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
async function cobrancaHtml(c) {
  const box = $('ed-cobranca');
  box.innerHTML = '<span class="carregador mini" role="status"><span class="carregador-anel" aria-hidden="true"><img src="../assets/wasfit/logo-mark.png" alt=""></span><span>Carregando cobranças…</span></span>';   // 09/12: logo da WasFit em todo carregando
  const { data: lista, error } = await sb.rpc('master_cobrancas', { p_conta: c.id });
  const dm = (d) => new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  const mesQue = mesDaCobranca();   // 25/12/2026 (auditoria ver mais #9): o mês de hoje em São Paulo (antes, em UTC, virava às 21h do último dia)
  const asaas = Array.isArray(c.asaas) ? c.asaas : [];
  const ligada = asaas.length > 0;
  const cobreTudo = ['coordenador', 'estudio'].every((d) => asaas.some((x) => (x.divisoes || []).includes(d)));   // as duas divisões já ligadas: nada mais a ligar
  const blocoAsaas = c.casa ? '' : `<h3 class="sub-titulo">Asaas</h3>
    ${ligada ? `<ul class="cob-lista">${asaas.map((a) => {
      const st = situacaoAsaas(a, hojeSP());
      return `<li><span><b>${nomeDivisoes(a.divisoes)}</b> · ${reais(a.valor)}${a.ciclo === 'MONTHLY' ? '/mês' : ''} · <span class="dica">${esc(a.descricao)}</span></span>
        <span><span class="saude ${COR_ASAAS[st.cor] || ''}">${esc(st.texto)}</span> <button class="btn sec" type="button" data-cob="asaas-desligar" data-id="${esc(a.id)}">Desligar</button></span></li>`;
    }).join('')}</ul>` : '<p class="dica">Nenhuma assinatura do Asaas ligada a esta academia.</p>'}
    ${c.wasbot ? `<p class="dica">App da WasFit (Wasbot): ${esc(c.wasbot)}</p>` : ''}
    ${ligada ? precoHtml(c) : ''}
    ${cobreTudo ? '' : '<div class="linha"><button class="btn sec" type="button" data-cob="asaas-ligar">Ligar ao Asaas</button></div>'}
    <div id="asaas-escolher"></div>`;
  const manual = ligada
    ? `<p class="dica">Cobrada pelo Asaas: a situação vem do Asaas uma vez por dia e na hora em que o pagamento cai. Vencida há mais de ${c.dias_tolerancia ?? 3} dias = suspensa sozinha; paga = volta sozinha.</p>`
    : `<p class="dica">Sem assinatura do Asaas ligada: crie a cobrança aqui e marque como paga quando o dinheiro entrar. Paga = licença vai um mês adiante e a academia é desbloqueada.
      Vencida há mais que a tolerância = academia bloqueada (vê "Acesso suspenso").</p>
    <div class="dupla"><label class="campo">Dia do vencimento<input id="cb-dia" type="number" min="1" max="28" value="${c.dia_vencimento ?? 10}"></label>
      <label class="campo">Tolerância (dias)<input id="cb-tol" type="number" min="0" max="60" value="${c.dias_tolerancia ?? 3}"></label></div>
    <label class="campo checkbox"><input id="cb-auto" type="checkbox" ${c.cobranca_automatica ? 'checked' : ''}> Gerar a cobrança do mês seguinte sozinha (10 dias antes)</label>
    <div class="linha"><button class="btn sec" type="button" data-cob="salvar-regra">Salvar regra</button>
      <label class="campo" style="flex-direction:row;align-items:center;gap:6px">Mês<input id="cb-mes" type="month" value="${mesQue}"></label>
      <button class="btn sec" type="button" data-cob="nova">Nova cobrança</button></div>`;
  box.innerHTML = `<h3 class="sub-titulo">Cobrança ${c.casa ? '<span class="dica">(sua academia não é cobrada nem bloqueada)</span>' : ''}</h3>
    ${blocoAsaas}${manual}
    ${error ? `<p class="msg">${esc(error.message)}</p>` : (lista || []).length ? `<ul class="cob-lista">${lista.map((b) => {
      const [cor, rot] = ST_COB[b.status] || ['', b.status];
      const doAsaas = b.origem === 'asaas';
      return `<li><span><b>${esc(b.referencia.slice(5, 7))}/${esc(b.referencia.slice(0, 4))}</b> · ${reais(b.valor)} · vence ${dm(b.vencimento)}${b.pago_em ? ` · paga em ${dm(b.pago_em)}` : ''}${doAsaas ? ' · <span class="dica">Asaas</span>' : ''}</span>
        <span><span class="saude ${cor}">${rot}</span>${doAsaas || ligada || b.status === 'paga' || b.status === 'cancelada' ? '' : ` <button class="btn sec" type="button" data-cob="paga" data-id="${b.id}">Marcar paga</button> <button class="btn sec" type="button" data-cob="cancelada" data-id="${b.id}">Cancelar</button>`}</span></li>`;
    }).join('')}</ul>` : '<p class="dica">Nenhuma cobrança ainda.</p>'}`;
  const recarregar = async () => {
    await carregar();
    const atual = contas.find((x) => x.id === c.id) || c;
    Object.assign(c, atual);
    await cobrancaHtml(c);
  };
  box.onclick = async (e) => {
    const b = e.target.closest('[data-cob]');
    if (!b) return;
    if (b.dataset.cob === 'asaas-desligar' && !confirm(textoDesligarAsaas(c.nome, b.dataset.id, c.asaas || []))) return;
    if (b.dataset.cob === 'asaas-escolher') {   // 589: ligar só o Estúdio deixa a academia só com o Estúdio
      const aviso = textoLigarAsaas(c.nome, (b.dataset.div || '').split(',').filter(Boolean), c.asaas || []);
      if (aviso && !confirm(aviso)) return;
    }
    b.disabled = true;
    try {
      if (b.dataset.cob === 'asaas-ligar') { await escolherAssinatura(c, b); return; }
      let r;
      if (b.dataset.cob === 'asaas-escolher') {
        r = await sb.rpc('master_asaas_ligar', { p_conta: c.id, p_assinatura: b.dataset.id });
        const un = Number($('asaas-unidades')?.value || 0);   // 591: só muda se o master trocou as unidades cobradas
        if (!r.error && un > 0 && un !== Math.max(c.unidades || 0, 1)) r = await sb.rpc('master_conta_preco_salvar', { p_conta: c.id, p_unidades: un, p_tabela: null });
      } else if (b.dataset.cob === 'preco') {   // 591: unidades cobradas e tabela própria da academia
        const tabela = {};
        for (const pl of PLANOS_HUB) tabela[pl] = { primeira: Number(box.querySelector(`[data-pr="${pl}:primeira"]`).value || 0), extra: Number(box.querySelector(`[data-pr="${pl}:extra"]`).value || 0) };
        r = await sb.rpc('master_conta_preco_salvar', { p_conta: c.id, p_unidades: Number($('pr-un').value) || null, p_tabela: tabela });
      }
      else if (b.dataset.cob === 'asaas-desligar') r = await sb.rpc('master_asaas_desligar', { p_assinatura: b.dataset.id });
      else if (b.dataset.cob === 'salvar-regra') r = await sb.rpc('master_conta_cobranca', { p_conta: c.id, p_dia: +$('cb-dia').value || 10, p_tolerancia: +$('cb-tol').value || 0, p_automatica: $('cb-auto').checked });
      else if (b.dataset.cob === 'nova') r = await sb.rpc('master_cobranca_criar', { p_conta: c.id, p_referencia: `${$('cb-mes').value}-01` });
      else r = await sb.rpc('master_cobranca_status', { p_id: b.dataset.id, p_status: b.dataset.cob });
      if (r.error) throw r.error;
      await recarregar();
    } catch (err) { $('msg').textContent = err?.message || 'Não foi possível.'; b.disabled = false; }
  };
}

// 591: preço da academia ligada ao Asaas — unidades cobradas e a tabela dela (cópia do catálogo do dia em que foi ligada).
// A tabela nova vale para as próximas trocas; a mensalidade no Asaas não muda aqui (o selo "preço combinado" mostra a diferença).
function precoHtml(c) {
  const t = c.preco_tabela || catalogo || {};
  return `<h4 class="sub-titulo" style="font-size:14px">Preço desta academia</h4>
    <p class="dica">${c.preco_tabela ? `Pela tabela: ${reais(c.valor_calculado)}/mês.${c.fora_da_tabela ? ' A mensalidade no Asaas é diferente (preço combinado): a troca de plano vira pedido para a WasFit.' : ''}`
      : 'Ainda sem tabela: ao salvar, ela é criada com os preços dos planos de hoje.'}</p>
    <label class="campo">Unidades cobradas<input id="pr-un" type="number" min="1" max="999" value="${c.unidades_cobradas ?? Math.max(c.unidades || 0, 1)}"></label>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Plano</th><th>1ª unidade (R$)</th><th>Unidade a mais (R$)</th></tr></thead><tbody>
    ${PLANOS_HUB.map((p) => `<tr><td>${esc(ROTULO_PLANO[p])}</td><td><input type="number" min="0" step="0.01" data-pr="${p}:primeira" value="${t[p]?.primeira ?? 0}"></td>
      <td><input type="number" min="0" step="0.01" data-pr="${p}:extra" value="${t[p]?.extra ?? 0}"></td></tr>`).join('')}</tbody></table></div>
    <div class="linha"><button class="btn sec" type="button" data-cob="preco">Salvar preço</button></div>`;
}

// "Ligar ao Asaas": lê de novo as assinaturas no Asaas (função asaas, só leitura) e mostra as do WasFit Hub ainda sem academia.
// As sem divisão na descrição aparecem apagadas, com o motivo. Se a leitura falhar, mostra a lista da última leitura.
async function escolherAssinatura(c, botao) {
  const alvo = $('asaas-escolher');
  alvo.innerHTML = CARREGANDO('Lendo o Asaas…');
  let aviso = '';
  try {
    const { error } = await sb.functions.invoke('asaas', { body: { acao: 'atualizar' } });
    if (error) aviso = 'Não foi possível ler o Asaas agora. A lista abaixo é a da última leitura.';
  } catch { aviso = 'Não foi possível ler o Asaas agora. A lista abaixo é a da última leitura.'; }
  const { data, error } = await sb.rpc('master_asaas_assinaturas');
  botao.disabled = false;
  if (error) { alvo.innerHTML = `<p class="msg">${esc(error.message)}</p>`; return; }
  // 591: as do mesmo CNPJ da academia primeiro, marcadas
  const livres = (data || []).filter((a) => !a.conta_id).map((a) => ({ ...a, mesmo: (a.contas_mesmo_cnpj || []).includes(c.id) }))
    .sort((x, y) => Number(y.mesmo) - Number(x.mesmo));
  const linha = (a) => `<li style="${a.pode_ligar ? '' : 'opacity:.55'}"><span><b>${esc(a.cliente_nome || 'Cliente sem nome')}</b>${a.mesmo ? ' <span class="saude verde">mesmo CNPJ</span>' : ''} · ${esc(a.descricao || '—')} · ${reais(a.valor)}${a.ciclo === 'MONTHLY' ? '/mês' : ''}${a.situacao !== 'ACTIVE' ? ' · <span class="dica">cancelada no Asaas</span>' : ''}</span>
    <span>${a.pode_ligar ? `<button class="btn sec" type="button" data-cob="asaas-escolher" data-id="${esc(a.id)}" data-div="${esc((a.divisoes || []).join(','))}">Ligar a esta academia</button>`
      : `<span class="dica">${a.situacao === 'DELETED' ? 'Apagada no Asaas.' : 'A descrição precisa ter Coordenador e/ou Estúdio.'}</span>`}</span></li>`;
  alvo.innerHTML = `${aviso ? `<p class="msg">${aviso}</p>` : ''}${!(data || []).length ? '<p class="dica">Nenhuma assinatura WasFit Hub no Asaas ainda.</p>'
    : !livres.length ? '<p class="dica">Todas as assinaturas do WasFit Hub no Asaas já estão ligadas a uma academia.</p>'
    : `<label class="campo">Unidades cobradas<input id="asaas-unidades" type="number" min="1" max="999" value="${Math.max(c.unidades || 0, 1)}"></label>
      <p class="dica">Escolha a assinatura de ${esc(c.nome)}:</p><ul class="cob-lista">${livres.map(linha).join('')}</ul>`}`;
}

$('hist-meses').addEventListener('change', () => { if (pode.editar) historico(); });
