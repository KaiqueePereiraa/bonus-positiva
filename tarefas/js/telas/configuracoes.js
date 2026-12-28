// Configurações (só admin): usuários, unidades e grupos, kanban (dias do monitoramento), feriados, motivos, mensagens e WhatsApp.
import * as dados from '../dados.js?v=20261228110057';
import { normalizarTelefone, diaDaSemana, hojeSP } from '../regras.js?v=20261228110057';
import { esc, dataLonga, dataHora, diaSemana, toast, erro, vazio, modal, confirmar, carregando } from '../ui.js?v=20261228110057';
import { diasDe, horasDe, texto as regraTexto, PADRAO as REGRA_PADRAO } from '../kanban-regras.js?v=20261228110057';
import { nomeForaDaEvo, faltaNomeNaEvo, completarNomeBonus } from '../nomes-evo.js?v=20261228110057';
import { MODOS_PROFESSORES, limitePrazo, lerPrazo, opcoesTipo, tiposParaSalvar, nomeProfessor } from '../professores-regras.js?v=20261228110057';
import { PLANOS_ESPECIAIS_PADRAO } from '../../../shared/bonus-motor.js?v=20261228110057';
import { cartaoChaves } from './_evo-chave.js?v=20261228110057';
import { juntarChaves } from '../evo-chave-regras.js?v=20261228110057';
import { blocoLigarBonus } from './_bonus-ligar.js?v=20261228110057';
import { montarEditorBonus } from '../../../shared/bonus-config-editor.js?v=20261228110057';
import { textoCadencia, configComCadencia } from '../cadencia.js?v=20261228110057';
import { montarEditorCadencia } from './_cadencia-editor.js?v=20261228110057';
import { montarBonusProfessores } from './_professores-config.js?v=20261228110057';
import { textoHorario, lerHorario, camposHorario, formHorario, avisosDoHorario, blocoHorarioCadastro, horarioDoCadastro, faltaDiaNoHorario } from '../horario-regras.js?v=20261228110057';
import { cartaoEnvio } from './_whatsapp-envio.js?v=20261228110057';
import { celularesDaPessoa } from '../widget-regras.js?v=20261228110057';
import { montarEmpresa } from './_empresa.js?v=20261228110057';
import { linhaPlano } from '../plano-regras.js?v=20261228110057';
import { montarRecesso } from './_recesso.js?v=20261228110057';

// 26/11: abre na 1ª aba (Usuários); a licença (só o master admin) foi para o fim
const ABAS = [['usuarios', 'Usuários'], ['rodizio', 'Unidades e grupos'], ['kanban', 'Comercial e kanban'], ['horarios', 'Horários e ponto'], ['feriados', 'Feriados'], ['recesso', 'Férias e recesso'], ['motivos', 'Motivos'], ['mensagens', 'Mensagens'], ['whatsapp', 'WhatsApp'], ['professores', 'Professores'], ['evo', 'EVO'], ['privacidade', 'Privacidade (LGPD)'], ['bonus', 'Bônus'], ['empresa', 'Empresa e plano'], ['conta', 'Conta e licença']];

// coordenador de unidade: só a equipe e as unidades dele (o resto vale para todas e fica com o administrador geral)
const ABAS_COORD = ['usuarios', 'rodizio', 'kanban', 'horarios', 'recesso'];   // 602: férias e recesso da equipe dele

