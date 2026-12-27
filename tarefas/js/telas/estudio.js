// Estúdio (22/12/2026): a academia pede vídeo ou imagem, acompanha e baixa pronto. #/estudio · #/estudio/novo · #/estudio/identidade · #/estudio/historico
// Só aparece em academia liberada pelo dono da WasFit, para administrador e coordenador; antes de liberar, só o dono vê (prévia, sem enviar).
import * as dados from '../dados.js?v=20261227150346';
import { esc, dataHora, modal, confirmar, toast, erro, vazio, plural, carregando } from '../ui.js?v=20261227150346';
import { TIPOS, JEITOS, SITUACOES, EXTENSOES, explicar, avisoDeApagar, ordenar, problemaDosArquivos, diaDoPrazo, tamanho, coresDaLogo, MAIS_CORES, CAMINHOS, problemaDosPrints, coresNovas, MAX_DESENHOS, faltando, nomeDoDesenho, passos } from '../estudio-regras.js?v=20261227150346';

const PROMESSA = 'Seu pedido vai para produção e costuma voltar em até 2 dias úteis; com a fila cheia, pode levar mais. A data prevista aparece antes de você enviar. Avisamos no WhatsApp quando estiver pronto.';
const GUARDA = 'Os arquivos ficam disponíveis por 2 dias depois da entrega e então são apagados. Baixe e guarde o que for usar. O registro escrito e uma miniatura ficam no histórico.';
let relogio = null;

export async function render(el, ctx, params = []) {
  clearTimeout(relogio);
  const versaoTela = ctx.versaoTela, e = await dados.estudioEstado();
  if (ctx.versaoTela !== versaoTela) return;   // a pessoa já foi para outra tela
  // 27/12/2026 (Asaas): mensalidade do Estúdio vencida há mais de 3 dias. Pedido novo é recusado no banco (587); o gestor vê como pagar.
  if (e.suspenso) {
    el.innerHTML = `<div class="cartao"><h2>Estúdio suspenso: pagamento em atraso.</h2>
      <p style="margin:8px 0 14px">Assim que o pagamento cair, o Estúdio volta sozinho. A identidade da academia e o histórico continuam guardados.</p>
      ${e.pagar_link ? `<div class="linha-acoes"><a class="btn" href="${esc(e.pagar_link)}" target="_blank" rel="noopener">Pagar agora</a></div>` : ''}</div>`;
    return;
  }
  if (!e.liberado && !e.previa) { el.innerHTML = `<div class="cartao">${vazio('O Estúdio ainda não está ligado nesta academia.')}</div>`; return; }
  const aviso = e.previa ? '<div class="cartao"><p><b>Prévia.</b> Só você vê esta tela. Para a academia usar, libere no Painel master, em Estúdio.</p></div>' : '';
  if (params[0] === 'identidade') return identidade(el, ctx, e, aviso);
  if (params[0] === 'novo' && (e.marca || e.previa)) return novo(el, ctx, e, aviso);
  if (params[0] === 'historico' && e.liberado) return historico(el, ctx, e);
  return lista(el, ctx, e, aviso);
}

