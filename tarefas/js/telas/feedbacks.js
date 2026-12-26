// Feedbacks dos alunos (09/12/2026) — tela da gestão. O que os alunos contaram às consultoras chega aqui; o coordenador da unidade
// decide: Guardar ou Pedir explicação a alguém da equipe (WhatsApp com link). A explicação volta para "Para aprovar"; ele revisa,
// pode editar, e aprova: sai ao aluno pelo número de WhatsApp da unidade ou da academia (461; nunca pelo da WasFit) ou, sem número, abre o WhatsApp dele
// com o texto pronto. Abas: #/feedbacks/<novos|esperando|aprovar|enviados|guardados>.
// Desenho: docs/specs/2026-12-09-feedback-alunos-design.md.
import * as dados from '../dados.js?v=20261226064256';
import { esc, dataCurta, dataHora, modal, confirmar, toast, erro, vazio, ehCelular, NOMES_CONTROLE } from '../ui.js?v=20261226064256';
import { ABAS, textoAoAluno, respostaVazia, celularParaEnviar } from '../feedback-regras.js?v=20261226064256';
import { linkWhatsApp, normalizarTelefone } from '../regras.js?v=20261226064256';
import { montarPedidosExplicacao } from './_explicar.js?v=20261226064256';

const VAZIO = {
  novos: 'Nenhum retorno novo. Quando uma consultora tocar em "Feedback" numa lista, ele aparece aqui.',
  esperando: 'Ninguém está devendo explicação.',
  aprovar: 'Nenhuma resposta esperando a sua aprovação.',
  enviados: 'Nenhuma resposta enviada nos últimos 90 dias.',
  guardados: 'Nenhum retorno guardado nos últimos 90 dias.',
};
const PAPEL = { admin: 'coordenador', consultora: 'consultora', professor: 'professor' };
const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

// janela aberta depois de esperar o banco é bloqueada pelo navegador: o WhatsApp abre por um botão (toque da pessoa)
const abrirPorBotao = (url) => modal('Abrir o WhatsApp', `<p>A resposta ficou registrada como enviada por você. Toque no botão para abrir o seu WhatsApp com o texto pronto e enviar.</p>
  <p style="margin-top:12px"><a class="btn verde" href="${esc(url)}" target="_blank" rel="noopener">Abrir WhatsApp</a></p>`, { acoes: [{ rotulo: 'Fechar', valor: null }] });

// pessoas que podem explicar: as da unidade do aluno primeiro; sem WhatsApp aparecem, mas não dá para escolher
function opcoesPessoas(pessoas, unidade, excluir) {
  const daUnidade = (p) => p.unidade === unidade || (p.unidades || []).includes(unidade);
  return [...pessoas].filter((p) => p.id !== excluir).sort((a, b) => Number(!daUnidade(a)) - Number(!daUnidade(b)) || a.nome.localeCompare(b.nome))
    .map((p) => `<option value="${esc(p.id)}" ${p.tem_whatsapp ? '' : 'disabled'}>${esc(p.nome)} · ${esc(PAPEL[p.papel] || p.papel)}${p.tem_whatsapp ? '' : ' (sem WhatsApp cadastrado)'}</option>`).join('');
}

const pedir = (f, pessoas) => `
  <div class="linha-acoes" style="margin-top:10px;flex-wrap:wrap;gap:8px">
    <select class="ctrl" data-pessoa aria-label="Pedir explicação a"><option value="">${f.situacao === 'esperando' ? 'Pedir a outra pessoa…' : 'Pedir explicação a…'}</option>${opcoesPessoas(pessoas, f.unidade, f.pedido_a)}</select>
    <input class="ctrl" data-nota maxlength="500" placeholder="Recado para a pessoa (opcional)" style="min-width:220px">
    <button class="btn peq" type="button" data-pedir>Pedir explicação</button>
  </div>`;

