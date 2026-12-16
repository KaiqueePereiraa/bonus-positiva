// Horário de trabalho da equipe (Kaique, 11/12/2026) — regras puras, testadas em tests/horario-regras.test.js.
// O banco confere de novo (410/416, _horario_valido) e calcula o "tempo no horário dela" (_min_no_horario).
export const DIAS = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [7, 'Dom']];
const NOME = Object.fromEntries(DIAS);

// [1,2,3,4,5] → "Seg a sex"; [1,3,5] → "Seg, qua e sex"; os 7 → "Todos os dias"
export function textoDias(dias) {
  const d = [...new Set((dias || []).map(Number))].sort((a, b) => a - b);
  if (!d.length) return '—';
  if (d.length === 7) return 'Todos os dias';
  const seguidos = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  if (seguidos && d.length >= 3) return `${NOME[d[0]]} a ${NOME[d.at(-1)].toLowerCase()}`;
  const nomes = d.map((x, i) => (i === 0 ? NOME[x] : NOME[x].toLowerCase()));
  return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
}

// "07:00" → "7h"; "06:10" → "6h10"
export function hora(h) {
  const [hh, mm] = String(h || '').split(':');
  return `${Number(hh)}h${mm && mm !== '00' ? mm : ''}`;
}

const intervaloTxt = (m) => {
  const n = Number(m) || 0;
  if (!n) return 'sem intervalo';
  const h = Math.floor(n / 60), r = n % 60;
  return `intervalo de ${h ? `${h} h` : ''}${h && r ? ' ' : ''}${r ? `${r} min` : ''}`;
};

// a hora de um dia da semana: a do dia (por_dia, 416) ou a normal; null = não trabalha nesse dia.
// 482: com o início do intervalo só quando há; o dia diferente não herda o início do horário normal (como _horario_do_dia)
export function horarioDoDia(h, dia) {
  if (!h || !(h.dias || []).map(Number).includes(Number(dia))) return null;
  const temDia = !!h.por_dia?.[String(dia)];
  const o = h.por_dia?.[String(dia)] || {};
  const r = { entrada: o.entrada ?? h.entrada, saida: o.saida ?? h.saida, intervalo_min: Number(o.intervalo_min ?? h.intervalo_min) };
  const ini = temDia ? o.intervalo_inicio : h.intervalo_inicio;
  if (ini) r.intervalo_inicio = ini;
  return r;
}

// "6h–10h e 17h–21h" (dois turnos, intervalo de mais de 2 h com início), ", intervalo das 12h às 13h" ou como antes
const somaHora = (hhmm, min) => { const t = minutos(hhmm) + Number(min || 0); return `${doisDig(Math.floor(t / 60) % 24)}:${doisDig(t % 60)}`; };
function textoTurno(x) {
  const n = Number(x.intervalo_min) || 0;
  if (x.intervalo_inicio && n > 120) return `${hora(x.entrada)}–${hora(x.intervalo_inicio)} e ${hora(somaHora(x.intervalo_inicio, n))}–${hora(x.saida)}`;
  if (x.intervalo_inicio && n > 0) return `${hora(x.entrada)}–${hora(x.saida)}, intervalo das ${hora(x.intervalo_inicio)} às ${hora(somaHora(x.intervalo_inicio, n))}`;
  return `${hora(x.entrada)}–${hora(x.saida)}, ${intervaloTxt(n)}`;
}

const minutos = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const doisDig = (n) => String(n).padStart(2, '0');

// "Seg a sex, 7h–16h, intervalo de 1 h"; com dia diferente: "Seg a sex, 7h–16h, intervalo de 1 h · Sáb, 8h–12h, sem intervalo"
export function textoHorario(h) {
  if (!h) return '—';
  const grupos = new Map();
  for (const d of [...new Set((h.dias || []).map(Number))].sort((a, b) => a - b)) {
    const x = horarioDoDia(h, d);
    const chave = `${x.entrada}|${x.saida}|${x.intervalo_min}|${x.intervalo_inicio || ''}`;
    if (!grupos.has(chave)) grupos.set(chave, { ...x, dias: [] });
    grupos.get(chave).dias.push(d);
  }
  if (!grupos.size) return `${textoDias(h.dias)}, ${textoTurno(h)}`;
  return [...grupos.values()].map((g) => `${textoDias(g.dias)}, ${textoTurno(g)}`).join(' · ');
}