// ── acompanhar ──
function lista(el, ctx, e, aviso) {
  const pedidos = ordenar(e.pedidos.filter((p) => !ctx.unidade || p.unidade === ctx.unidade));
  const acabou = e.usados_mes >= e.limite_mes;
  const topo = !e.marca
    ? `<div class="cartao"><h2>Comece pela identidade da academia</h2>
        <p style="margin:8px 0 14px">Precisamos da logo, das cores e do @ para tudo sair com a cara de vocês. É só uma vez.</p>
        <div class="linha-acoes"><a class="btn" href="#/estudio/identidade">Preencher identidade</a>${e.previa ? '<a class="btn sec" href="#/estudio/novo">Ver a tela de pedido</a>' : ''}</div></div>`
    : `<div class="cartao est-topo"><div><h2>Peça um vídeo ou uma imagem</h2>
        <p>${PROMESSA}</p>
        <p class="dica">${acabou ? `Os ${e.limite_mes} pedidos deste mês já foram usados. Ajustes não contam.` : `${plural(e.limite_mes - e.usados_mes, 'pedido disponível', 'pedidos disponíveis')} neste mês.`} Depois da entrega, os arquivos ficam aqui por 2 dias.</p></div>
        <div class="linha-acoes">${acabou ? '<button class="btn" type="button" disabled>Novo pedido</button>' : '<a class="btn" href="#/estudio/novo">Novo pedido</a>'}<a class="btn sec" href="#/estudio/identidade">Identidade da academia</a>${e.liberado ? '<a class="btn sec" href="#/estudio/historico">Histórico</a>' : ''}</div></div>`;
  el.innerHTML = `${aviso}${topo}<div id="est-lista">${pedidos.length ? pedidos.map((p) => cartao(p, e)).join('') : e.marca ? `<div class="cartao">${vazio(e.liberado ? 'Nenhum pedido em andamento. Os anteriores estão no histórico.' : 'Nenhum pedido ainda.')}</div>` : ''}</div>`;
  const de = (b) => pedidos.find((p) => p.id === b.closest('[data-pedido]').dataset.pedido);
  const recarregar = () => render(el, ctx, []);
  let enviando = false;
  mostrarPecas(el);
  el.querySelector('#est-lista').addEventListener('toggle', (ev) => { if (ev.target.isConnected && ev.target.matches('.est-pedido')) visto(de(ev.target)).aberto = ev.target.open; }, true);
  el.querySelector('#est-lista').onclick = async (ev) => {
    const b = ev.target.closest('[data-acao]'); if (!b) return;
    const p = de(b);
    try {
      if (b.dataset.acao === 'baixar') { b.disabled = true; location.href = await dados.estudioBaixar(b.dataset.arquivo); b.disabled = false; return; }
      if (b.dataset.acao === 'legenda') {
        visto(p).legenda = b.dataset.legenda;
        const c = b.closest('.est-legenda'); c.querySelector('p').textContent = p.legendas[b.dataset.legenda];
        c.querySelectorAll('[data-legenda]').forEach((x) => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-pressed', x === b); });
        return;
      }
      if (b.dataset.acao === 'copiar') {
        try { await navigator.clipboard.writeText(p.legendas[visto(p).legenda]); toast('Legenda copiada: cole na publicação.'); } catch { toast('Não deu para copiar. Selecione o texto e copie.', 'erro'); }
        return;
      }
      if (b.dataset.acao === 'responder') {
        const c = b.closest('[data-pedido]').querySelector('textarea'), fs = visto(p).arquivos || [];
        if (!c.value.trim() && !fs.length) { toast('Escreva a resposta ou envie o arquivo.', 'erro'); c.focus(); return; }
        b.disabled = true; enviando = true;
        try { await dados.estudioResponder(p.id, c.value.trim(), fs, (x) => { b.textContent = `Enviando… ${Math.round(x * 100)}%`; }); } finally { enviando = false; }
        visto(p).arquivos = []; toast('Resposta enviada. O pedido voltou para a fila.');
      }
      if (b.dataset.acao === 'ajustar') {
        const r = await modal('Pedir ajuste', `<label class="campo">O que você quer mudar?<textarea class="ctrl" id="est-ajuste" rows="5" maxlength="2000" placeholder="Ex.: deixar a logo maior e trocar a segunda foto"></textarea></label><p class="dica" style="margin-top:8px">A nova data prevista aparece no pedido. A versão atual continua disponível.</p>`,
          { ler: true, acoes: [{ rotulo: 'Voltar', classe: 'sec', valor: false }, { rotulo: 'Pedir ajuste', valor: true }], validar: (c) => { if (c['est-ajuste'].trim().length < 5) { toast('Conte o que você quer mudar.', 'erro'); return false; } return true; } });
        if (!r?.valor) return;
        await dados.estudioAjustar(p.id, r.campos['est-ajuste']); toast('Ajuste pedido.');
      }
      if (b.dataset.acao === 'apagar') { if (!await apagar(p)) return; }
      if (b.dataset.acao === 'cancelar') {
        if (!await confirmar(p.ajustes ? 'Desistir do ajuste?' : 'Cancelar o pedido?', p.ajustes ? 'A versão que já estava pronta volta e fica disponível por mais 2 dias.' : 'Os arquivos enviados são apagados em 2 dias.', p.ajustes ? 'Desistir do ajuste' : 'Cancelar pedido')) return;
        await dados.estudioCancelar(p.id); toast(p.ajustes ? 'Ajuste cancelado.' : 'Pedido cancelado.');
      }
      recarregar();
    } catch (x) { b.disabled = false; if (b.dataset.acao === 'responder') b.textContent = 'Enviar resposta'; erro(x); }
  };
  el.querySelector('#est-lista').onchange = (ev) => {
    if (!ev.target.matches('[data-anexo]')) return;
    const p = de(ev.target), fs = [...ev.target.files], ruim = fs.length > 5 ? 'Mande até 5 arquivos por resposta.' : problemaDosArquivos(fs, 'post');
    if (ruim) { toast(ruim, 'erro'); ev.target.value = ''; return; }
    visto(p).arquivos = fs; ev.target.closest('[data-pedido]').querySelector('[data-anexos]').textContent = fs.map((f) => f.name).join(', ');
  };
  // atualiza sozinho enquanto algo anda, sem apagar o que a pessoa está digitando
  if (pedidos.some((p) => ['na_fila', 'em_producao', 'com_a_equipe'].includes(p.situacao))) {
    const versao = ctx.versaoTela;
    const daqui = () => {
      relogio = setTimeout(() => {
        if (ctx.versaoTela !== versao || !el.querySelector('#est-lista')) return;
        if (enviando || [...el.querySelectorAll('textarea')].some((t) => t.value) || document.querySelector('.modal-fundo')) return daqui();   // ocupada: tenta no próximo minuto
        recarregar().catch(daqui);
      }, 60000);
    };
    daqui();
  }
}

async function apagar(p) {
  if (!await confirmar('Apagar os arquivos agora?', 'A peça e tudo o que foi enviado neste pedido são apagados e não voltam. Baixe antes o que for usar. O texto do pedido, as legendas e uma miniatura continuam no histórico.', 'Apagar arquivos')) return false;
  await dados.estudioApagar(p.id); toast('Arquivos apagados. O registro escrito continua no histórico.'); return true;
}

// ── histórico: tudo o que já foi pedido, mesmo depois de os arquivos saírem ──
async function historico(el, ctx) {
  let pedidos = [], temMais = false, busca = '', vez = 0;
  el.innerHTML = `<div class="cartao est-topo"><div><h2>Histórico de pedidos</h2><p>Tudo o que a academia já pediu, com o texto, os recados e as legendas. Fica guardado mesmo depois de os arquivos serem apagados.</p></div>
    <div class="linha-acoes"><a class="btn sec" href="#/estudio">Voltar</a></div></div>
    <div class="cartao" style="margin-top:14px"><label class="campo">Procurar no histórico<input type="search" id="est-busca" maxlength="100" placeholder="Ex.: natação infantil"></label><div id="est-hist" aria-live="polite"></div></div>`;
  const alvo = el.querySelector('#est-hist');
  const linha = (p) => {
    const [nome, cor] = SITUACOES[p.situacao] || [p.situacao, ''];
    return `<details class="est-hist" data-pedido="${esc(p.id)}"><summary>${p.tem_mini ? `<span class="est-mini" data-mini="${esc(p.id)}"></span>` : ''}<span class="est-hist-texto"><b>${esc(TIPOS[p.tipo]?.nome || p.tipo)}</b> <span class="selo ${cor}">${esc(nome)}</span><span class="est-hist-frase">${esc(p.texto)}</span><span class="dica">${esc([p.unidade_nome, p.autor, dataHora(p.enviado_em)].filter(Boolean).join(' · '))}</span></span></summary>
      <div class="est-hist-corpo"><p><b>Pedido</b><br>${esc(p.texto)}</p>${p.texto_obrigatorio ? `<p><b>Texto obrigatório</b><br>${esc(p.texto_obrigatorio)}</p>` : ''}
      ${p.mensagens.map((m) => `<p><b>${QUEM[m.tipo] || ''}${m.quem ? `, ${esc(m.quem)}` : ''}</b> <span class="dica">${esc(dataHora(m.em))}</span><br>${esc(m.texto)}</p>`).join('')}
      ${p.legendas ? `<p><b>Legenda curta</b><br>${esc(p.legendas.curta)}</p><p><b>Legenda normal</b><br>${esc(p.legendas.normal)}</p>` : ''}
      ${p.entregue_em ? `<p class="dica">Entregue em ${esc(dataHora(p.entregue_em))}.${p.arquivos.some((a) => !a.apagado) ? '' : ' Os arquivos já foram apagados.'}</p>` : ''}
      ${p.pode_apagar ? '<div class="linha-acoes"><button class="btn sec peq" type="button" data-apagar>Apagar arquivos agora</button></div>' : ''}</div></details>`;
  };
  const mostrar = (novos, mais) => {   // os mais antigos entram embaixo, sem fechar o que está aberto
    alvo.querySelector('[data-pe]')?.remove();
    const corpo = novos.map(linha).join('') || (mais ? '' : vazio(busca ? 'Nada encontrado com essas palavras.' : 'Nenhum pedido por aqui.'));
    const pe = temMais ? '<div class="linha-acoes" style="margin-top:14px" data-pe><button class="btn sec" type="button" data-mais>Ver mais antigos</button></div>' : '';
    if (mais) alvo.insertAdjacentHTML('beforeend', corpo + pe); else alvo.innerHTML = corpo + pe;
    dados.estudioMinis(novos.filter((p) => p.tem_mini).map((p) => p.id)).then((urls) => {
      for (const s of alvo.querySelectorAll('[data-mini]')) if (urls[s.dataset.mini]) { const i = new Image(); i.alt = 'Miniatura da peça'; i.src = urls[s.dataset.mini]; s.replaceChildren(i); }
    }).catch(() => {});
  };
  const buscar = async (mais) => {
    const n = ++vez; if (!mais) alvo.innerHTML = carregando('Abrindo o histórico…', 'medio');
    let r;
    try { r = await dados.estudioHistorico(mais ? pedidos.at(-1).criado_em : null, busca || null, ctx.unidade || null); } catch (x) {
      if (n === vez && !mais) alvo.innerHTML = `${vazio('Não consegui abrir o histórico agora.')}<div class="linha-acoes"><button class="btn sec" type="button" data-denovo>Tentar de novo</button></div>`;
      throw x;
    }
    if (n !== vez || !alvo.isConnected) return;   // a pessoa já digitou outra coisa
    pedidos = mais ? [...pedidos, ...r.pedidos] : r.pedidos; temMais = r.tem_mais; mostrar(r.pedidos, mais);
  };
  let espera; el.querySelector('#est-busca').oninput = (ev) => { clearTimeout(espera); espera = setTimeout(() => { busca = ev.target.value.trim(); buscar().catch(erro); }, 400); };
  alvo.onclick = async (ev) => {
    const b = ev.target.closest('[data-mais],[data-apagar],[data-denovo]'); if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.mais !== undefined) await buscar(true); else if (b.dataset.denovo !== undefined) await buscar();
      else if (await apagar(pedidos.find((p) => p.id === b.closest('[data-pedido]').dataset.pedido))) await buscar();
      else b.disabled = false;
    } catch (x) { b.disabled = false; erro(x); }
  };
  await buscar().catch(erro);
}

