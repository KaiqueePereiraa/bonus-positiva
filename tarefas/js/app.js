// Central de Tarefas — inicialização, menu, rotas e sino.
import { exigirArea, areasDoPerfil, sair } from '../../shared/sessao.js?v=20261228094257';
import * as dados from './dados.js?v=20261228094257';
import { seloLicenca } from './conta-regras.js?v=20261228094257';
import { hojeSP } from './regras.js?v=20261228094257';
import { avisosConsultora, avisosAdmin } from './avisos.js?v=20261228094257';
import { esc, erro, carregando, modal, toast, ROTA_CONTROLE, NOMES_CONTROLE } from './ui.js?v=20261228094257';
import { circulos, disponivelDe, caminhoSequencia, recordeDoDia } from './jogo.js?v=20261228094257';
import { resumoSemana, equipeDoDia } from './bonus-meta.js?v=20261228094257';
import { aneisSvg, animar, maisUm, festaCirculo, celebrar, festasDaSequencia, festaRecorde } from './jogo-visual.js?v=20261228094257';
import { ICONES, ROTAS, podeVer as podeVerPerfil, itensDoMenu, rotaAntiga, escondeNoMenu, tituloContador } from './menu-regras.js?v=20261228094257';
import { telaSuspensa, janelaAtraso, soEstudio as academiaSoEstudio, janelaCoordenadorSuspenso, janelaVenceLogo, chaveVenceLogo } from './cobranca-regras.js?v=20261228094257';
import { avisoEmpresa } from './cnpj-regras.js?v=20261228094257';
import { consultoraVeComparacao } from './comparacao.js?v=20261228094257';
import { ligarAppCelular } from './app-celular.js?v=20261228094257';
import { EVENTO_OUTRA_ACADEMIA } from './academia-da-aba.js?v=20261228094257';

// Telas, grupos e ícones do menu: menu-regras.js (03/12/2026, menu por objetivo).
let trilhaNoMenu = false;   // academia nova ainda não ativada: "Primeiros passos" aparece no menu (só o administrador geral)
let temEstudio = false;     // 22/12/2026: Estúdio liberado nesta academia (ou o dono da WasFit olhando a prévia)
let soEstudio = false;      // 27/12/2026 (Asaas): academia só com o Estúdio (comprou só ele, ou o Coordenador está suspenso): só o Estúdio abre
let pContaAtual = null;     // minha_conta lida na abertura (nome e logo, tela de suspenso, janela de atraso e menu por divisão)
let temTreinos = false;     // 06/12/2026: a academia tem treinos lidos da EVO → "Treinos dos alunos" no menu (só o gestor)
// Bônus no menu: quem está logado tem o Bônus; no "Ver como consultora", ela também (senão o item some, como na tela dela) (07/12/2026)
// e a academia está com o Bônus ligado (academia nova começa desligada: o item só aparece quando o gestor liga; antes o login escondia)
let bonusDaAcademia = true;
const temBonus = () => areasDoPerfil(perfilReal).bonus && bonusDaAcademia && (!verComoId || areasDoPerfil(perfil).bonus);
const podeVer = (r) => podeVerPerfil(r, { ehAdmin, souSuper, temBonus: temBonus(), ehProfessor: modoProfessor }) && (!soEstudio || !!r.soComEstudio || !!r.tambemSoEstudio);   // 591: o plano também