// texto final ao aluno (editável) + botão de aprovar
const editor = (f) => `
  <div class="fb-editor" style="margin-top:12px">
    <label class="campo" style="display:block"><b>Resposta para o aluno</b> <span class="dica">(revise e edite à vontade)</span>
      <textarea class="ctrl" data-msg rows="5" maxlength="2000" style="width:100%;margin-top:6px">${esc(textoAoAluno({ nome: f.nome, unidadeNome: f.unidade_nome, explicacao: f.explicacao || '' }))}</textarea></label>
    <label class="campo" style="display:block;margin-top:8px"><b>Celular do aluno</b> ${normalizarTelefone(f.celular) ? '<span class="dica">(corrija se estiver errado)</span>' : '<span class="selo vermelho">incompleto: corrija para enviar</span>'}
      <input class="ctrl" data-cel inputmode="tel" maxlength="20" value="${esc(f.celular || '')}" style="display:block;max-width:220px;margin-top:6px"></label>
    <p class="dica" style="margin-top:4px">${f.tem_webhook ? 'Sai pelo número de WhatsApp da unidade (sem ele, pelo número geral da academia), nunca pelo da WasFit. A resposta do aluno chega na conversa da academia.'
      : 'Esta unidade e a academia estão sem número de WhatsApp cadastrado (Configurações → WhatsApp): o botão abre o seu WhatsApp com o texto pronto para você enviar.'}</p>
    <div class="linha-acoes" style="margin-top:8px"><button class="btn peq" type="button" data-aprovar>${f.tem_webhook ? 'Aprovar e enviar' : 'Abrir WhatsApp com o texto'}</button></div>
  </div>`;

function situacaoEnvio(f) {
  if (f.envio_canal !== 'wasfit') return '<span class="selo verde">Aberto no WhatsApp do coordenador</span>';
  if (f.envio_status === 'falhou') return `<span class="selo vermelho">Não saiu${f.envio_detalhe ? `: ${esc(f.envio_detalhe)}` : ''}</span> <button class="btn sec peq" type="button" data-reenviar>Tentar de novo</button>`;
  if (f.envio_status === 'incerto') return `<span class="selo laranja">Sem confirmação de entrega</span> <button class="btn sec peq" type="button" data-reenviar title="Confira na WasFit se a mensagem chegou antes de reenviar">Reenviar</button>`;
  if (f.envio_status === 'pendente') return '<span class="selo laranja">Enviando…</span>';
  return '<span class="selo verde">Enviado pelo WhatsApp da unidade</span>';
}

function cartao(f, aba, pessoas, hoje) {
  const origem = NOMES_CONTROLE[f.controle_id] || 'Lista';
  const topo = `<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <div><b>${esc(f.nome)}</b> <span class="dica">${f.evo_id ? `ID ${esc(f.evo_id)} · ` : ''}${esc(f.unidade_nome || f.unidade)}</span></div>
      <span class="dica">${esc(origem)} · ${esc(dataHora(f.criado_em))} · ${esc(f.autor_nome || '')}</span></div>
    <p style="white-space:pre-wrap;margin-top:8px">"${esc(f.texto)}"</p>
    ${f.anteriores ? `<button class="btn sec peq" type="button" data-historico style="margin-top:6px">${f.anteriores === 1 ? 'Ver 1 retorno anterior deste aluno' : `Ver ${f.anteriores} retornos anteriores deste aluno`}</button>` : ''}`;
  let meio = '';
  if (aba === 'novos') {
    meio = `${pedir(f, pessoas)}
      <div class="linha-acoes" style="margin-top:8px"><button class="btn sec peq" type="button" data-eu>Eu mesmo respondo</button><button class="btn sec peq" type="button" data-guardar>Guardar</button></div>`;
  } else if (aba === 'esperando') {
    const atrasado = f.prazo && f.prazo < hoje;
    meio = `<p style="margin-top:10px">Pedida a <b>${esc(f.pedido_a_nome || '—')}</b>${f.pedido_por_nome ? ` por ${esc(f.pedido_por_nome)}` : ''} em ${esc(dataHora(f.pedido_em))}
        · <span class="selo ${atrasado ? 'vermelho' : 'laranja'}">${atrasado ? 'Atrasada' : 'Prazo'} ${esc(dataCurta(f.prazo))}</span></p>
      ${f.pedido_nota ? `<p class="dica">Recado: ${esc(f.pedido_nota)}</p>` : ''}
      ${pedir(f, pessoas)}
      <div class="linha-acoes" style="margin-top:8px"><button class="btn sec peq" type="button" data-eu title="Quando a pessoa respondeu no seu WhatsApp">Escrever a resposta eu mesmo</button><button class="btn sec peq" type="button" data-guardar>Guardar</button></div>`;
  } else if (aba === 'aprovar') {
    meio = `<p style="margin-top:10px"><b>Explicação de ${esc(f.explicado_por_nome || '—')}</b> <span class="dica">${esc(dataHora(f.explicado_em))}</span></p>
      <p style="white-space:pre-wrap">${esc(f.explicacao || '')}</p>
      ${editor(f)}
      <div class="linha-acoes" style="margin-top:8px"><button class="btn sec peq" type="button" data-guardar>Guardar sem responder</button></div>`;
  } else if (aba === 'enviados') {
    meio = `<p style="margin-top:10px"><b>Resposta</b> <span class="dica">${esc(dataHora(f.enviado_em))}${f.decidido_por_nome ? ` · aprovada por ${esc(f.decidido_por_nome)}` : ''}</span></p>
      <p style="white-space:pre-wrap">${esc(f.mensagem_final || '')}</p>
      <p style="margin-top:6px">${situacaoEnvio(f)}</p>`;
  } else {
    meio = `<p class="dica" style="margin-top:10px">Guardado${f.decidido_por_nome ? ` por ${esc(f.decidido_por_nome)}` : ''} em ${esc(dataHora(f.decidido_em))}.${f.explicacao ? ` Explicação de ${esc(f.explicado_por_nome || '—')}: "${esc(f.explicacao)}"` : ''}</p>`;
  }
  return `<div class="cartao" data-fb-id="${esc(f.id)}" style="margin-top:12px">${topo}${meio}</div>`;
}

