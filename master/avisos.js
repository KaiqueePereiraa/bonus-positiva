// Avisos para as academias no painel master (640, 28/12/2026). Só o dono e o master (master.js só chama com podeVer(papel).editar;
// o banco recusa os outros, até o suporte). Kaique (28/12): "poder subir um aviso para todos os usuários… só texto, texto e imagem,
// vídeo, texto e vídeo… enviar para todas as academias, ou selecionar para quais". Desenho: docs/superpowers/specs/2026-12-28-avisos-do-master-design.md.
// Salvar grava o rascunho e sobe o arquivo (função avisos-wasfit, direto para o Cloudflare do Estúdio); Publicar pergunta antes,
// dizendo para quantas pessoas vai.
import {
  PAPEIS_AVISO, ESTADOS_AVISO, ROTULO_PAPEL_AVISO, ACEITA_ARQUIVO, corpoDoAviso, midiaHtml, ligarEstilo, isoParaLocal, quando, textoQuando,
  textoParaQuem, tamanhoLegivel, problemaDoArquivo, tipoDoArquivo, problemasDoForm, pedidoDoForm, textoViram, acoesDoAviso,
} from '../tarefas/js/avisos-wasfit-regras.js?v=20261228124520';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CARREGANDO = (t = 'Carregando…') => `<span class="carregador mini" role="status"><span class="carregador-anel" aria-hidden="true"><img src="../assets/wasfit/logo-mark.png" alt=""></span><span>${esc(t)}</span></span>`;
const ESTILO = `#avisos .aw-lista td{vertical-align:top}
#avisos .aw-texto{display:block;font-size:13px;color:var(--suave);margin-top:4px;max-width:360px;white-space:pre-wrap;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#avisos .aw-viram{font:inherit;font-weight:600;background:none;border:0;padding:0;color:var(--primaria-forte);cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.aw-dlg{width:min(620px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto}
.aw-dlg textarea{font:inherit;font-size:15px;font-weight:400;padding:10px 12px;border-radius:10px;border:1px solid var(--borda);background:var(--superficie);color:var(--texto);resize:vertical}
.aw-grupo{border:1px solid var(--borda);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
.aw-grupo legend{font-size:13px;font-weight:600;color:var(--titulo);padding:0 4px}
.aw-grupo label{display:flex;align-items:center;gap:8px;font-size:14px}
.aw-academias{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px 12px;padding-left:24px}
.aw-arquivo{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:14px}
.aw-barra{height:6px;border-radius:999px;background:var(--muted);overflow:hidden}.aw-barra span{display:block;height:100%;width:0;background:var(--primaria)}
.aw-pessoas{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:14px}
.aw-pessoas li{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid var(--borda)}`;

async function erroDe(error, data) {
  return data?.erro || (await error?.context?.json?.().catch(() => null))?.erro || error?.message || 'Não foi possível.';
}

