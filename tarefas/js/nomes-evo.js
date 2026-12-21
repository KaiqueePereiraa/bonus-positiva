// Nome da pessoa no Bônus × nomes que aparecem nas vendas da EVO (Configurações → Usuários). Testado em tests/nome-fora-da-evo.test.js.
export const normNome = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
export function nomeForaDaEvo(p, nomes) {
  if (!nomes?.length || !p.ativo || !p.acesso_bonus) return false;
  const n = normNome(p.nome_bonus || p.nome);
  if (nomes.some((x) => normNome(x) === n)) return false;
  if (p.papel_bonus === 'consultant') return true;
  // coordenador nem sempre vende: só avisa se há venda com o nome dele mais completo (caso da Livia, QA 30/11/2026:
  // "LIVIA OLIVEIRA" no cadastro × "LIVIA OLIVEIRA RODRIGUES DOS SANTOS" nas vendas)
  return nomes.some((x) => normNome(x).startsWith(`${n} `));
}

// Nome da EVO obrigatório (21/12/2026, trilha da academia nova): é por ele que a Central acha os cadastros (nome_evo) e o Bônus
// acha as vendas (nome_bonus). Sem ele o Bônus da consultora saía zerado. Coordenador e professor seguem sem.
export function faltaNomeNaEvo({ papel_tarefas, nome_evo, papel_bonus, nome_bonus } = {}) {
  if (papel_tarefas === 'consultora' && !String(nome_evo || '').trim()) {
    return 'Escreva o nome dela como está na EVO: é por ele que a Central e o Bônus acham os cadastros e as vendas dela.';
  }
  if (papel_bonus === 'consultant' && !String(nome_bonus || '').trim()) {
    return 'Escreva o "Nome nas vendas do bônus" igual à EVO: sem ele, o Bônus não acha as vendas dela.';
  }
  return '';
}

// 21/12/2026: "Nome nas vendas do bônus" em branco = o nome da EVO (as vendas do Bônus vêm da EVO com esse nome; igual na trilha)
export function completarNomeBonus(c) {
  if (!c.papel_bonus || String(c.nome_bonus ?? '').trim()) return c;
  return { ...c, nome_bonus: String(c.nome_evo ?? '').trim() };
}