const QUEM = { pergunta: 'Pergunta', resposta: 'Resposta', ajuste: 'Ajuste pedido', entrega: 'Recado da produção', motivo: 'Motivo' };
// o que a pessoa abriu continua aberto quando a tela se atualiza sozinha
const vistos = new Map();
const visto = (p) => vistos.get(p.id) || vistos.set(p.id, { legenda: 'curta', aberto: null }).get(p.id);
// endereço da peça vale 10 min no servidor; guarda 8 para não baixar de novo a cada atualização
const enderecos = new Map();
async function endereco(id) {
  const g = enderecos.get(id); if (g && Date.now() - g.em < 480000) return g.url;
  const url = await dados.estudioBaixar(id); enderecos.set(id, { url, em: Date.now() }); return url;
}
const ehVideo = (nome) => /\.(mp4|mov)$/i.test(nome);
function mostrarPecas(el) {
  for (const f of el.querySelectorAll('[data-peca]')) endereco(f.dataset.peca).then((url) => {
    const m = document.createElement(f.dataset.video ? 'video' : 'img');
    if (f.dataset.video) Object.assign(m, { controls: true, playsInline: true, preload: 'metadata' }); else m.alt = 'Peça pronta';
    m.src = url; f.replaceChildren(m);
  }).catch(() => { f.innerHTML = '<p class="dica">Não consegui mostrar a peça aqui. Use o botão Baixar.</p>'; });
}