// confere um turno (entrada, saída, intervalo, início do intervalo); vazio no intervalo = padrao. As mesmas regras e frases do banco
// (482, _horario_turno_ok): intervalo de 0 a 600 min; acima de 2 h (dois turnos) precisa do início; o intervalo cabe entre entrada e saída.
// herdaInicio: o início do horário normal, que um dia diferente sem início próprio usa se couber (como o banco).
function turno(entrada, saida, intervalo, padrao, nome, inicio, herdaInicio) {
  const pre = nome ? `${nome}: ` : '';
  const M = (t) => (nome ? t : t[0].toUpperCase() + t.slice(1));
  const e = minutos(entrada), s = minutos(saida);
  if (e == null || s == null || s <= e) return { erro: `${pre}${M('a saída tem que ser depois da entrada.')}` };
  const i = String(intervalo ?? '').trim() === '' ? padrao : Number(intervalo);
  if (!Number.isInteger(i) || i < 0 || i > 600 || i >= s - e) return { erro: `${pre}${M('intervalo inválido (0 a 600 minutos e menor que o turno).')}` };
  const fmt = (m) => `${doisDig(Math.floor(m / 60))}:${doisDig(m % 60)}`;
  let ini = String(inicio ?? '').trim() === '' ? null : minutos(inicio);
  if (ini == null && inicio == null && herdaInicio != null && i > 0 && herdaInicio > e && herdaInicio + i < s) ini = herdaInicio;
  const r = { entrada: fmt(e), saida: fmt(s), intervalo_min: i };
  if (i === 0) return r;
  if (ini == null) return i > 120 ? { erro: `${pre}${M('intervalo de mais de 2 h (dois turnos): diga a que horas o intervalo começa.')}` } : r;
  if (ini <= e || ini + i >= s) return { erro: `${pre}${M('o intervalo tem que começar depois da entrada e acabar antes da saída.')}` };
  r.intervalo_inicio = fmt(ini);
  return r;
}

// formulário → horário para salvar, com as mesmas mensagens do banco (410/416). porDia: { 6: { entrada, saida, intervalo } }
// dia marcado com horário diferente vira dia de trabalho; dia igual ao normal some (o banco faz o mesmo).
export function lerHorario({ dias, entrada, saida, intervalo, inicio, porDia }) {
  const d = [...new Set([...(dias || []), ...Object.keys(porDia || {})].map(Number))].filter((x) => x >= 1 && x <= 7).sort((a, b) => a - b);
  if (!d.length) return { ok: false, erro: 'Escolha pelo menos um dia da semana.' };
  const base = turno(entrada, saida, intervalo, 60, '', inicio);
  if (base.erro) return { ok: false, erro: base.erro };
  const horario = { dias: d, ...base };
  const por = {};
  for (const n of d) {
    const x = porDia?.[n];
    if (!x) continue;
    const t = turno(x.entrada, x.saida, x.intervalo, base.intervalo_min, NOME[n], x.inicio, base.intervalo_inicio ? minutos(base.intervalo_inicio) : null);
    if (t.erro) return { ok: false, erro: t.erro };
    if (t.entrada === base.entrada && t.saida === base.saida && t.intervalo_min === base.intervalo_min
        && (t.intervalo_inicio || null) === (base.intervalo_inicio || null)) continue;
    por[String(n)] = t;
  }
  if (Object.keys(por).length) horario.por_dia = por;
  return { ok: true, horario };
}

// campos do modal (ui.modal com ler: true) → entrada de lerHorario
export function camposHorario(c) {
  const porDia = {};
  for (const [n] of DIAS) {
    if (!c[`h-x${n}`]) continue;
    porDia[n] = { entrada: c[`h-x${n}-entrada`], saida: c[`h-x${n}-saida`], intervalo: c[`h-x${n}-intervalo`] };
    if (c[`h-x${n}-intervalo-inicio`]) porDia[n].inicio = c[`h-x${n}-intervalo-inicio`];
  }
  const r = { dias: DIAS.map(([n]) => n).filter((n) => c[`h-d${n}`]), entrada: c['h-entrada'], saida: c['h-saida'], intervalo: c['h-intervalo'] };
  if (c['h-intervalo-inicio']) r.inicio = c['h-intervalo-inicio'];
  if (Object.keys(porDia).length) r.porDia = porDia;
  return r;
}