export async function montarAvisos(el, sb) {
  if (!document.getElementById('estilo-avisos-master')) {
    const s = document.createElement('style'); s.id = 'estilo-avisos-master'; s.textContent = ESTILO; document.head.append(s);
  }
  ligarEstilo();
  el.hidden = false;
  el.innerHTML = `<div class="hist-cabeca"><h2 id="aw-titulo">Avisos para as academias</h2><button class="btn" id="aw-novo" type="button">+ Novo aviso</button></div>
    <p class="dica">O aviso abre numa janela quando a pessoa entra na Central (ex.: manutenção geral, novidade importante). Escolha as academias e quem vê.
      Texto, imagem (PNG ou JPG, até 5 MB) ou vídeo (MP4, até 80 MB). Só você e o master publicam.</p>
    <div class="tabela-wrap"><table class="tabela aw-lista">
      <thead><tr><th>Aviso</th><th>Para quem</th><th>Quando</th><th>Situação</th><th>Viram</th><th></th></tr></thead>
      <tbody id="aw-linhas"><tr><td colspan="6" class="vazio">${CARREGANDO()}</td></tr></tbody>
    </table></div>
    <p class="msg" id="aw-msg" role="alert"></p>`;
  el.setAttribute('aria-labelledby', 'aw-titulo');
  const $ = (id) => document.getElementById(id);
  let avisos = [], academias = [];

  const funcao = async (body) => {
    const { data, error } = await sb.functions.invoke('avisos-wasfit', { body });
    if (error || data?.erro) throw new Error(await erroDe(error, data));
    return data;
  };
  const rpc = async (nome, args) => {
    const { data, error } = await sb.rpc(nome, args);
    if (error) throw new Error(error.message);
    return data;
  };

  async function carregar() {
    let d;
    try { d = await rpc('master_avisos'); } catch (e) {
      $('aw-linhas').innerHTML = `<tr><td colspan="6" class="vazio">Não deu para carregar os avisos: ${esc(e.message)}</td></tr>`; return;
    }
    avisos = d?.avisos || []; academias = d?.academias || [];
    const agora = Date.now();
    $('aw-linhas').innerHTML = avisos.map((a) => {
      const [rot, cor] = ESTADOS_AVISO[a.estado] || [a.estado, ''];
      const arq = a.arquivo ? `${a.arquivo.tipo === 'video' ? 'Vídeo' : 'Imagem'} · ${tamanhoLegivel(a.arquivo.tamanho)}${a.arquivo.recebida ? '' : ' · <b>não terminou de chegar</b>'}`
        : a.arquivo_apagado ? 'Arquivo apagado (90 dias depois do fim)' : '';
      const botoes = acoesDoAviso(a).map((x) => `<button class="btn ${x === 'publicar' ? '' : 'sec'}" type="button" data-aw="${x}" data-id="${esc(a.id)}">${{ editar: 'Editar', previa: 'Ver como fica', publicar: 'Publicar', encerrar: 'Encerrar agora', apagar: 'Apagar' }[x]}</button>`).join('');
      return `<tr class="${a.estado === 'terminado' ? 'inativa' : ''}">
        <td><b>${esc(a.titulo)}</b>${a.texto ? `<span class="aw-texto">${esc(a.texto)}</span>` : ''}${arq ? `<span class="sub">${arq}</span>` : ''}</td>
        <td>${esc(textoParaQuem(a, academias))}${a.repetir ? '<span class="sub">a cada entrada</span>' : '<span class="sub">uma vez para cada pessoa</span>'}</td>
        <td>${esc(textoQuando(a, agora))}</td>
        <td><span class="selo ${cor}">${esc(rot)}</span></td>
        <td>${a.estado === 'rascunho' ? `<span class="dica">${Number(a.alvo) || 0} vão receber</span>` : `<button class="aw-viram" type="button" data-aw="pessoas" data-id="${esc(a.id)}" title="Ver quem viu e quem ainda não viu">${textoViram(a)}</button>`}</td>
        <td class="acoes">${botoes}</td></tr>`;
    }).join('') || '<tr><td colspan="6" class="vazio">Nenhum aviso ainda. Clique em "+ Novo aviso".</td></tr>';
  }

  // ── janela de criar / editar ──
  function abrirForm(a = null) {
    const d = document.createElement('dialog'); d.className = 'aw-dlg'; d.setAttribute('aria-labelledby', 'aw-f-titulo');
    const ini = a && Date.parse(a.inicio) > Date.now() ? isoParaLocal(a.inicio) : '';
    const sel = new Set(a?.academias || []), papeis = new Set(a?.papeis || PAPEIS_AVISO.map(([p]) => p));
    d.innerHTML = `<form method="dialog" novalidate>
      <h2 id="aw-f-titulo">${a ? 'Editar aviso' : 'Novo aviso'}</h2>
      ${a && a.estado !== 'rascunho' ? '<p class="dica">Este aviso já está publicado: o que mudar aparece na próxima entrada de cada pessoa. Quem já clicou em "Entendi" não vê de novo.</p>' : ''}
      <label class="campo">Título<input id="aw-f-tit" maxlength="80" required value="${esc(a?.titulo || '')}" placeholder="ex.: Manutenção no domingo à noite"></label>
      <label class="campo">Texto<textarea id="aw-f-texto" rows="5" maxlength="2000" placeholder="ex.: A plataforma fica fora do ar no domingo, das 23h à 1h, para uma melhoria. Salve o que estiver fazendo antes desse horário.">${esc(a?.texto || '')}</textarea></label>
      <div class="campo">Imagem ou vídeo (opcional)
        <div class="aw-arquivo"><span id="aw-f-atual">${a?.arquivo ? `${a.arquivo.tipo === 'video' ? 'Vídeo' : 'Imagem'}: ${esc(a.arquivo.nome || '')} (${tamanhoLegivel(a.arquivo.tamanho)})${a.arquivo.recebida ? '' : ' — não terminou de chegar, envie de novo'}` : 'Sem arquivo'}</span>
          ${a?.arquivo ? '<button class="btn sec" type="button" id="aw-f-tirar">Tirar arquivo</button>' : ''}</div>
        <input id="aw-f-arq" type="file" accept="${ACEITA_ARQUIVO}">
        <span class="dica">PNG ou JPG até 5 MB, ou vídeo MP4 até 80 MB. Vídeo do iPhone: Ajustes → Câmera → Formatos → "Mais compatível".</span>
        <div class="aw-barra" id="aw-f-barra" hidden><span></span></div></div>
      <fieldset class="aw-grupo"><legend>Academias</legend>
        <label><input type="radio" name="aw-onde" value="todas" ${!a || a.todas_academias ? 'checked' : ''}> Todas as academias (as que entrarem depois também)</label>
        <label><input type="radio" name="aw-onde" value="escolher" ${a && !a.todas_academias ? 'checked' : ''}> Escolher</label>
        <div class="aw-academias" id="aw-f-acads" ${!a || a.todas_academias ? 'hidden' : ''}>${academias.map((c) => `<label><input type="checkbox" value="${esc(c.id)}" ${sel.has(c.id) ? 'checked' : ''}> ${esc(c.nome)}</label>`).join('')}</div>
      </fieldset>
      <fieldset class="aw-grupo"><legend>Quem vê</legend>
        ${PAPEIS_AVISO.map(([p, r]) => `<label><input type="checkbox" name="aw-papel" value="${p}" ${papeis.has(p) ? 'checked' : ''}> ${esc(r)}</label>`).join('')}
      </fieldset>
      <fieldset class="aw-grupo"><legend>Quando</legend>
        <label><input type="radio" name="aw-quando" value="agora" ${ini ? '' : 'checked'}> ${a && a.estado !== 'rascunho' && !ini ? 'Já começou' : 'Ao publicar'}</label>
        <label><input type="radio" name="aw-quando" value="data" ${ini ? 'checked' : ''}> Começa em <input type="datetime-local" id="aw-f-ini" value="${esc(ini)}"></label>
        <label>Termina em <input type="datetime-local" id="aw-f-fim" value="${esc(a?.fim ? isoParaLocal(a.fim) : '')}"></label>
        <span class="dica">Sem data de fim, o aviso fica até você clicar em "Encerrar agora". Horário de Brasília.</span>
      </fieldset>
      <fieldset class="aw-grupo"><legend>Quantas vezes</legend>
        <label><input type="radio" name="aw-repetir" value="nao" ${a?.repetir ? '' : 'checked'}> Uma vez para cada pessoa (some depois do "Entendi")</label>
        <label><input type="radio" name="aw-repetir" value="sim" ${a?.repetir ? 'checked' : ''}> A cada entrada, até terminar</label>
      </fieldset>
      <p class="msg" id="aw-f-msg" role="alert"></p>
      <div class="acoes"><button class="btn sec" type="button" data-f="fechar">Cancelar</button>
        <button class="btn sec" type="button" data-f="salvar">${a && a.estado !== 'rascunho' ? 'Salvar' : 'Salvar rascunho'}</button>
        ${!a || a.estado === 'rascunho' ? '<button class="btn" type="button" data-f="publicar">Publicar</button>' : ''}</div>
    </form>`;
    document.body.append(d); d.onclose = () => d.remove(); d.showModal();
    const q = (s) => d.querySelector(s), msg = q('#aw-f-msg');
    let tirar = false, idSalvo = a?.id || null;   // depois do 1º salvar, o "Publicar" de novo usa o mesmo aviso (não cria outro)
    d.querySelectorAll('[name="aw-onde"]').forEach((r) => r.addEventListener('change', () => { q('#aw-f-acads').hidden = q('[name="aw-onde"]:checked').value !== 'escolher'; }));
    q('#aw-f-ini').addEventListener('focus', () => { q('[name="aw-quando"][value="data"]').checked = true; });
    q('#aw-f-tirar')?.addEventListener('click', () => { tirar = true; q('#aw-f-atual').textContent = 'O arquivo sai quando você salvar'; q('#aw-f-tirar').remove(); });
    q('#aw-f-arq').addEventListener('change', () => { const f = q('#aw-f-arq').files[0]; msg.textContent = problemaDoArquivo(f) || ''; });
    const lerForm = () => {
      const arq = q('#aw-f-arq').files[0] || null;
      return {
        titulo: q('#aw-f-tit').value, texto: q('#aw-f-texto').value,
        todas: q('[name="aw-onde"]:checked').value === 'todas', academias: [...d.querySelectorAll('#aw-f-acads input:checked')].map((c) => c.value),
        papeis: [...d.querySelectorAll('[name="aw-papel"]:checked')].map((c) => c.value),
        comecaAgora: q('[name="aw-quando"]:checked').value === 'agora', inicio: q('#aw-f-ini').value, fim: q('#aw-f-fim').value,
        inicioAtual: a && Date.parse(a.inicio) <= Date.now() ? a.inicio : null,
        repetir: q('[name="aw-repetir"]:checked').value === 'sim',
        arquivo: arq, temArquivo: !!arq || (!!a?.arquivo?.recebida && !tirar),
      };
    };
    d.onclick = async (ev) => {
      const b = ev.target.closest('[data-f]'); if (!b) return;
      if (b.dataset.f === 'fechar') return d.close();
      const f = lerForm(), publicar = b.dataset.f === 'publicar';
      const p = [...problemasDoForm(f, { publicar }), ...(f.arquivo ? [problemaDoArquivo(f.arquivo)].filter(Boolean) : [])];
      if (p.length) { msg.textContent = p.join(' '); return; }
      d.querySelectorAll('.acoes .btn').forEach((x) => { x.disabled = true; });
      msg.textContent = '';
      try {
        const id = idSalvo = await rpc('master_aviso_salvar', { p: pedidoDoForm(f, idSalvo) });
        if (tirar && !f.arquivo) await rpc('master_aviso_tirar_arquivo', { p_id: id });
        if (f.arquivo) await subir(id, f.arquivo, q('#aw-f-barra'), msg);
        d.close();
        await carregar();
        if (publicar) await perguntarPublicar(avisos.find((x) => x.id === id));
      } catch (e) {
        msg.textContent = e?.message || 'Não foi possível salvar.';
        d.querySelectorAll('.acoes .btn').forEach((x) => { x.disabled = false; });
        if (idSalvo) carregar();
      }
    };
  }

  // sobe o arquivo direto para o Cloudflare (endereço de 15 min) e confere se chegou inteiro
  async function subir(id, arquivo, barra, msg) {
    const mime = tipoDoArquivo(arquivo);
    barra.hidden = false; const faixa = barra.querySelector('span');
    msg.textContent = 'Enviando o arquivo…';
    try {
      const { url } = await funcao({ acao: 'enviar', aviso: id, nome: arquivo.name, mime, tamanho: arquivo.size });
      await new Promise((certo, falhou) => {
        const x = new XMLHttpRequest(); x.open('PUT', url);
        x.upload.onprogress = (ev) => { faixa.style.width = `${Math.round((ev.loaded / (ev.total || arquivo.size)) * 100)}%`; };
        x.onload = () => (x.status < 300 ? certo() : falhou(new Error('O envio do arquivo não terminou. Tente de novo.')));
        x.onerror = () => falhou(new Error('A internet caiu no meio do envio. Tente de novo.'));
        x.send(arquivo);
      });
      await funcao({ acao: 'recebido', aviso: id });
      msg.textContent = '';
    } catch (e) {
      throw Object.assign(new Error(`${e.message} O aviso foi salvo; ele só aparece para as pessoas quando o arquivo chegar (ou se você tirar o arquivo).`), { salvo: true });
    }
  }

  async function perguntarPublicar(a) {
    if (!a) return;
    const agendado = Date.parse(a.inicio) > Date.now();
    const texto = `Publicar "${a.titulo}"?\n\nVai abrir para ${a.alvo} ${Number(a.alvo) === 1 ? 'pessoa' : 'pessoas'} (${textoParaQuem(a, academias)})`
      + `${agendado ? ` a partir de ${quando(a.inicio)}` : ' na próxima vez que entrarem na Central'}.`;
    if (!confirm(texto)) { $('aw-msg').textContent = 'Ficou como rascunho. Clique em "Publicar" quando quiser.'; return; }
    try {
      const r = await rpc('master_aviso_publicar', { p_id: a.id });
      $('aw-msg').textContent = '';
      await carregar();
      if (r?.agendado) $('aw-msg').textContent = `Agendado: começa ${quando(a.inicio)}.`;
    } catch (e) { $('aw-msg').textContent = e.message; }
  }

  // ── ver como fica (a mesma janela da Central) ──
  function previa(a) {
    const d = document.createElement('dialog'); d.className = 'aw-dlg'; d.setAttribute('aria-labelledby', 'aw-p-titulo');
    const comArquivo = a.arquivo && a.arquivo.recebida ? { ...a, midia: a.arquivo.tipo } : { ...a, midia: null };
    d.innerHTML = `<h2 id="aw-p-titulo">${esc(a.titulo)}</h2>${corpoDoAviso(comArquivo, { carregandoHtml: CARREGANDO('Abrindo o arquivo…') })}
      <div class="acoes" style="margin-top:16px"><button class="btn" type="button" data-p="fechar">Entendi</button></div>
      <p class="dica" style="margin-top:8px">Assim a janela aparece na Central. "Entendi" aqui só fecha a prévia.</p>`;
    document.body.append(d); d.onclose = () => { d.querySelectorAll('video').forEach((v) => v.pause()); d.remove(); }; d.showModal();
    d.querySelector('[data-p]').onclick = () => d.close();
    const alvo = d.querySelector('#aw-midia');
    if (alvo) funcao({ acao: 'ver', aviso: a.id }).then((r) => { alvo.innerHTML = midiaHtml(r.tipo || comArquivo.midia, r.url, a.titulo); })
      .catch(() => { alvo.innerHTML = '<p class="dica">Não consegui abrir o arquivo agora.</p>'; });
  }

  // ── quem viu ──
  async function pessoas(a) {
    const d = document.createElement('dialog'); d.className = 'aw-dlg'; d.setAttribute('aria-labelledby', 'aw-v-titulo');
    d.innerHTML = `<div class="hist-cabeca"><h2 id="aw-v-titulo">Quem viu: ${esc(a.titulo)}</h2><button class="btn sec" type="button" data-v="fechar">Fechar</button></div>
      <div id="aw-v-lista">${CARREGANDO()}</div>`;
    document.body.append(d); d.onclose = () => d.remove(); d.showModal();
    d.querySelector('[data-v]').onclick = () => d.close();
    try {
      const l = (await rpc('master_aviso_pessoas', { p_id: a.id })) || [];
      const viu = l.filter((p) => p.visto_em).length;
      d.querySelector('#aw-v-lista').innerHTML = `<p class="dica">${viu} de ${l.length} ${l.length === 1 ? 'pessoa viu' : 'pessoas viram'} (clicaram em "Entendi"). Quem ainda não viu aparece primeiro.</p>
        <ul class="aw-pessoas">${l.map((p) => `<li><span><b>${esc(p.nome || 'Sem nome')}</b><span class="sub">${esc(p.academia)} · ${esc(ROTULO_PAPEL_AVISO[p.papel] || p.papel)}</span></span>
          <span class="${p.visto_em ? '' : 'dica'}">${p.visto_em ? `viu ${esc(quando(p.visto_em))}${p.vezes > 1 ? ` (${p.vezes} vezes)` : ''}` : 'ainda não viu'}</span></li>`).join('') || '<li class="dica">Ninguém recebe este aviso hoje.</li>'}</ul>`;
    } catch (e) { d.querySelector('#aw-v-lista').innerHTML = `<p class="msg">${esc(e.message)}</p>`; }
  }

  el.addEventListener('click', async (ev) => {
    if (ev.target.closest('#aw-novo')) return abrirForm();
    const b = ev.target.closest('[data-aw]'); if (!b) return;
    const a = avisos.find((x) => x.id === b.dataset.id); if (!a) return;
    const acao = b.dataset.aw;
    $('aw-msg').textContent = '';
    if (acao === 'editar') return abrirForm(a);
    if (acao === 'previa') return previa(a);
    if (acao === 'pessoas') return pessoas(a);
    if (acao === 'publicar') return perguntarPublicar(a);
    const pergunta = acao === 'encerrar' ? `Encerrar "${a.titulo}" agora? Quem ainda não viu não vai mais ver. Ele fica aqui no histórico.`
      : `Apagar "${a.titulo}"? O aviso e a lista de quem viu somem${a.arquivo ? ', e o arquivo sai do Cloudflare em até 1 hora' : ''}. Não dá para desfazer.`;
    if (!confirm(pergunta)) return;
    b.disabled = true;
    try { await rpc(acao === 'encerrar' ? 'master_aviso_encerrar' : 'master_aviso_apagar', { p_id: a.id }); await carregar(); }
    catch (e) { b.disabled = false; $('aw-msg').textContent = e.message; }
  });

  await carregar();
}
