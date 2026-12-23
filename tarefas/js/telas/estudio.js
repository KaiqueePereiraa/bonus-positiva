// Estúdio (22/12/2026): a academia pede vídeo ou imagem, acompanha e baixa pronto. #/estudio · #/estudio/novo · #/estudio/identidade
// Só aparece em academia liberada pelo dono da WasFit, para administrador e coordenador; antes de liberar, só o dono vê (prévia, sem enviar).
import * as dados from '../dados.js?v=20261222211931';
import { esc, dataHora, modal, confirmar, toast, erro, vazio, plural } from '../ui.js?v=20261222211931';
import { TIPOS, JEITOS, SITUACOES, EXTENSOES, explicar, avisoDeApagar, ordenar, problemaDosArquivos, diaDoPrazo, tamanho, coresDaLogo, MAIS_CORES } from '../estudio-regras.js?v=20261222211931';

const PROMESSA = 'Seu pedido vai para produção e volta em até 2 dias úteis. Avisamos no WhatsApp quando estiver pronto.';
const GUARDA = 'Os arquivos ficam disponíveis por 2 dias depois da entrega e então são apagados. Baixe e guarde o que for usar.';
let relogio = null;

export async function render(el, ctx, params = []) {
  clearTimeout(relogio);
  const e = await dados.estudioEstado();
  if (!e.liberado && !e.previa) { el.innerHTML = `<div class="cartao">${vazio('O Estúdio ainda não está ligado nesta academia.')}</div>`; return; }
  const aviso = e.previa ? '<div class="cartao"><p><b>Prévia.</b> Só você vê esta tela. Para a academia usar, libere no Painel master, em Estúdio.</p></div>' : '';
  if (params[0] === 'identidade') return identidade(el, ctx, e, aviso);
  if (params[0] === 'novo' && (e.marca || e.previa)) return novo(el, ctx, e, aviso);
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
    : `<div class="cartao"><h2>Peça um vídeo ou uma imagem</h2>
        <p style="margin:8px 0 14px">Mande os arquivos e conte a ideia. ${PROMESSA}</p>
        <p style="margin:0 0 14px"><b>Atenção:</b> ${GUARDA}</p>
        <div class="linha-acoes">${acabou ? '<button class="btn" type="button" disabled>Novo pedido</button>' : '<a class="btn" href="#/estudio/novo">Novo pedido</a>'}<a class="btn sec" href="#/estudio/identidade">Identidade da academia</a></div>
        <p class="dica" style="margin-top:10px">${acabou ? `Os ${e.limite_mes} pedidos deste mês já foram usados. Ajustes não contam.` : `${plural(e.limite_mes - e.usados_mes, 'pedido disponível', 'pedidos disponíveis')} neste mês.`}</p></div>`;
  el.innerHTML = `${aviso}${topo}<div id="est-lista">${pedidos.length ? pedidos.map((p) => cartao(p, e)).join('') : e.marca ? `<div class="cartao">${vazio('Nenhum pedido ainda.')}</div>` : ''}</div>`;
  const de = (b) => pedidos.find((p) => p.id === b.closest('[data-pedido]').dataset.pedido);
  const recarregar = () => render(el, ctx, []);
  el.querySelector('#est-lista').onclick = async (ev) => {
    const b = ev.target.closest('[data-acao]'); if (!b) return;
    const p = de(b);
    try {
      if (b.dataset.acao === 'baixar') { b.disabled = true; location.href = await dados.estudioBaixar(b.dataset.arquivo); b.disabled = false; return; }
      if (b.dataset.acao === 'copiar') {
        try { await navigator.clipboard.writeText(p.legendas[b.dataset.legenda]); toast('Legenda copiada: cole na publicação.'); } catch { toast('Não deu para copiar. Selecione o texto e copie.', 'erro'); }
        return;
      }
      if (b.dataset.acao === 'responder') {
        const c = b.closest('[data-pedido]').querySelector('textarea');
        if (!c.value.trim()) { toast('Escreva a resposta.', 'erro'); c.focus(); return; }
        b.disabled = true; await dados.estudioResponder(p.id, c.value); toast('Resposta enviada. O pedido voltou para a fila.');
      }
      if (b.dataset.acao === 'ajustar') {
        const r = await modal('Pedir ajuste', `<label class="campo">O que você quer mudar?<textarea class="ctrl" id="est-ajuste" rows="5" maxlength="2000" placeholder="Ex.: deixar a logo maior e trocar a segunda foto"></textarea></label><p class="dica" style="margin-top:8px">O ajuste volta em até 2 dias úteis. A versão atual continua disponível.</p>`,
          { ler: true, acoes: [{ rotulo: 'Voltar', classe: 'sec', valor: false }, { rotulo: 'Pedir ajuste', valor: true }], validar: (c) => { if (c['est-ajuste'].trim().length < 5) { toast('Conte o que você quer mudar.', 'erro'); return false; } return true; } });
        if (!r?.valor) return;
        await dados.estudioAjustar(p.id, r.campos['est-ajuste']); toast('Ajuste pedido.');
      }
      if (b.dataset.acao === 'cancelar') {
        if (!await confirmar(p.ajustes ? 'Desistir do ajuste?' : 'Cancelar o pedido?', p.ajustes ? 'A versão que já estava pronta volta e fica disponível por mais 2 dias.' : 'Os arquivos enviados são apagados em 2 dias.', p.ajustes ? 'Desistir do ajuste' : 'Cancelar pedido')) return;
        await dados.estudioCancelar(p.id); toast(p.ajustes ? 'Ajuste cancelado.' : 'Pedido cancelado.');
      }
      recarregar();
    } catch (x) { b.disabled = false; erro(x); }
  };
  // atualiza sozinho enquanto algo anda, sem apagar o que a pessoa está digitando
  if (pedidos.some((p) => ['na_fila', 'em_producao', 'com_a_equipe'].includes(p.situacao))) {
    const versao = ctx.versaoTela;
    relogio = setTimeout(() => { if (ctx.versaoTela === versao && el.querySelector('#est-lista') && ![...el.querySelectorAll('textarea')].some((t) => t.value) && !document.querySelector('.modal-fundo')) recarregar().catch(() => {}); }, 60000);
  }
}

