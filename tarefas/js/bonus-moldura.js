// Bônus dentro da Central (07/12/2026, Kaique: "Agora construa a parte de bônus dentro da central de tarefas. Vai desativar aquela aba
// separada."). Endereços, sem tela (para dar para testar): a tela é telas/bonus.js; a página do Bônus (site/tarefas/bonus.html) tem a
// mesma regra em rotaNaCentral(). Desenho: docs/specs/2026-12-07-bonus-na-central-design.md.
// (07/12, Kaique: "Apague depois a seção separada do bônus"): a página saiu de site/bonus/ e mora junto da Central; em site/bonus/ ficou
// só o redirecionamento dos links antigos.
//
// O endereço do Bônus na Central guarda o mês e a aba num pedaço só, depois de #/bonus/ (a Central separa o endereço pelas "/", e o mês
// tem "/": "Novembro/2026" vira "Novembro%2F2026"):
//   #/bonus                                   → mês mais recente, aba Visão
//   #/bonus/mes=Novembro%2F2026               → Novembro/2026
//   #/bonus/mes=Novembro%2F2026&aba=disputes  → Novembro/2026, já na aba Disputas
// Só o mês e a aba passam; qualquer outra coisa no endereço é ignorada.

const CHAVES = ['mes', 'aba'];

function soMesEAba(busca) {
  const q = new URLSearchParams(busca || ''), p = new URLSearchParams();
  for (const k of CHAVES) { const v = q.get(k); if (v) p.set(k, v); }
  return p;
}

// Rota da Central para um mês/aba do Bônus: rotaDoBonus({ mes: 'Novembro/2026', aba: 'disputes' })
export function rotaDoBonus({ mes, aba } = {}) {
  const s = soMesEAba({ ...(mes ? { mes } : {}), ...(aba ? { aba } : {}) }).toString();
  return `#/bonus${s ? `/${s}` : ''}`;
}

// Mês e aba a partir do que vem depois de #/bonus/ (params da Central, já separados pelas "/"; junta de novo para o caso de alguém
// ter escrito o mês com "/" sem codificar)
export function mesEAbaDaRota(params = []) {
  const p = soMesEAba([].concat(params).filter((x) => x != null).join('/'));
  return { mes: p.get('mes') || null, aba: p.get('aba') || null };
}

// Endereço da página do Bônus dentro da moldura (relativo a tarefas/index.html)
export function enderecoDaMoldura({ mes, aba } = {}) {
  const s = soMesEAba({ ...(mes ? { mes } : {}), ...(aba ? { aba } : {}) }).toString();
  return `bonus.html${s ? `?${s}` : ''}`;
}

// Endereço antigo da página separada (bonus/index.html?mes=…&aba=…) → rota na Central. O redirecionamento de site/bonus/ faz o mesmo.
export function rotaDoEnderecoAntigo(busca) {
  const p = soMesEAba(busca);
  return rotaDoBonus({ mes: p.get('mes'), aba: p.get('aba') });
}