export async function render(el, ctx, [aba = 'usuarios']) {
  const abas = (ctx.ehSuper ? ABAS : ABAS.filter(([id]) => ABAS_COORD.includes(id)))
    .filter(([id]) => id !== 'conta' || ctx.ehMaster);   // licença: só o master admin (WasFit)
  if (!abas.some(([id]) => id === aba)) aba = 'usuarios';
  el.innerHTML = `<div class="cartao"><div class="abas">${abas.map(([id, r]) => `<button data-aba="${id}" class="${id === aba ? 'ativo' : ''}">${r}</button>`).join('')}</div><div id="aba"></div></div>`;
  el.querySelectorAll('[data-aba]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/configuracoes/${b.dataset.aba}`; }));
  const alvo = el.querySelector('#aba');
  const fn = { conta, usuarios, rodizio, kanban, horarios, feriados, recesso: montarRecesso, motivos, mensagens, whatsapp, professores, evo, privacidade, bonus, empresa }[aba] || usuarios;
  await fn(alvo, ctx);
}

// ── Bônus (plano B, 02/12/2026; só o administrador geral): quem liga o Bônus da academia é o gestor, depois de salvar as regras
// (o banco confere: conta_ligar_bonus). As regras são montadas aqui mesmo, ligado ou não (bonus_config_ler/_salvar não dependem
// de o Bônus estar ligado); depois da 1ª publicação elas também aparecem no Bônus → Configurações (o mesmo editor).
async function bonus(el, ctx) {
  const c = await dados.minhaConta();
  const ligado = !!c?.bonus_ativo;
  el.innerHTML = `<h2>Bônus</h2>
    <p class="dica">O Bônus calcula sozinho, com as vendas da EVO, quanto cada pessoa da equipe ganha na semana e no mês. Quem liga é você, depois de salvar as regras.</p>
    <div id="cfg-bonus-ligar" style="margin:14px 0"></div>
    ${ligado ? '<p class="dica">As mesmas regras também aparecem no Bônus → Configurações.</p>' : ''}
    <div id="cfg-bonus-regras"></div>`;
  blocoLigarBonus(el.querySelector('#cfg-bonus-ligar'), { ligado, temRegras: !!c?.tem_regras_bonus, aoMudar: () => bonus(el, ctx) });
  // (revisão final, 02/12/2026) o editor fica aqui também com o Bônus ligado: antes da 1ª publicação o Bônus → Configurações
  // não abre, e o gestor que ligou sem regra para o mês (ou com unidade fora das equipes) precisa de onde corrigir
  const [versoes, planosEvo] = await Promise.all([dados.bonusConfigLer(true).catch(() => []), dados.bonusPlanosEvo().catch(() => [])]);
  montarEditorBonus(el.querySelector('#cfg-bonus-regras'), {
    versoes, unidades: ctx.unidades || [], hoje: ctx.hoje(), podeSalvar: true, planosEvo,
    salvar: (mes, regras) => dados.bonusConfigSalvar(mes, regras),
    aoSalvar: async () => { toast(ligado ? 'Regras do Bônus salvas.' : 'Regras do Bônus salvas. Agora você pode ligar o Bônus.'); await bonus(el, ctx); },
  });
}

// ── Empresa e plano (590, 27/12/2026; só o administrador geral): o plano do WasFit Hub (a tela Plano e pagamento tem o
// resto) e os dados da empresa (CNPJ de quem paga), o mesmo formulário do passo Academia da trilha.
async function empresa(el) {
  el.innerHTML = `<div id="cf-plano"></div><div id="cf-empresa"></div>`;
  dados.planoEstado().then((e) => {   // 591: a linha do plano (o resto fica em Plano e pagamento)
    el.querySelector('#cf-plano').innerHTML = `<h3 style="margin:0 0 6px">Plano do WasFit Hub</h3>
      <p><b>${esc(linhaPlano(e))}</b> · <a href="#/plano">Ver plano e faturas</a></p>`;
  }).catch(() => {});
  await montarEmpresa(el.querySelector('#cf-empresa'), { botao: true });
}

// ── Conta e licença (só o administrador da WasFit): academia, plano e vencimento da licença (aparece no topo para o gestor) ──
async function conta(el) {
  const c = await dados.minhaConta();
  el.innerHTML = `<h2>Conta da academia</h2>
    <p class="dica">A plataforma é da WasFit; cada academia é uma conta. O vencimento da licença aparece no topo para os gestores
      (laranja faltando 15 dias, vermelho faltando 3 ou vencida). Depois virá sozinho da cobrança.</p>
    <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-end;margin:14px 0">
      <label class="campo">Academia<input class="ctrl" value="${esc(c?.nome || '')}" disabled></label>
      <label class="campo">Plano<input class="ctrl" id="c-plano" value="${esc(c?.plano || '')}" placeholder="ex.: Gestão 3 unidades"></label>
      <label class="campo">Licença vence em<input class="ctrl" id="c-vence" type="date" value="${esc(c?.licenca_vence || '')}"></label>
      <button class="btn" id="c-salvar">Salvar</button>
    </div>
    <p class="dica">Deixe a data em branco para não mostrar aviso de vencimento.</p>`;
  el.querySelector('#c-salvar').addEventListener('click', async () => {
    try { await dados.contaSalvarLicenca(el.querySelector('#c-vence').value, el.querySelector('#c-plano').value); toast('Conta salva. O aviso no topo atualiza ao recarregar a página.'); } catch (e) { erro(e); }
  });
}

// ── Horário de trabalho da equipe (11/12/2026, migração 410) ──
// Conta o tempo de resposta de cada pessoa só dentro do horário dela (Kanban → fila "Em espera"). Estrutura geral: cada academia
// tem um horário padrão (de fábrica seg–sex 8h–17h) que vale para quem ainda não tem o seu — o gestor confere e troca.
async function horarios(el, ctx) {
  el.innerHTML = carregando('Carregando os horários…', 'medio');
  // 418: o horário também é a jornada do ponto — avisa (não bloqueia) o que passa do limite da semana, dia de mais de 10 h, 6+ dias, < 11 h de descanso
  const [r, cfgPonto] = await Promise.all([dados.equipeHorarios(), dados.pontoConfig().catch(() => null)]);
  const limite = cfgPonto?.jornada?.limite_semana_min || 2520;
  const naoCabe = (h) => avisosDoHorario(h, limite);
  const seloJornada = (h) => (naoCabe(h).length ? ` <span class="selo vermelho" title="${esc(naoCabe(h).join('; '))}">não cabe na jornada</span>` : '');
  // 426: o horário da academia é o de funcionamento (o Kanban usa), não o turno de alguém: o aviso da jornada vale só para o horário de cada pessoa
  const pode = async (h) => !naoCabe(h).length || confirmar('Este horário não cabe na jornada',
    `Ele ${naoCabe(h).join('; ')}. Quem bate ponto com ele aparece no "Para resolver" até o horário ser ajustado. Salvar mesmo assim?`, 'Salvar mesmo assim');
  const unidade = (id) => (id && ctx?.nomeUnidade ? ctx.nomeUnidade(id) : '—');
  const noPadrao = r.pessoas.filter((p) => p.horario?.padrao).length;
  el.innerHTML = `<h2>Horário de trabalho da equipe</h2>
    <p class="dica">Com o horário de cada pessoa, o Kanban mostra quanto tempo ela levou para assumir um contato da fila "Em espera" contando só o tempo em que estava trabalhando
      (ex.: o cliente chegou às 20h e quem entra às 7h assumiu às 7h20 = 20 min no horário dela). Cada dia conta no máximo o turno menos o intervalo; feriados não contam.</p>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Horário de funcionamento da academia</h3>
      ${r.pode_mudar_padrao
    ? `<p class="dica">O horário em que a academia abre. O Kanban usa para contar o tempo de resposta de quem ainda não tem horário próprio.
        Não é o turno de ninguém: o ponto usa só o horário de cada pessoa (abaixo).${r.padrao_salvo ? '' : ' <b>Este é o horário de fábrica: troque pelo da sua academia.</b>'}</p>
      <div id="h-padrao">${formHorario(r.padrao)}</div>
      <div class="linha-acoes" style="margin-top:10px"><button class="btn" id="h-salvar-padrao">Salvar o horário de funcionamento</button></div>`
    : `<p><b>${esc(textoHorario(r.padrao))}</b></p><p class="dica">O Kanban usa para quem ainda não tem horário próprio; o ponto usa só o horário de cada pessoa. Quem troca é o administrador geral (vale para todas as unidades).</p>`}
    </div>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Horário de cada pessoa</h3>
      ${noPadrao ? `<p class="dica">${noPadrao === 1 ? '1 pessoa ainda não tem' : `${noPadrao} pessoas ainda não têm`} horário próprio. Sem ele, o ponto não conta atraso, falta nem banco de horas
        (o Kanban usa o horário da academia). Toque em "Mudar" e salve o turno de cada uma (ou em Usuários → Editar, no cadastro da pessoa).</p>` : ''}
      ${r.pessoas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pessoa</th><th>Unidade</th><th>Horário</th><th></th></tr></thead><tbody>
      ${r.pessoas.map((p) => `<tr><td class="nome">${esc(p.nome)}</td><td>${esc(unidade(p.unidade))}</td>
        <td>${p.horario?.padrao ? '<span class="selo laranja" title="O Kanban usa o horário da academia; o ponto espera o horário dela">sem horário próprio</span>'
          : `${esc(textoHorario(p.horario))}${seloJornada(p.horario)}`}</td>
        <td class="acoes"><button class="btn sec peq" data-mudar="${p.id}">Mudar</button>${p.horario?.padrao ? '' : ` <button class="btn sec peq" data-padrao="${p.id}">Tirar o horário</button>`}</td></tr>`).join('')}
      </tbody></table></div>` : vazio('Ninguém da equipe ainda.')}
    </div>`;
  el.querySelector('#h-salvar-padrao')?.addEventListener('click', async () => {
    const campos = Object.fromEntries([...el.querySelectorAll('#h-padrao [id]')].map((c) => [c.id, c.type === 'checkbox' ? c.checked : c.value]));
    const h = lerHorario(camposHorario(campos));
    if (!h.ok) return toast(h.erro, 'erro');
    try { await dados.horarioPadraoSalvar(h.horario); toast('Horário de funcionamento salvo.'); horarios(el, ctx); } catch (e) { erro(e); }
  });
  el.querySelectorAll('[data-mudar]').forEach((b) => b.addEventListener('click', async () => {
    const p = r.pessoas.find((x) => x.id === b.dataset.mudar);
    const res = await modal(`Horário de ${p.nome}`, formHorario(p.horario), { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Salvar', valor: 'salvar' }] });
    if (res?.valor !== 'salvar') return;
    const h = lerHorario(camposHorario(res.campos));
    if (!h.ok) return toast(h.erro, 'erro');
    if (!(await pode(h.horario))) return;
    try { await dados.equipeHorarioSalvar(p.id, h.horario); toast('Horário salvo.'); horarios(el, ctx); } catch (e) { erro(e); }
  }));
  el.querySelectorAll('[data-padrao]').forEach((b) => b.addEventListener('click', async () => {
    const p = r.pessoas.find((x) => x.id === b.dataset.padrao);
    if (!(await confirmar(`Tirar o horário de ${p?.nome || 'esta pessoa'}?`,
      'Sem horário próprio, o ponto não conta atraso, falta nem banco de horas dela até você cadastrar de novo. O Kanban passa a usar o horário da academia.', 'Tirar o horário'))) return;
    try { await dados.equipeHorarioSalvar(b.dataset.padrao, null); toast('Horário tirado: o Kanban usa o da academia e o ponto espera um horário novo.'); horarios(el, ctx); } catch (e) { erro(e); }
  }));
  // 11/12/2026: o ponto (celular da recepção, códigos, tolerância) fica logo abaixo dos horários — telas/ponto-config.js
  const ponto = document.createElement('div');
  el.append(ponto);
  import('./ponto-config.js?v=20261228110057').then((m) => m.montar(ponto, ctx)).catch(erro);
}

// ── Kanban: quanto tempo sem ação é Normal, Atrasado e Crítico (padrão e, se quiser, por coluna) ──
async function kanban(el, ctx) {
  const [r, cfg] = await Promise.all([dados.kanbanWasfit(), ctx?.ehSuper ? dados.config() : null]);
  const canais = Array.isArray(cfg?.oportunidade_canais_excluidos) ? cfg.oportunidade_canais_excluidos : [];
  const padrao = r.regras.find((x) => x.coluna === '*');
  const porColuna = Object.fromEntries(r.regras.filter((x) => x.coluna !== '*').map((x) => [x.coluna, x]));
  const dp = diasDe(padrao);
  // etapas do kanban (o nome da etiqueta sem a consultora): uma regra vale para todas as meninas
  const etapas = (r.etapas || []).filter((e) => e.chave !== 'emespera');
  const linha = (e, x) => {
    const d = x ? diasDe(x) : null;
    return `<tr data-coluna="${esc(e.chave)}"><td><input type="checkbox" data-sel></td><td class="nome">${esc(e.nome)}</td>
      <td><input class="ctrl" style="width:70px" type="number" min="0" data-n value="${d ? d.normalAte : ''}" placeholder="${dp.normalAte}"></td>
      <td><input class="ctrl" style="width:70px" type="number" min="1" data-a value="${d ? d.atrasadoAte : ''}" placeholder="${dp.atrasadoAte}"></td>
      <td><input type="checkbox" data-m ${(x ?? padrao).monitorar ? 'checked' : ''}></td></tr>`;
  };
  el.innerHTML = `${cfg ? `<h2>O que não conta como oportunidade</h2>
    <p class="dica">Cadastros em que o "Como conheceu" da EVO tem uma destas palavras saem da conta de oportunidades e conversão (unidades, consultoras e IA).
      Separe por vírgula; não importa maiúscula nem acento — "gympass" pega GYMPASS, GymPass etc.</p>
    <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin:10px 0 22px">
      <label class="campo" style="flex:1;min-width:280px">Palavras do "Como conheceu"<input class="ctrl" id="k-canais" value="${esc(canais.join(', '))}"></label>
      <button class="btn peq sec" id="k-canais-salvar">Salvar palavras</button>
    </div>` : ''}
  <h2>Monitoramento do kanban da WasFit</h2>
    <p class="dica">Conta o tempo sem nenhuma ação no contato (mudança de etiqueta na WasFit). Vale para o gestor e para a tela de cada consultora.</p>
    <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin:12px 0">
      <label class="campo">⏳ Etiqueta de espera (a IA marca quando precisa de uma pessoa)<input class="ctrl" id="k-espera" value="${esc(r.espera?.tag || 'Em espera')}"></label>
      <button class="btn peq sec" id="k-espera-salvar">Salvar etiqueta</button>
    </div>
    <p class="dica">Quem está nessa etiqueta fica na fila de espera, medida em minutos até alguém assumir, e não entra no Normal / Atrasado / Crítico abaixo.</p>
    <div style="display:flex;gap:16px;flex-wrap:wrap;max-width:560px;margin:12px 0">
      <label class="campo">🟢 Normal até (dias sem ação)<input class="ctrl" id="k-normal" type="number" min="0" value="${dp.normalAte}"></label>
      <label class="campo">🟠 Atrasado até (dias)<input class="ctrl" id="k-atrasado" type="number" min="1" value="${dp.atrasadoAte}"></label>
    </div>
    <p id="k-resumo" style="font-weight:700">${esc(regraTexto(padrao))}</p>
    <p class="dica">Sugestão de partida: Normal até ${REGRA_PADRAO.normalAte} dias, Atrasado até ${REGRA_PADRAO.atrasadoAte} — a partir de ${REGRA_PADRAO.atrasadoAte + 1} dias vira 🔴 Crítico.</p>
    ${etapas.length ? `<h3 style="margin:18px 0 6px">Por etapa (opcional)</h3>
    <p class="dica">Cada etapa vale para todas as consultoras (ex.: "Não respondeu 1" vale para a da Adrielly, da Rayny...). Em branco = segue a regra acima.
      Marque várias e aplique os mesmos dias de uma vez. Perdido, Novo aluno e Disparo vêm sem monitorar.</p>
    <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin:10px 0;padding:10px;border:1px dashed var(--line);border-radius:10px">
      <b style="align-self:center">Nas marcadas:</b>
      <label class="campo">🟢 Normal até<input class="ctrl" style="width:80px" type="number" min="0" id="k-lote-n" placeholder="${dp.normalAte}"></label>
      <label class="campo">🟠 Atrasado até<input class="ctrl" style="width:80px" type="number" min="1" id="k-lote-a" placeholder="${dp.atrasadoAte}"></label>
      <label class="campo">Monitorar<select class="ctrl" id="k-lote-m"><option value="">não mudar</option><option value="1">sim</option><option value="0">não</option></select></label>
      <button class="btn peq sec" id="k-lote">Aplicar às marcadas</button>
      <button class="btn peq sec" id="k-lote-limpar">Voltar à regra geral</button>
    </div>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th><input type="checkbox" id="k-todas" title="Marcar todas"></th><th>Etapa</th><th>🟢 Normal até (dias)</th><th>🟠 Atrasado até (dias)</th><th>Monitorar</th></tr></thead><tbody>
      ${etapas.map((e) => linha(e, porColuna[e.chave])).join('')}
    </tbody></table></div>
    <p class="dica">Depois de aplicar, clique em Salvar.</p>` : ''}
    <div class="linha-acoes" style="margin-top:12px"><button class="btn" id="k-salvar">Salvar</button></div>`;
  const resumo = () => {
    const h = horasDe(+el.querySelector('#k-normal').value, +el.querySelector('#k-atrasado').value);
    el.querySelector('#k-resumo').textContent = h.erro || regraTexto({ ...h, monitorar: true });
  };
  el.querySelectorAll('#k-normal, #k-atrasado').forEach((i) => i.addEventListener('input', resumo));
  const marcadas = () => [...el.querySelectorAll('tr[data-coluna]')].filter((tr) => tr.querySelector('[data-sel]').checked);
  el.querySelector('#k-todas')?.addEventListener('change', (ev) => el.querySelectorAll('[data-sel]').forEach((c) => { c.checked = ev.target.checked; }));
  el.querySelector('#k-lote')?.addEventListener('click', () => {
    const trs = marcadas();
    if (!trs.length) { toast('Marque pelo menos uma etapa.'); return; }
    const n = el.querySelector('#k-lote-n').value, a = el.querySelector('#k-lote-a').value, m = el.querySelector('#k-lote-m').value;
    for (const tr of trs) {
      if (n !== '') tr.querySelector('[data-n]').value = n;
      if (a !== '') tr.querySelector('[data-a]').value = a;
      if (m !== '') tr.querySelector('[data-m]').checked = m === '1';
    }
    toast(`Aplicado em ${trs.length} etapa(s). Clique em Salvar.`);
  });
  el.querySelector('#k-lote-limpar')?.addEventListener('click', () => {
    const trs = marcadas();
    for (const tr of trs) { tr.querySelector('[data-n]').value = ''; tr.querySelector('[data-a]').value = ''; tr.querySelector('[data-m]').checked = true; }
    toast(`${trs.length} etapa(s) voltam à regra geral. Clique em Salvar.`);
  });
  el.querySelector('#k-canais-salvar')?.addEventListener('click', async () => {
    const lista = el.querySelector('#k-canais').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    try { await dados.salvarConfig('oportunidade_canais_excluidos', lista); toast('Palavras salvas — a conta de oportunidades já usa a lista nova.'); } catch (e) { erro(e); }
  });
  el.querySelector('#k-espera-salvar').addEventListener('click', async () => {
    try { await dados.kanbanSalvarTagEspera(el.querySelector('#k-espera').value); toast('Etiqueta de espera salva.'); } catch (e) { erro(e); }
  });
  el.querySelector('#k-salvar').addEventListener('click', async () => {
    const g = horasDe(+el.querySelector('#k-normal').value, +el.querySelector('#k-atrasado').value);
    if (g.erro) { erro(new Error(g.erro)); return; }
    const regras = [{ coluna: '*', ...g, monitorar: true }];
    for (const tr of el.querySelectorAll('tr[data-coluna]')) {
      const coluna = tr.dataset.coluna, n = tr.querySelector('[data-n]').value, a = tr.querySelector('[data-a]').value, m = tr.querySelector('[data-m]').checked;
      if (n === '' && a === '' && m) { regras.push({ coluna, apagar: true }); continue; }
      const dg = diasDe(g);
      const h = horasDe(n === '' ? dg.normalAte : +n, a === '' ? dg.atrasadoAte : +a);
      if (h.erro) { erro(new Error(`Etapa "${tr.querySelector('.nome').textContent}": ${h.erro}`)); return; }
      regras.push({ coluna, ...h, monitorar: m });
    }
    try { await dados.kanbanSalvarRegras(regras); toast('Regras do kanban salvas.'); kanban(el, ctx); } catch (e) { erro(e); }
  });
  // Quem é quem (usuário da WasFit → pessoa) e webhooks de cada unidade (só o admin geral), vindos da aba Kanban de Análises
  const ganchos = ctx?.ehSuper ? await dados.kanbanWebhooks().catch(() => []) : [];
  const etiquetas = await dados.kanbanEtiquetasPessoas().catch(() => null);   // (495) nome da etiqueta → consultora
  const { configWasfit, ligarConfigWasfit } = await import('./kanban.js?v=20261228110057');
  const extra = document.createElement('div');
  extra.className = 'config-wasfit';
  extra.innerHTML = configWasfit(r, ganchos, etiquetas);
  el.appendChild(extra);
  ligarConfigWasfit(extra, ganchos, () => kanban(el, ctx));
}

// ── Usuários ──
// Nomes como a EVO grava nas vendas: sugestão nos campos de nome e aviso quando o nome cadastrado não casa (30/11/2026:
// uma consultora ficou com o Bônus zerado porque faltava um dos sobrenomes no perfil)
let nomesEvo = [];
// 07/12/2026 (bônus dos professores): papel Professor. O nome dele é escolhido na lista dos professores da agenda/carteira da EVO
// (professores_da_agenda, 310), sem os já ligados a outro usuário ativo; é gravado depois do convite (o convite não leva esse campo).
// Os campos de consultora (nome no EVO, divisão, Bônus, unidades que coordena) somem para o professor: o banco recusa esses campos nele.
let profsAgenda = [];
const opcoesProfessor = (p) => {
  const livres = profsAgenda.filter((x) => !x.usuario_id || x.usuario_id === p.id || !x.usuario_ativo).map((x) => x.professor);
  if (p.professor_evo && !livres.some((x) => x.toUpperCase() === p.professor_evo.toUpperCase())) livres.unshift(p.professor_evo);
  return livres.map((x) => {
    const a = profsAgenda.find((y) => y.professor === x);
    const info = a ? ` · ${(a.unidades || []).map((u) => u.replace('positiva-', '')).join(', ')}${a.ultima_aula ? ` · última ${a.ultima_aula.slice(8, 10)}/${a.ultima_aula.slice(5, 7)}` : ''}` : '';
    return `<option value="${esc(x)}" ${String(p.professor_evo || '').toUpperCase() === x.toUpperCase() ? 'selected' : ''}>${esc(x + info)}</option>`;
  }).join('');
};
// mostra/esconde os campos conforme o papel escolhido (chamar logo depois de abrir a janela)
function ligarPapel() {
  const f = [...document.querySelectorAll('.modal-fundo')].pop();
  const sel = f?.querySelector('#papel_tarefas');
  if (!sel) return;
  const aplicar = () => {
    const prof = sel.value === 'professor';
    f.querySelectorAll('[data-so="professor"]').forEach((x) => { x.style.display = prof ? '' : 'none'; });
    f.querySelectorAll('[data-nao="professor"]').forEach((x) => { x.style.display = prof ? 'none' : ''; });
    f.querySelectorAll('[data-com-central]').forEach((x) => { x.style.display = sel.value ? '' : 'none'; });   // o ponto é de quem usa a Central
    conferirDia();
  };
  // 14/12/2026: horário de trabalho no cadastro — a marca mostra o formulário (sem marca, o aviso de que o ponto não conta nada);
  // marcado e sem nenhum dia, o botão de salvar trava (o erro depois da janela fechar perderia o que foi digitado)
  const tem = f.querySelector('#h-tem'), forma = f.querySelector('[data-horario-form]'), sem = f.querySelector('[data-horario-sem]');
  const falta = f.querySelector('[data-horario-dia]'), ok = [...f.querySelectorAll('.modal-acoes button')].pop();
  function conferirDia() {
    if (!tem || !falta || !ok) return;
    const marcas = Object.fromEntries([...f.querySelectorAll('input[type="checkbox"][id^="h-"]')].map((x) => [x.id, x.checked]));
    const trava = !!sel.value && faltaDiaNoHorario(marcas);
    ok.disabled = trava; falta.style.display = trava ? '' : 'none';
  }
  if (tem && forma && sem) tem.addEventListener('change', () => { forma.style.display = tem.checked ? '' : 'none'; sem.style.display = tem.checked ? 'none' : ''; });
  f.addEventListener('change', conferirDia);
  sel.addEventListener('change', aplicar);
  aplicar();
}
const formPerfil = (p = {}, ctx, { comEmail = false, comHorario = false } = {}) => `
  ${comEmail ? '<label class="campo">E-mail da pessoa<input id="email" type="email" placeholder="nome@exemplo.com"></label>' : ''}
  <label class="campo">Nome<input id="nome" value="${esc(p.nome || '')}"></label>
  <label class="campo">Unidade<select id="unidade">${ctx.ehSuper ? '<option value="">—</option>' : ''}${ctx.unidades.map((u) => `<option value="${u.id}" ${u.id === p.unidade ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></label>
  <label class="campo" data-nao="professor">Nome no EVO (igual ao relatório)<input id="nome_evo" list="nomes-evo" value="${esc(p.nome_evo || '')}" placeholder="NOME COMPLETO COMO ESTÁ NA EVO"></label>
  <label class="campo">WhatsApp (com DDD)<input id="whatsapp" value="${esc(p.whatsapp || '')}" placeholder="27 99999-9999"></label>
  <label class="campo">Central de Tarefas<select id="papel_tarefas"><option value="">Sem acesso</option><option value="consultora" ${p.papel_tarefas === 'consultora' ? 'selected' : ''}>Consultora</option><option value="professor" ${p.papel_tarefas === 'professor' ? 'selected' : ''}>Professor</option>${ctx.ehSuper ? `<option value="admin" ${p.papel_tarefas === 'admin' ? 'selected' : ''}>Coordenador (administrador)</option>` : ''}</select></label>
  <label class="campo" data-so="professor">Professor na agenda da EVO (como aparece nas aulas)<select id="professor_evo"><option value="">— escolha —</option>${opcoesProfessor(p)}</select>
    <span class="dica">O professor vê só o painel dele: as experimentais do mês, quem comprou no mesmo dia e o bônus.${profsAgenda.length ? '' : ' A lista vem da agenda da EVO dos últimos 90 dias; se está vazia, a agenda ainda não foi lida.'}</span></label>
  ${ctx.ehSuper && !p.super_admin ? `<fieldset class="campo unidades-coord" data-nao="professor"><legend>Unidades que coordena <span class="dica">(só vale para coordenador; sem nenhuma marcada ele não vê unidade nenhuma)</span></legend>
    ${ctx.unidades.map((u) => `<label><input type="checkbox" id="coord_${u.id}" ${(p.unidades_coord || []).includes(u.id) ? 'checked' : ''}> ${esc(u.nome.replace('Positiva ', ''))}</label>`).join('')}</fieldset>` : ''}
  <label class="campo" data-nao="professor">Entra na divisão das listas? Ordem (vazio = fora da divisão)<input id="ordem_rodizio" type="number" min="1" value="${p.ordem_rodizio ?? ''}"></label>
  <label class="campo" data-nao="professor">Controle de Bônus<select id="papel_bonus"><option value="">Sem acesso</option><option value="consultant" ${p.papel_bonus === 'consultant' ? 'selected' : ''}>Consultor</option>${ctx.ehSuper ? `<option value="coordinator" ${p.papel_bonus === 'coordinator' ? 'selected' : ''}>Coordenador</option>` : ''}</select></label>
  <label class="campo" data-nao="professor">Nome nas vendas do bônus (nome completo, igual à EVO)<input id="nome_bonus" list="nomes-evo" value="${esc(p.nome_bonus || '')}"></label>
  ${nomesEvo.length ? `<datalist id="nomes-evo">${nomesEvo.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}
  ${comHorario ? blocoHorarioCadastro(p.horario) : ''}
  <label class="campo" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="ativo" ${p.ativo !== false ? 'checked' : ''}> Ativo</label>`;

// Campos do formulário → colunas de profiles (null quando vazio). Devolve null se o WhatsApp for inválido.
function camposPerfil(c, ctx) {
  c = completarNomeBonus(c);
  const tel = c.whatsapp.trim() ? normalizarTelefone(c.whatsapp) : null;
  if (c.whatsapp.trim() && !tel) { toast('WhatsApp inválido. Use DDD + número.', 'erro'); return null; }
  if (c.papel_tarefas === 'consultora' && !c.unidade) { toast('Escolha a unidade da consultora.', 'erro'); return null; }
  if (c.papel_tarefas === 'professor') {
    if (!c.professor_evo) { toast('Escolha o professor como ele aparece na agenda da EVO.', 'erro'); return null; }
    if (!c.unidade && !ctx.ehSuper) { toast('Escolha a unidade do professor.', 'erro'); return null; }
    return { nome: c.nome.trim(), unidade: c.unidade || null, nome_evo: null, whatsapp: tel, acesso_tarefas: true, papel_tarefas: 'professor',
      ordem_rodizio: null, acesso_bonus: false, papel_bonus: null, nome_bonus: null, ativo: c.ativo,
      ...(ctx.ehSuper && ctx.unidades.some((u) => `coord_${u.id}` in c) ? { unidades_coord: [] } : {}) };
  }
  // 21/12/2026: consultora sem o nome da EVO não tinha cadastros nem vendas no Bônus (vale para toda academia)
  const falta = faltaNomeNaEvo({ papel_tarefas: c.papel_tarefas, nome_evo: c.nome_evo, papel_bonus: c.papel_bonus, nome_bonus: c.nome_bonus });
  if (falta) { toast(falta, 'erro'); return null; }
  return {
    nome: c.nome.trim(), unidade: c.unidade || null, nome_evo: c.nome_evo.trim().toUpperCase() || null, whatsapp: tel,
    acesso_tarefas: !!c.papel_tarefas, papel_tarefas: c.papel_tarefas || null,
    ordem_rodizio: c.ordem_rodizio ? +c.ordem_rodizio : null,
    acesso_bonus: !!c.papel_bonus, papel_bonus: c.papel_bonus || null, nome_bonus: c.nome_bonus.trim().toUpperCase() || null,
    ativo: c.ativo,
    // as caixas de unidade só aparecem para o administrador geral
    // (quem deixa de ser coordenador perde as unidades, senão o coordenador da unidade não consegue mais editá-la)
    ...(ctx.ehSuper && ctx.unidades.some((u) => `coord_${u.id}` in c)
      ? { unidades_coord: c.papel_tarefas === 'admin' ? ctx.unidades.filter((u) => c[`coord_${u.id}`]).map((u) => u.id) : [] } : {}),
  };
}

// o coordenador de unidade não edita coordenadores (nem a si mesmo): o banco recusaria sem avisar
const podeEditar = (p, ctx) => ctx.ehSuper || (p.papel_tarefas !== 'admin' && p.papel_bonus !== 'coordinator' && !p.super_admin);
const rotuloCentral = (p, ctx) => {
  if (!p.acesso_tarefas) return '—';
  if (p.papel_tarefas === 'professor') return `Professor<span class="sub">${esc(p.professor_evo || 'sem o nome da agenda')}</span>`;
  if (p.papel_tarefas !== 'admin') return `Consultora${p.unidade ? `<span class="sub">${esc(ctx.nomeUnidade(p.unidade).replace('Positiva ', ''))}</span>` : ''}`;
  if (p.super_admin) return 'Admin geral';
  const us = (p.unidades_coord || []).map((u) => ctx.nomeUnidade(u).replace('Positiva ', '')).join(', ');
  return `Coordenador<span class="sub">${us ? esc(us) : 'sem unidade'}</span>`;
};

// 14/12/2026 (Kaique: "talvez dentro do próprio cadastro da pessoa colocar a escala"): o horário de trabalho (o mesmo do "Mudar" de
// Horários e ponto) fica no Convidar/Editar. Os avisos vêm ANTES de gravar qualquer coisa (desistir não salva nada pela metade):
// horário que não cabe na jornada (418) e tirar o horário de quem tinha. Quem não tem acesso à Central fica fora (o ponto é de quem usa).
async function confirmarHorario(plano, nome, limite) {
  if (plano.acao === 'erro') { toast(plano.erro, 'erro'); return false; }
  if (plano.acao === 'salvar') {
    const av = avisosDoHorario(plano.horario, limite);
    return !av.length || confirmar('Este horário não cabe na jornada',
      `Ele ${av.join('; ')}. Quem bate ponto com ele aparece no "Para resolver" até o horário ser ajustado. Salvar mesmo assim?`, 'Salvar mesmo assim');
  }
  if (plano.acao === 'tirar') {
    return confirmar(`Tirar o horário de ${nome || 'esta pessoa'}?`,
      'Sem horário próprio, o ponto não conta atraso, falta nem banco de horas dela até você cadastrar de novo. O Kanban passa a usar o horário da academia.', 'Tirar o horário');
  }
  return true;
}
async function gravarHorario(id, plano) {
  if (plano.acao !== 'salvar' && plano.acao !== 'tirar') return '';
  try { await dados.equipeHorarioSalvar(id, plano.acao === 'salvar' ? plano.horario : null); return plano.acao === 'salvar' ? ' Horário salvo.' : ' Horário tirado.'; }
  catch (e) { toast(`A pessoa foi salva, mas o horário não (${e.message || e}). Abra Editar e salve o horário de novo.`, 'erro'); return null; }
}

async function usuarios(el, ctx) {
  const [perfis, nomes, profs, hor, cfgPonto, celulares] = await Promise.all([dados.perfis(), dados.nomesVendasEvo().catch(() => []), dados.professoresDaAgenda().catch(() => []),
    dados.equipeHorarios().catch(() => null), dados.pontoConfig().catch(() => null), dados.widgetAparelhos().catch(() => null)]);
  // 24/12/2026 (app WasFit Gestão): celulares com o app. Falhou a leitura? só some a linha (a aba continua)
  const celDe = (p) => celularesDaPessoa(Array.isArray(celulares) ? celulares : [], p.id);
  nomesEvo = nomes || [];
  profsAgenda = profs || [];
  // horário de cada pessoa (sem a lista, o bloco do horário não aparece: não dá para mostrar "sem horário" a quem tem)
  const horarioDe = hor ? Object.fromEntries((hor.pessoas || []).map((x) => [x.id, x.horario])) : null;
  const limite = cfgPonto?.jornada?.limite_semana_min || 2520;
  const semHorario = (p) => horarioDe && p.ativo && p.acesso_tarefas && (p.id in horarioDe) && (!horarioDe[p.id] || horarioDe[p.id].padrao);
  el.innerHTML = `<div class="linha-acoes" style="margin-bottom:14px"><button class="btn verde" data-acao="convidar">+ Convidar pessoa</button>
    <span class="dica">A pessoa recebe um e-mail com o link para criar a própria senha.</span></div>
    ${perfis.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pessoa</th><th>Central</th><th>Bônus</th><th>Divisão</th><th>WhatsApp</th><th></th></tr></thead><tbody>
    ${perfis.map((p) => `<tr data-id="${p.id}"><td class="nome">${esc(p.nome || '(sem nome)')}${p.ativo ? '' : ' <span class="selo vermelho">inativo</span>'}<span class="sub">${esc(p.email || '')}${p.nome_evo ? ` · EVO: ${esc(p.nome_evo)}` : ''}${p.nome_bonus ? ` · Bônus: ${esc(p.nome_bonus)}` : ''}</span>${celDe(p).texto ? `<span class="sub"><button class="num-lista" data-acao="celulares" title="Ver e desligar os celulares">📱 ${esc(celDe(p).texto)}</button></span>` : ''}${nomeForaDaEvo(p, nomesEvo) ? `<span class="sub" style="color:var(--texto-perigo);font-weight:700">⚠️ Este nome não aparece em nenhuma venda da EVO. Se ela já vendeu, confira o nome completo (clique em Editar e escolha na lista).</span>` : ''}</td>
      <td>${rotuloCentral(p, ctx)}${semHorario(p) ? ' <span class="selo laranja" title="Sem horário de trabalho: o ponto não conta atraso, falta nem banco de horas. Abra Editar.">sem horário</span>' : ''}</td>
      <td>${p.acesso_bonus ? (p.papel_bonus === 'coordinator' ? 'Coordenador' : 'Consultor') : '—'}</td>
      <td>${p.ordem_rodizio ?? '—'}</td><td>${p.whatsapp ? esc(p.whatsapp) : '—'}</td>
      <td class="acoes"><button class="btn sec peq" data-acao="link" title="Envia um e-mail para a pessoa criar ou trocar a senha">Enviar link de acesso</button> ${podeEditar(p, ctx) ? '<button class="btn sec peq" data-acao="editar">Editar</button>' : ''}</td></tr>`).join('')}</tbody></table></div>` : vazio('Nenhum usuário ainda.')}
    <p class="dica" style="margin-top:12px">O link vence rápido e cada novo envio cancela os anteriores. Se a pessoa não recebeu ou o link venceu, use "Enviar link de acesso" e peça para ela abrir o e-mail MAIS RECENTE (olhe também o spam/lixo eletrônico).</p>`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    if (b.dataset.acao === 'convidar') {
      const aberta = modal('Convidar pessoa', formPerfil({}, ctx, { comEmail: true, comHorario: !!horarioDe }),
        { ler: true, validar: (c) => camposPerfil(c, ctx) !== null, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Enviar convite', valor: 'ok' }] });
      ligarPapel();
      const r = await aberta;
      if (r?.valor !== 'ok') return;
      const perfil = camposPerfil(r.campos, ctx);
      if (!perfil) return;
      const planoH = horarioDe && perfil.acesso_tarefas ? horarioDoCadastro(r.campos, null) : { acao: 'nada' };
      if (!(await confirmarHorario(planoH, perfil.nome, limite))) return;
      try {
        const feito = await dados.convidar(r.campos.email, perfil);
        if (perfil.papel_tarefas === 'professor') {   // o nome da agenda vai depois do convite (o convite não leva esse campo)
          try { await dados.atualizarPerfilConferido(feito.id, { professor_evo: r.campos.professor_evo }); }
          catch (e2) { toast(`Convite enviado, mas o professor da agenda não foi ligado (${e2.message || e2}). Clique em Editar e escolha de novo.`, 'erro'); usuarios(el, ctx); return; }
        }
        const h = await gravarHorario(feito.id, planoH);
        if (h !== null) toast(`Convite enviado para ${r.campos.email.trim()}.${h}`);
        usuarios(el, ctx);
      } catch (err) { erro(err); }
      return;
    }
    const p = perfis.find((x) => x.id === b.closest('tr').dataset.id);
    if (b.dataset.acao === 'celulares') { await verCelulares(p, celDe(p), () => usuarios(el, ctx)); return; }
    if (b.dataset.acao === 'link') {
      b.disabled = true;
      try { await dados.enviarLinkAcesso(p.email); toast(`Link de acesso enviado para ${p.email}.`); }
      catch (err) { erro(err); }
      b.disabled = false;
      return;
    }
    const aberta = modal(`Editar ${p.nome || p.email}`, formPerfil({ ...p, horario: horarioDe?.[p.id] }, ctx, { comHorario: !!horarioDe }),
      { ler: true, validar: (c) => camposPerfil(c, ctx) !== null, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Salvar', valor: 'ok' }] });
    ligarPapel();
    const r = await aberta;
    if (r?.valor !== 'ok') return;
    const campos = camposPerfil(r.campos, ctx);
    if (!campos) return;
    const planoH = horarioDe && campos.acesso_tarefas ? horarioDoCadastro(r.campos, horarioDe[p.id]) : { acao: 'nada' };
    if (!(await confirmarHorario(planoH, campos.nome || p.nome, limite))) return;
    try {
      const prof = campos.papel_tarefas === 'professor' || p.papel_tarefas === 'professor';
      await (prof ? dados.atualizarPerfilConferido : dados.atualizarPerfil)(p.id, { ...campos, professor_evo: campos.papel_tarefas === 'professor' ? r.campos.professor_evo : null });
      const h = await gravarHorario(p.id, planoH);
      if (h !== null) toast(`Usuário atualizado.${h} Recarregue a página para atualizar menus e listas.`);
      usuarios(el, ctx);
    } catch (err) { erro(err); }
  };
}

// Celulares de uma pessoa (24/12/2026): a lista com "Desligar" em cada um. Desliga a própria pessoa ou o gestor geral (o banco confere).
async function verCelulares(p, cel, recarregar) {
  const aberta = modal(`Celulares de ${p.nome || p.email}`, `<p class="dica">O app WasFit Hub está ligado nestes celulares. Cada pessoa vê só as telas dela: o gestor e o coordenador, o resumo da academia; a consultora e o professor, o dia deles.</p>
    <ul style="list-style:none;padding:0;margin:12px 0 0">${cel.itens.map((i) => `<li style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line)">
      <span>${esc(i.rotulo)}</span><button class="btn perigo peq" data-desligar="${esc(i.id)}">Desligar</button></li>`).join('')}</ul>`,
    { acoes: [{ rotulo: 'Fechar', classe: 'sec', valor: null }] });
  const f = [...document.querySelectorAll('.modal-fundo')].pop();
  f.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-desligar]');
    if (!b) return;
    if (!(await confirmar('Desligar este celular?', 'O app sai deste celular. A pessoa pode entrar de novo com o e-mail e a senha da Central.', 'Desligar'))) return;
    b.disabled = true;
    try {
      const r = await dados.widgetDesligar(b.dataset.desligar);
      if (r && r.ok === false) { toast(r.mensagem || 'Não deu para desligar.', 'erro'); b.disabled = false; return; }
      toast('Celular desligado.');
      f.querySelector('.modal-acoes .btn')?.click();
      recarregar();
    } catch (err) { erro(err); b.disabled = false; }
  });
  await aberta;
}

// ── Unidades e grupos de unidades (a rota continua #/configuracoes/rodizio para links antigos) ──
// Grupo: unidades no mesmo grupo dividem TODAS as listas entre as consultoras do grupo (cada uma fica primeiro com os
// alunos da própria unidade; a sobra completa as da outra). Só o administrador geral muda.
// Grupos disponíveis: um para cada unidade cadastrada (Grupo 1 = 'A', Grupo 2 = 'B'…); unidade nova = grupo novo disponível.
// Para criar um grupo, basta escolher o mesmo número de grupo em duas ou mais unidades.
const gruposPara = (n) => [['', 'Sozinha'], ...Array.from({ length: Math.max(n, 2) }, (_, i) => [String.fromCharCode(65 + i), `Grupo ${i + 1}`])];

async function rodizio(el, ctx) {
  const todasUnidades = await dados.unidades();
  const unidades = todasUnidades.filter((u) => ctx.unidades.some((x) => x.id === u.id));
  const GRUPOS = gruposPara(todasUnidades.length);
  const nomeGrupo = (g) => GRUPOS.find(([id]) => id === (g || ''))?.[1] || g;
  el.innerHTML = `<p class="dica" style="margin-bottom:14px">Todas as listas — inclusive a inadimplência, que chega toda sexta — são divididas por igual entre as consultoras da unidade (ou do grupo). Quem entra na divisão é definido em Usuários.</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Consultoras na divisão</th><th>Divide as listas</th>${ctx.ehSuper ? '<th></th>' : ''}</tr></thead><tbody>
    ${unidades.map((u) => `<tr data-u="${u.id}"><td class="nome">${esc(u.nome)}</td>
      <td>${ctx.consultorasDa(u.id).map((c) => esc(c.nome)).join(', ') || '<span class="dica">sem consultoras</span>'}</td>
      <td>${ctx.ehSuper ? `<select class="ctrl" data-campo="grupo">${GRUPOS.map(([id, r]) => `<option value="${id}" ${id === (u.grupo || '') ? 'selected' : ''}>${r}</option>`).join('')}</select>`
        : esc(nomeGrupo(u.grupo))}</td>
      ${ctx.ehSuper ? '<td class="acoes"><button class="btn peq" data-acao="salvar">Salvar</button></td>' : ''}</tr>`).join('')}
    </tbody></table></div>
    <p class="dica" style="margin-top:10px"><b>Divide as listas:</b> unidades no mesmo grupo juntam as consultoras e dividem todas as listas por igual.
      Para criar um grupo, escolha o mesmo número de grupo nas unidades que vão juntar e salve cada uma. Cada consultora recebe primeiro os alunos da própria unidade;
      o que sobrar de uma unidade completa as da outra, numa lista separada que aparece depois. Vale para as listas que chegarem a partir de agora.</p>
    <div class="cartao" style="margin:18px 0 0"><h3 style="margin-top:0">Comparação entre as consultoras</h3>
      <p class="dica" style="margin-bottom:12px">Ligada, as consultoras veem o ranking e os destaques da equipe (Contatos da equipe, Resumo da semana e a aba Ranking do Bônus).
        Desligada, cada uma vê só os próprios números, comparados com ela mesma no período anterior; as palmas da equipe continuam.
        Desligue se a comparação estiver gerando constrangimento. Você continua vendo tudo, e o Histórico guarda quem mudou.</p>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>As consultoras veem a comparação</th></tr></thead><tbody>
      ${unidades.map((u) => `<tr><td class="nome">${esc(u.nome)}</td>
        <td><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" data-comparacao="${esc(u.id)}" ${u.comparacao_consultoras !== false ? 'checked' : ''}>
          <span>${u.comparacao_consultoras !== false ? 'Ligada' : 'Desligada'}</span></label></td></tr>`).join('')}
      </tbody></table></div></div>`;
  // (21/12/2026, 498) chave da comparação: salva na hora; o banco confere se a pessoa coordena a unidade
  el.onchange = async (e) => {
    const cb = e.target.closest('[data-comparacao]');
    if (!cb) return;
    const id = cb.dataset.comparacao, ligar = cb.checked;
    cb.disabled = true;
    try {
      await dados.salvarComparacao(id, ligar);
      for (const lista of [unidades, ctx.unidades]) { const u = lista.find((x) => x.id === id); if (u) u.comparacao_consultoras = ligar; }
      cb.nextElementSibling.textContent = ligar ? 'Ligada' : 'Desligada';
      toast(ligar ? 'Ligada: as consultoras desta unidade voltam a ver o ranking e os destaques.' : 'Desligada: as consultoras desta unidade veem só os próprios números.');
    } catch (err) { cb.checked = !ligar; erro(err); } finally { cb.disabled = false; }
  };
  el.onclick = async (e) => {
    const b = e.target.closest('[data-acao="salvar"]');
    if (!b) return;
    const tr = b.closest('tr');
    const u = unidades.find((x) => x.id === tr.dataset.u);
    const grupo = tr.querySelector('[data-campo="grupo"]').value;
    if (grupo === (u.grupo || '')) return toast('Nada mudou.');
    try {
      await dados.salvarUnidade(u.id, { grupo: grupo || null });
      toast('Salvo. Recarregue a página para atualizar as listas.');
      rodizio(el, ctx);
    } catch (err) { erro(err); }
  };
}

// ── Feriados ──
async function feriados(el) {
  const lista = await dados.feriados();
  const hoje = hojeSP();   // (14/12/2026) o dia de São Paulo: em UTC, de 21h a meia-noite de 31/12 a lista pulava de ano
  el.innerHTML = `<div class="filtros" style="margin-bottom:16px"><label class="campo">Data<input type="date" id="data"></label>
    <label class="campo">Nome<input id="nome" placeholder="Ex.: Aniversário de Serra"></label>
    <button class="btn" id="add">Adicionar</button></div>
    <p class="dica" style="margin-bottom:12px">Se a sexta da inadimplência ou do risco cair num feriado, o prazo passa para o dia útil anterior.</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Data</th><th>Feriado</th><th>Abrangência</th><th></th></tr></thead><tbody>
    ${lista.filter((f) => f.data >= hoje.slice(0, 4) + '-01-01').map((f) => `<tr><td>${dataLonga(f.data)} <span class="dica">${diaSemana(f.data)}</span></td><td>${esc(f.nome)}</td><td>${esc(f.abrangencia)}</td>
      <td class="acoes"><button class="btn perigo peq" data-data="${f.data}">Remover</button></td></tr>`).join('')}</tbody></table></div>`;
  el.querySelector('#add').onclick = async () => {
    const data = el.querySelector('#data').value; const nome = el.querySelector('#nome').value.trim();
    if (!data || !nome) return toast('Informe data e nome.', 'erro');
    try { await dados.salvarFeriado({ data, nome, abrangencia: 'outro' }); toast('Feriado adicionado.'); feriados(el); } catch (err) { erro(err); }
  };
  el.querySelector('tbody').onclick = async (e) => {
    const b = e.target.closest('[data-data]');
    if (!b) return;
    try { await dados.removerFeriado(b.dataset.data); toast('Feriado removido.'); feriados(el); } catch (err) { erro(err); }
  };
}

// ── Motivos ──
// listas que pedem motivo (só aparecem as que já existem no banco)
const LISTAS_MOTIVO = [['nao_fechou', 'Por que não fechou?'], ['renovacao_venceu', 'Renovação: venceu e não renovou'], ['cancelou', 'Cancelou: entrevista de saída']];
let listaMotivo = 'nao_fechou';

async function motivos(el, ctx) {
  const existentes = new Set(Object.keys(ctx.controles || {}));
  const listas = LISTAS_MOTIVO.filter(([id]) => id === 'nao_fechou' || existentes.has(id));
  const lista = (await dados.motivos()).filter((m) => (m.controle_id || 'nao_fechou') === listaMotivo);
  // "Por que não fechou?": cada motivo pode valer para uma etapa só (vazio = as duas)
  const comEtapa = listaMotivo === 'nao_fechou';
  const selEtapa = (v) => (comEtapa ? `<td><select class="ctrl" data-c="etapa">${[['', 'As duas'], ['sem_experimental', 'Não agendou experimental'], ['fez_experimental', 'Fez experimental']]
    .map(([k, n]) => `<option value="${k}" ${(v || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></td>` : '');
  el.innerHTML = `${listas.length > 1 ? `<div class="filtros" style="margin-bottom:12px"><label class="campo">Lista<select class="ctrl" id="lista-motivo">
      ${listas.map(([id, nome]) => `<option value="${id}" ${id === listaMotivo ? 'selected' : ''}>${esc(nome)}</option>`).join('')}</select></label></div>` : ''}
    <p class="dica" style="margin-bottom:14px">Motivo não usado mais deve ser <b>desativado</b> (não some dos meses anteriores).${comEtapa ? ' <b>Etapa</b>: em qual pergunta o motivo aparece ("Por que não agendou a experimental?" ou "Por que não fechou depois da experimental?").' : ''} "Exige texto" obriga a consultora a escrever o motivo.</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Ordem</th><th>Motivo</th>${comEtapa ? '<th>Etapa</th>' : ''}<th>Exige texto</th><th>Ativo</th><th></th></tr></thead><tbody>
    ${lista.map((m) => `<tr data-id="${m.id}"><td><input class="ctrl" type="number" data-c="ordem" value="${m.ordem}" style="width:70px"></td>
      <td><input class="ctrl" data-c="nome" value="${esc(m.nome)}" style="width:100%"></td>${selEtapa(m.etapa)}
      <td><input type="checkbox" data-c="exige_texto" ${m.exige_texto ? 'checked' : ''}></td>
      <td><input type="checkbox" data-c="ativo" ${m.ativo ? 'checked' : ''}></td>
      <td class="acoes"><button class="btn sec peq" data-acao="salvar">Salvar</button></td></tr>`).join('')}
    <tr data-id=""><td><input class="ctrl" type="number" data-c="ordem" value="${lista.length + 1}" style="width:70px"></td>
      <td><input class="ctrl" data-c="nome" placeholder="Novo motivo" style="width:100%"></td>${selEtapa('')}
      <td><input type="checkbox" data-c="exige_texto"></td><td><input type="checkbox" data-c="ativo" checked></td>
      <td class="acoes"><button class="btn peq" data-acao="salvar">Adicionar</button></td></tr></tbody></table></div>`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-acao="salvar"]');
    if (!b) return;
    const tr = b.closest('tr');
    const v = (c) => tr.querySelector(`[data-c="${c}"]`);
    const m = { controle_id: listaMotivo, nome: v('nome').value.trim(), ordem: +v('ordem').value || 0, exige_texto: v('exige_texto').checked, ativo: v('ativo').checked };
    if (!m.nome) return toast('Informe o nome do motivo.', 'erro');
    if (comEtapa) m.etapa = v('etapa').value || null;
    if (tr.dataset.id) m.id = +tr.dataset.id;
    try { await dados.salvarMotivoCadastro(m); ctx.motivos = await dados.motivos(); toast('Motivo salvo.'); motivos(el, ctx); } catch (err) { erro(err); }
  };
  el.querySelector('#lista-motivo')?.addEventListener('change', (e) => { listaMotivo = e.target.value; motivos(el, ctx); });
}

// ── Mensagens padrão do WhatsApp (para os alunos) ──
async function mensagens(el, ctx) {
  const c = ctx.controles;
  // risco (plano D, 02/12/2026): uma mensagem por contato, no cartão do risco em Configurações → EVO
  el.innerHTML = `<p class="dica" style="margin-bottom:14px">Texto que já vem escrito quando a consultora clica em "WhatsApp". Use <b>{nome}</b> para o primeiro nome do aluno. Ela ainda pode editar antes de enviar.</p>
    <label class="campo" style="margin-bottom:14px">${esc(c.inadimplencia.nome)}<textarea class="ctrl" rows="4" data-id="inadimplencia">${esc(c.inadimplencia.config?.mensagem_whatsapp || '')}</textarea></label>
    <button class="btn" id="salvar">Salvar mensagem</button>
    <p class="dica" style="margin-top:16px">As mensagens do <b>Risco de abandono</b> ficam em <a href="#/configuracoes/evo">Configurações → EVO → Risco de abandono</a>,
      uma para cada contato (${esc(textoCadencia(c.risco?.config?.cadencia).toLowerCase())}).</p>`;
  el.querySelector('#salvar').onclick = async () => {
    try {
      for (const t of el.querySelectorAll('textarea[data-id]')) {
        const config = { ...(c[t.dataset.id].config || {}), mensagem_whatsapp: t.value.trim() };
        await dados.atualizarControle(t.dataset.id, { config });
        c[t.dataset.id].config = config;
      }
      toast('Mensagem salva.');
    } catch (err) { erro(err); }
  };
}

// ── WhatsApp (avisos da equipe pelo Wasfit) ──
async function whatsapp(el) {
  const [cfg, envios] = await Promise.all([dados.config(), dados.enviosWhatsapp()]);
  const teste = cfg.whatsapp_modo_teste !== false;   // 460: cada academia tem o seu; academia nova começa em teste
  el.innerHTML = `<div id="wa-envio">${carregando()}</div>
    <div class="faixa ${teste ? '' : 'urgente'}" style="margin-bottom:16px"><div><b>${teste ? 'Modo teste ligado' : 'Envio real ligado'}</b>
    ${teste ? 'Todos os avisos vão só para o WhatsApp do gestor da academia.' : 'Os avisos vão para o WhatsApp de cada pessoa.'}</div></div>
    <div class="linha-acoes"><button class="btn ${teste ? 'verde' : 'sec'}" id="alternar">${teste ? 'Ligar envio real para a equipe' : 'Voltar para o modo teste'}</button>
    <button class="btn sec" id="testar">Enviar mensagem de teste para mim</button></div>
    <p class="dica" style="margin-top:10px">Resumos automáticos em dias úteis: 8h30 para cada consultora (só se houver algo a fazer) e 22h para o gestor e os coordenadores: o que fazer amanhã, cada consultora, os professores principais e o resultado do dia. Ao importar uma lista, cada consultora é avisada na hora.</p>
    <h2 style="margin:22px 0 10px;font-size:14px">Últimos envios</h2>
    ${envios.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Quando</th><th>Tipo</th><th>Para</th><th>Status</th></tr></thead><tbody>
      ${envios.map((e) => `<tr><td>${dataHora(e.criado_em)}</td><td>${esc(e.tipo)}</td><td>${esc(e.telefone)}</td>
        <td><span class="selo ${e.status === 'enviado' ? 'verde' : e.status === 'falhou' ? 'vermelho' : 'cinza'}">${esc(e.status === 'nao_enviado' ? 'não enviado' : e.status)}</span>${e.detalhe ? `<span class="sub">${esc(e.detalhe)}</span>` : ''}</td></tr>`).join('')}
      </tbody></table></div>` : vazio('Nenhum envio ainda.')}`;
  const caixaEnvio = el.querySelector('#wa-envio');
  cartaoEnvio(caixaEnvio).catch((err) => { caixaEnvio.innerHTML = ''; erro(err); });
  el.querySelector('#alternar').onclick = async () => {
    try { await dados.salvarConfig('whatsapp_modo_teste', !teste); toast('Configuração salva.'); whatsapp(el); } catch (err) { erro(err); }
  };
  el.querySelector('#testar').onclick = async (e) => {
    e.target.disabled = true;
    try { await dados.testarWhatsapp(); toast('Mensagem de teste pedida. Confira seu WhatsApp e a lista abaixo.'); setTimeout(() => whatsapp(el), 1500); }
    catch (err) { erro(err); e.target.disabled = false; }
  };
}

// ── EVO (conexão privada e rotinas automáticas) ──
const ROTINAS_EVO = [
  { id: 'inadimplencia', titulo: 'Inadimplentes', quando: 'Toda quinta-feira (no dia útil antes da sexta da inadimplência)',
    texto: 'Busca na EVO os clientes ATIVOS com dívida em aberto há MAIS DE 3 DIAS (prazo para a pessoa se ajustar) e sobe a lista na tarefa da inadimplência da sexta. Inativos não aparecem. Se a responsável já subiu a planilha à mão, não mexe.' },
  { id: 'risco', titulo: 'Risco de abandono', quando: 'Toda quarta-feira, 5h10 (prazo na sexta)',
    texto: null },   // vem da cadência da academia (textoRiscoEvo), 02/12/2026
  { id: 'nao_fechou', titulo: 'Por que não fechou?', quando: 'De segunda a sexta, 6h da manhã',
    texto: 'Monta a lista do dia com os interessados PARADOS há 5 dias, em duas etapas: quem se cadastrou e não marcou aula experimental, e quem fez a experimental e não se matriculou (na segunda, também os que completaram 5 dias no fim de semana). Tira quem já se matriculou, quem já é aluno (mesmo nome), cadastros repetidos (mesmo celular) e quem já esteve na lista nessa etapa. Fica com quem cadastrou; cada consultora registra o motivo até o próximo dia útil.' },
  { id: 'renovacao', titulo: 'Renovação de contratos', quando: 'Toda segunda-feira',
    texto: 'Monta duas listas: "a vencer" (contratos que vencem na próxima semana — na primeira vez, também nesta) e "venceu e não renovou" (venceram na semana passada). Tira quem já renovou, contratos com categoria (VIP, Colaborador, Wellhub…), registrados e quem está na inadimplência, e divide entre as consultoras.' },
  { id: 'relacionamento', titulo: 'Relacionamento (primeiros 90 dias, cancelou, ex-alunos)', quando: 'Toda segunda-feira, 5h30',
    texto: 'Monta três listas da semana: alunos nas semanas 2, 5, 8 e 12 depois da matrícula (quem veio menos aparece primeiro), quem CANCELOU na semana passada (entrevista de saída com motivo; troca de plano e transferência ficam fora) e EX-ALUNOS cujo contrato terminou há uns 3 ou 6 meses e não voltaram. Tira contratos especiais, registrados e quem já está em outra lista de contato (uma conversa por vez). Prazo na sexta.' },
  { id: 'resultados', titulo: 'Resultado dos contatos', quando: 'Todo dia, de madrugada',
    texto: 'Toda madrugada confere na EVO: quem ainda está esperando contato e JÁ pagou, voltou a treinar ou se matriculou sai da lista sozinho (ninguém manda mensagem à toa). E para quem já recebeu contato, registra se deu certo — aparece em Indicadores, no desempenho e no retorno do mês. Não manda mensagem para ninguém.' },
  { id: 'lembrete_experimental', titulo: 'Lembrete da aula experimental (WhatsApp da academia)', quando: 'De 30 em 30 minutos, das 8h às 20h30',
    texto: 'Manda pelo número de WhatsApp da unidade (sem ele, pelo número geral da academia; nunca pelo número da WasFit) dois lembretes para quem marcou aula experimental: na VÉSPERA, a partir das 18h, e umas 2 HORAS ANTES da aula (aulas a partir de 9h30). Cada lembrete sai uma vez só e quem já se matriculou não recebe. Só com número de WhatsApp cadastrado (Configurações → WhatsApp). ATENÇÃO: ligada, manda mensagem de verdade para os interessados.' },
];
// risco com cadência (plano D, 02/12/2026): o texto do cartão acompanha os contatos que a academia escolheu
const textoRiscoEvo = (cadencia) => `${textoCadencia(cadencia)}: busca na EVO os clientes ativos que passaram dos dias de um contato e ainda não receberam esse contato (depois do último, o aluno sai da lista até voltar à academia). Os dias contam da última vinda, do início do contrato novo ou da volta do trancamento, o que for mais recente. Tira quem está registrado (Gympass, benefício colaborador, contrato VIP) e os contratos listados abaixo, e divide entre as consultoras da unidade.`;
const ROTULOS_RESUMO = {
  debitos_lidos: 'Débitos lidos na EVO', da_unidade: 'Da unidade', clientes_em_atraso: 'Clientes em atraso', inativos_ignorados: 'Inativos ignorados',
  sem_celular: 'Sem celular', na_lista: 'Na lista', clientes_ativos: 'Clientes ativos', cadencia: 'Contatos (dias sem vir)', dia_simulado: 'Dia simulado',
  vieram_ultimos_15_dias: 'Antes do 1º contato (vieram há pouco, contrato novo ou volta do trancamento)',
  sem_vir: 'Passaram do 1º contato sem vir', contato_ja_feito: 'Fora: contato desta etapa já feito (esperam o próximo)',
  ja_receberam_todos: 'Fora: já receberam todos os contatos (saem até voltar)', evo_sem_data: 'Na lista sem data da última vinda na EVO',
  sem_inicio_contrato: 'Sem início de contrato na EVO', vindas_guardadas: 'Últimas vindas guardadas', excluidos_por_registro: 'Fora: registrados (Gympass/benefício/VIP/não quer contato)', excluidos_em_cobranca: 'Fora: já na lista de inadimplência', excluidos_por_categoria: 'Fora: contrato com categoria na EVO', excluidos_por_contrato: 'Fora: contrato excluído',
  excluidos_gympass_totalpass: 'Fora: Gympass/Totalpass na ficha', suspensos: 'Fora: contrato suspenso/trancado', cadastro_recente: 'Fora: cadastro recente', sem_ultimo_acesso: 'Sem último acesso na EVO',
  prospects_lidos: 'Oportunidades lidas', ja_viraram_cliente: 'Já viraram cliente', ja_aluno_mesmo_nome: 'Fora: já é aluno ativo (mesmo nome)',
  oportunidades_repetidas: 'Fora: oportunidade repetida (mesmo celular)', aluno_mesmo_celular: 'Marcados: celular de aluno ativo', sem_nome: 'Sem nome', mes: 'Mês',
  aguardando_resultado: 'Contatos aguardando resultado', pagou: 'Pagaram', nao_pagou: 'Não pagaram em 5 dias', voltou: 'Voltaram a treinar',
  nao_voltou: 'Não voltaram em 10 dias', matriculou: 'Matricularam', nao_matriculou: 'Não matricularam em 7 dias', valor_recuperado: 'R$ recuperado',
  a_gravar: 'Resultados novos', gravados: 'Gravados', renovou: 'Renovaram', nao_renovou: 'Não renovaram em 7 dias',
  contratos_na_janela: 'Contratos vencendo nas duas semanas', ja_renovaram: 'Fora: já renovaram', especiais: 'Fora: contratos especiais',
  registrados: 'Fora: registrados', em_cobranca: 'Fora: na inadimplência', fora_da_janela: 'Vencem nesta semana (já tiveram contato)',
  a_vencer: 'Lista "a vencer"', venceu_sem_renovar: 'Lista "venceu e não renovou"', excluidos_em_cobranca: 'Fora: já na lista de inadimplência', tirados_da_lista: 'Saíram das listas (já resolveram sozinhos)',
  sessoes_lidas: 'Aulas com experimental abertas', experimentais_confirmar: 'Experimentais para confirmar (EVO)', experimentais_pos: 'Experimentais do último dia útil (EVO)',
  ja_matricularam: 'Fora: já se matricularam', interessados_lidos: 'Interessados cadastrados', interessados_ja_cliente: 'Fora: já viraram cliente',
  interessados_ja_aluno: 'Fora: já é aluno (mesmo nome)', interessados_repetidos: 'Fora: cadastro repetido (mesmo celular)', interessados_na_experimental: 'Fora: já estão na lista da experimental',
  confirmar: 'Lista "confirmar"', pos_aula: 'Lista "pós-aula"', interessados_novos: 'Lista "interessados novos"', janela_confirmar: 'Aulas de', janela_pos: 'Pós-aula das aulas de',
  matriculas_lidas: 'Matrículas lidas (semanas 2, 5, 8 e 12)', cancelamentos_lidos: 'Cancelamentos lidos', contratos_terminados_lidos: 'Contratos terminados há 3/6 meses',
  fora_especiais: 'Fora: contratos especiais', fora_registrados: 'Fora: registrados', fora_em_outra_lista: 'Fora: já em outra lista de contato',
  cancelou_mas_tem_contrato: 'Fora: cancelou mas tem outro contrato (troca de plano)', transferencias_trocas: 'Fora: transferência/troca de contrato',
  ex_aluno_ja_voltou: 'Fora: ex-aluno que já voltou', primeiros_90_dias: 'Lista "primeiros 90 dias"', cancelaram: 'Lista "cancelou"', ex_alunos: 'Lista "ex-alunos"',
  pagou_sem_contato: 'Pagaram antes do contato', voltou_sem_contato: 'Voltaram antes do contato', matriculou_sem_contato: 'Matricularam antes do contato',
};
const SELO_EXEC = { ok: 'verde', ignorado: 'cinza', erro: 'vermelho' };

function blocoResultado(nomeUnidade, r) {
  const resumo = r.resumo || {};
  const valor = (k, v) => (k === 'dia_simulado' ? dataLonga(String(v)) : String(v));
  const linhas = Object.entries(ROTULOS_RESUMO).filter(([k]) => k in resumo).map(([k, rot]) => `<tr><td>${esc(rot)}</td><td style="text-align:right"><b>${esc(valor(k, resumo[k]))}</b></td></tr>`).join('');
  const lista = (rot, obj) => obj && Object.keys(obj).length
    ? `<p class="dica" style="margin-top:6px">${rot}: ${Object.entries(obj).map(([c, n]) => `${esc(c)} (${n})`).join(', ')}</p>` : '';
  const contratos = lista('Categorias excluídas', resumo.categorias_excluidas) + lista('Contratos excluídos pelas palavras', resumo.contratos_excluidos)
    + lista('Na lista por contato', resumo.por_contato) + lista('De onde veio a data dos dias sem vir', resumo.fontes_data)
    + (resumo.aviso_vindas ? `<p class="dica" style="margin-top:6px"><b>Atenção:</b> ${esc(resumo.aviso_vindas)}</p>` : '');
  const divisao = Array.isArray(resumo.divisao) ? `<p class="dica" style="margin-top:6px">Divisão entre as consultoras: ${resumo.divisao.join(' / ')}</p>` : '';
  const c = resumo.comparacao;
  const motivos = c ? Object.entries(c.motivos_so_na_manual || {}) : [];
  const comparacao = c ? `<div class="faixa" style="margin-top:10px;display:block">
      <b>Comparação com a lista subida à mão${c.lista_manual ? ` (${esc(dataLonga(String(c.lista_manual).slice(0, 10)))})` : ''}</b>
      <p style="margin:4px 0">Na manual: <b>${c.na_manual}</b> · na automática: <b>${c.na_automatica}</b> · nas duas: <b>${c.em_comum}</b> · só na manual: <b>${c.so_na_manual}</b> · só na automática: <b>${c.so_na_automatica}</b></p>
      ${motivos.length ? `<p style="margin:4px 0">Por que ${c.so_na_manual} da manual ficaram de fora: ${motivos.map(([m, n]) => `${esc(m)} (${n})`).join('; ')}</p>` : ''}
      ${r.exemplos?.so_na_manual?.length ? `<p class="dica" style="margin:4px 0">Só na manual (ex.): ${r.exemplos.so_na_manual.map(esc).join(', ')}</p>` : ''}
      ${r.exemplos?.so_na_automatica?.length ? `<p class="dica" style="margin:4px 0">Só na automática (ex.): ${r.exemplos.so_na_automatica.map(esc).join(', ')}</p>` : ''}</div>` : '';
  return `<div style="border-top:1px solid var(--line);padding:12px 0"><b>${esc(nomeUnidade)}</b> <span class="selo ${SELO_EXEC[r.status] || 'cinza'}">${esc(r.status)}</span>
    <p style="margin:6px 0">${esc(r.mensagem || '')}</p>
    ${linhas ? `<table class="tabela" style="max-width:520px"><tbody>${linhas}</tbody></table>` : ''}${contratos}${divisao}${comparacao}
    ${r.amostra?.length ? `<p class="dica" style="margin-top:6px">Amostra (nome e inicial): ${r.amostra.map(esc).join(', ')}</p>` : ''}</div>`;
}

async function evo(el, ctx) {
  const [cfg, ligadas, execs, linhasChaves] = await Promise.all([dados.config(), dados.evoUnidades(), dados.evoExecucoes(25), dados.evoChaves()]);
  const idDe = (u) => ligadas.find((l) => l.unidade === u)?.id_branch ?? '';
  const palavras = Array.isArray(cfg.risco_contratos_excluidos) ? cfg.risco_contratos_excluidos : [];
  const palavrasRenov = Array.isArray(cfg.renovacao_contratos_excluidos) ? cfg.renovacao_contratos_excluidos : [];
  // planos especiais da academia (01/12/2026): sem a lista salva, mostra a padrão da plataforma (e avisa que ainda não está em uso)
  const planosSalvos = Array.isArray(cfg.planos_especiais) ? cfg.planos_especiais : null;
  const nomeUni = (id) => ctx.nomeUnidade(id);

  el.innerHTML = `
    <p class="dica" style="margin-bottom:14px">A chave da EVO de cada unidade fica guardada no cofre da plataforma: não aparece no site nem para a equipe, e a Central só <b>lê</b> da EVO.</p>

    <h2 style="font-size:14px;margin:6px 0 10px">1. Conexão de cada unidade</h2>
    <div id="cfg-chaves" style="margin-bottom:12px"></div>
    <div class="linha-acoes"><button class="btn" id="testar-evo">Testar conexão das unidades</button><button class="btn sec" id="achar-filiais">Buscar filiais</button></div>
    <div id="res-conexao" style="margin:12px 0"></div>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade da Central</th><th>Filial na EVO</th><th>Rotinas automáticas</th></tr></thead><tbody>
      ${ctx.unidades.map((u) => { const ativa = u.automacao_ativa !== false; return `<tr><td class="nome">${esc(u.nome)}</td><td>${idDe(u.id) !== '' ? `Filial ${esc(String(idDe(u.id)))} <span class="dica">(descoberta sozinha)</span>` : '<span class="dica">—</span>'}</td>
        <td><span class="selo ${ativa ? 'verde' : 'cinza'}">${ativa ? 'Ligadas' : 'Desligadas'}</span> ${'automacao_ativa' in u ? `<button class="btn ${ativa ? 'perigo' : 'verde'} peq" data-unidade-auto="${u.id}">${ativa ? 'Desligar nesta unidade' : 'Ligar nesta unidade'}</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="dica" style="margin-top:8px">Unidade com rotinas desligadas não recebe nenhuma lista automática da EVO (nem a conferência de resultados), mesmo com a rotina ligada abaixo.</p>
    <p class="dica" style="margin-top:8px">A filial só é usada quando a chave da unidade enxerga mais de uma filial; com chave própria por unidade costuma ficar tudo certo.</p>

    <h2 style="font-size:14px;margin:26px 0 10px">2. Rotinas automáticas</h2>
    <p class="dica" style="margin-bottom:12px">Todas começam <b>desligadas</b>. Primeiro use <b>Simular</b> (só conta, não grava nada) e confira os números com a EVO; depois ligue.</p>
    ${ROTINAS_EVO.map((r) => `<div class="cartao" style="margin-bottom:14px;box-shadow:none;border:1px solid var(--line)" data-rotina="${r.id}">
      <h2 style="margin-bottom:6px">${esc(r.titulo)} <span class="selo ${cfg[`evo_auto_${r.id}`] === true ? 'verde' : 'cinza'}">${cfg[`evo_auto_${r.id}`] === true ? 'Ligada' : 'Desligada'}</span></h2>
      <p class="dica"><b>${esc(r.quando)}.</b> ${r.id === 'risco' ? `<span data-texto-risco>${esc(textoRiscoEvo(ctx.controles.risco?.config?.cadencia))}</span>` : esc(r.texto)}</p>
      ${r.id === 'risco' ? '<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Contatos e mensagens do WhatsApp</summary><div id="cfg-cadencia" style="margin-top:10px"></div></details>' : ''}
      <div class="linha-acoes" style="margin-top:10px">
        <button class="btn sec peq" data-acao="simular">Simular agora</button>
        <button class="btn peq" data-acao="rodar">Rodar agora (envia a lista)</button>
        <button class="btn ${cfg[`evo_auto_${r.id}`] === true ? 'perigo' : 'verde'} peq" data-acao="alternar">${cfg[`evo_auto_${r.id}`] === true ? 'Desligar automático' : 'Ligar automático'}</button>
      </div><div class="res-rotina"></div></div>`).join('')}

    <h2 style="font-size:14px;margin:26px 0 10px">3. Contratos especiais (ficam fora do risco, da renovação e do relacionamento)</h2>
    <label class="campo" style="max-width:640px">Palavras do nome do contrato, separadas por vírgula
      <input id="palavras" value="${esc(palavras.join(', '))}" placeholder="gympass, totalpass, vip, colaborador"></label>
    <div class="linha-acoes" style="margin-top:8px"><button class="btn sec peq" id="salvar-palavras">Salvar palavras</button></div>
    <p class="dica" style="margin-top:6px">Ficam de fora automaticamente os contratos com categoria na EVO (VIP, Colaborador, Personal, Wellhub, Totalpass, Classpass, Freepass, Locação, Gogood, GuruPass — só \"Nenhuma\" entra). Também sai quem tem contrato com uma dessas palavras, ou foi registrado pela consultora (Gympass/convênios, benefício colaborador, contrato VIP), não entra na lista. A simulação mostra quais contratos foram excluídos.</p>

    <h2 style="font-size:14px;margin:26px 0 10px">4. Contratos que ficam fora só da renovação</h2>
    <label class="campo" style="max-width:640px">Palavras do nome do contrato, separadas por vírgula
      <input id="palavras-renov" value="${esc(palavrasRenov.join(', '))}" placeholder="recorrente"></label>
    <div class="linha-acoes" style="margin-top:8px"><button class="btn sec peq" id="salvar-palavras-renov">Salvar palavras</button></div>
    <p class="dica" style="margin-top:6px">A renovação confere na EVO o <b>contrato de cada aluno</b>:
      contrato com <b>prazo de 12 meses ou mais</b> configurado na EVO <b>sempre entra</b> (acaba e precisa renovar), seja comum, débito com prazo ou Pix recorrente.
      Saem os que não têm fim ou renovam sozinhos mês a mês: <b>recorrência mensal</b> (prazo 0 — ex.: "Natação Anual Recorrente", "PM 12 meses - DCC", que são 12 cobranças que se renovam)
      e <b>renovação automática</b> (prazo 1 mês). Quem sai continua no risco de abandono e no relacionamento, e aparece no Histórico como "Saiu da renovação".
      As palavras acima tiram contratos pelo nome, além disso.</p>

    <h2 style="font-size:14px;margin:26px 0 10px">5. Planos que não contam como aluno nem como venda</h2>
    <label class="campo" style="max-width:640px">Palavras do nome do plano, separadas por vírgula
      <textarea id="planos-especiais" rows="3">${esc((planosSalvos ?? PLANOS_ESPECIAIS_PADRAO).join(', '))}</textarea></label>
    <div class="linha-acoes" style="margin-top:8px"><button class="btn sec peq" id="salvar-planos-especiais">Salvar lista</button></div>
    <p class="dica" style="margin-top:6px">Plano com qualquer uma dessas palavras no nome (sem diferença de acento ou maiúscula) não conta nas entradas e saídas
      de alunos — que a meta pela saída do Bônus usa —, nas vendas, no desempenho nem nos professores. Contrato com categoria na EVO diferente de "Nenhuma" fica de fora sempre.
      A lista começa com a padrão da plataforma: apague ou acrescente o que quiser. ${planosSalvos ? '' : '<b>Ainda não está em uso:</b> enquanto você não salvar, vale a regra anterior.'}
      Os contratos que ficam fora do Bônus têm uma lista própria, nas regras do Bônus.</p>

    <h2 style="font-size:14px;margin:26px 0 10px">6. Últimas execuções</h2>
    ${execs.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Quando</th><th>Rotina</th><th>Unidade</th><th>Origem</th><th>Resultado</th></tr></thead><tbody>
      ${execs.map((e) => `<tr><td>${dataHora(e.criado_em)}</td><td>${esc(e.tipo === 'filiais' ? 'Buscar filiais' : e.tipo === 'catalogo_pedido' ? 'Planos da EVO (pedido nos primeiros passos)' : e.tipo === 'bonus' ? 'Bônus automático (vendas do mês)' : e.tipo === 'limpeza' ? 'Limpeza trimestral (arquivos e registros técnicos)' : e.tipo === 'ia_classificar' ? 'IA: classificar o "Outro motivo"' : e.tipo === 'ia_analise_mes' ? 'IA: leitura do mês' : e.tipo === 'treinos' ? 'Treinos dos professores (EVO)' : e.tipo === 'primeira_vinda' ? 'Treinos: 1ª vinda do aluno novo (EVO)' : (ROTINAS_EVO.find((r) => r.id === e.tipo)?.titulo || e.tipo))}${e.simulacao ? ' <span class="etiqueta">simulação</span>' : ''}</td>
        <td>${e.unidade ? esc(nomeUni(e.unidade)) : '—'}</td><td>${esc(e.origem)}</td>
        <td><span class="selo ${SELO_EXEC[e.status] || 'cinza'}">${esc(e.status)}</span><span class="sub">${esc(e.erro || e.resumo?.mensagem || (e.tipo === 'ia_classificar' && e.resumo ? `${e.resumo.classificados ?? 0} classificados, ${e.resumo.motivo_novo ?? 0} com sugestão de motivo novo` : ''))}</span></td></tr>`).join('')}</tbody></table></div>`
      : vazio('Nenhuma execução ainda.')}`;

  // chave de cada unidade (plano A, 02/12/2026): salvar, testar, trocar, remover e ligar as rotinas. Depois de qualquer mudança,
  // relê as unidades (ligar/remover/primeira chave mexem em automacao_ativa, que a tabela abaixo mostra) e redesenha a aba
  cartaoChaves(el.querySelector('#cfg-chaves'), {
    unidades: ctx.unidades, chaves: juntarChaves(ctx.unidades, linhasChaves, ligadas), ativada: true,
    aoMudar: async () => {
      const frescas = await dados.unidades().catch(() => null);
      for (const u of ctx.unidades) { const f = frescas?.find((x) => x.id === u.id); if (f) u.automacao_ativa = f.automacao_ativa; }
      await evo(el, ctx);
    },
  });

  // risco (plano D, 02/12/2026): contatos e mensagens do WhatsApp de cada um; vale da próxima quarta em diante
  const cadBox = el.querySelector('#cfg-cadencia');
  if (cadBox) {
    montarEditorCadencia(cadBox, {
      cadencia: ctx.controles.risco?.config?.cadencia,
      aoSalvar: async (lista) => {
        const config = configComCadencia(ctx.controles.risco?.config, lista);
        await dados.atualizarControle('risco', { config });
        if (ctx.controles.risco) ctx.controles.risco.config = config;
        const t = el.querySelector('[data-texto-risco]');
        if (t) t.textContent = textoRiscoEvo(config.cadencia);
        toast('Contatos do risco salvos. Valem a partir da próxima quarta.');
      },
    });
  }

  const rodar = async (fn, alvo, rotulo) => {
    alvo.disabled = true;
    try { return await fn(); } catch (err) { erro(err); return null; } finally { alvo.disabled = false; }
  };

  const mostrarUnidades = (saida, unidades) => {
    saida.innerHTML = unidades.map((x) => {
      const ok = x.status === 'ok';
      const cor = ok ? 'verde' : x.status === 'sem_chave' ? 'cinza' : 'vermelho';
      const rot = ok ? (x.id_branch !== undefined ? `Filial ${x.id_branch ?? 'não definida'}` : 'Conectada') : x.status === 'sem_chave' ? 'Sem chave' : 'Recusada';
      return `<div style="padding:8px 0;border-top:1px solid var(--line)"><b>${esc(nomeUni(x.unidade))}</b> <span class="selo ${cor}">${rot}</span>${x.erro ? `<p class="dica" style="margin-top:4px">${esc(x.erro)}</p>` : ''}</div>`;
    }).join('');
  };
  el.querySelectorAll('[data-unidade-auto]').forEach((b) => b.addEventListener('click', async () => {
    const u = ctx.unidades.find((x) => x.id === b.dataset.unidadeAuto);
    const ligar = u.automacao_ativa === false;
    b.disabled = true;
    try {
      await dados.salvarUnidade(u.id, { automacao_ativa: ligar });
      u.automacao_ativa = ligar;
      toast(`${u.nome}: rotinas automáticas ${ligar ? 'ligadas' : 'desligadas'}.`);
      evo(el, ctx);
    } catch (err) { erro(err); b.disabled = false; }
  }));
  el.querySelector('#testar-evo').onclick = async (e) => {
    const saida = el.querySelector('#res-conexao');
    saida.innerHTML = '<p class="dica">Testando…</p>';
    const r = await rodar(() => dados.testarEvo(), e.target);
    if (r?.unidades) mostrarUnidades(saida, r.unidades); else saida.innerHTML = `<div class="faixa urgente"><div><b>Não foi possível testar</b>${esc(r?.erro || '')}</div></div>`;
  };
  el.querySelector('#achar-filiais').onclick = async (e) => {
    const saida = el.querySelector('#res-conexao');
    saida.innerHTML = `<p class="dica">${carregando('Buscando filiais na EVO…', 'mini')}</p>`;
    const r = await rodar(() => dados.descobrirFiliaisEvo(), e.target);
    if (r?.unidades) { mostrarUnidades(saida, r.unidades); toast('Filiais atualizadas.'); } else saida.innerHTML = '';
  };

  el.onclick = async (e) => {
    const b = e.target.closest('button[data-acao]');
    if (!b) return;
    if (b.dataset.acao === 'salvar-filial') {
      const tr = b.closest('tr');
      const v = tr.querySelector('[data-c="filial"]').value;
      try { await dados.ligarUnidadeEvo(tr.dataset.u, v ? +v : null); toast('Ligação salva.'); } catch (err) { erro(err); }
      return;
    }
    const cartao = b.closest('[data-rotina]');
    if (!cartao) return;
    const id = cartao.dataset.rotina;
    const saida = cartao.querySelector('.res-rotina');
    if (b.dataset.acao === 'alternar') {
      const ligar = cfg[`evo_auto_${id}`] !== true;
      if (ligar && !(await confirmar('Ligar automático', `A rotina de ${ROTINAS_EVO.find((r) => r.id === id).titulo} passará a rodar sozinha no horário combinado${id === 'resultados' ? '' : id === 'lembrete_experimental' ? ' e os interessados com aula experimental passarão a receber os lembretes pelo número de WhatsApp da academia' : ' e as consultoras receberão aviso no WhatsApp quando uma lista nova entrar'}. Já fez a simulação?`, 'Ligar'))) return;
      try { await dados.salvarConfig(`evo_auto_${id}`, ligar); toast(ligar ? 'Rotina ligada.' : 'Rotina desligada.'); evo(el, ctx); } catch (err) { erro(err); }
      return;
    }
    const trocar = b.dataset.acao === 'trocar';
    const real = b.dataset.acao === 'rodar' || trocar;
    if (trocar && !(await confirmar('Trocar pela lista automática', 'A lista de risco desta semana de cada unidade será trocada pela automática da EVO. Quem já recebeu contato continua marcado (com observação e tipo do aluno) e fica com a consultora que fez o contato; quem já foi contatado e não veio na automática continua aparecendo como feito. As consultoras recebem o aviso da lista nova. Continuar?', 'Trocar'))) return;
    if (!trocar && real && !(await confirmar('Rodar agora', 'Isso envia a lista de verdade para as consultoras (e elas recebem o aviso no WhatsApp). Se já houver lista no período, a rotina não repete. Continuar?', 'Rodar agora'))) return;
    saida.innerHTML = '<p class="dica" style="margin-top:10px">Consultando a EVO… pode levar um minuto.</p>';
    const alvos = ctx.unidades.map((u) => ({ unidade: u.id }));
    let html = '';
    for (const l of alvos) {
      const r = await rodar(() => dados.rodarEvo(id, l.unidade, !real, trocar), b);
      html += r?.resultados?.length ? r.resultados.map((x) => blocoResultado(nomeUni(l.unidade), x)).join('')
        : `<div style="border-top:1px solid var(--line);padding:12px 0"><b>${esc(nomeUni(l.unidade))}</b> <span class="selo vermelho">erro</span><p style="margin:6px 0">${esc(r?.erro || 'Não foi possível consultar a EVO.')}</p></div>`;
      saida.innerHTML = `<div style="margin-top:10px">${html}</div>`;
    }
    if (real) { ctx.atualizarSino(); toast('Concluído.'); }
  };

  el.querySelector('#salvar-palavras').onclick = async () => {
    const lista = el.querySelector('#palavras').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    try { await dados.salvarConfig('risco_contratos_excluidos', lista); toast('Palavras salvas.'); } catch (err) { erro(err); }
  };
  el.querySelector('#salvar-planos-especiais').onclick = async () => {
    const lista = el.querySelector('#planos-especiais').value.split(/[,;\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    try { await dados.salvarConfig('planos_especiais', lista); toast('Lista salva — entradas, saídas e vendas passam a usar a lista nova na próxima leitura.'); evo(el, ctx); } catch (err) { erro(err); }
  };
  el.querySelector('#salvar-palavras-renov').onclick = async () => {
    const lista = el.querySelector('#palavras-renov').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    try { await dados.salvarConfig('renovacao_contratos_excluidos', lista); toast('Palavras salvas.'); } catch (err) { erro(err); }
  };
}

// ── Privacidade (LGPD): pedido do aluno/interessado — baixar tudo o que guardamos dele ou apagar (só admin geral) ──
async function privacidade(el) {
  el.innerHTML = `<h2>Pedido de um aluno sobre os dados dele (LGPD)</h2>
    <p class="dica">Quando um aluno ou interessado pedir para ver ou apagar os dados dele, procure pelo nome, celular ou código da EVO.
      "Baixar dados" gera um arquivo com tudo o que a Central guarda da pessoa (para enviar a ela). "Apagar" tira nome, celular,
      informações e anotações de todas as listas, do kanban e dos cadastros; os números da equipe continuam (sem identificar ninguém).
      A EVO e o WhatsApp da academia são sistemas à parte: apague lá também, se for o caso.</p>
    <form class="linha-acoes" id="lg-form" style="margin:14px 0"><label class="campo" style="flex:1;min-width:240px">Nome, celular ou código da EVO
      <input class="ctrl" id="lg-termo" minlength="3" required></label><button class="btn" type="submit">Procurar</button></form>
    <div id="lg-res"></div>`;
  const baixar = (nome, obj) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  let achados = [];
  el.querySelector('#lg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      achados = await dados.lgpdBuscar(el.querySelector('#lg-termo').value.trim());
      el.querySelector('#lg-res').innerHTML = achados.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pessoa</th><th>Código EVO</th><th>Celular</th><th>Listas</th><th></th></tr></thead><tbody>
        ${achados.map((x, k) => `<tr><td class="nome">${esc(x.nome)}</td><td>${esc(x.evo_id || '—')}</td><td>${esc(x.celular || '—')}</td><td>${x.listas}</td>
          <td class="acoes"><button class="btn sec peq" data-baixar="${k}">Baixar dados</button> <button class="btn perigo peq" data-apagar="${k}">Apagar</button></td></tr>`).join('')}
        </tbody></table></div>` : vazio('Ninguém encontrado com esse nome, celular ou código.');
    } catch (err) { erro(err); }
  });
  el.querySelector('#lg-res').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-baixar],[data-apagar]');
    if (!b) return;
    const x = achados[+(b.dataset.baixar ?? b.dataset.apagar)];
    try {
      if (b.dataset.baixar != null) {
        baixar(`dados-${(x.nome || 'pessoa').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`, await dados.lgpdExportar(x.evo_id, x.celular_busca));
        return;
      }
      if (!(await confirmar('Apagar os dados desta pessoa', `Apagar nome, celular, informações e anotações de "${x.nome}" em todas as listas, no kanban e nos cadastros? Não dá para desfazer. Baixe os dados antes, se ela pediu uma cópia.`, 'Apagar'))) return;
      const r = await dados.lgpdApagar(x.evo_id, x.celular_busca);
      toast(`Dados apagados (${r.itens} contato(s) nas listas${r.kanban ? `, ${r.kanban} no kanban` : ''}).`);
      el.querySelector('#lg-form').requestSubmit();
    } catch (err) { erro(err); }
  });
}

