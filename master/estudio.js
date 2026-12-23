// Estúdio no painel master (22/12/2026): só o dono. estudio_painel devolve nulo para os outros e a seção continua escondida; o banco recusa as ações.
import { SITUACOES, TIPOS, diaDoPrazo } from '../tarefas/js/estudio-regras.js?v=20261222211507';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ha = (ts) => { const m = Math.max(0, Math.round((Date.now() - new Date(ts)) / 60000)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} dias`; };

// o que precisa do dono, com a causa e o que fazer, do mais urgente para o menos
export function problemas(p) {
  const l = [], fila = p.pedidos.filter((x) => x.situacao === 'na_fila').length;
  if (p.faltando.length) l.push({ texto: `O Estúdio ainda não pode ser liberado. Falta ligar: ${p.faltando.join(' e ')}.` });
  else if (p.mac_parado && !p.config.pausado && fila) l.push({ texto: `O Mac está sem dar sinal há ${ha(p.config.sinal_mac)} e tem ${fila} na fila. Confira se ele está aberto, na tomada e com internet.` });
  if (p.config.motivo_parado) l.push({ texto: `A produção está esperando: ${p.config.motivo_parado}. Continua sozinha.` });
  if (p.config.pausado && fila) l.push({ texto: `A produção está pausada com ${fila} na fila.` });
  return l;
}
const acoes = (x) => ({ com_a_equipe: [['tentar', 'Tentar de novo'], ['perguntar', 'Perguntar à academia'], ['cancelar', 'Cancelar']], conferir: [['aprovar', 'Aprovar e entregar'], ['tentar', 'Refazer'], ['cancelar', 'Cancelar']],
  na_fila: [['perguntar', 'Perguntar à academia'], ['cancelar', 'Cancelar']], aguardando_resposta: [['cancelar', 'Cancelar']] }[x.situacao] || []);

export async function montarEstudio(el, sb) {
  const chamar = async (nome, args) => { const { data, error } = await sb.rpc(nome, args); if (error) throw error; return data; };
  const p = await chamar('estudio_painel', {});
  if (!p) { el.hidden = true; return; }
  el.hidden = false;
  const c = p.config, faltam = p.faltando.length > 0;
  el.innerHTML = `<div class="hist-cabeca"><h2>Estúdio</h2><button class="btn sec" type="button" data-est="pausar">${c.pausado ? 'Voltar a produzir' : 'Pausar a produção'}</button></div>
    <p class="dica">Vídeos e imagens pedidos pelas academias e feitos no seu Mac, um por vez. Só você vê esta parte. Hoje: ${p.iniciados_hoje} de ${c.limite_dia}.</p>
    ${problemas(p).map((x) => `<p class="est-aviso">${esc(x.texto)}</p>`).join('')}
    ${p.pedidos.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pedido</th><th>Situação</th><th>Prazo</th><th></th></tr></thead><tbody>${p.pedidos.map((x) => `<tr data-id="${esc(x.id)}">
      <td><b>${esc(x.conta)}</b><span class="sub">${esc(TIPOS[x.tipo]?.nome)} · ${esc(x.texto.slice(0, 80))}</span></td>
      <td><span class="selo ${SITUACOES[x.situacao]?.[1] || ''}">${esc(SITUACOES[x.situacao]?.[0])}</span>${x.motivo ? `<span class="sub">${esc(x.motivo.slice(0, 160))}</span>` : ''}${x.situacao === 'conferir' && x.legendas ? `<details><summary>Legendas</summary><p class="sub" style="white-space:pre-wrap"><b>Curta:</b> ${esc(x.legendas.curta)}\n\n<b>Normal:</b> ${esc(x.legendas.normal)}</p></details>` : ''}</td>
      <td>${esc(diaDoPrazo(x.prazo))}${x.atrasado ? '<span class="sub">atrasado</span>' : ''}</td>
      <td class="acoes">${x.situacao === 'conferir' ? x.arquivos.filter((a) => a.papel === 'entregue').map((a) => `<button class="btn sec" type="button" data-est="ver" data-arquivo="${esc(a.id)}">Ver</button>`).join('') : ''}${acoes(x).map(([a, r]) => `<button class="btn sec" type="button" data-est="agir" data-acao="${a}">${r}</button>`).join('')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Academia</th><th>Estúdio</th><th>Neste mês</th><th>Limite por mês</th><th></th></tr></thead><tbody>${p.contas.map((k) => `<tr data-conta="${esc(k.id)}">
      <td><b>${esc(k.nome)}</b>${k.liberada && !k.tem_marca ? '<span class="sub">ainda não preencheu a identidade</span>' : ''}${k.liberada && k.whatsapp_teste ? '<span class="sub">WhatsApp em modo teste: os avisos vão só para o gestor</span>' : ''}</td>
      <td><span class="saude ${k.liberada ? 'verde' : 'inativa'}">${k.liberada ? 'Liberado' : 'Bloqueado'}</span></td><td>${k.usados_mes}</td>
      <td><input type="number" min="1" max="500" value="${k.limite_mes}" aria-label="Limite por mês de ${esc(k.nome)}" class="est-num"></td>
      <td class="acoes">${k.liberada ? '<button class="btn sec" type="button" data-est="limite">Salvar limite</button><button class="btn sec" type="button" data-est="bloquear">Bloquear</button>' : `<button class="btn" type="button" data-est="liberar" ${faltam ? 'disabled title="Veja acima o que falta ligar"' : ''}>Liberar</button>`}</td></tr>`).join('')}</tbody></table></div>
    <div class="est-config"><label>Produções por dia <input type="number" min="1" max="50" value="${c.limite_dia}" id="est-dia" class="est-num"></label><button class="btn sec" type="button" data-est="dia">Salvar</button>
      <label><input type="checkbox" id="est-conf" ${c.conferir_antes ? 'checked' : ''}> Quero conferir antes de devolver para a academia</label></div>
    <p class="msg" role="alert"></p>`;
  const agir = async (b, f) => { b.disabled = true; try { await f(); await montarEstudio(el, sb); } catch (e) { b.disabled = false; el.querySelector('.msg').textContent = e?.message || 'Não foi possível.'; } };
  const limite = (tr) => +tr.querySelector('.est-num').value || 10;
  el.querySelector('#est-conf').onchange = (ev) => agir(ev.target, () => chamar('estudio_configurar', { p: { conferir_antes: ev.target.checked } }));
  el.onclick = async (ev) => {
    const b = ev.target.closest('[data-est]'); if (!b) return;
    const o = b.dataset.est, tr = b.closest('tr'), k = p.contas.find((x) => x.id === tr?.dataset.conta);
    if (o === 'pausar') return agir(b, () => chamar('estudio_configurar', { p: { pausado: !c.pausado } }));
    if (o === 'dia') return agir(b, () => chamar('estudio_configurar', { p: { limite_dia: +el.querySelector('#est-dia').value } }));
    if (o === 'limite') return agir(b, () => chamar('estudio_liberar', { p_conta: k.id, p_ligar: true, p_nossa: k.nossa, p_limite: limite(tr), p_pagamento: k.pagamento }));
    if (o === 'liberar') {
      if (!confirm(`Liberar o Estúdio para ${k.nome}?\n\nConfirme só se esta academia é sua. Academia de outra empresa não pode usar o seu Claude.`)) return;
      return agir(b, () => chamar('estudio_liberar', { p_conta: k.id, p_ligar: true, p_nossa: true, p_limite: limite(tr) }));
    }
    if (o === 'bloquear') { if (confirm(`Bloquear o Estúdio para ${k.nome}? Os pedidos que já existem terminam e continuam disponíveis.`)) return agir(b, () => chamar('estudio_liberar', { p_conta: k.id, p_ligar: false, p_nossa: k.nossa, p_limite: limite(tr), p_pagamento: k.pagamento })); return; }
    if (o === 'ver') return agir(b, async () => { const { data, error } = await sb.functions.invoke('estudio', { body: { acao: 'baixar', arquivo: b.dataset.arquivo } }); if (error || !data?.url) throw new Error('Não consegui abrir o arquivo.'); location.href = data.url; });
    const a = b.dataset.acao;
    let texto = null;
    if (a !== 'aprovar') { texto = prompt({ tentar: 'O que deve mudar? (opcional)', perguntar: 'Qual é a pergunta para a academia?', cancelar: 'Motivo do cancelamento (a academia vai ler):' }[a]); if (texto === null) return; }
    return agir(b, () => chamar('estudio_dono_agir', { p_id: tr.dataset.id, p_acao: a, p_texto: texto }));
  };
}
