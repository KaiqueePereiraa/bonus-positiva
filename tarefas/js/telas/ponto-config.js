// Configurações → Horários e ponto, parte do ponto (11/12/2026; plano docs/superpowers/plans/2026-12-11-ponto-e-tempo-no-horario.md):
//   • celular da recepção de cada unidade: "Ativar um celular" mostra um código de uso único (10 min) para digitar no celular; desativar;
//   • código de ponto de cada pessoa (4 números): gerado aqui, aparece uma vez só para o gestor passar à pessoa;
//   • tolerância de atraso (CLT art. 58, § 1º: 5 min por batida, 10 no dia) — quem troca é o administrador geral;
//   • limite de horas da semana (418): o da lei (42 h; 40 h a partir de 16/12/2027) ou menos, se a academia quiser — administrador geral;
//   • banco de horas (419): o acordo da academia (425: padrão "repor") e de quando vale — administrador geral;
//   • prêmios do regulamento dos professores (484): ligar e "vale a partir de" — administrador geral;
//   • justificativa de falta pelo WhatsApp (492): ligar/desligar (ligar começa no dia) — administrador geral.
// Estrutura geral: vale para toda academia; os valores de fábrica ficam até o gestor trocar.
import * as dados from '../dados.js?v=20261222171025';
import { esc, modal, confirmar, toast, erro, vazio, carregando, dataHora } from '../ui.js?v=20261222171025';
import { urlPonto, celularDa, horas as horasTxt, ACORDOS_BANCO, textoAcordo } from '../ponto-gestor-regras.js?v=20261222171025';