// formulário do horário (dias, entrada, saída, intervalo e, aberto se houver, o horário diferente por dia) com os ids que camposHorario lê
export function formHorario(h) {
  const dias = new Set((h?.dias || []).map(Number));
  const por = h?.por_dia || {};
  const temPor = Object.keys(por).length > 0;
  const linhaDia = ([n, r]) => {
    const x = por[String(n)] || {};
    return `<tr><td><label style="display:flex;gap:6px;align-items:center;white-space:nowrap"><input type="checkbox" id="h-x${n}" ${por[String(n)] ? 'checked' : ''}> ${r}</label></td>
      <td><input class="ctrl" type="time" id="h-x${n}-entrada" value="${x.entrada || h?.entrada || '08:00'}" aria-label="Entrada de ${r}"></td>
      <td><input class="ctrl" type="time" id="h-x${n}-saida" value="${x.saida || h?.saida || '17:00'}" aria-label="Saída de ${r}"></td>
      <td><input class="ctrl" type="number" min="0" max="600" step="5" id="h-x${n}-intervalo" value="${x.intervalo_min ?? h?.intervalo_min ?? 60}" style="width:90px" aria-label="Intervalo de ${r} em minutos"></td>
      <td><input class="ctrl" type="time" id="h-x${n}-intervalo-inicio" value="${x.intervalo_inicio || ''}" aria-label="Início do intervalo de ${r}"></td></tr>`;
  };
  return `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px">${DIAS.map(([n, r]) =>
    `<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="h-d${n}" ${dias.has(n) ? 'checked' : ''}> ${r}</label>`).join('')}</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">
      <label class="campo">Entrada<input class="ctrl" type="time" id="h-entrada" value="${h?.entrada || '08:00'}"></label>
      <label class="campo">Saída<input class="ctrl" type="time" id="h-saida" value="${h?.saida || '17:00'}"></label>
      <label class="campo">Intervalo (minutos)<input class="ctrl" type="number" min="0" max="600" step="5" id="h-intervalo" value="${h?.intervalo_min ?? 60}" style="width:110px"></label>
      <label class="campo">Intervalo começa às<input class="ctrl" type="time" id="h-intervalo-inicio" value="${h?.intervalo_inicio || ''}"></label>
    </div>
    <p class="dica" style="margin:6px 0 0">Dois turnos no mesmo dia (ex.: 6h–10h e 17h–21h): entrada 6h, saída 21h, intervalo de 420 min começando às 10h. Intervalo de mais de 2 h pede a hora em que começa e um acordo escrito (CLT, art. 71).</p>
    <details style="margin-top:12px" ${temPor ? 'open' : ''}><summary style="cursor:pointer"><b>Horário diferente em algum dia</b></summary>
      <p class="dica" style="margin:6px 0">Marque o dia e coloque o horário dele (ex.: sábado das 8h às 12h, sem intervalo). Os dias sem marca usam o horário acima. Marcar aqui já conta o dia como dia de trabalho.</p>
      <table class="tabela"><thead><tr><th>Dia</th><th>Entrada</th><th>Saída</th><th>Intervalo (min)</th><th>Começa às</th></tr></thead>
      <tbody>${DIAS.map(linhaDia).join('')}</tbody></table>
    </details>`;
}

