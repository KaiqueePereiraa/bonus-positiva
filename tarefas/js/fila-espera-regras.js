// Fila "Em espera" no Meu dia (27/11/2026) — regras puras, testadas em tests/fila-espera.test.js.
// Tempo corrido (inclusive à noite), como no Kanban. Cores: até 15 min verde, até 1 h laranja, acima vermelho.
export const LIMITE_VERDE = 15;
export const LIMITE_LARANJA = 60;

export const nivelEspera = (min) => (min == null ? 'verde' : min <= LIMITE_VERDE ? 'verde' : min <= LIMITE_LARANJA ? 'laranja' : 'vermelho');

export function tempoEspera(min) {
  if (min == null) return '—';
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) { const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; }
  return `${Math.floor(m / 1440)} dias`;
}

// Frase do placar dela no mês (no cartão "Seu mês"): quantos assumiu e o tempo típico × equipe
export function placarFila(f) {
  if (!f || !f.equipe_assumidos) return null;
  const n = f.meus_assumidos || 0;
  if (!n) return { numero: 0, texto: `A equipe assumiu ${f.equipe_assumidos} da fila no mês (tempo típico ${tempoEspera(f.equipe_mediana_min)}). Você ainda não assumiu nenhum.` };
  const melhor = f.minha_mediana_min != null && f.equipe_mediana_min != null && f.minha_mediana_min <= f.equipe_mediana_min;
  // (11/12/2026) o mesmo tempo contado só no horário dela (410); horário padrão = a academia ainda não conferiu o dela
  const noHorario = f.minha_horario_mediana_min == null ? ''
    : ` (${tempoEspera(f.minha_horario_mediana_min)} no seu horário${f.meu_horario_padrao ? ' — horário padrão da academia: peça ao gestor para conferir' : ''})`;
  // (414) assumidos num dia de trabalho em que ela não bateu ponto: fora da conta do tempo no horário
  const sp = Number(f.minha_sem_ponto) || 0;
  const semPonto = !sp ? '' : sp === 1 ? '. 1 assumido em dia sem ponto ficou fora dessa conta: bata o ponto todo dia'
    : `. ${sp} assumidos em dia sem ponto ficaram fora dessa conta: bata o ponto todo dia`;
  return { numero: n, texto: `Tempo típico ${tempoEspera(f.minha_mediana_min)}${noHorario} · equipe ${tempoEspera(f.equipe_mediana_min)}${melhor ? ' — mais rápida que a equipe 👏' : ''}${semPonto}` };
}

// Telefone completo para achar o contato no WasFit: 5527999998888 → (27) 99999-8888
export function telefoneBR(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (!d) return '';
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return String(n);
}
