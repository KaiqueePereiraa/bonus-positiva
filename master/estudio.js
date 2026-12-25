// Estúdio no painel master (22/12/2026): só o dono. estudio_painel devolve nulo para os outros e a seção continua escondida; o banco recusa as ações.
import { SITUACOES, TIPOS, diaDoPrazo, passos } from '../tarefas/js/estudio-regras.js?v=20261225193857';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ha = (ts) => { const m = Math.max(0, Math.round((Date.now() - new Date(ts)) / 60000)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} dias`; };

// o que precisa do dono, com a causa e o que fazer, do mais urgente para o menos
export function problemas(p) {
  const l = [], fila = p.pedidos.filter((x) => x.situacao === 'na_fila').length;
  if (p.faltando.length) l.push({ texto: `O Estúdio ainda não pode ser liberado. Falta ligar: ${p.faltando.join(' e ')}.` });
  else if (p.mac_parado && !p.config.pausado && fila) l.push({ texto: `O Mac está sem dar sinal há ${ha(p.config.sinal_mac)} e tem ${fila} na fila. Confira se ele está aberto, na tomada e com internet.` });
  if (p.config.motivo_parado) l.push({ texto: `A produção está esperando: ${p.config.motivo_parado}. Continua sozinha.` });
  if (p.config.pausado && fila) l.push({ texto: `A produção está pausada com ${fila} na fila.` });
  const horas = p.config.horas_dia * 60, cheio = p.iniciados_hoje >= p.config.limite_dia ? `as ${p.config.limite_dia} produções` : p.minutos_hoje >= horas ? `as ${p.config.horas_dia} horas` : '';
  if (cheio && fila && !p.config.pausado) l.push({ texto: `O Mac já fez ${cheio} de hoje. ${fila === 1 ? 'O pedido que está' : `Os ${fila} pedidos que estão`} na fila ${fila === 1 ? 'começa' : 'começam'} depois da meia-noite.` });
  return l;
}
// etapa e há quanto tempo está sendo feito
export const andando = (x) => { const a = x.situacao === 'em_producao' && passos(x); return a ? `${a.agora} (etapa ${a.atual + 1} de ${a.lista.length}), há ${ha(x.iniciado_em)}` : ''; };
const acoes = (x) => ({ com_a_equipe: [['tentar', 'Tentar de novo'], ['perguntar', 'Perguntar à academia'], ['cancelar', 'Cancelar']], conferir: [['aprovar', 'Aprovar e entregar'], ['tentar', 'Refazer'], ['cancelar', 'Cancelar']],
  na_fila: [['perguntar', 'Perguntar à academia'], ['cancelar', 'Cancelar']], aguardando_resposta: [['cancelar', 'Cancelar']] }[x.situacao] || []);

const MSG = { pergunta: 'Pergunta', resposta: 'Resposta da academia', ajuste: 'Ajuste pedido', entrega: 'Recado da produção', motivo: 'Motivo' };
const ext = (n) => String(n).split('.').pop().toLowerCase();
// O pedido inteiro ao lado da peça: é aqui que o dono decide se ficou bom.
export function telaDoPedido(x) {
  const arqs = (papel) => x.arquivos.filter((a) => a.papel === papel), conferir = x.situacao === 'conferir';
  const caixa = (a) => `<figure class="est-arq" data-arq="${esc(a.id)}" data-ext="${esc(ext(a.nome))}"><p class="dica">${a.apagado ? 'Arquivo já apagado' : 'Carregando…'}</p><figcaption>${esc(a.nome)}</figcaption></figure>`;
  return `<div class="est-topo"><h2 id="est-dlg-t">${conferir ? 'Conferir a peça' : 'Pedido'}</h2><button class="btn sec" type="button" data-dlg="fechar">Fechar</button></div>
    <div class="est-lados"><section><h3>O que a academia pediu</h3>
      <p class="dica">${esc([x.conta, x.unidade_nome, TIPOS[x.tipo]?.nome, x.autor].filter(Boolean).join(' · '))}</p>
      <p class="est-texto">${esc(x.texto)}</p>
      ${x.texto_obrigatorio ? `<p class="est-rot">Texto que não pode faltar</p><p class="est-texto">${esc(x.texto_obrigatorio)}</p>` : ''}
      ${x.mensagens.map((m) => `<p class="est-rot">${esc(MSG[m.tipo] || m.tipo)}</p><p class="est-texto">${esc(m.texto)}</p>`).join('')}
      <p class="est-rot">Arquivos enviados</p>${arqs('enviado').length ? `<div class="est-enviados">${arqs('enviado').map(caixa).join('')}</div>` : '<p class="dica">Nenhum arquivo.</p>'}</section>
    ${arqs('entregue').length ? `<section><h3>O que ficou pronto</h3>${arqs('entregue').map(caixa).join('')}
      ${x.legendas ? `<p class="est-rot">Legenda curta</p><p class="est-texto">${esc(x.legendas.curta)}</p><p class="est-rot">Legenda normal</p><p class="est-texto">${esc(x.legendas.normal)}</p>` : ''}</section>` : ''}</div>
    ${conferir ? `<label class="campo">O que deve mudar? Para refazer, conte o que não ficou bom (só a produção lê). Para cancelar, escreva o motivo que a academia vai ler.<textarea id="est-dlg-texto" rows="3" maxlength="2000"></textarea></label>
      <p class="msg" role="alert"></p><div class="acoes"><button class="btn sec" type="button" data-dlg="cancelar">Cancelar pedido</button><button class="btn sec" type="button" data-dlg="tentar">Refazer</button><button class="btn" type="button" data-dlg="aprovar">Aprovar e entregar</button></div>` : '<p class="msg" role="alert"></p>'}`;
}
function abrirPedido(x, sb, chamar, recarregar) {
  const d = document.createElement('dialog'); d.className = 'est-dlg'; d.setAttribute('aria-labelledby', 'est-dlg-t'); d.innerHTML = telaDoPedido(x);
  document.body.append(d); d.onclose = () => d.remove(); d.showModal();
  for (const f of d.querySelectorAll('[data-arq]')) {
    if (x.arquivos.find((a) => a.id === f.dataset.arq).apagado) continue;
    sb.functions.invoke('estudio', { body: { acao: 'baixar', arquivo: f.dataset.arq } }).then(({ data, error }) => {
      if (error || !data?.url) throw new Error();
      const u = esc(data.url), e = f.dataset.ext, link = `<a href="${u}">Baixar</a>`, nome = f.querySelector('figcaption');
      f.querySelector('p').outerHTML = ['png', 'jpg', 'jpeg', 'webp'].includes(e) ? `<img src="${u}" alt="">` : ['mp4', 'mov'].includes(e) ? `<video src="${u}" controls playsinline preload="metadata"></video>` : ['mp3', 'm4a', 'wav'].includes(e) ? `<audio src="${u}" controls></audio>` : '';
      nome.innerHTML = `${esc(nome.textContent)} · ${link}`;
    }).catch(() => { f.querySelector('p').textContent = 'Não consegui abrir este arquivo.'; });
  }
  d.onclick = async (ev) => {
    const b = ev.target.closest('[data-dlg]'); if (!b) return;
    const a = b.dataset.dlg; if (a === 'fechar') return d.close();
    const campo = d.querySelector('#est-dlg-texto'), texto = campo.value.trim(), msg = d.querySelector('.msg');
    if (a !== 'aprovar' && !texto) { msg.textContent = a === 'tentar' ? 'Conte o que deve mudar.' : 'Escreva o motivo do cancelamento.'; campo.focus(); return; }
    b.disabled = true;
    try { await chamar('estudio_dono_agir', { p_id: x.id, p_acao: a, p_texto: a === 'aprovar' ? null : texto }); d.close(); await recarregar(); } catch (e) { b.disabled = false; msg.textContent = e?.message || 'Não foi possível.'; }
  };
}

export async function montarEstudio(el, sb) {
  const chamar = async (nome, args) => { const { data, error } = await sb.rpc(nome, args); if (error) throw error; return data; };
  const p = await chamar('estudio_painel', {});
  if (!p) { el.hidden = true; return; }
  el.hidden = false;
  const c = p.config, faltam = p.faltando.length > 0;
  el.innerHTML = `<div class="hist-cabeca"><h2>Estúdio</h2><button class="btn sec" type="button" data-est="pausar">${c.pausado ? 'Voltar a produzir' : 'Pausar a produção'}</button></div>
    <p class="dica">Vídeos e imagens pedidos pelas academias e feitos no seu Mac, um por vez. Só você vê esta parte. Hoje: ${p.iniciados_hoje} de ${c.limite_dia} produções e ${(p.minutos_hoje / 60).toFixed(1).replace('.', ',')} de ${c.horas_dia} horas.</p>
    ${problemas(p).map((x) => `<p class="est-aviso">${esc(x.texto)}</p>`).join('')}
    ${p.pedidos.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pedido</th><th>Situação</th><th>Prazo</th><th></th></tr></thead><tbody>${p.pedidos.map((x) => `<tr data-id="${esc(x.id)}">
      <td><b>${esc(x.conta)}</b><span class="sub">${esc(TIPOS[x.tipo]?.nome)} · ${esc(x.texto.length > 80 ? `${x.texto.slice(0, 80).trimEnd()}…` : x.texto)}</span></td>
      <td><span class="selo ${SITUACOES[x.situacao]?.[1] || ''}">${esc(SITUACOES[x.situacao]?.[0])}</span>${andando(x) ? `<span class="sub">${esc(andando(x))}</span>` : ''}${x.motivo ? `<span class="sub">${esc(x.motivo.slice(0, 160))}</span>` : ''}</td>
      <td>${esc(diaDoPrazo(x.prazo))}${x.atrasado ? '<span class="sub">atrasado</span>' : ''}</td>
      <td class="acoes"><button class="btn ${x.situacao === 'conferir' ? '' : 'sec'}" type="button" data-est="abrir">${x.situacao === 'conferir' ? 'Conferir' : 'Ver pedido'}</button>${x.situacao === 'conferir' ? '' : acoes(x).map(([a, r]) => `<button class="btn sec" type="button" data-est="agir" data-acao="${a}">${r}</button>`).join('')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Academia</th><th>Estúdio</th><th>Neste mês</th><th>Limite por mês</th><th></th></tr></thead><tbody>${p.contas.map((k) => `<tr data-conta="${esc(k.id)}">
      <td><b>${esc(k.nome)}</b>${k.liberada && !k.tem_marca ? '<span class="sub">ainda não preencheu a identidade</span>' : ''}${k.liberada && k.whatsapp_teste ? '<span class="sub">WhatsApp em modo teste: os avisos vão só para o gestor</span>' : ''}</td>
      <td><span class="saude ${k.liberada ? 'verde' : 'inativa'}">${k.liberada ? 'Liberado' : 'Bloqueado'}</span></td><td>${k.usados_mes}</td>
      <td><input type="number" min="1" max="500" value="${k.limite_mes}" aria-label="Limite por mês de ${esc(k.nome)}" class="est-num"></td>
      <td class="acoes">${k.liberada ? '<button class="btn sec" type="button" data-est="limite">Salvar limite</button><button class="btn sec" type="button" data-est="bloquear">Bloquear</button>' : `<button class="btn" type="button" data-est="liberar" ${faltam ? 'disabled title="Veja acima o que falta ligar"' : ''}>Liberar</button>`}</td></tr>`).join('')}</tbody></table></div>
    <div class="est-config"><label>Produções por dia <input type="number" min="1" max="50" value="${c.limite_dia}" id="est-dia" class="est-num"></label><label>Horas de produção por dia <input type="number" min="1" max="24" value="${c.horas_dia}" id="est-horas" class="est-num"></label><button class="btn sec" type="button" data-est="dia">Salvar</button>
      <label><input type="checkbox" id="est-conf" ${c.conferir_antes ? 'checked' : ''}> Quero conferir antes de devolver para a academia</label></div>
    <p class="msg" role="alert"></p>`;
  const agir = async (b, f) => { b.disabled = true; try { await f(); await montarEstudio(el, sb); } catch (e) { b.disabled = false; el.querySelector('.msg').textContent = e?.message || 'Não foi possível.'; } };
  const limite = (tr) => +tr.querySelector('.est-num').value || 10;
  el.querySelector('#est-conf').onchange = (ev) => agir(ev.target, () => chamar('estudio_configurar', { p: { conferir_antes: ev.target.checked } }));
  el.onclick = async (ev) => {
    const b = ev.target.closest('[data-est]'); if (!b) return;
    const o = b.dataset.est, tr = b.closest('tr'), k = p.contas.find((x) => x.id === tr?.dataset.conta);
    if (o === 'pausar') return agir(b, () => chamar('estudio_configurar', { p: { pausado: !c.pausado } }));
    if (o === 'dia') return agir(b, () => chamar('estudio_configurar', { p: { limite_dia: +el.querySelector('#est-dia').value, horas_dia: +el.querySelector('#est-horas').value } }));
    if (o === 'limite') return agir(b, () => chamar('estudio_liberar', { p_conta: k.id, p_ligar: true, p_nossa: k.nossa, p_limite: limite(tr), p_pagamento: k.pagamento }));
    if (o === 'liberar') {
      if (!confirm(`Liberar o Estúdio para ${k.nome}?\n\nConfirme só se esta academia é sua. Academia de outra empresa não pode usar o seu Claude.`)) return;
      return agir(b, () => chamar('estudio_liberar', { p_conta: k.id, p_ligar: true, p_nossa: true, p_limite: limite(tr) }));
    }
    if (o === 'bloquear') { if (confirm(`Bloquear o Estúdio para ${k.nome}? Os pedidos que já estão na fila terminam, mas a academia deixa de ver o Estúdio e só volta a ver quando você liberar de novo.`)) return agir(b, () => chamar('estudio_liberar', { p_conta: k.id, p_ligar: false, p_nossa: k.nossa, p_limite: limite(tr), p_pagamento: k.pagamento })); return; }
    if (o === 'abrir') return abrirPedido(p.pedidos.find((x) => x.id === tr.dataset.id), sb, chamar, () => montarEstudio(el, sb));
    const a = b.dataset.acao;
    let texto = null;
    if (a !== 'aprovar') { texto = prompt({ tentar: 'O que deve mudar? (opcional)', perguntar: 'Qual é a pergunta para a academia?', cancelar: 'Motivo do cancelamento (a academia vai ler):' }[a]); if (texto === null) return; }
    return agir(b, () => chamar('estudio_dono_agir', { p_id: tr.dataset.id, p_acao: a, p_texto: texto }));
  };
}