export async function render(el, ctx, params = []) {
  const aba = ABAS.some(([k]) => k === params[0]) ? params[0] : 'novos';
  const [r, pessoas] = await Promise.all([dados.feedbackLista(aba),
    aba === 'novos' || aba === 'esperando' ? dados.feedbackPessoas().catch(() => []) : []]);
  const cont = r?.contagem || {};
  const itens = r?.itens || [];
  const hoje = hojeSP();
  el.innerHTML = `
    <div class="fb-tela">
    <div class="cartao"><div class="abas">${ABAS.map(([k, t]) => `<button type="button" data-fb-aba="${k}" class="${k === aba ? 'ativo' : ''}">${esc(t)} (${Number(cont[k] || 0)})</button>`).join('')}</div>
      <p class="dica" style="margin-top:8px">${aba === 'novos' ? 'Leia cada retorno e decida: guardar ou pedir explicação a alguém da equipe. Quem recebe o pedido tem 1 dia útil.' : ''}</p></div>
    <div id="fb-lista">${itens.length ? itens.map((f) => cartao(f, aba, pessoas, hoje)).join('') : `<div class="cartao" style="margin-top:12px">${vazio(VAZIO[aba])}</div>`}</div>
    </div>`;
  const recarregar = () => render(el, ctx, [aba]);
  const doCartao = (b) => itens.find((f) => f.id === b.closest('[data-fb-id]')?.dataset.fbId);

  // o clique fica no bloco da própria tela: o #conteudo é de todas as telas (um onclick nele seguiria valendo em Configurações)
  const tela = el.querySelector('.fb-tela');
  tela.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !tela.contains(b)) return;
    if (b.dataset.fbAba) { location.hash = `#/feedbacks/${b.dataset.fbAba}`; return; }
    const f = doCartao(b);
    if (!f) return;
    const box = b.closest('[data-fb-id]');
    try {
      if ('historico' in b.dataset) {
        const h = await dados.feedbackHistorico(f.id);
        await modal(`Retornos anteriores · ${f.nome}`, h.length ? h.map((x) => `<div style="border-top:1px solid var(--borda,#e5e7eb);padding:10px 0">
            <p class="dica">${esc(dataHora(x.criado_em))} · ${esc(NOMES_CONTROLE[x.controle_id] || 'Lista')} · ${esc(x.autor_nome || '')}</p>
            <p style="white-space:pre-wrap">"${esc(x.texto)}"</p>
            ${x.mensagem_final ? `<p class="dica" style="margin-top:4px">Resposta enviada: ${esc(x.mensagem_final)}</p>` : `<p class="dica">${x.situacao === 'guardado' ? 'Guardado' : 'Ainda aberto'}</p>`}</div>`).join('') : vazio('Nenhum.'),
        { acoes: [{ rotulo: 'Fechar', valor: null }] });
      } else if ('pedir' in b.dataset) {
        const pessoa = box.querySelector('[data-pessoa]').value;
        if (!pessoa) { toast('Escolha quem vai explicar.', 'erro'); return; }
        const nome = pessoas.find((p) => p.id === pessoa)?.nome || 'a pessoa';
        b.disabled = true;
        const prazo = await dados.feedbackPedir(f.id, pessoa, box.querySelector('[data-nota]').value);
        toast(`Pedido enviado no WhatsApp de ${nome}. Prazo: ${dataCurta(prazo)}.`);
        recarregar();
      } else if ('eu' in b.dataset) {
        if (!box.querySelector('.fb-editor')) b.closest('.linha-acoes').insertAdjacentHTML('beforebegin', editor(f));
        box.querySelector('[data-msg]')?.focus();
      } else if ('guardar' in b.dataset) {
        if (!(await confirmar('Guardar este retorno?', 'Ele sai das abas abertas e fica no histórico do aluno. A consultora vê "Coordenador leu".', 'Guardar'))) return;
        b.disabled = true;
        await dados.feedbackGuardar(f.id);
        toast('Retorno guardado.');
        recarregar();
      } else if ('aprovar' in b.dataset) {
        const msg = box.querySelector('[data-msg]').value.trim();
        if (respostaVazia(msg)) { toast('Complete a resposta: escreva a explicação depois de "Sobre o que você nos contou:".', 'erro'); return; }
        const cel = celularParaEnviar(f.celular, box.querySelector('[data-cel]')?.value ?? f.celular);   // 356: corrigido no cartão
        if (cel.erro) { toast(cel.erro, 'erro'); box.querySelector('[data-cel]')?.focus(); return; }
        if (f.tem_webhook) {
          if (!(await confirmar('Enviar ao aluno?', `Vai agora pelo número de WhatsApp da ${f.unidade_nome || 'unidade'}: "${msg}"`, 'Enviar'))) return;
          b.disabled = true;
          const res = await dados.feedbackAprovar(f.id, msg, cel.trocar);
          if (res?.canal === 'manual') {   // o webhook da unidade não valeu: segue pelo WhatsApp do coordenador
            toast('A unidade está sem webhook válido do WasFit: envie pelo seu WhatsApp.');
            await abrirPorBotao(linkWhatsApp(res.telefone || cel.tel, res.mensagem || msg, { celular: ehCelular() }));
          } else toast('Resposta enviada ao aluno.');
          recarregar();
          return;
        }
        // sem webhook: a janela abre já no clique (o navegador bloqueia janela aberta depois da espera) e recebe o link depois
        const janela = window.open('', '_blank');   // aba nova: no erro, fecha só ela
        b.disabled = true;
        try {
          const res = await dados.feedbackAprovar(f.id, msg, cel.trocar);
          const url = linkWhatsApp(res?.telefone || cel.tel, res?.mensagem || msg, { celular: ehCelular() });
          if (janela) janela.location.href = url; else await abrirPorBotao(url);
          toast('WhatsApp aberto com o texto. Confira e toque em enviar lá.');
          recarregar();
        } catch (err) { janela?.close(); throw err; }
      } else if ('reenviar' in b.dataset) {
        if (!(await confirmar('Mandar de novo ao aluno?', `Confira antes na WasFit se a mensagem não chegou: o aluno pode receber duas vezes. "${f.mensagem_final || ''}"`, 'Mandar de novo'))) return;
        b.disabled = true;
        await dados.feedbackReenviar(f.id);
        toast('Envio refeito.');
        recarregar();
      }
    } catch (err) { erro(err); b.disabled = false; }
  };
  montarPedidosExplicacao(el, ctx);   // quando o pedido é para um coordenador
}