// ── Professores (Kaique, 01/12/2026): como a academia acompanha os professores — pela grade de aulas (aluno matriculado em
// turma) ou pela carteira (professor responsável do cadastro na EVO). Sem escolha = carteira (academia tradicional). ──
// 02/12/2026 (plano E, professores × treinos): "O que a academia tem" — Natação (grade), Academia (carteira e treinos) ou As duas;
// o prazo do treino que gera atenção (padrão 45, de 7 a 365) e, em "As duas", o tipo de cada professor pelo nome (Kaique: "ela vai
// definir por nome de professor qual vai ser o monitoramento que esse professor vai ter").
async function professores(el) {
  const cfg = await dados.config();
  const atual = ['grade', 'ambos'].includes(cfg.professores_modo) ? cfg.professores_modo : 'carteira';
  const limite = limitePrazo(cfg.treino_prazo_atencao);
  const tipos = atual === 'ambos' ? await dados.professoresTipos().catch(() => null) : null;
  el.innerHTML = `<h2>O que a academia tem</h2>
    <p class="dica">Define como as telas Professores e Treinos dos alunos acompanham cada professor: a retenção dos alunos (quem saiu, quem está em risco e a média da unidade) e, na academia, os treinos montados na EVO.</p>
    ${MODOS_PROFESSORES.map((m) => `<label style="display:block;margin:14px 0;cursor:pointer">
      <input type="radio" name="prof-modo" value="${m.id}" ${m.id === atual ? 'checked' : ''}> <b>${esc(m.nome)}</b>
      <span class="dica" style="display:block;margin:4px 0 0 24px">${esc(m.descricao)}</span></label>`).join('')}
    <div id="prof-prazo-box" style="margin:6px 0 14px;${atual === 'grade' ? 'display:none' : ''}">
      <label class="campo">Prazo do treino que gera atenção (dias)<input class="ctrl" type="number" id="prof-prazo" min="7" max="365" step="1" value="${limite}" style="max-width:120px"></label>
      <p class="dica">Treino montado com prazo (validade − início) maior que esse número aparece no Painel para você perguntar o motivo ao professor. Padrão: 45 dias.</p>
    </div>
    <button class="btn" id="prof-salvar">Salvar</button>
    ${atual === 'ambos' ? blocoTipos(tipos) : ''}
    <div id="prof-bonus-box"></div>`;
  montarBonusProfessores(el.querySelector('#prof-bonus-box'));   // 07/12/2026: bônus dos professores e contato pelo professor
  const caixaPrazo = el.querySelector('#prof-prazo-box');
  el.querySelectorAll('input[name="prof-modo"]').forEach((r) => r.addEventListener('change', () => {
    caixaPrazo.style.display = r.value === 'grade' && r.checked ? 'none' : '';
  }));
  el.querySelector('#prof-salvar').addEventListener('click', async (e) => {
    const b = e.currentTarget;   // depois de um await o evento já não aponta para o botão
    const v = el.querySelector('input[name="prof-modo"]:checked')?.value;
    if (!v) return;
    const lido = lerPrazo(el.querySelector('#prof-prazo').value);
    if (v !== 'grade' && lido.erro) { toast(lido.erro, 'erro'); return; }
    const dias = lido.dias ?? limite;
    b.disabled = true;
    try {
      await dados.salvarConfig('professores_modo', v);
      if (v !== 'grade' && dias !== limite) await dados.salvarConfig('treino_prazo_atencao', dias);
      toast(v === 'grade' ? 'Salvo. A tela Professores passa a usar a grade de aulas (sem a tela Treinos dos alunos).'
        : v === 'ambos' ? 'Salvo. A natação usa a grade de aulas e a academia a carteira e os treinos. Abaixo, escolha onde cada professor aparece (ou deixe no automático).'
        : 'Salvo. A carteira e os treinos de cada professor são lidos da EVO toda madrugada (aparecem em Professores e em Treinos dos alunos a partir de amanhã, se ainda não foram lidos).');
      await professores(el);
    } catch (err) { b.disabled = false; erro(err); }
  });
  el.querySelector('#prof-tipos-salvar')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const pares = [...el.querySelectorAll('select[data-tipo-prof]')].map((s) => [s.dataset.tipoProf, s.value]);
    b.disabled = true;
    try {
      await dados.salvarConfig('professores_tipos', tiposParaSalvar(pares));
      toast('Tipos salvos: as telas Professores e Treinos dos alunos já mostram cada professor na parte escolhida.');
      await professores(el);
    } catch (err) { b.disabled = false; erro(err); }
  });
}