export async function montar(el, ctx) {
  el.innerHTML = carregando('Carregando o ponto…', 'medio');
  let cfg;
  try { cfg = await dados.pontoConfig(); } catch (e) { el.innerHTML = vazio('Não consegui carregar o ponto.'); erro(e); return; }
  const url = urlPonto(location);
  const unidadeNome = (id) => cfg.unidades.find((u) => u.id === id)?.nome || (ctx?.nomeUnidade ? ctx.nomeUnidade(id) : '') || '—';
  const tol = cfg.tolerancia || { por_batida: 5, por_dia: 10 };
  const jor = cfg.jornada || { limite_semana_min: 2520, lei_min: 2520 };
  const bco = cfg.banco || { acordo: 'repor', desde: null };
  const prm = cfg.premios || { ligado: false, desde: null };
  const jus = cfg.justificativa || { ligado: false, desde: null };
  const dataBR = (iso) => String(iso || '').split('-').reverse().join('/');
  const recarregar = () => montar(el, ctx);

  el.innerHTML = `<h2 style="margin-top:26px">Ponto da equipe</h2>
    <p class="dica">A equipe bate o ponto num celular que fica na recepção, na tomada, com o endereço do ponto aberto: digita o código dela, a câmera
      tira uma foto e o ponto entra com a hora do servidor. Sem internet, o celular guarda e manda depois. As fotos só o gestor e o coordenador
      veem, e são apagadas em 3 meses.</p>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Celular da recepção</h3>
      <p class="dica">Endereço do ponto (abra no celular da recepção): <b>${esc(url)}</b></p>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Celular</th><th></th></tr></thead><tbody>
      ${cfg.unidades.map((u) => {
        const c = celularDa(cfg, u.id);
        return `<tr><td class="nome">${esc(u.nome)}</td>
          <td>${c ? `<span class="selo verde">Ativado</span> <span class="dica">desde ${esc(dataHora(c.criado_em))}${c.ultimo_uso ? ` · último sinal ${esc(dataHora(c.ultimo_uso))}` : ''}</span>` : '<span class="selo cinza">Nenhum</span>'}</td>
          <td class="acoes"><button class="btn sec peq" data-ativar="${esc(u.id)}">${c ? 'Trocar o celular' : 'Ativar um celular'}</button>${c ? ` <button class="btn sec peq" data-desativar="${esc(c.id)}">Desativar</button>` : ''}</td></tr>`;
      }).join('') || `<tr><td colspan="3">${vazio('Nenhuma unidade.')}</td></tr>`}
      </tbody></table></div></div>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Código de ponto de cada pessoa</h3>
      <p class="dica">4 números, diferentes para cada pessoa. O código só aparece na hora em que é gerado: passe para a pessoa. Se ela esquecer, gere outro (o antigo para de funcionar).</p>
      ${cfg.pessoas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pessoa</th><th>Unidade</th><th>Código</th><th></th></tr></thead><tbody>
      ${cfg.pessoas.map((p) => `<tr><td class="nome">${esc(p.nome)}</td><td>${esc(p.unidade ? unidadeNome(p.unidade) : '—')}</td>
        <td>${p.tem_codigo ? '<span class="selo verde">Tem código</span>' : '<span class="selo laranja">Sem código</span>'}</td>
        <td class="acoes"><button class="btn sec peq" data-codigo="${esc(p.id)}" data-tem="${p.tem_codigo ? '1' : ''}">${p.tem_codigo ? 'Trocar o código' : 'Gerar código'}</button></td></tr>`).join('')}
      </tbody></table></div>` : vazio('Ninguém da equipe ainda.')}</div>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Tolerância de atraso</h3>
      <p class="dica">Pela CLT (art. 58, § 1º), até 5 min por batida e até 10 min no dia não contam como atraso. Se a convenção coletiva de vocês tiver outro número, troque aqui (vale confirmar com o contador).</p>
      ${cfg.pode_mudar_tolerancia ? `<div class="linha-acoes" style="align-items:flex-end">
        <label class="campo">Por batida (min)<input class="ctrl" id="pt-tol-b" type="number" min="0" max="30" value="${Number(tol.por_batida)}" style="width:110px"></label>
        <label class="campo">No dia (min)<input class="ctrl" id="pt-tol-d" type="number" min="0" max="60" value="${Number(tol.por_dia)}" style="width:110px"></label>
        <button class="btn sec peq" id="pt-tol-salvar">Salvar a tolerância</button></div>`
    : `<p><b>${Number(tol.por_batida)} min por batida, ${Number(tol.por_dia)} min no dia.</b> Quem troca é o administrador geral.</p>`}
    </div>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Limite de horas da semana</h3>
      <p class="dica">Pela lei, até ${horasTxt(jor.lei_min)} por semana (40 h a partir de 16/12/2027, o sistema troca sozinho). O ponto avisa quem vai passar e sugere onde cortar.
        Se o contrato ou a convenção de vocês tiver menos, ponha aqui (vale confirmar com o contador).</p>
      ${cfg.pode_mudar_tolerancia ? `<div class="linha-acoes" style="align-items:flex-end">
        <label class="campo">Horas por semana<input class="ctrl" id="pt-jor" type="number" min="10" max="${Math.floor(jor.lei_min / 60)}" step="0.5" value="${jor.limite_semana_min / 60}" style="width:110px"></label>
        <button class="btn sec peq" id="pt-jor-salvar">Salvar o limite</button></div>`
    : `<p><b>${horasTxt(jor.limite_semana_min)} por semana.</b> Quem troca é o administrador geral.</p>`}
    </div>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Banco de horas</h3>
      <p class="dica">No padrão, a hora a menos fica no banco para a pessoa repor; a hora a mais primeiro abate o que ela deve e o resto é pago como hora extra no mês.
        Sem acordo, a hora a mais é paga e a hora a menos é descontada no mês (uma não compensa a outra). Com acordo, a hora a mais vira folga
        até o prazo; o que passar do prazo, ou de 10 h no dia, é hora extra. O acordo precisa estar assinado: confirme com o contador antes de trocar.</p>
      ${cfg.pode_mudar_tolerancia ? `<div class="linha-acoes" style="align-items:flex-end">
        <label class="campo">Acordo<select class="ctrl" id="pt-banco-acordo">${ACORDOS_BANCO.map((a) => `<option value="${a.valor}" ${a.valor === bco.acordo ? 'selected' : ''}>${esc(a.texto)}</option>`).join('')}</select></label>
        <label class="campo">Contar a partir de<input class="ctrl" id="pt-banco-desde" type="date" value="${esc(bco.desde || '')}"></label>
        <button class="btn sec peq" id="pt-banco-salvar">Salvar o acordo</button></div>
        <p class="dica" style="margin-top:6px">"Contar a partir de": em branco, o banco conta desde a primeira batida de cada pessoa.</p>`
    : `<p><b>${esc(textoAcordo(bco.acordo))}</b>${bco.desde ? ` (contando a partir de ${esc(String(bco.desde).split('-').reverse().join('/'))})` : ''}. Quem troca é o administrador geral.</p>`}
    </div>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Prêmios do regulamento (professores)</h3>
      <p class="dica">Vale para os professores com código do ponto e horário próprio (com os dois turnos, se for o caso). Atraso = entrada 1 minuto depois do início
        do turno. Perde o Prêmio de Assiduidade e Pontualidade com 1 falta, o 2º atraso ou o 2º esquecimento de bater o ponto; com 3 atrasos ou
        3 esquecimentos, perde todos os prêmios do mês (o auxílio-transporte continua). A cada atraso ou esquecimento, o professor recebe a mensagem no
        WhatsApp; o turno sem batida aparece no Para resolver para você dizer se ele veio e esqueceu, faltou ou foi abonado. O bônus dos professores do mês
        fica zerado para quem perdeu todos os prêmios.</p>
      ${cfg.pode_mudar_premios ? `<div class="linha-acoes" style="align-items:flex-end">
        <label class="campo">Regra<select class="ctrl" id="pt-prem-lig"><option value="1" ${prm.ligado ? 'selected' : ''}>Ligada</option><option value="" ${prm.ligado ? '' : 'selected'}>Desligada</option></select></label>
        <label class="campo">Vale a partir de<input class="ctrl" id="pt-prem-desde" type="date" value="${esc(prm.desde || '')}"></label>
        <button class="btn sec peq" id="pt-prem-salvar">Salvar a regra</button></div>`
    : `<p><b>${prm.ligado ? `Ligada${prm.desde ? `, a partir de ${esc(dataBR(prm.desde))}` : ''}` : 'Desligada'}.</b> Quem troca é o administrador geral.</p>`}
    </div>
    <div class="cartao" style="margin:14px 0"><h3 style="margin-top:0">Justificativa de falta pelo WhatsApp</h3>
      <p class="dica">Quando um turno termina sem nenhuma batida, a pessoa recebe no WhatsApp um link para mandar o atestado ou dizer o que aconteceu.
        Sem resposta em 48 h, conta como falta. O documento aparece em Equipe → Ponto → Para resolver para você decidir.</p>
      ${cfg.pode_mudar_justificativa ? `<div class="linha-acoes" style="align-items:flex-end">
        <label class="campo">Justificativa<select class="ctrl" id="pt-just-lig"><option value="1" ${jus.ligado ? 'selected' : ''}>Ligada</option><option value="" ${jus.ligado ? '' : 'selected'}>Desligada</option></select></label>
        <button class="btn sec peq" id="pt-just-salvar">Salvar</button></div>
        ${jus.ligado && jus.desde ? `<p class="dica" style="margin-top:6px">Ligada desde ${esc(dataBR(jus.desde))}.</p>` : ''}`
    : `<p><b>${jus.ligado ? `Ligada${jus.desde ? ` desde ${esc(dataBR(jus.desde))}` : ''}` : 'Desligada'}.</b> Quem troca é o administrador geral.</p>`}
    </div>`;

  el.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !el.contains(b)) return;
    try {
      if (b.dataset.ativar) {
        const u = b.dataset.ativar;
        const tem = celularDa(cfg, u);
        if (tem && !(await confirmar('Trocar o celular?', 'Quando o novo celular for ativado, o atual para de bater ponto nesta unidade.', 'Gerar código'))) return;
        const r = await dados.pontoAtivacaoCriar(u);
        await modal(`Ativar o celular — ${unidadeNome(u)}`, `
          <p>No celular da recepção, abra <b>${esc(url)}</b> e digite este código:</p>
          <p style="font-size:34px;font-weight:900;letter-spacing:.12em;text-align:center;margin:14px 0">${esc(r.codigo)}</p>
          <p class="dica">Vale 10 minutos e só uma vez. O código só aparece agora. Na ativação, o celular pede a câmera: toque em Permitir.
            Deixe o celular na tomada.</p>`, { acoes: [{ rotulo: 'Pronto', valor: null }] });
        return recarregar();
      }
      if (b.dataset.desativar) {
        if (!(await confirmar('Desativar o celular?', 'Ele para de bater ponto na hora. Para voltar, ative de novo com um código novo.', 'Desativar'))) return;
        await dados.pontoCelularDesativar(b.dataset.desativar); toast('Celular desativado.'); return recarregar();
      }
      if (b.dataset.codigo) {
        const p = cfg.pessoas.find((x) => x.id === b.dataset.codigo);
        if (b.dataset.tem && !(await confirmar(`Trocar o código de ${p.nome}?`, 'O código atual para de funcionar na hora.', 'Trocar'))) return;
        const r = await dados.pontoCodigoGerar(p.id);
        await modal(`Código de ponto de ${p.nome}`, `
          <p style="font-size:40px;font-weight:900;letter-spacing:.3em;text-align:center;margin:14px 0">${esc(r.codigo)}</p>
          <p class="dica">Passe para ${esc(p.nome.split(' ')[0])}. O código só aparece agora: se ela esquecer, gere outro.</p>`,
        { acoes: [{ rotulo: 'Pronto', valor: null }] });
        return recarregar();
      }
      if (b.id === 'pt-jor-salvar') {
        const h = Number(el.querySelector('#pt-jor').value);
        if (!(h >= 10 && h * 60 <= jor.lei_min)) return toast(`O limite vai de 10 h até ${horasTxt(jor.lei_min)} (a lei).`, 'erro');
        await dados.pontoJornadaSalvar(Math.round(h * 60));
        toast('Limite da semana salvo.'); return recarregar();
      }
      if (b.id === 'pt-banco-salvar') {
        const acordo = el.querySelector('#pt-banco-acordo').value, desde = el.querySelector('#pt-banco-desde').value || null;
        if (acordo !== bco.acordo && !(await confirmar('Trocar o acordo do banco de horas?', 'As contas de todo o período passam a seguir o acordo novo. Só troque se o acordo estiver assinado (confirme com o contador).', 'Trocar'))) return;
        await dados.pontoBancoConfigSalvar(acordo, desde);
        toast('Acordo do banco de horas salvo.'); return recarregar();
      }
      if (b.id === 'pt-prem-salvar') {
        const ligado = !!el.querySelector('#pt-prem-lig').value, desde = el.querySelector('#pt-prem-desde').value || null;
        if (ligado && !desde) return toast('Diga a partir de que dia a regra vale.', 'erro');
        if (ligado && !prm.ligado && !(await confirmar('Ligar a regra de prêmios?', `A partir de ${dataBR(desde)}, cada atraso ou esquecimento de bater o ponto dos professores manda a mensagem no WhatsApp deles e conta para os prêmios do mês. Só ligue com o regulamento assinado.`, 'Ligar'))) return;
        await dados.pontoPremiosSalvar(ligado, desde);
        toast(ligado ? 'Regra de prêmios ligada.' : 'Regra de prêmios desligada.'); return recarregar();
      }
      if (b.id === 'pt-just-salvar') {
        const ligado = !!el.querySelector('#pt-just-lig').value;
        if (ligado === !!jus.ligado) return toast('Nada mudou.');
        if (ligado && !(await confirmar('Ligar a justificativa de falta?', 'A partir de hoje, quem tiver um turno sem nenhuma batida recebe no WhatsApp o link para mandar o atestado ou dizer o que aconteceu. Sem resposta em 48 h, conta como falta.', 'Ligar'))) return;
        await dados.pontoJustificativaConfigSalvar(ligado);
        toast(ligado ? 'Justificativa de falta ligada.' : 'Justificativa de falta desligada.'); return recarregar();
      }
      if (b.id === 'pt-tol-salvar') {
        await dados.pontoToleranciaSalvar({ por_batida: Number(el.querySelector('#pt-tol-b').value), por_dia: Number(el.querySelector('#pt-tol-d').value) });
        toast('Tolerância salva.'); return recarregar();
      }
    } catch (err) { erro(err); }
  };
}