const $ = (id) => document.getElementById(id);
const icone = (n) => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[n]}</svg>`;

const perfilReal = await exigirArea('tarefas');
const souAdmin = perfilReal.papel_tarefas === 'admin';
// Super admin vê e configura tudo; os demais coordenadores só as unidades marcadas no perfil (o banco também confere).
const souSuper = souAdmin && !!perfilReal.super_admin;
let minhasUnidades = perfilReal.unidades_coord || [];   // + as do mesmo grupo (lidas do banco em carregarBase)
// "Ver como consultora": o coordenador escolhe uma consultora e a Central vira a tela dela (só para olhar; dados.js
// recusa salvar e o WhatsApp não abre). Guardado só nesta aba (sessionStorage): fechou a aba, volta a ser coordenador.
const CHAVE_VER_COMO = 'central_ver_como';
const lerVerComo = () => { try { return sessionStorage.getItem(CHAVE_VER_COMO); } catch { return null; } };
const verComoId = souAdmin ? lerVerComo() : null;
// 07/12/2026 (bônus dos professores): papel professor — a Central dele é só o "Meu painel" (sem equipe, sino, placar, justificativa).
// "Ver como professor": o gestor abre o painel de um professor pelo nome dele na agenda da EVO (botão no cartão "Bônus dos
// professores"); só para olhar, como o "ver como consultora" (dados.js recusa salvar e as contestações não são enviadas).
const souProfessor = perfilReal.papel_tarefas === 'professor';
const CHAVE_VER_COMO_PROF = 'central_ver_como_prof';
const lerVerComoProf = () => { try { return sessionStorage.getItem(CHAVE_VER_COMO_PROF); } catch { return null; } };
const verComoProf = souAdmin && !verComoId ? lerVerComoProf() : null;
const modoProfessor = souProfessor || !!verComoProf;
const ehAdmin = souAdmin && !verComoId && !verComoProf;
let perfil = perfilReal;

const ctx = {
  perfil,
  ehAdmin,
  ehSuper: souSuper,
  ehProfessor: modoProfessor,
  professorComo: verComoProf,   // gestor vendo como professor: o nome do professor na agenda
  ehMaster: !!(perfilReal.master_admin ?? perfilReal.dono_wasfit),   // master admin (WasFit): vê todas as academias e mexe na licença
  hoje: () => hojeSP(),
  equipe: [],
  consultoras: [],
  nomeDe: (id) => ctx.equipe.find((p) => p.id === id)?.nome || '—',
  motivos: [],
  controles: {},
  unidades: [],
  // unidade em foco: a da consultora; para o admin, a escolhida no topo ('' = todas)
  unidade: ehAdmin ? lerUnidadeSalva() : perfil.unidade,
  nomeUnidade: (id) => ctx.unidades.find((u) => u.id === id)?.nome || '—',
  consultorasDa: (unidade) => ctx.consultoras.filter((c) => c.unidade === unidade),
  // unidades no mesmo grupo dividem as listas: para passar aluno / trocar plantão vale qualquer consultora do grupo
  consultorasDoGrupo: (unidade) => {
    const g = ctx.unidades.find((u) => u.id === unidade)?.grupo;
    return ctx.consultoras.filter((c) => c.unidade === unidade || (g && ctx.unidades.find((u) => u.id === c.unidade)?.grupo === g));
  },
  // unidades que têm consultoras cadastradas (as que de fato rodam a Central)
  unidadesAtivas: () => ctx.unidades.filter((u) => ctx.consultoras.some((c) => c.unidade === u.id)),
  atualizarSino: () => atualizarSino(),
};

function lerUnidadeSalva() {
  try { return localStorage.getItem('central_unidade') || ''; } catch { return ''; }
}

async function carregarBase() {
  if (modoProfessor) {   // professor: só os nomes das unidades (o painel vem do banco com a conferência de quem é)
    ctx.unidades = await dados.unidades().catch(() => []);
    if (verComoProf) dados.verComoProfessor(verComoProf);
    return;
  }
  // 09/12/2026 (velocidade): tudo da base numa rodada só (antes: 4 juntas, depois as unidades do coordenador, depois os perfis)
  const [equipe, motivos, controles, unidades, coord, perfisTodos] = await Promise.all([dados.equipe(), dados.motivos(), dados.controles(), dados.unidades(),
    souAdmin && !souSuper ? dados.minhasUnidadesCoord().catch(() => null) : null,
    souAdmin ? dados.perfis() : null]);
  ctx.equipe = equipe;
  // coordenador de unidade: a Central inteira (seletor, painéis, listas) só conhece as unidades dele
  if (souAdmin && !souSuper) minhasUnidades = coord || minhasUnidades;
  ctx.unidades = souAdmin && !souSuper ? unidades.filter((u) => minhasUnidades.includes(u.id)) : unidades;
  if (ehAdmin && !souSuper && ctx.unidade && !minhasUnidades.includes(ctx.unidade)) ctx.unidade = '';
  if (ehAdmin && !souSuper && ctx.unidades.length === 1) ctx.unidade = ctx.unidades[0].id;
  // admin lê os perfis completos (nome no EVO para a divisão); consultora só a lista pública da equipe
  const base = souAdmin ? perfisTodos.filter((p) => p.ativo && p.acesso_tarefas) : equipe;
  ctx.consultoras = base.filter((p) => p.papel_tarefas === 'consultora' && p.ordem_rodizio != null)
    .sort((a, b) => a.ordem_rodizio - b.ordem_rodizio);
  ctx.motivos = motivos;
  if (verComoId) {   // troca o perfil pelo da consultora escolhida
    const alvo = base.find((p) => p.id === verComoId && p.papel_tarefas === 'consultora');
    if (!alvo) { sairDoVerComo(); return; }
    perfil = alvo; ctx.perfil = alvo; ctx.unidade = alvo.unidade;
    dados.verComo(alvo.id);
  }
  ctx.controles = Object.fromEntries(controles.map((c) => [c.id, c]));
}

function sairDoVerComo() {
  try { sessionStorage.removeItem(CHAVE_VER_COMO); sessionStorage.removeItem(CHAVE_VER_COMO_PROF); } catch { /* segue */ }
  history.replaceState(null, '', verComoProf ? '#/bonus-professores' : '#/painel');   // sem disparar a troca de tela antes de recarregar
  location.reload();
}
// "Ver como professor" (cartão do bônus dos professores): guarda o nome nesta aba e abre o painel dele
ctx.verComoProfessor = (nome) => {
  if (!souAdmin || !nome) return;
  try { sessionStorage.removeItem(CHAVE_VER_COMO); sessionStorage.setItem(CHAVE_VER_COMO_PROF, nome); } catch { toast('Este navegador não deixou guardar a escolha.', 'erro'); return; }
  history.replaceState(null, '', '#/meu-painel');
  location.reload();
};

async function escolherConsultora() {
  const porUnidade = ctx.unidadesAtivas().map((u) => `<optgroup label="${esc(u.nome)}">${ctx.consultorasDa(u.id)
    .map((c) => `<option value="${c.id}" ${c.id === verComoId ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</optgroup>`).join('');
  const r = await modal('Ver a Central como consultora', `<p>Escolha uma consultora: a Central mostra exatamente a tela dela, com os dados dela de hoje
      (Meu dia, listas, desempenho).</p>
    <p class="aviso-so-olhar">👁 É só para olhar: <b>nada é salvo</b> e o botão do <b>WhatsApp não abre</b> (para não mandar mensagem a aluno).</p>
    <label class="campo">Consultora<select id="ver-como-sel">${porUnidade}</select></label>`,
  { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Ver como ela →', classe: 'verde', valor: 'ok' }], ler: true });
  const id = r?.valor === 'ok' && r.campos['ver-como-sel'];
  if (!id) return;
  try { sessionStorage.setItem(CHAVE_VER_COMO, id); } catch { toast('Este navegador não deixou guardar a escolha.', 'erro'); return; }
  history.replaceState(null, '', '#/meu-dia');
  location.reload();
}

// Botão no topo (ao lado do sino) e, no modo "ver como", a faixa no topo com Trocar / Voltar.
// 23/11/2026: só no topo — o do pé do menu saiu (pedido do Kaique: não repetir o botão).
function ligarVerComo() {
  if (verComoProf) {
    document.body.classList.add('modo-ver-como');
    const f = document.createElement('div');
    f.className = 'faixa-ver-como';
    f.innerHTML = `<span>👁 Vendo como o professor <b>${esc(verComoProf)}</b> (o painel dele).
        <small>Só para olhar: nada é salvo e as contestações não são enviadas.</small></span>
      <span class="fvc-acoes"><button type="button" data-a="sair">Voltar a ser coordenador</button></span>`;
    f.addEventListener('click', (e) => { if (e.target.closest('[data-a="sair"]')) sairDoVerComo(); });
    document.querySelector('.principal').prepend(f);
    return;
  }
  if (!verComoId) {
    const t = document.createElement('button');
    t.type = 'button'; t.className = 'btn-topo-ver-como'; t.title = 'Ver a Central como uma consultora vê (só para olhar)';
    t.innerHTML = '👁 <span>Ver como consultora</span>';
    t.addEventListener('click', escolherConsultora);
    $('sino').before(t);
    return;
  }
  document.body.classList.add('modo-ver-como');
  const f = document.createElement('div');
  f.className = 'faixa-ver-como';
  f.innerHTML = `<span>👁 Vendo como <b>${esc(perfil.nome)}</b> · consultora ${esc(ctx.nomeUnidade(perfil.unidade).replace('Positiva ', ''))}.
      <small>Só para olhar: nada é salvo e o WhatsApp não abre.</small></span>
    <span class="fvc-acoes"><button type="button" data-a="efeitos">✨ Ver comemorações</button><button type="button" data-a="trocar">Trocar</button><button type="button" data-a="sair">Voltar a ser coordenador</button></span>`;
  f.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'trocar') escolherConsultora();
    else if (a === 'sair') sairDoVerComo();
    else if (a === 'efeitos') mostrarComemoracoes();
  });
  document.querySelector('.principal').prepend(f);
}

