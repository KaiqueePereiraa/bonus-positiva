// Regras do monitoramento do kanban da WasFit, em dias (testadas em tests/kanban-regras.test.js).
// O gestor preenche "Normal até N dias" e "Atrasado até M dias"; Crítico = a partir de M+1. No banco ficam em horas:
// horas_urgente = início do Atrasado ((N+1) × 24), horas_critico = início do Crítico ((M+1) × 24).
// Padrão (pedido do usuário, 26/11/2026): Normal até 7 dias, Atrasado de 8 a 15, Crítico a partir de 16.
export const PADRAO = { normalAte: 7, atrasadoAte: 15 };

export function diasDe(r) {
  if (!r) return { ...PADRAO };
  return { normalAte: Math.max(0, Math.round(r.horas_urgente / 24) - 1), atrasadoAte: Math.max(0, Math.round(r.horas_critico / 24) - 1) };
}

// Valida e converte para horas; devolve { erro } se não fizer sentido
export function horasDe(normalAte, atrasadoAte) {
  const n = Number(normalAte), a = Number(atrasadoAte);
  if (!Number.isInteger(n) || n < 0) return { erro: 'O "Normal até" precisa ser um número inteiro de dias (0 ou mais).' };
  if (!Number.isInteger(a) || a <= n) return { erro: 'O "Atrasado até" precisa ser maior que o "Normal até".' };
  return { horas_urgente: (n + 1) * 24, horas_critico: (a + 1) * 24 };
}

const d = (n) => `${n} dia${n === 1 ? '' : 's'}`;
// "Normal até 7 dias · Atrasado de 8 a 15 dias · Crítico a partir de 16 dias sem ação"
export function texto(r) {
  if (r && r.monitorar === false) return 'não monitorada';
  const { normalAte, atrasadoAte } = diasDe(r);
  const atr = normalAte + 1 === atrasadoAte ? `Atrasado com ${d(atrasadoAte)}` : `Atrasado de ${normalAte + 1} a ${d(atrasadoAte)}`;
  return `Normal até ${d(normalAte)} · ${atr} · Crítico a partir de ${d(atrasadoAte + 1)} sem ação`;
}

// Fila "Em espera": tempo típico (mediana) contando só o horário de quem assumiu (min_horario de cada atendimento, 414) — 27/12/2026,
// para o cabeçalho mostrar a mesma conta do Painel ao lado do relógio corrido. Atendimento sem ponto ou sem horário fica de fora.
export function medianaNoHorario(atendidos) {
  const v = (atendidos || []).map((x) => x.min_horario).filter((x) => x != null).map(Number).sort((a, b) => a - b);
  if (!v.length) return { mediana: null, n: 0 };
  const m = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
  return { mediana: m, n: v.length };
}
