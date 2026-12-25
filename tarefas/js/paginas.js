// Leitura em páginas (25/12/2026). O servidor (Supabase) entrega no máximo 1000 linhas por pedido e não avisa que cortou:
// "O que cada lista trouxe" mostrava 1000 de 1838 contatos, e um .limit(20000) não muda isso. Toda leitura que pode passar de
// 1000 linhas pede assim: montar() devolve o pedido pronto (filtros e a ordem da tela); aqui entra o id para desempatar e as
// páginas de 1000, até vir uma incompleta. Sem DOM e sem Supabase (testes em tests/data-e-paginas.test.js).
export const PAGINA = 1000;

export async function todasAsLinhas(montar, { teto = 100000 } = {}) {
  const todas = [];
  for (let de = 0; de < teto; de += PAGINA) {
    const { data, error } = await montar().order('id').range(de, de + PAGINA - 1);
    if (error) throw error;
    const parte = data || [];
    for (const l of parte) todas.push(l);
    if (parte.length < PAGINA) return todas;
  }
  throw new Error(`São mais de ${teto} linhas: escolha um período menor.`);
}
