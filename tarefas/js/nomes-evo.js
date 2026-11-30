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