function andamento(p) {
  const a = passos(p); if (!a) return '';
  return `<div class="est-andamento"><ol aria-label="Etapas da produção">${a.lista.map((n, i) => `<li class="${i < a.atual ? 'feito' : i === a.atual ? 'agora' : ''}"${i === a.atual ? ' aria-current="step"' : ''}>${esc(n)}</li>`).join('')}</ol><p>${esc(a.agora)}</p></div>`;
}
function cartao(p) {
  const [nome, cor] = SITUACOES[p.situacao] || [p.situacao, ''], v = visto(p);
  const entregues = p.arquivos.filter((a) => a.papel === 'entregue'), vivos = entregues.filter((a) => !a.apagado);
  const atuais = vivos.filter((a) => a.versao === p.versao), antigos = vivos.filter((a) => a.versao !== p.versao);
  const pronto = p.situacao === 'pronto', frase = pronto ? '' : explicar(p);
  // à vista, só o recado que muda o que a pessoa faz agora; o resto da conversa fica no detalhe
  const ultima = p.mensagens.at(-1), agora = { aguardando_resposta: 'pergunta', cancelado: 'motivo', nao_da: 'motivo' }[p.situacao];
  const destaque = agora && [...p.mensagens].reverse().find((m) => m.tipo === agora) || (['cancelado', 'nao_da'].includes(p.situacao) ? ultima : null);
  const conversa = p.mensagens.filter((m) => m !== destaque), aberto = v.aberto ?? !entregues.length;
  const baixar = (a, classe, rotulo) => `<button class="btn ${classe}" type="button" data-acao="baixar" data-arquivo="${esc(a.id)}">${esc(rotulo)} (${tamanho(a.tamanho)})</button>`;
  const acoes = [
    ...(p.situacao === 'aguardando_resposta' ? ['<button class="btn" type="button" data-acao="responder">Enviar resposta</button>'] : []),
    ...atuais.map((a, i) => baixar(a, pronto ? '' : 'sec', atuais.length > 1 ? `Baixar ${i + 1}` : 'Baixar')),
    ...(p.pode_ajustar ? ['<button class="btn sec" type="button" data-acao="ajustar">Pedir ajuste</button>'] : []),
    ...(['na_fila', 'aguardando_resposta'].includes(p.situacao) ? [`<button class="btn sec" type="button" data-acao="cancelar">${p.ajustes ? 'Desistir do ajuste' : 'Cancelar pedido'}</button>`] : []),
    ...(p.pode_apagar ? ['<button class="btn sec" type="button" data-acao="apagar">Apagar agora</button>'] : []),
  ];
  return `<section class="cartao est-pedido-cartao${atuais.length ? ' com-peca' : ''}" data-pedido="${esc(p.id)}">
    ${atuais.length ? `<div class="est-pecas">${atuais.map((a) => `<div class="est-peca" data-peca="${esc(a.id)}"${ehVideo(a.nome) ? ' data-video="1"' : ''}>${carregando('Abrindo a peça…', 'medio')}</div>`).join('')}</div>` : ''}
    <div class="est-corpo">
      <header><div><h2>${esc(TIPOS[p.tipo]?.nome || p.tipo)}</h2><p class="dica">${esc([p.unidade_nome, p.autor, dataHora(p.enviado_em)].filter(Boolean).join(' · '))}</p></div><span class="selo ${cor}">${esc(nome)}</span></header>
      ${frase ? `<p>${esc(frase)}</p>` : ''}
      ${andamento(p)}
      ${destaque ? `<p class="est-destaque">${esc(destaque.texto)}</p>` : ''}
      ${p.situacao === 'aguardando_resposta' ? '<label class="campo">Sua resposta<textarea class="ctrl" rows="3" maxlength="2000"></textarea></label><div class="linha-acoes"><label class="btn sec est-prints">Escolher arquivos<input type="file" data-anexo multiple accept="' + EXTENSOES.map((x) => `.${x}`).join(',') + '"></label><span class="dica" data-anexos style="overflow-wrap:anywhere">' + esc((v.arquivos || []).map((f) => f.name).join(', ')) + '</span></div>' : ''}
      ${acoes.length ? `<div class="linha-acoes">${acoes.join('')}</div>` : ''}
      ${pronto ? `<p class="dica">${vivos.length ? `${avisoDeApagar(p.apaga_em)} ${explicar(p)}` : 'Os arquivos já foram apagados. O registro escrito continua no histórico.'}</p>` : ''}
      ${p.legendas ? `<div class="est-legenda"><div class="est-legenda-topo"><b>Legenda</b><div class="est-troca" role="group" aria-label="Tamanho da legenda">${[['curta', 'Curta'], ['normal', 'Normal']].map(([k, n]) => `<button type="button" data-acao="legenda" data-legenda="${k}" class="${v.legenda === k ? 'ativo' : ''}" aria-pressed="${v.legenda === k}">${n}</button>`).join('')}</div><button class="btn sec peq" type="button" data-acao="copiar">Copiar</button></div><p>${esc(p.legendas[v.legenda])}</p></div>` : ''}
      <details class="est-pedido"${aberto ? ' open' : ''}><summary>Ver o pedido${conversa.length ? ' e os recados' : ''}</summary>
        <p>${esc(p.texto)}</p>
        ${conversa.map((m) => `<p><b>${QUEM[m.tipo] || ''}</b><br>${esc(m.texto)}</p>`).join('')}
        ${antigos.length ? `<div class="linha-acoes">${antigos.map((a) => baixar(a, 'sec peq', `Baixar versão ${a.versao}`)).join('')}</div>` : ''}</details>
    </div></section>`;
}