// o horário cabe na jornada (418)? As mesmas frases do banco (_ponto_horario_jornada): semana acima do limite, dia de mais de 10 h,
// 6 ou 7 dias de trabalho, menos de 11 h entre a saída de um dia e a entrada do seguinte. Vazio = cabe.
const minDe = (hhmm) => { const [h, m] = String(hhmm || '').split(':').map(Number); return h * 60 + (m || 0); };
const hm = (min) => {
  const m = Math.abs(Math.round(min));
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`;
};
export function avisosDoHorario(h, limiteMin = 2520) {
  if (!h) return [];
  const dias = DIAS.map(([n]) => horarioDoDia(h, n));
  const mins = dias.map((d) => (d ? minDe(d.saida) - minDe(d.entrada) - (Number(d.intervalo_min) || 0) : 0));
  const descansos = dias.map((d, i) => { const b = dias[(i + 1) % 7]; return d && b ? minDe(b.entrada) + 1440 - minDe(d.saida) : null; }).filter((x) => x != null);
  const semana = mins.reduce((a, b) => a + b, 0), maior = Math.max(...mins), n = dias.filter(Boolean).length;
  const menor = descansos.length ? Math.min(...descansos) : null;
  return [
    semana > limiteMin ? `dá ${hm(semana)} por semana, acima de ${hm(limiteMin)}` : '',
    maior > 600 ? `tem dia de ${hm(maior)} (o máximo é 10 h, já com hora extra)` : '',
    n >= 6 ? `tem ${n} dias de trabalho na semana (o 5x2 tem 2 folgas)` : '',
    menor != null && menor < 660 ? `deixa só ${hm(menor)} de descanso entre um dia e o seguinte (mínimo 11 h)` : '',
  ].filter(Boolean);
}

// ── Horário de trabalho no cadastro da pessoa (14/12/2026, Kaique: "talvez dentro do próprio cadastro da pessoa colocar a escala";
// "professor, todo mundo entra no ponto") — Usuários → Convidar/Editar. O mesmo formulário do "Mudar" de Horários e ponto,
// com uma marca "Tem horário de trabalho": sem marca, a pessoa fica sem horário próprio (o ponto não conta atraso, falta nem banco).
// atual = o horário dela como equipe_horarios devolve ({ ..., padrao: true } = ainda sem horário próprio).
const temHorarioProprio = (atual) => !!(atual && !atual.padrao);
const formaHorario = (h) => JSON.stringify({
  dias: [...(h.dias || [])].map(Number).sort((a, b) => a - b), entrada: h.entrada, saida: h.saida, intervalo_min: Number(h.intervalo_min),
  intervalo_inicio: h.intervalo_inicio || null,
  por_dia: Object.fromEntries(Object.entries(h.por_dia || {}).sort(([a], [b]) => Number(a) - Number(b))
    .map(([d, x]) => [String(d), { entrada: x.entrada, saida: x.saida, intervalo_min: Number(x.intervalo_min), intervalo_inicio: x.intervalo_inicio || null }])),
});

export function blocoHorarioCadastro(atual) {
  const tem = temHorarioProprio(atual);
  return `<fieldset class="campo horario-cadastro" data-com-central><legend>Horário de trabalho (ponto)</legend>
    <label style="display:flex;flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="h-tem" ${tem ? 'checked' : ''}> Tem horário de trabalho</label>
    <div data-horario-form style="margin-top:8px;${tem ? '' : 'display:none'}">${formHorario(tem ? atual : null)}</div>
    <p class="dica" data-horario-sem style="${tem ? 'display:none' : ''}">Sem horário, o ponto não conta atraso, falta nem banco de horas desta pessoa. Marque e escolha os dias e o turno.</p>
    <p class="dica" data-horario-dia style="display:none;color:#b45309;font-weight:700">Escolha pelo menos um dia da semana.</p>
  </fieldset>`;
}

// marcou "Tem horário" e nenhum dia (nem um dia com horário diferente): o botão de salvar fica travado com o aviso acima,
// porque o erro só apareceria depois de a janela fechar e o que foi digitado se perderia
export function faltaDiaNoHorario(c) {
  if (!c['h-tem']) return false;
  return !DIAS.some(([n]) => c[`h-d${n}`] || c[`h-x${n}`]);
}

// campos do modal → o que fazer: nada (sem marca e sem horário, ou igual ao de hoje), salvar (novo ou mudou), tirar (tinha e desmarcou), erro
export function horarioDoCadastro(c, atual) {
  const tinha = temHorarioProprio(atual);
  if (!c['h-tem']) return tinha ? { acao: 'tirar' } : { acao: 'nada' };
  const h = lerHorario(camposHorario(c));
  if (!h.ok) return { acao: 'erro', erro: h.erro };
  if (tinha && formaHorario(h.horario) === formaHorario(atual)) return { acao: 'nada' };
  return { acao: 'salvar', horario: h.horario };
}