// "As duas": cada professor (pelo nome, como na EVO) com o tipo — Automático mostra o que a EVO indica
function blocoTipos(tipos) {
  const lista = tipos?.professores || [];
  return `<h2 style="margin-top:28px">Professores: natação, academia ou as duas</h2>
    <p class="dica">Cada professor aparece na parte do seu tipo: Natação (grade de aulas), Academia (carteira e treinos) ou As duas. "Automático" segue a EVO: deu aula na grade nos últimos 60 dias = natação; tem alunos na carteira ou montou treino nos últimos 90 dias = academia; as duas coisas (ou nenhuma ainda) = as duas.</p>
    ${!tipos ? vazio('Não foi possível carregar a lista de professores agora. Tente de novo em alguns minutos.')
      : !lista.length ? vazio('Nenhum professor com aula na grade, carteira ou treino nos últimos 60 a 90 dias ainda. A EVO é lida toda madrugada.')
      : `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>Acompanhar em</th></tr></thead><tbody>
        ${lista.map((p) => `<tr><td class="nome">${esc(nomeProfessor(p.professor))}</td><td><select class="ctrl" data-tipo-prof="${esc(p.professor)}">
          ${opcoesTipo(p.automatico).map((o) => `<option value="${o.id}" ${o.id === (p.escolhido || '') ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select></td></tr>`).join('')}
        </tbody></table></div>
      <button class="btn" id="prof-tipos-salvar" style="margin-top:10px">Salvar os tipos</button>`}`;
}
