// Bloco "Bônus dos professores" (07/12/2026; desenho docs/specs/2026-12-03-bonus-professores-design.md, seções 3 e 11), usado em
// Configurações → Professores e no passo Professores da trilha do 1º acesso. Só o gestor geral muda (o banco confere:
// professores_bonus_config_salvar); o coordenador de unidade vê como está.
//  • bônus: liga/desliga, R$ por compra no mesmo dia, régua (liga/desliga e %) e o mês de início — vale para o mês inteiro que ainda
//    não fechou; mês fechado guarda a configuração que usou;
//  • "Contato pelo professor" (lista de 15 dias): separado do bônus, começa desligado.
//  • (14/12/2026, 471; 476) "Aviso da noite no WhatsApp do professor": separado, começa desligado; só o gestor geral liga e escolhe o horário (18h–23h, padrão 21h).
import * as dados from '../dados.js?v=20261222200106';
import { esc, toast, erro, carregando } from '../ui.js?v=20261222200106';
import { brl, mesNome, textoCicloAviso, HORAS_AVISO, horaAviso } from '../professor-regras.js?v=20261222200106';

// a lista de 15 dias do professor (seção 11, migração 314): no ar desde 07/12/2026; começa desligada em toda academia
const CONTATO_PRONTO = true;

export async function montarBonusProfessores(caixa, { titulo = true } = {}) {
  let c;
  try { c = await dados.professoresBonusConfig(); } catch (e) {
    caixa.innerHTML = '<p class="dica">Não foi possível carregar o bônus dos professores agora. Tente de novo em alguns minutos.</p>';
    return;
  }
  const b = c.bonus || {};
  const pode = !!c.pode_mudar;
  const dis = pode ? '' : 'disabled';
  const inicio = b.inicio ? String(b.inicio).slice(0, 7) : '';
  const reguaDesde = b.regua_desde ? String(b.regua_desde).slice(0, 7) : '';   // 485: a régua pode começar depois do bônus
  caixa.innerHTML = `${titulo ? '<h2 style="margin-top:28px">Bônus dos professores</h2>' : ''}
    <p class="dica">O professor ganha um valor por pessoa que fez a aula experimental com ele e comprou no mesmo dia. Ele acompanha no
      painel dele (Central → Meu painel) e contesta do dia 1º ao 10 do mês seguinte; no dia 11 o mês fecha e o relatório de pagamento fica na tela Bônus professores (menu Equipe).</p>
    <label style="display:flex;gap:8px;align-items:center;margin:12px 0"><input type="checkbox" id="pb-ligado" ${b.ligado ? 'checked' : ''} ${dis}> <b>Bônus dos professores ligado</b></label>
    <div class="linha-acoes" style="flex-wrap:wrap;gap:14px">
      <label class="campo">Valor por compra no mesmo dia (R$)<input class="ctrl" type="number" id="pb-valor" min="0" max="1000" step="0.5" value="${esc(b.valor ?? 30)}" style="max-width:120px" ${dis}></label>
      <label class="campo">Vale a partir de<input class="ctrl" type="month" id="pb-inicio" value="${esc(inicio)}" ${dis}></label>
    </div>
    <label style="display:flex;gap:8px;align-items:center;margin:12px 0 4px"><input type="checkbox" id="pb-regua" ${b.regua_ligada !== false ? 'checked' : ''} ${dis}>
      Só paga quem faz pelo menos <input class="ctrl" type="number" id="pb-pct" min="1" max="99" step="1" value="${esc(b.regua_pct ?? 65)}" style="max-width:80px" ${dis}>% de fechamento no dia (somando as unidades)</label>
    <div class="linha-acoes" style="flex-wrap:wrap;gap:14px;margin:6px 0 4px">
      <label class="campo">A régua vale a partir de<input class="ctrl" type="month" id="pb-regua-desde" value="${esc(reguaDesde)}" ${dis}></label>
    </div>
    <p class="dica">Exemplo: 3 experimentais e 2 compras no dia = 67%; quem faz exatamente a régua também recebe. Com a régua desligada, ou antes do mês em que ela começa (vazio = desde o início do bônus), toda compra no mesmo dia paga.</p>
    ${CONTATO_PRONTO ? `<h3 style="margin:18px 0 6px;font-size:14px">Contato pelo professor (lista de 15 dias)</h3>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pb-contato" ${c.contato ? 'checked' : ''} ${dis}> Ligado</label>
    <p class="dica">Ligado: o aluno do 1º contato da lista de risco (15 dias sem vir, na cadência da academia) vai para o painel do professor dele, no lugar da recepção — só se o professor tem usuário na Central; sem usuário, continua com a recepção. Os outros contatos (30, 45, 60 dias) seguem com a recepção, e o aluno nunca recebe duas mensagens. Vale a partir da próxima lista (quarta). Desligado: tudo com a recepção, como hoje.</p>` : ''}
    ${pode ? '<button class="btn" id="pb-salvar" style="margin-top:12px">Salvar o bônus dos professores</button>'
      : `<p class="dica" style="margin-top:10px">${b.ligado ? `Ligado: ${esc(brl(b.valor))} por compra no dia${b.regua_ligada ? `, pelo menos ${esc(b.regua_pct)}%${b.regua_desde ? ` desde ${esc(mesNome(b.regua_desde))}` : ''}` : ''}${b.inicio ? `, desde ${esc(mesNome(b.inicio))}` : ''}.` : 'Desligado.'} Só o gestor geral muda.</p>`}`;
  caixa.querySelector('#pb-salvar')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const q = (id) => caixa.querySelector(id);
    const valor = Number(q('#pb-valor').value);
    const pct = Number(q('#pb-pct').value);
    const mes = q('#pb-inicio').value;
    const rdesde = q('#pb-regua-desde').value;
    if (!Number.isFinite(valor) || valor < 0 || valor > 1000) { toast('O valor por compra vai de R$ 0 a R$ 1.000.', 'erro'); return; }
    if (!Number.isFinite(pct) || pct < 1 || pct > 99) { toast('A régua vai de 1% a 99%.', 'erro'); return; }
    if (q('#pb-ligado').checked && !mes) { toast('Escolha o mês em que o bônus começa a valer.', 'erro'); return; }
    btn.disabled = true;
    try {
      await dados.professoresBonusConfigSalvar({ ligado: q('#pb-ligado').checked, valor, regua_ligada: q('#pb-regua').checked, regua_pct: pct,
        inicio: mes ? `${mes}-01` : null, regua_desde: rdesde ? `${rdesde}-01` : null }, CONTATO_PRONTO ? q('#pb-contato').checked : null);
      toast('Salvo. Vale para o mês que ainda não fechou; mês fechado continua com a configuração que usou.');
      await montarBonusProfessores(caixa, { titulo });
    } catch (err) { btn.disabled = false; erro(err); }
  });
  const aviso = document.createElement('div');
  caixa.appendChild(aviso);
  montarAvisoProfessores(aviso);
}