// Mostra, sem salvar nada, as comemorações que a consultora vê (contato marcado, mínimo batido, resultado)
function mostrarComemoracoes() {
  maisUm($('hud').hidden ? $('titulo') : $('hud'));
  celebrar('Pegando fogo! 🔥', 'Exemplo: assim aparece quando ela sobe de nível no dia. Próximo: ✈️ Voando — mais 4 contatos.', { icone: '🔥' });
  celebrar('Escudo conquistado! 🛡️', 'Exemplo: 13 dias seguidos com o mínimo. Se um dia não der, ele salva a sequência sozinho.', { icone: '🛡️' });
  celebrar('Seu contato deu resultado!', 'Exemplo: Maria voltou a treinar depois da sua mensagem.', { icone: '🌟' });
}

function montarMenu() {
  let grupoAtual;
  $('menu').innerHTML = itensDoMenu({ ehAdmin, souSuper, temBonus: temBonus(), trilha: trilhaNoMenu, temTreinos, temEstudio, ehProfessor: modoProfessor, soEstudio }).map((i) => {
    const titulo = i.grupo !== grupoAtual && i.tituloGrupo ? `<li class="grupo" role="presentation">${esc(i.tituloGrupo)}</li>` : '';
    grupoAtual = i.grupo;
    return `${titulo}<li data-li="${i.rota}"><a href="${i.href}" data-rota="${i.rota}">${icone(i.icone)}<span>${esc(i.titulo)}</span><b class="cont" hidden></b></a></li>`;
  }).join('');
  $('nome-usuario').textContent = verComoProf || perfil.nome || perfil.email;
  $('papel-usuario').textContent = modoProfessor ? 'Professor' : !ehAdmin ? 'Consultora' : souSuper ? 'Administrador geral'
    : `Coordenador · ${ctx.unidades.map((u) => u.nome.replace('Positiva ', '')).join(', ') || 'sem unidade'}`;
  $('avatar').textContent = (verComoProf || perfil.nome || perfil.email || '?').trim()[0].toUpperCase();
  // "Trocar de área" fica sempre escondido (07/12/2026): o Bônus é uma tela da Central e o login não pergunta mais a área
  if (souAdmin) ligarVerComo();
  if (ehAdmin) {
    const sel = $('sel-unidade');
    sel.hidden = false;
    const todas = souSuper ? '<option value="">Todas as unidades</option>'
      : ctx.unidades.length > 1 ? '<option value="">Todas as minhas unidades</option>' : '';
    sel.innerHTML = `${todas}${ctx.unidades.map((u) => `<option value="${u.id}" ${u.id === ctx.unidade ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}`;
    sel.addEventListener('change', () => {
      ctx.unidade = sel.value;
      try { localStorage.setItem('central_unidade', sel.value); } catch { /* sem armazenamento: vale só nesta visita */ }
      atualizarMenu();
      navegar();
    });
  } else if (modoProfessor) {
    $('sino').style.display = 'none';   // o professor não tem listas, avisos nem placar (o CSS do botão vence o hidden)
  } else if (perfil.unidade) {
    $('papel-usuario').textContent = `Consultora · ${ctx.nomeUnidade(perfil.unidade).replace('Positiva ', '')}`;
  }
  $('sair').addEventListener('click', sair);
  ligarTema();
  mostrarConta();
  $('btn-menu').addEventListener('click', () => $('app').classList.toggle('menu-aberto'));
  $('lateral').addEventListener('click', (e) => { if (e.target.closest('a')) $('app').classList.remove('menu-aberto'); });
}

// Modo claro/escuro (a escolha fica guardada neste navegador)
function ligarTema() {
  const b = $('tema');
  if (!b) return;
  const rotulo = () => { const escuro = document.documentElement.dataset.tema === 'escuro'; b.setAttribute('aria-label', escuro ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'); };
  rotulo();
  b.addEventListener('click', () => {
    const escuro = document.documentElement.dataset.tema !== 'escuro';
    if (escuro) document.documentElement.dataset.tema = 'escuro'; else delete document.documentElement.dataset.tema;
    try { localStorage.setItem('wasfit_tema', escuro ? 'escuro' : 'claro'); } catch { /* sem armazenamento */ }
    rotulo();
    window.dispatchEvent(new Event('wasfit-tema'));
  });
}

// Nome e logo da academia no menu (a plataforma é da WasFit; a conta é da academia)
async function mostrarConta() {
  try {
    const c = await (pContaAtual || dados.minhaConta());
    if (!c?.nome) return;
    if (c.interna) { location.replace('../master/'); return; }   // conta da equipe WasFit não tem Central: escolhe a academia no painel (09/12)
    // academia bloqueada ou encerrada (27/11/2026), ou só com o Estúdio para quem não é gestor (27/12/2026): só o master entra.
    // O texto vem do banco por papel (587): gestor e coordenador veem o motivo e o "Pagar agora"; a equipe, que fale com o gestor.
    const s = telaSuspensa(c, { ehAdmin });
    if (s) {
      document.body.innerHTML = `<main style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:var(--fonte)"><div class="cartao" style="max-width:440px;text-align:center">
        <h2 style="margin-bottom:8px">${esc(s.titulo)}</h2>
        <p class="dica">${esc(s.texto)}</p>
        ${s.link ? `<p style="margin-top:14px"><a class="btn" href="${esc(s.link)}" target="_blank" rel="noopener">Pagar agora</a></p>` : ''}
        <p style="margin-top:14px"><a href="../index.html">Voltar</a></p></div></main>`;
      return;
    }
    $('conta-nome').textContent = c.nome;
    window.__contaNome = c.nome;   // ui.js academia(): nome nos PDFs, planilhas e textos (01/12/2026)
    const escuro = document.documentElement.dataset.tema === 'escuro';
    const logo = escuro ? (c.logo_claro || c.logo_escuro) : (c.logo_escuro || c.logo_claro);
    if (logo) $('conta-logo').src = /^https?:/.test(logo) ? logo : `../${logo}`; else $('conta-logo').hidden = true;
    $('conta-box').hidden = false;
    // equipe WasFit (dono, master, suporte): a etiqueta da academia vira o botão para trocar de academia (painel das academias)
    if (c.equipe) {
      const box = $('conta-box');
      box.classList.add('trocavel');
      box.classList.toggle('outra', !!c.em_outra_conta);
      box.setAttribute('role', 'button'); box.tabIndex = 0;
      box.title = c.em_outra_conta ? `Você (WasFit) está vendo ${c.nome}. Clique para trocar de academia.` : 'Trocar de academia';
      const ir = () => { location.href = '../master/'; };
      box.addEventListener('click', ir);
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
    }
    const sl = ehAdmin ? seloLicenca(c.dias_licenca, c.licenca_vence) : null;   // a licença aparece para o gestor
    if (sl) { $('licenca-texto').textContent = sl.texto; $('licenca').className = `licenca ${sl.cor}`; $('licenca').title = sl.dica; $('licenca').hidden = false; }
    window.addEventListener('wasfit-tema', () => {
      const e = document.documentElement.dataset.tema === 'escuro';
      const l = e ? (c.logo_claro || c.logo_escuro) : (c.logo_escuro || c.logo_claro);
      if (l) $('conta-logo').src = /^https?:/.test(l) ? l : `../${l}`;
    });
  } catch { /* sem conta: fica só a marca WasFit */ }
}

// 25/12/2026 (auditoria ver mais #14, "Master com duas abas"): a equipe WasFit entrou em outra academia em outra aba. dados.js não
// gravou (cairia na outra academia); esta aba para e explica. Abrir de novo mostra a academia atual. O Bônus (moldura) avisa igual.
window.addEventListener(EVENTO_OUTRA_ACADEMIA, () => {
  document.body.innerHTML = `<main style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:var(--fonte)"><div class="cartao" style="max-width:440px;text-align:center">
    <h2 style="margin-bottom:8px">Você entrou em outra academia</h2>
    <p class="dica">Em outra aba, você entrou em outra academia. Para nada ir para a academia errada, esta aba parou aqui.</p>
    <p style="margin-top:14px"><button class="btn" type="button" id="abrir-academia-atual">Abrir a academia atual</button></p></div></main>`;
  document.getElementById('abrir-academia-atual')?.addEventListener('click', () => location.reload());
}, { once: true });

let renderAtual = 0;
async function navegar() {
  let [rota = '', ...params] = location.hash.replace(/^#\/?/, '').split('/');
  const padrao = soEstudio ? 'estudio' : modoProfessor ? 'meu-painel' : ehAdmin ? 'painel' : 'meu-dia';
  const antiga = rotaAntiga(rota, params[0]);   // endereços antigos (analises/<aba>, insights...) continuam valendo
  if (antiga !== null) { location.replace(`#/${antiga || padrao}`); return; }
  const def = ROTAS[rota];
  if (!def || !def.modulo || !podeVer(def)) { location.replace(`#/${padrao}`); return; }
  const { titulo, modulo } = def;
  document.querySelectorAll('#menu a').forEach((a) => a.classList.toggle('ativo', a.dataset.rota === rota || a.dataset.rota === def.menu));
  document.body.dataset.rota = rota;   // o placar do topo some no Meu dia (lá o placar é grande)
  $('titulo').textContent = titulo;
  // (21/12/2026, 498) comparação desligada na unidade da consultora: a frase da tela não promete comparação com a equipe
  $('subtitulo').textContent = (def.fraseSemComparacao && !consultoraVeComparacao(ctx) ? def.fraseSemComparacao : def.frase) || '';
  document.title = `${titulo} — Wasfit gestão`;
  const el = $('conteudo');
  el.innerHTML = carregando();
  const meu = ++renderAtual;
  ctx.versaoTela = meu;   // 09/12/2026: a tela que completa depois (ex.: conversão do Painel) confere se ainda é ela na frente
  try {
    const tela = await import(`./telas/${modulo}.js?v=20261228094257`);
    if (meu !== renderAtual) return;
    await tela.render(el, ctx, params);
  } catch (e) {
    if (meu !== renderAtual) return;
    el.innerHTML = '<div class="cartao"><p>Não foi possível carregar esta tela. Pode ser a internet ou o servidor demorando.</p><div class="linha-acoes" style="margin-top:12px"><button class="btn" id="tentar-de-novo">Tentar de novo</button></div></div>';
    el.querySelector('#tentar-de-novo')?.addEventListener('click', () => window.dispatchEvent(new HashChangeEvent('hashchange')));
    erro(e);
  }
  window.scrollTo(0, 0);
}

// ── Sino ──
let avisosAtuais = [];
let tarefasDoMenu = [];
let filaAguardando = 0;   // fila "Em espera" da unidade da consultora: número ao lado de "Meu dia" no menu (27/11/2026)

// Número de contatos pendentes ao lado de cada lista no menu. A consultora só vê as listas em que tem algo (as outras telas ficam).
function atualizarMenu() {
  const hoje = hojeSP();
  const pend = {}, tem = {}, porLista = {};   // porLista[rota][controle]: a divisão do número (27/12/2026, ex.: Vendas)
  for (const t of tarefasDoMenu) {
    if (ehAdmin && ctx.unidade && t.unidade !== ctx.unidade) continue;
    const rota = ROTA_CONTROLE[t.controle_id];
    if (!rota) continue;
    tem[rota] = true;
    if (String(t.status).startsWith('concluida') || (t.controle_id === 'experimental_confirmar' && t.prazo < hoje)) continue;
    const n = Math.max(0, (t.total || 0) - (t.feitos || 0));
    pend[rota] = (pend[rota] || 0) + n;
    (porLista[rota] ||= {})[t.controle_id] = (porLista[rota][t.controle_id] || 0) + n;
  }
  if (!ehAdmin && filaAguardando) pend['meu-dia'] = filaAguardando;
  document.querySelectorAll('#menu li[data-li]').forEach((li) => {
    const rota = li.dataset.li;
    const cont = li.querySelector('.cont');
    cont.hidden = !pend[rota];
    cont.textContent = pend[rota] > 99 ? '99+' : pend[rota] || '';
    const divisao = tituloContador(porLista[rota], NOMES_CONTROLE);
    if (divisao) cont.title = `Contatos em aberto: ${divisao}`; else cont.removeAttribute('title');
    li.hidden = escondeNoMenu(rota, { ehAdmin, temTarefa: !!tem[rota], aberta: location.hash === `#/${rota}` });
  });
  document.querySelectorAll('#menu li.grupo').forEach((g) => {   // título de grupo sem nenhum item visível some
    let n = g.nextElementSibling, algum = false;
    while (n && !n.classList.contains('grupo')) { if (!n.hidden) algum = true; n = n.nextElementSibling; }
    g.hidden = !algum;
  });
}
export async function calcularAvisos() {
  const hoje = hojeSP();
  if (ehAdmin) {
    const desde = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
    const [tarefas, pool] = await Promise.all([dados.tarefas({ desde }), dados.semResponsavelVisiveis()]);
    tarefasDoMenu = tarefas;
    return avisosAdmin({ tarefas, nomeDe: ctx.nomeDe, nomeUnidade: ctx.nomeUnidade, hoje, semResponsavel: pool.length });
  }
  const [tarefas, pool, listas, trocas, fila] = await Promise.all([
    dados.tarefas({ responsavel: perfil.id }), dados.semResponsavelVisiveis().catch(() => []), dados.listasFazer().catch(() => []),
    dados.trocasEscala().catch(() => []), dados.minhaFilaEspera().catch(() => null)]);
  tarefasDoMenu = tarefas;
  filaAguardando = fila?.aguardando || 0;
  const pedidosTroca = trocas.filter((p) => p.destino_id === perfil.id && p.status === 'pendente' && p.data_origem > hoje && (!p.data_troca || p.data_troca > hoje))
    .map((p) => ({ id: p.id, quem: ctx.nomeDe(p.solicitante_id), data: p.data_origem }));
  return avisosConsultora({ tarefas, semResponsavel: pool.length, hoje, titulos: Object.fromEntries(listas.map((l) => [l.importacao_id, l.titulo])), pedidosTroca });
}

async function atualizarSino(lidos) {   // lidos: a leitura já começada na abertura (09/12/2026)
  try {
    const [avisos, visto] = await (lidos || Promise.all([calcularAvisos(), dados.vistoAte(perfil.id)]));
    avisosAtuais = avisos;
    atualizarMenu();
    const vistoDia = visto ? hojeSP(new Date(visto)) : '0000-00-00';
    const novos = visto ? avisos.filter((a) => a.desde > vistoDia) : avisos;
    $('sino-cont').hidden = novos.length === 0;
    $('sino-cont').textContent = novos.length;
    $('painel-sino').innerHTML = `<h3>Avisos</h3>${avisos.length ? avisos.map((a) =>
      `<a class="aviso ${a.nivel} ${novos.includes(a) ? 'novo' : ''}" href="${a.rota}"><span class="ponto"></span><span>${esc(a.texto)}</span></a>`).join('')
      : '<div class="vazio">Nenhum aviso. Tudo em dia!</div>'}`;
  } catch (e) { console.error(e); }
}
ctx.avisos = () => avisosAtuais;

function ligarSino() {
  const painel = $('painel-sino');
  $('sino').addEventListener('click', async (e) => {
    e.stopPropagation();
    painel.hidden = !painel.hidden;
    $('sino').setAttribute('aria-expanded', String(!painel.hidden));
    if (!painel.hidden) { await dados.marcarAvisosVistos(perfil.id).catch(() => {}); $('sino-cont').hidden = true; }
  });
  document.addEventListener('click', (e) => { if (!painel.hidden && !painel.contains(e.target)) painel.hidden = true; });
  painel.addEventListener('click', (e) => { if (e.target.closest('a')) painel.hidden = true; });
}

// 09/12/2026 (velocidade): a abertura em 2 rodadas em vez de 6 em fila. Na 1ª vão juntas a base, a trilha, os treinos, o Bônus,
// a lista de inadimplência do dia e o código da 1ª tela; na 2ª, o sino (que conta as tarefas, depois da inadimplência).
const pGarantir = ehAdmin ? dados.garantirInadimplencia().catch(() => {}) : null;   // o agendador também faz isso de madrugada
// Treinos lidos da EVO? (sem resposta, o item não aparece e o endereço continua abrindo)
const pTreinos = ehAdmin ? dados.professoresTemTreinos().catch(() => false) : false;
// Bônus ligado nesta academia? (sem resposta, mantém o item: o próprio Bônus explica se estiver desligado)
const pBonus = areasDoPerfil(perfilReal).bonus ? dados.temBonusAcademia().catch(() => true) : false;
const pEstudio = ehAdmin ? dados.estudioEstado().then((e) => e.liberado || e.previa || e.suspenso).catch(() => false) : false;   // suspenso: o item fica, a tela diz como pagar
pContaAtual = dados.minhaConta().catch(() => null);   // 27/12/2026: a conta já na 1ª rodada (tela de suspenso, menu por divisão, janela de atraso)
const pTrilha = ehAdmin && souSuper ? dados.trilhaEstado().catch(() => null) : null;
{   // o código da 1ª tela já começa a baixar (o navegador guarda; o navegar() só reaproveita)
  const r = location.hash.replace(/^#\/?/, '').split('/')[0] || (modoProfessor ? 'meu-painel' : ehAdmin ? 'painel' : 'meu-dia');
  const modulo = ROTAS[r]?.modulo;   // mesmo nome do navegar(): o publicar_comissao.sh põe o ?v= nos dois (o mesmo arquivo, baixado 1 vez)
  if (modulo) import(`./telas/${modulo}.js?v=20261228094257`).catch(() => {});
}
try {
  await carregarBase();
} catch (e) { erro(e); }
// 27/12/2026 (Asaas): academia suspensa (ou só com o Estúdio, para quem não é gestor): a Central não abre — a tela de suspenso entra no
// montarMenu → mostrarConta; aqui só para tudo antes das janelas e listas. Só com o Estúdio: o menu e as telas ficam só no Estúdio.
const contaAbertura = await pContaAtual;
const suspensaNaAbertura = !!telaSuspensa(contaAbertura, { ehAdmin });
soEstudio = !suspensaNaAbertura && academiaSoEstudio(contaAbertura);
// sino: começa a ler já (o perfil do "ver como" já está trocado); é desenhado depois do menu
const pAvisos = modoProfessor ? null : Promise.resolve(pGarantir).then(() => Promise.all([calcularAvisos(), dados.vistoAte(perfil.id)]));
pAvisos?.catch(() => {});

// Plano do dia: quem não bateu o mínimo de um dia útil conta o que aconteceu ANTES de usar a plataforma (pedido de
// 18/11/2026: obrigatório). A janela não fecha com Esc nem clicando fora, e o menu e as telas só aparecem depois de
// justificar todos os dias pendentes. "Não trabalhei" tira o dia da conta. O gestor recebe no WhatsApp.
async function pedirJustificativas() {
  let anterior = null, aviso = '';
  for (;;) {
    let p;
    try { p = await dados.justificativaPendente(); } catch { return; }   // sem conexão: não prende a consultora
    if (!p) return;
    if (anterior === p.data && !aviso) return;   // salvou mas o dia continua pendente: não trava a tela por erro do sistema
    const dia = `${p.data.slice(8, 10)}/${p.data.slice(5, 7)}`;
    const r = await modal(`Antes de começar: como foi o dia ${dia}?`, `<p style="margin-bottom:10px">Você fez <b>${p.feitos} de ${p.minimo}</b> contatos do mínimo desse dia.
        Para continuar usando a Central, conte o que aconteceu — vai para o gestor.</p>
      ${aviso ? `<p class="faixa urgente" style="margin-bottom:10px">${esc(aviso)}</p>` : ''}
      <textarea class="ctrl" id="just-texto" rows="4" style="width:100%" placeholder="Ex.: muitas matrículas na recepção, reunião, sistema fora…"></textarea>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="just-nao"> Não trabalhei nesse dia (folga, falta ou atestado)</label>`,
      { acoes: [{ rotulo: 'Enviar e continuar', valor: 'enviar' }], ler: true, travado: true });
    const texto = String(r.campos['just-texto'] || '').trim();
    if (texto.length < 10) { aviso = 'Escreva pelo menos uma frase curta (10 letras ou mais).'; continue; }
    try {
      await dados.justificarDia(p.data, texto, r.campos['just-nao']);
      toast('Obrigado! Enviado ao gestor.');
      anterior = p.data; aviso = '';
    } catch (e) { aviso = e?.message || 'Não foi possível enviar. Tente de novo.'; }
  }
}
// ── Placar do topo (consultora): anel do mínimo de hoje + sequência 🔥, em todas as telas ──
// Atualiza a cada contato marcado (evento central:contato, disparado por atualizarCabecalho) e comemora o mínimo.
let diasFechados = null, ultimoFeitos = null, metaSemana, recordeHist;   // meta: lida 1x (a EVO atualiza de madrugada)
async function atualizarHud(animarMudanca = false) {
  const el = $('hud');
  try {
    if (!diasFechados) diasFechados = await dados.meusDias(perfil.id).catch(() => []);
    if (metaSemana === undefined) metaSemana = perfil.acesso_bonus && perfil.unidade ? await dados.minhaMetaSemana().catch(() => null) : null;
    const d = await dados.meuDia();
    if (recordeHist === undefined) recordeHist = await dados.meuRecordeDia(perfil.id, d.hoje).catch(() => 0);
    const minimo = d.listas.reduce((s, l) => s + l.minimo, 0), feitos = d.feitos_hoje;
    if (!minimo && !feitos) { el.hidden = true; return; }
    const c = circulos(feitos, minimo, disponivelDe(d), d.listas);   // níveis = frações do pendente (1/3, metade, 3/4, tudo)
    const seq = caminhoSequencia(diasFechados, minimo ? { feitos, minimo } : null);
    el.hidden = false;
    el.className = `hud${c?.bateuMinimo ? ' bateu' : ''}`;
    el.title = c ? `Hoje: ${feitos} contatos · ${c.zerou ? 'lista zerada' : !c.bateuMinimo ? `faltam ${c.falta} para o mínimo` : `${c.atingido.nome} · faltam ${c.falta} para ${c.proximo.nome}`} · ${seq.atual} dia(s) seguidos` : '';
    el.innerHTML = `${c ? aneisSvg(c, { tam: 38, traco: 4 }) : ''}<span class="hud-num"><b>${feitos}</b>/${c ? c.alvo : '–'}</span>${c?.atingido && c.completos > 1 ? `<span class="hud-circ" title="${c.atingido.nome}">${c.atingido.icone}</span>` : ''}${seq.atual ? `<span class="hud-fogo chama-${seq.chama.id}">🔥${seq.atual}</span>` : ''}${seq.escudos ? `<span class="hud-escudo">🛡️${seq.escudos > 1 ? seq.escudos : ''}</span>` : ''}${hudMeta(d.hoje)}`;
    animar(el);
    if (animarMudanca && ultimoFeitos != null && feitos > ultimoFeitos) maisUm(el, `+${feitos - ultimoFeitos}`);
    if (ultimoFeitos != null && feitos > ultimoFeitos) { festaCirculo(d.hoje, c, perfil.id); festaRecorde(d.hoje, feitos, Math.max(recordeDoDia(diasFechados), recordeHist || 0), perfil.id); festasDaSequencia(seq, d.hoje, perfil.id); }   // subiu de nível / recorde / escudo
    ultimoFeitos = feitos;
  } catch (e) { console.error(e); }
}
// "🎯 1/2": contratos da semana / próxima faixa do Bônus (ou ✓ na Super meta) — a meta à vista enquanto ela trabalha nas listas
function hudMeta(hoje) {
  if (!metaSemana?.publicado_em) return '';
  const r = resumoSemana(metaSemana.vendas || [], hoje, perfil.unidade, metaSemana.regua, equipeDoDia(metaSemana, hoje, perfil.unidade));
  const alvo = r.proxima ? r.feitos + r.proxima.faltam : null;
  return `<span class="hud-meta" title="Meta da semana: ${r.feitos} ${r.feitos === 1 ? 'contrato' : 'contratos'}${r.proxima ? ` · faltam ${r.proxima.faltam} para ${r.proxima.nome}` : ` · ${r.topo} batida!`}">🎯 <b>${r.feitos}</b>${alvo ? `/${alvo}` : ' 🏆'}</span>`;
}
let hudTimer;
if (!ehAdmin && !modoProfessor) window.addEventListener('central:contato', () => { clearTimeout(hudTimer); hudTimer = setTimeout(() => atualizarHud(true), 500); });

if (suspensaNaAbertura) { montarMenu(); await new Promise(() => {}); }   // mostra a tela de suspenso e a Central para aqui
if (!souAdmin && !modoProfessor && !soEstudio) await pedirJustificativas();
if (!ehAdmin && !modoProfessor) atualizarHud();
// Academia nova ainda não ativada: o administrador geral cai nos "Primeiros passos" (a não ser que tenha escolhido "Fazer depois")
if (ehAdmin && souSuper && !soEstudio) {   // só com o Estúdio: a trilha (EVO, listas) não se aplica
  try {
    const trilha = await pTrilha;
    if (trilha && !trilha.configurada) {
      trilhaNoMenu = true;
      let depois = false;
      try { depois = sessionStorage.getItem('trilha_depois') === '1'; } catch { /* sem armazenamento */ }
      if (!depois && !location.hash.startsWith('#/trilha')) history.replaceState(null, '', '#/trilha');
    }
  } catch { /* banco sem a trilha ainda: segue normal */ }
}
temTreinos = ctx.temTreinos = (await pTreinos) === true;
bonusDaAcademia = (await pBonus) !== false;
temEstudio = (await pEstudio) === true;
montarMenu();
ligarAppCelular({ verComoConsultora: !!verComoId, verComoProfessor: !!verComoProf });   // 25/12/2026: "App no celular" no pé do menu (só com o app na loja)
window.addEventListener('hashchange', navegar);
if (!modoProfessor && !soEstudio) {   // só com o Estúdio: sem listas, sem sino
  ligarSino();
  await atualizarSino(pAvisos);   // antes da 1ª tela: o quadro usa os avisos urgentes
}
await navegar();
// 27/12/2026 (Asaas): cobrança vencida dentro dos 3 dias (ou Coordenador suspenso com o Estúdio em dia): a janela abre a cada entrada,
// só para o gestor e os coordenadores (a equipe não paga). "Entendi" fecha; na próxima entrada ela volta.
if (ehAdmin) {
  const j = janelaAtraso(contaAbertura) || janelaCoordenadorSuspenso(contaAbertura);
  if (j) {
    const r = await modal(j.titulo, `<p>${esc(j.texto)}</p>`,
      { acoes: [...(j.link ? [{ rotulo: 'Pagar agora', valor: 'pagar' }] : []), { rotulo: 'Entendi', valor: 'ok', classe: 'sec' }] });
    if (r === 'pagar') window.open(j.link, '_blank', 'noopener');
  }
  // 594 (27/12/2026): mensalidade vencendo em até 3 dias — janela leve, uma vez por dia neste aparelho
  const v = !j && !verComoId && !verComoProf ? janelaVenceLogo(contaAbertura) : null;
  if (v) {
    const chave = chaveVenceLogo(contaAbertura?.id || '');
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    let mostrar = true;
    try { mostrar = localStorage.getItem(chave) !== hoje; } catch { /* sem armazenamento: mostra */ }
    if (mostrar) {
      try { localStorage.setItem(chave, hoje); } catch { /* sem armazenamento */ }
      const r = await modal(v.titulo, `<p>${esc(v.texto)}</p>`,
        { acoes: [...(v.link ? [{ rotulo: 'Pagar agora', valor: 'pagar' }] : []), { rotulo: 'Entendi', valor: 'ok', classe: 'sec' }] });
      if (r === 'pagar') window.open(v.link, '_blank', 'noopener');
    }
  }
}
// 590 (27/12/2026): academia que já existia sem o CNPJ completo — faixa no topo para o gestor, sem bloquear nada
{
  const aviso = !verComoId && !verComoProf ? avisoEmpresa({ ...(contaAbertura || {}), souSuper }) : null;
  if (aviso) {
    const f = document.createElement('p');
    f.className = 'faixa';
    f.style.margin = '0 0 12px';
    f.innerHTML = `${esc(aviso)} <a href="#/configuracoes/empresa">Completar agora</a>`;
    document.querySelector('.principal')?.prepend(f);
    f.querySelector('a').addEventListener('click', () => f.remove());
  }
}
// 640 (28/12/2026): Avisos do master ("Aviso da WasFit", ex.: manutenção geral) para quem a WasFit escolheu, em toda entrada até a
// pessoa clicar em "Entendi" (ou a cada entrada, se o aviso pedir). O banco escolhe por academia e papel; o "ver como" não recebe.
if (!verComoId && !verComoProf) {
  try { await (await import('./avisos-wasfit.js?v=20261228094257')).mostrarAvisosWasfit(); } catch { /* sem o aviso, a Central segue */ }
}