// ── novo pedido ──
function novo(el, ctx, e, aviso) {
  let arquivos = [], enviando = false;
  const un = ctx.unidade && e.unidades.some((u) => u.id === ctx.unidade) ? ctx.unidade : e.unidades.length === 1 ? e.unidades[0].id : '';
  el.innerHTML = `${aviso}<form class="cartao" id="est-form" style="display:grid;gap:18px;max-width:760px">
    <fieldset style="border:0;padding:0"><legend class="campo" style="margin-bottom:8px">O que você precisa?</legend>
      <div class="est-tipos">${Object.entries(TIPOS).map(([k, t], i) => `<label class="est-tipo"><input type="radio" name="tipo" value="${k}" ${i === 0 ? 'checked' : ''}><b>${t.nome}</b><span class="dica">${t.o_que}</span></label>`).join('')}</div></fieldset>
    <label class="campo">Unidade<select id="est-un" required><option value="">Escolha…</option>${e.unidades.map((u) => `<option value="${esc(u.id)}" ${u.id === un ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></label>
    <div><span class="campo" style="margin-bottom:5px">Fotos, vídeos e áudios</span>
      <label class="upload" id="est-solta"><b>Escolha os arquivos</b> ou arraste para cá<br><span class="dica">Até 10 arquivos, 2 GB no total</span><input type="file" id="est-arq" multiple accept="${EXTENSOES.map((x) => `.${x}`).join(',')}"></label>
      <div id="est-arqs"></div></div>
    <label class="campo">O que você quer?<textarea id="est-texto" rows="6" minlength="10" maxlength="4000" required placeholder="Conte a ideia: para quem é, o que mostrar, qual a novidade"></textarea></label>
    <label class="campo">Texto que não pode faltar (opcional)<textarea id="est-obr" rows="2" maxlength="1000" placeholder="Data, preço, endereço"></textarea></label>
    <label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" id="est-aut" required style="margin-top:4px"><span>Tenho autorização das pessoas que aparecem, e dos responsáveis no caso de crianças.</span></label>
    <div><p>Entrega prevista: <b id="est-prazo"></b>.</p><p class="dica" style="margin-top:4px">${PROMESSA}</p><p style="margin-top:8px"><b>Atenção:</b> ${GUARDA} Guarde também os originais que você enviar.</p></div>
    <div class="linha-acoes"><button class="btn" type="submit" ${e.previa ? 'disabled' : ''}>Enviar para produção</button><a class="btn sec" href="#/estudio">Voltar</a></div>
    <p id="est-anda" role="status"></p></form>`;
  const $ = (id) => el.querySelector(`#${id}`);
  const tipo = () => el.querySelector('[name=tipo]:checked').value;
  const prever = () => { $('est-prazo').textContent = `até ${diaDoPrazo(e.prazos?.[tipo()] || e.prazo_novo)}`; };   // vídeo leva mais que imagem
  prever(); el.querySelectorAll('[name=tipo]').forEach((r) => r.addEventListener('change', prever));
  const desenhar = () => { $('est-arqs').innerHTML = arquivos.map((a, i) => `<div class="linha-acoes" style="margin-top:8px"><span style="overflow-wrap:anywhere">${esc(a.name)}</span><span class="dica">${tamanho(a.size)}</span><button class="btn sec peq" type="button" data-tira="${i}" aria-label="Tirar ${esc(a.name)}">Tirar</button></div>`).join(''); };
  const juntar = (lista2) => { const nova = [...arquivos, ...lista2]; const p = problemaDosArquivos(nova, 'post'); if (p) { toast(p, 'erro'); return; } arquivos = nova; desenhar(); };
  $('est-arq').onchange = (ev) => { juntar([...ev.target.files]); ev.target.value = ''; };
  $('est-arqs').onclick = (ev) => { const b = ev.target.closest('[data-tira]'); if (b && !enviando) { arquivos.splice(+b.dataset.tira, 1); desenhar(); } };
  const solta = $('est-solta');
  solta.ondragover = (ev) => { ev.preventDefault(); solta.classList.add('arrastando'); };
  solta.ondragleave = () => solta.classList.remove('arrastando');
  solta.ondrop = (ev) => { ev.preventDefault(); solta.classList.remove('arrastando'); juntar([...ev.dataTransfer.files]); };
  $('est-form').onsubmit = async (ev) => {
    ev.preventDefault();
    if (enviando || e.previa) return;
    const p = problemaDosArquivos(arquivos, tipo()); if (p) { toast(p, 'erro'); return; }
    const botao = ev.submitter || el.querySelector('[type=submit]'), sair = (x) => { x.preventDefault(); };
    enviando = true; botao.disabled = true; addEventListener('beforeunload', sair);
    try {
      const r = await dados.estudioPedir({ tipo: tipo(), unidade: $('est-un').value, texto: $('est-texto').value, texto_obrigatorio: $('est-obr').value, autorizou_imagem: $('est-aut').checked }, arquivos,
        (parte) => { $('est-anda').textContent = `Enviando os arquivos: ${Math.floor(parte * 100)}%. Não feche esta página.`; });
      toast(`Pedido enviado. Entrega até ${diaDoPrazo(r.prazo)}.`);
      location.hash = '#/estudio';
    } catch (x) { $('est-anda').textContent = 'O pedido não foi enviado. O que você escreveu continua aqui: toque em Enviar de novo.'; erro(x); botao.disabled = false; } finally { enviando = false; removeEventListener('beforeunload', sair); }
  };
}

// ── identidade ──
async function identidade(el, ctx, e, aviso) {
  const m = e.marca || {}, logos = Object.fromEntries(['logo_fundo_claro', 'logo_fundo_escuro', 'logo_curta_claro', 'logo_curta_escuro'].map((k) => [k, m[k] || ''])), novas = {};
  const vazia = '<span class="dica" style="background:#fff;padding:4px 8px;border-radius:6px">Escolher logo</span>';
  const caixa = (k, nome, rotulo, fundo) => `<div><span class="dica" style="display:block;margin-bottom:5px">${rotulo}</span><label class="upload" style="background:${fundo};min-height:132px;display:grid;place-items:center"><span data-ver="${k}">${vazia}</span><input type="file" data-logo="${k}" aria-label="${nome}, ${rotulo.toLowerCase()}" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="btn sec peq" data-tira-logo="${k}" style="margin-top:6px;display:none" aria-label="Tirar a ${nome.toLowerCase()}, ${rotulo.toLowerCase()}">Tirar</button></div>`;
  const grupo = (nome, ajuda, claro, escuro) => `<fieldset style="border:0;padding:0"><legend class="campo">${nome}</legend><p class="dica" style="margin:2px 0 8px">${ajuda}</p><div class="est-dupla">${caixa(claro, nome, 'Para fundo claro', '#F4F5F6')}${caixa(escuro, nome, 'Para fundo escuro', '#1F2630')}</div></fieldset>`;
  const cor = (id, rotulo, v, padrao) => `<label class="campo">${rotulo}<input type="color" id="${id}" value="${esc(v || padrao)}" style="height:46px;padding:4px;width:100%"></label>`;
  el.innerHTML = `${aviso}<form class="cartao" id="est-marca" style="display:grid;gap:18px;max-width:760px">
    <p>Vale para todos os pedidos da academia. Você pode mudar quando quiser.</p>
    ${grupo('Logo comprida', 'Com o nome inteiro da academia.', 'logo_fundo_claro', 'logo_fundo_escuro')}
    ${grupo('Logo curta', 'A versão reduzida, para espaços pequenos.', 'logo_curta_claro', 'logo_curta_escuro')}
    <p class="dica" style="margin-top:-10px">Mande pelo menos uma. O melhor é PNG grande, com fundo transparente.</p>
    <div class="est-tres">${cor('est-c1', 'Cor principal', m.cor_principal, '#212B37')}${cor('est-c2', 'Cor de apoio', m.cor_apoio, '#BEF575')}${cor('est-c3', 'Cor do texto', m.cor_texto, '#FFFFFF')}</div>
    <p class="dica" id="est-sug" style="margin-top:-10px">Ao mandar a logo, sugerimos as cores a partir dela.</p>
    <div><span class="campo" style="margin-bottom:5px">Outras cores da marca (opcional)</span>
      <div class="est-cores" id="est-mais"></div><p class="dica" style="margin-top:6px">Até ${MAIS_CORES}. Coloque todas as que aparecem nos seus posts.</p></div>
    <label class="campo">@ do Instagram<input id="est-ig" required maxlength="80" value="${esc(m.instagram || '')}" placeholder="@suaacademia"></label>
    <label class="campo">Jeito de falar<select id="est-jeito" required><option value="">Escolha…</option>${Object.entries(JEITOS).map(([k, t]) => `<option value="${k}" ${m.jeito === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="campo">Letra (fonte) da marca (opcional)<input id="est-fonte" maxlength="120" value="${esc(m.fonte || '')}" placeholder="Ex.: Avenir Black nos títulos"></label>
    <div id="est-analise"></div>
    <label class="campo">Como as cores aparecem (opcional)<input id="est-uso" maxlength="300" value="${esc(m.uso_cores || '')}" placeholder="Ex.: azul no fundo, verde só em detalhes"></label>
    <div><label class="est-chave"><input type="checkbox" role="switch" id="est-mgb" ${m.mgb ? 'checked' : ''}><span><b>A escola usa a Metodologia Gustavo Borges (MGB)</b><span class="dica">Ligando, os mascotes e o selo da metodologia já ficam prontos para as artes de natação. Não precisa enviar nada.</span></span></label><div id="est-mgb-ver" class="est-mgb"></div></div>
    <div><span class="campo" style="margin-bottom:5px">Desenhos da marca (opcional)</span><p class="dica">Mascotes, selos e ilustrações de vocês. Usamos sempre o original, nunca uma imitação. O melhor é PNG com fundo transparente.</p><div id="est-desenhos"></div></div>
    <label class="campo">Como são as artes de vocês (opcional)<textarea id="est-estilo" rows="7" maxlength="800" placeholder="Ex.: fundo em degradê azul, faixa colorida no alto, títulos grandes em itálico">${esc(m.estilo || '')}</textarea></label>
    <label class="campo">O que nunca usar (opcional)<textarea id="est-nunca" rows="2" maxlength="500" placeholder="Palavra, cor ou imagem que não combina">${esc(m.nunca_usar || '')}</textarea></label>
    <div class="linha-acoes"><button class="btn" type="submit" ${e.previa ? 'disabled' : ''}>Salvar identidade</button><a class="btn sec" href="#/estudio">Voltar</a></div></form>`;
  const $ = (id) => el.querySelector(`#${id}`);
  let mais = [...(m.cores_extras || [])];
  const desenharMais = () => { $('est-mais').innerHTML = `${mais.map((c, i) => `<span class="est-cor"><input type="color" data-mais="${i}" value="${esc(c)}" aria-label="Outra cor ${i + 1}"><button type="button" class="btn sec peq" data-tira-cor="${i}" aria-label="Tirar a cor ${i + 1}">Tirar</button></span>`).join('')}${mais.length < MAIS_CORES ? '<button type="button" class="btn sec" id="est-mais-add">Adicionar cor</button>' : ''}`; };
  desenharMais();
  $('est-mais').onclick = (ev) => {
    const t = ev.target.closest('[data-tira-cor]');
    if (t) { mais.splice(+t.dataset.tiraCor, 1); desenharMais(); } else if (ev.target.closest('#est-mais-add')) { mais.push('#0296D1'); desenharMais(); el.querySelector(`[data-mais="${mais.length - 1}"]`).focus(); }
  };
  $('est-mais').oninput = (ev) => { if (ev.target.dataset.mais) mais[+ev.target.dataset.mais] = ev.target.value; };
  // desenhos da marca: ficam guardados e valem para todos os pedidos; o que a análise pediu aparece até chegar
  let desenhos = (m.elementos || []).map((d) => ({ ...d })), pedir = e.analise?.resultado?.pedir || [], caminho = m.caminho || '';
  const desenharDesenhos = () => {
    const falta = faltando(pedir, desenhos, $('est-mgb').checked), subir = (nome, rotulo, classe) => `<label class="btn ${classe} est-prints">${rotulo}<input type="file" data-desenho="${esc(nome)}" accept="image/png,image/jpeg,image/webp" multiple ${e.previa ? 'disabled' : ''}></label>`;
    $('est-desenhos').innerHTML = `${falta.map((p) => `<div class="est-falta"><div><b>Falta: ${esc(p.nome)}</b><p class="dica">${esc(p.motivo)}</p></div>${subir(p.nome, 'Enviar', '')}</div>`).join('')}
      ${desenhos.map((d, i) => `<div class="est-desenho"><span data-mini="${i}"></span><input class="ctrl" data-nome="${i}" value="${esc(d.nome)}" maxlength="60" aria-label="Nome do desenho ${i + 1}"><button type="button" class="btn sec peq" data-tira-desenho="${i}" aria-label="Tirar ${esc(d.nome)}">Tirar</button></div>`).join('')}
      ${desenhos.length < MAX_DESENHOS ? subir('', 'Adicionar desenho', 'sec') : ''}`;
    desenhos.forEach((d, i) => { const por = (u) => { d.url = u; const x = el.querySelector(`[data-mini="${i}"]`); if (x && desenhos[i] === d) x.innerHTML = `<img src="${esc(u)}" alt="">`; }; if (d.url) por(d.url); else dados.estudioLogoUrl(d.caminho).then(por).catch(() => {}); });
  };
  desenharDesenhos();
  const verMgb = () => {
    const on = $('est-mgb').checked, l = on ? e.mgb_desenhos || [] : [];
    $('est-mgb-ver').innerHTML = l.map((d, i) => `<figure><span data-mgb="${i}"></span><figcaption>${esc(d.nome.replace(/^Mascote MGB: /, '').replace(/ \(.*/, '').replace(/^Selo.*/, 'Selo'))}</figcaption></figure>`).join('');
    l.forEach((d, i) => dados.estudioLogoUrl(d.caminho).then((u) => { const x = el.querySelector(`[data-mgb="${i}"]`); if (x) x.innerHTML = `<img src="${esc(u)}" alt="">`; }).catch(() => {}));
  };
  verMgb(); $('est-mgb').addEventListener('change', () => { verMgb(); desenharDesenhos(); });
  $('est-desenhos').onclick = (ev) => { const t = ev.target.closest('[data-tira-desenho]'); if (t) { desenhos.splice(+t.dataset.tiraDesenho, 1); desenharDesenhos(); } };
  $('est-desenhos').oninput = (ev) => { if (ev.target.dataset.nome) desenhos[+ev.target.dataset.nome].nome = ev.target.value; };
  $('est-desenhos').onchange = (ev) => {
    const base = ev.target.dataset.desenho; if (base === undefined) return; ev.stopPropagation();
    for (const f of ev.target.files) {
      if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5242880) { toast(`"${f.name}" não entrou: mande PNG, JPG ou WEBP, até 5 MB.`, 'erro'); continue; }
      if (desenhos.length >= MAX_DESENHOS) { toast(`São até ${MAX_DESENHOS} desenhos.`, 'erro'); break; }
      desenhos.push({ nome: nomeDoDesenho(base || f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '), desenhos), arquivo: f, url: URL.createObjectURL(f) });
    }
    desenharDesenhos();
  };
  // a pessoa escolheu o caminho: as cores medidas nos posts dela já entram no lugar certo
  analise(el, ctx, e, (qual, r) => {
    caminho = qual;
    if (!r.paleta) return;
    $('est-c1').value = r.paleta.principal; $('est-c2').value = r.paleta.apoio; if (qual !== 'zero' || !$('est-uso').value) $('est-uso').value = r.paleta.uso;
    mais = []; usarCores(r.cores || []);
  }, (p) => { pedir = p; desenharDesenhos(); });
  function usarCores(cores) {
    const novasCores = coresNovas([$('est-c1').value, $('est-c2').value, $('est-c3').value, ...mais], cores).slice(0, MAIS_CORES - mais.length); mais.push(...novasCores); desenharMais();
  }
  const mostrar = (k, url) => { el.querySelector(`[data-ver="${k}"]`).innerHTML = `<img src="${esc(url)}" alt="Logo" style="max-width:min(220px,100%);max-height:90px;object-fit:contain">`; el.querySelector(`[data-tira-logo="${k}"]`).style.display = ''; };
  $('est-marca').addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-tira-logo]'); if (!t) return; const k = t.dataset.tiraLogo;
    logos[k] = ''; delete novas[k]; el.querySelector(`[data-logo="${k}"]`).value = ''; el.querySelector(`[data-ver="${k}"]`).innerHTML = vazia; t.style.display = 'none';
  });
  for (const k of Object.keys(logos)) if (logos[k]) dados.estudioLogoUrl(logos[k]).then((u) => { if (logos[k] && !novas[k]) mostrar(k, u); }).catch(() => {});
  $('est-marca').onchange = async (ev) => {
    const k = ev.target.dataset.logo, f = ev.target.files?.[0]; if (!k || !f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 5242880) { toast('Mande a logo em PNG, JPG ou WEBP, até 5 MB.', 'erro'); return; }
    novas[k] = f; const url = URL.createObjectURL(f); mostrar(k, url);
    if (e.marca) return;   // já tem cores escolhidas: não troca sozinho
    try {
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'), z = Math.min(1, 200 / Math.max(img.width, img.height)); c.width = Math.max(1, img.width * z); c.height = Math.max(1, img.height * z);
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
      const cores = coresDaLogo(x.getImageData(0, 0, c.width, c.height).data);
      if (cores[0]) $('est-c1').value = cores[0]; if (cores[1]) $('est-c2').value = cores[1];
      if (cores.length) $('est-sug').textContent = 'Sugerimos estas cores pela sua logo. Confira e mude se precisar.';
    } catch { /* logo que o navegador não lê: a pessoa escolhe as cores */ }
  };
  $('est-marca').onsubmit = async (ev) => {
    ev.preventDefault(); if (e.previa) return;
    if (!Object.keys(novas).length && !Object.values(logos).some(Boolean)) { toast('Mande pelo menos uma logo.', 'erro'); return; }
    if (desenhos.some((d) => !d.nome.trim())) { toast('Dê um nome a cada desenho da marca.', 'erro'); return; }
    const b = el.querySelector('[type=submit]'); b.disabled = true;
    try {
      for (const [k, f] of Object.entries(novas)) { logos[k] = await dados.estudioSubirLogo(e.conta, f); delete novas[k]; }
      for (const d of desenhos) if (d.arquivo) { d.caminho = await dados.estudioSubirLogo(e.conta, d.arquivo); delete d.arquivo; }
      await dados.estudioSalvarMarca({ ...logos, cor_principal: $('est-c1').value, cor_apoio: $('est-c2').value, cor_texto: $('est-c3').value, instagram: $('est-ig').value, jeito: $('est-jeito').value, fonte: $('est-fonte').value, nunca_usar: $('est-nunca').value, cores_extras: mais, uso_cores: $('est-uso').value, caminho, mgb: $('est-mgb').checked, elementos: desenhos.map((d) => ({ nome: d.nome, caminho: d.caminho })), estilo: $('est-estilo').value });
      toast('Identidade salva.'); location.hash = '#/estudio';
    } catch (x) { b.disabled = false; erro(x); }
  };
}

// ── "olhamos as artes de vocês": a pessoa manda prints, o Mac analisa e ela escolhe manter, melhorar ou criar do zero ──
function analise(el, ctx, e, escolheu, pediu) {
  const caixa = el.querySelector('#est-analise'), estilo = el.querySelector('#est-estilo'), versao = ctx.versaoTela;
  let a = e.analise, outra = false;
  const pedir = (texto) => `<p>${texto}</p><div class="linha-acoes"><label class="btn sec est-prints">Escolher prints<input type="file" id="est-prints" accept="image/png,image/jpeg,image/webp" multiple ${e.previa ? 'disabled' : ''}></label>${outra ? '<button class="btn sec" type="button" data-an="voltar">Voltar para a análise</button>' : ''}</div><p class="dica">De 3 a 6 prints de posts que representem bem a academia. Ficam guardados só para comparar com as próximas artes e saem quando você mandar outros.</p>`;
  const lista = (titulo, l) => (l?.length ? `<div><b>${titulo}</b><ul>${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '');
  function desenhar() {
    clearTimeout(relogio);
    if (a && ['na_fila', 'analisando'].includes(a.situacao)) {
      caixa.innerHTML = `<div class="est-analise">${carregando('Estamos olhando as artes de vocês', 'medio')}<p class="dica">Costuma levar alguns minutos; se houver um vídeo em produção, pode demorar mais. Avisamos no WhatsApp. Você pode salvar o resto e voltar depois.</p></div>`;
      relogio = setTimeout(async () => {
        if (ctx.versaoTela !== versao || !caixa.isConnected) return;
        try { a = (await dados.estudioEstado()).analise; if (a?.situacao === 'pronta') pediu(a.resultado.pedir || []); } catch { /* tenta de novo na próxima */ }
        if (ctx.versaoTela === versao && caixa.isConnected) desenhar();
      }, 20000);
      return;
    }
    if (a?.situacao === 'pronta' && !outra) {
      const r = a.resultado, atual = estilo.value.trim();
      caixa.innerHTML = `<div class="est-analise"><h3>O que vimos nas artes de vocês</h3><p>${esc(r.resumo)}</p>
        ${r.forte?.length || r.fraco?.length ? `<div class="est-dupla">${lista('Funciona bem', r.forte)}${lista('Dá para melhorar', r.fraco)}</div>` : ''}
        <fieldset><legend>${r.tem_padrao ? 'Como quer as próximas artes?' : 'Que caminho vocês preferem?'}</legend><div class="est-tipos">${Object.entries(CAMINHOS).map(([k, [n, d]]) => `<label class="est-tipo"><input type="radio" name="est-caminho" value="${k}" ${atual === r[k] ? 'checked' : ''}><b>${k === 'manter' && !r.tem_padrao ? 'Deixar como está' : n}</b><span class="dica">${d}</span></label>`).join('')}</div></fieldset>
        <div class="linha-acoes">${r.paleta ? `<span class="dica">Cores dos posts:</span><span class="est-amostras">${[r.paleta.principal, r.paleta.apoio, ...r.cores].map((c) => `<i style="background:${esc(c)}" title="${esc(c)}"></i>`).join('')}</span>` : ''}<button class="btn sec peq" type="button" data-an="outra">Enviar outros prints</button></div></div>`;
      return;
    }
    caixa.innerHTML = `<div class="est-analise"><h3>Quer que a gente olhe as artes de vocês?</h3>${a?.situacao === 'nao_deu' && !outra ? `<p><b>${esc(a.motivo)}</b></p>` : ''}${pedir('Mande prints dos posts do Instagram. Dizemos se existe um padrão, e você escolhe manter, melhorar ou criar um do zero. Se preferir, pule e só escreva abaixo.')}</div>`;
  }
  desenhar();
  caixa.onclick = (ev) => {
    const o = ev.target.closest('[data-an]')?.dataset.an; if (!o) return;
    outra = o === 'outra'; desenhar();
  };
  caixa.onchange = async (ev) => {
    ev.stopPropagation();
    if (ev.target.name === 'est-caminho') { estilo.value = a.resultado[ev.target.value]; escolheu(ev.target.value, a.resultado); toast(a.resultado.paleta ? 'Acertamos as cores e escrevemos o estilo. Confira e salve.' : 'Escrevemos o estilo no campo abaixo. Confira e salve.'); return; }
    if (ev.target.id !== 'est-prints') return;
    const fs = [...ev.target.files]; ev.target.value = ''; if (!fs.length) return;
    const p = problemaDosPrints(fs); if (p) { toast(p, 'erro'); return; }
    caixa.innerHTML = `<div class="est-analise">${carregando('Enviando os prints…', 'medio')}</div>`;
    try { await dados.estudioPedirAnalise(e.conta, fs); a = { situacao: 'na_fila' }; outra = false; } catch (x) { erro(x); }
    desenhar();
  };
}