// Aviso da noite no WhatsApp do professor (471, véspera desde a 476; desenho docs/superpowers/specs/2026-12-14-aviso-7h-professor-design.md, 5.5)
async function montarAvisoProfessores(caixa) {
  caixa.innerHTML = carregando('Carregando o aviso da noite…', 'mini');
  let c;
  try { c = await dados.professoresAvisoConfig(); } catch (e) {
    caixa.innerHTML = '<p class="dica">Não foi possível carregar o aviso da noite agora.</p>';
    return;
  }
  const pode = !!c.pode_mudar;
  const hora = horaAviso(c);
  const ciclo = textoCicloAviso(c);
  caixa.innerHTML = `<h3 style="margin:18px 0 6px;font-size:14px">Aviso da noite no WhatsApp do professor</h3>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pa-ligado" ${c.ligado ? 'checked' : ''} ${pode ? '' : 'disabled'}> Ligado</label>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px">Horário
      <select id="pa-hora" ${pode ? '' : 'disabled'}>${HORAS_AVISO.map((h) => `<option value="${h}" ${h === hora ? 'selected' : ''}>${h}h</option>`).join('')}</select></label>
    <p class="dica">Toda noite, às ${hora}h, o professor recebe no WhatsApp as experimentais de amanhã, o resultado das aulas de hoje (fechou ou não no mesmo dia, conferido na EVO na hora do envio) e o que ele precisa resolver na Central. Só recebe quem tem usuário de professor na Central e WhatsApp no cadastro. Aula de amanhã sem professor na EVO vai para o coordenador da unidade. Experimental marcada depois do envio vai num aviso curto no próprio dia.</p>
    ${ciclo ? `<p class="dica" style="margin-top:6px"><b>${esc(ciclo)}</b></p>` : ''}
    ${pode ? '<button class="btn" id="pa-salvar" style="margin-top:12px">Salvar o aviso da noite</button>'
      : `<p class="dica" style="margin-top:10px">${c.ligado ? `Ligado, às ${hora}h.` : 'Desligado.'} Só o gestor geral muda.</p>`}`;
  caixa.querySelector('#pa-salvar')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await dados.professoresAvisoConfigSalvar(caixa.querySelector('#pa-ligado').checked, Number(caixa.querySelector('#pa-hora').value));
      toast('Salvo.');
      await montarAvisoProfessores(caixa);
    } catch (err) { btn.disabled = false; erro(err); }
  });
}
