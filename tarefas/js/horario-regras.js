// Horário de trabalho da equipe (Kaique, 11/12/2026) — regras puras, testadas em tests/horario-regras.test.js.
// O banco confere de novo (410, _horario_valido) e calcula o "tempo no horário dela" (_min_no_horario).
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

// "Seg a sex, 7h–16h, intervalo de 1 h"
export function textoHorario(h) {
  if (!h) return '—';
  return `${textoDias(h.dias)}, ${hora(h.entrada)}–${hora(h.saida)}, ${intervaloTxt(h.intervalo_min)}`;
}

const minutos = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const doisDig = (n) => String(n).padStart(2, '0');

// formulário → horário para salvar, com as mesmas mensagens do banco
export function lerHorario({ dias, entrada, saida, intervalo }) {
  const d = [...new Set((dias || []).map(Number))].filter((x) => x >= 1 && x <= 7).sort((a, b) => a - b);
  if (!d.length) return { ok: false, erro: 'Escolha pelo menos um dia da semana.' };
  const e = minutos(entrada), s = minutos(saida);
  if (e == null || s == null || s <= e) return { ok: false, erro: 'A saída tem que ser depois da entrada.' };
  const i = String(intervalo ?? '').trim() === '' ? 60 : Number(intervalo);
  if (!Number.isInteger(i) || i < 0 || i > 240 || i >= s - e) return { ok: false, erro: 'Intervalo inválido (0 a 240 minutos e menor que o turno).' };
  const fmt = (m) => `${doisDig(Math.floor(m / 60))}:${doisDig(m % 60)}`;
  return { ok: true, horario: { dias: d, entrada: fmt(e), saida: fmt(s), intervalo_min: i } };
}

// campos do modal (ui.modal com ler: true) → entrada de lerHorario
export function camposHorario(c) {
  return { dias: DIAS.map(([n]) => n).filter((n) => c[`h-d${n}`]), entrada: c['h-entrada'], saida: c['h-saida'], intervalo: c['h-intervalo'] };
}

// formulário do horário (dias, entrada, saída, intervalo) com os ids que camposHorario lê
export function formHorario(h) {
  const dias = new Set((h?.dias || []).map(Number));
  return `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px">${DIAS.map(([n, r]) =>
    `<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="h-d${n}" ${dias.has(n) ? 'checked' : ''}> ${r}</label>`).join('')}</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">
      <label class="campo">Entrada<input class="ctrl" type="time" id="h-entrada" value="${h?.entrada || '08:00'}"></label>
      <label class="campo">Saída<input class="ctrl" type="time" id="h-saida" value="${h?.saida || '17:00'}"></label>
      <label class="campo">Intervalo (minutos)<input class="ctrl" type="number" min="0" max="240" step="5" id="h-intervalo" value="${h?.intervalo_min ?? 60}" style="width:110px"></label>
    </div>`;
}