const QUEM = { pergunta: 'Pergunta', resposta: 'Resposta', ajuste: 'Ajuste pedido', entrega: 'Recado', motivo: 'Motivo' };
function cartao(p) {
  const [nome, cor] = SITUACOES[p.situacao] || [p.situacao, ''];
  const entregues = p.arquivos.filter((a) => a.papel === 'entregue');
  const frase = explicar(p);
  return `<section class="cartao" data-pedido="${esc(p.id)}">
    <div class="linha-acoes" style="justify-content:space-between"><h2>${esc(TIPOS[p.tipo]?.nome || p.tipo)} <span class="dica">${esc(p.unidade_nome)}</span></h2><span class="selo ${cor}">${esc(nome)}</span></div>
    ${frase ? `<p style="margin-top:6px">${esc(frase)}</p>` : ''}
    <p class="dica" style="margin-top:8px;white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.texto.length > 220 ? `${p.texto.slice(0, 217)}…` : p.texto)}</p>
    ${p.mensagens.map((m) => `<p style="margin-top:8px;overflow-wrap:anywhere"><b>${QUEM[m.tipo] || ''}:</b> ${esc(m.texto)}</p>`).join('')}
    ${p.situacao === 'aguardando_resposta' ? `<label class="campo" style="margin-top:12px">Sua resposta<textarea class="ctrl" rows="3" maxlength="2000"></textarea></label>` : ''}
    ${entregues.length ? `<div class="linha-acoes" style="margin-top:12px">${entregues.map((a) => (a.apagado ? `<span class="dica">${esc(a.nome)}: apagado 2 dias depois da entrega</span>`
      : `<button class="btn ${a.versao === p.versao ? 'verde' : 'sec'}" type="button" data-acao="baixar" data-arquivo="${esc(a.id)}">Baixar ${entregues.filter((x) => x.versao === a.versao).length > 1 ? esc(a.nome) : ''}${p.versao > 1 ? ` versão ${a.versao}` : ''} (${tamanho(a.tamanho)})</button>`)).join('')}</div>
      ${p.situacao === 'pronto' && entregues.some((a) => !a.apagado) ? `<p style="margin-top:8px"><b>${avisoDeApagar(p.apaga_em)}</b></p>` : ''}` : ''}
    ${p.legendas ? [['curta', 'Legenda curta'], ['normal', 'Legenda normal']].map(([k, nome2]) => `<div style="margin-top:14px"><div class="linha-acoes" style="justify-content:space-between"><b>${nome2}</b><button class="btn sec peq" type="button" data-acao="copiar" data-legenda="${k}" aria-label="Copiar ${nome2.toLowerCase()}">Copiar</button></div><p style="margin-top:4px;white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.legendas[k])}</p></div>`).join('') : ''}
    <div class="linha-acoes" style="margin-top:12px">
      ${p.situacao === 'aguardando_resposta' ? '<button class="btn" type="button" data-acao="responder">Enviar resposta</button>' : ''}
      ${p.pode_ajustar ? '<button class="btn sec" type="button" data-acao="ajustar">Pedir ajuste</button>' : ''}
      ${['na_fila', 'aguardando_resposta'].includes(p.situacao) ? `<button class="btn sec peq" type="button" data-acao="cancelar">${p.ajustes ? 'Desistir do ajuste' : 'Cancelar pedido'}</button>` : ''}
      <span class="dica">${esc(p.autor || '')} · ${dataHora(p.enviado_em)}</span></div>
  </section>`;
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
    <div><p>Entrega prevista: <b>até ${esc(diaDoPrazo(e.prazo_novo))}</b>.</p><p class="dica" style="margin-top:4px">${PROMESSA}</p><p style="margin-top:8px"><b>Atenção:</b> ${GUARDA} Guarde também os originais que você enviar.</p></div>
    <div class="linha-acoes"><button class="btn" type="submit" ${e.previa ? 'disabled' : ''}>Enviar para produção</button><a class="btn sec" href="#/estudio">Voltar</a></div>
    <p id="est-anda" role="status"></p></form>`;
  const $ = (id) => el.querySelector(`#${id}`);
  const tipo = () => el.querySelector('[name=tipo]:checked').value;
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
  const m = e.marca || {}, logos = { logo_fundo_claro: m.logo_fundo_claro || '', logo_fundo_escuro: m.logo_fundo_escuro || '' }, novas = {};
  const caixa = (k, rotulo, fundo) => `<div><span class="campo" style="margin-bottom:5px">${rotulo}</span><label class="upload" style="background:${fundo};min-height:120px;display:grid;place-items:center"><span data-ver="${k}"><span class="dica" style="background:#fff;padding:4px 8px;border-radius:6px">Escolher logo</span></span><input type="file" data-logo="${k}" accept="image/png,image/jpeg,image/webp"></label></div>`;
  const cor = (id, rotulo, v, padrao) => `<label class="campo">${rotulo}<input type="color" id="${id}" value="${esc(v || padrao)}" style="height:46px;padding:4px;width:100%"></label>`;
  el.innerHTML = `${aviso}<form class="cartao" id="est-marca" style="display:grid;gap:18px;max-width:760px">
    <p>Vale para todos os pedidos da academia. Você pode mudar quando quiser.</p>
    <div class="est-dupla">${caixa('logo_fundo_claro', 'Logo para fundo claro', '#F4F5F6')}${caixa('logo_fundo_escuro', 'Logo para fundo escuro', '#1F2630')}</div>
    <p class="dica" style="margin-top:-10px">Mande pelo menos uma. O melhor é PNG com fundo transparente.</p>
    <div class="est-tres">${cor('est-c1', 'Cor principal', m.cor_principal, '#212B37')}${cor('est-c2', 'Cor de apoio', m.cor_apoio, '#BEF575')}${cor('est-c3', 'Cor do texto', m.cor_texto, '#FFFFFF')}</div>
    <p class="dica" id="est-sug" style="margin-top:-10px">Ao mandar a logo, sugerimos as cores a partir dela.</p>
    <div><span class="campo" style="margin-bottom:5px">Outras cores da marca (opcional)</span>
      <div class="est-cores" id="est-mais"></div><p class="dica" style="margin-top:6px">Até ${MAIS_CORES}. Coloque todas as que aparecem nos seus posts.</p></div>
    <label class="campo">@ do Instagram<input id="est-ig" required maxlength="80" value="${esc(m.instagram || '')}" placeholder="@suaacademia"></label>
    <label class="campo">Jeito de falar<select id="est-jeito" required><option value="">Escolha…</option>${Object.entries(JEITOS).map(([k, t]) => `<option value="${k}" ${m.jeito === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="campo">Letra (fonte) da marca (opcional)<input id="est-fonte" maxlength="120" value="${esc(m.fonte || '')}" placeholder="Ex.: Avenir Black nos títulos"></label>
    <label class="campo">Como são as artes de vocês (opcional)<textarea id="est-estilo" rows="4" maxlength="800" placeholder="Ex.: fundo em degradê azul, faixa colorida no alto, títulos grandes em itálico">${esc(m.estilo || '')}</textarea></label>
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
  const mostrar = (k, url) => { el.querySelector(`[data-ver="${k}"]`).innerHTML = `<img src="${esc(url)}" alt="Logo" style="max-width:220px;max-height:90px;object-fit:contain">`; };
  for (const k of Object.keys(logos)) if (logos[k]) dados.estudioLogoUrl(logos[k]).then((u) => mostrar(k, u)).catch(() => {});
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
    if (!Object.keys(novas).length && !logos.logo_fundo_claro && !logos.logo_fundo_escuro) { toast('Mande pelo menos uma logo.', 'erro'); return; }
    const b = el.querySelector('[type=submit]'); b.disabled = true;
    try {
      for (const [k, f] of Object.entries(novas)) { logos[k] = await dados.estudioSubirLogo(e.conta, f); delete novas[k]; }
      await dados.estudioSalvarMarca({ ...logos, cor_principal: $('est-c1').value, cor_apoio: $('est-c2').value, cor_texto: $('est-c3').value, instagram: $('est-ig').value, jeito: $('est-jeito').value, fonte: $('est-fonte').value, nunca_usar: $('est-nunca').value, cores_extras: mais, estilo: $('est-estilo').value });
      toast('Identidade salva.'); location.hash = '#/estudio';
    } catch (x) { b.disabled = false; erro(x); }
  };
}
