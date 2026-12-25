// Painel → "Precisa da sua atenção" por impacto (Kaique, 03/12/2026: "colocando os primeiros 5, mas que tem o botão ali mostrar o
// restante"; CLAUDE.md: ordenar por impacto, no máximo 5, o resto em "ver mais"). Os avisos vêm de lugares diferentes e não têm
// uma medida comum, então a ordem é por grupo e, dentro do grupo, por pessoas afetadas (impacto; sem ele, o valor do aviso).
// O "valor" continua sendo o que faz um aviso marcado como feito voltar antes se piorar (atencao-feitos.js).
export const MAX_ATENCAO = 5;

const GRUPOS = [
  ['evo', 'whatsapp', 'sem-consultoras', 'rotinas-desligadas'],          // 1. a operação travou: nenhuma lista ou mensagem sai
  ['fila-espera', 'kanban-critico', 'sem-dona'],                          // 2. venda se perdendo agora
  ['atrasados', 'minimo-hoje', 'prof-contato',                            // 3. contatos em atraso (cobrança, risco, renovação; do professor, 314)
    'feedback-novo', 'feedback-atrasado', 'feedback-aprovar'],            //    e retornos de alunos parados (354; mesmo grupo do banco)
  ['bonus-faltou', 'bonus-zerados', 'prof-contestacoes'],                 // 4. decisão de dinheiro no Bônus (e no dos professores, 07/12)
  ['com-unidade', 'carteiras', 'professor', 'meta-semana', 'conv-equipe', 'prof-experimentais'],   // 5. resultado caindo (equipe: 532)
  ['treinos_vencer', 'treinos_sem_prof', 'prof-parado', 'prof-saiu', 'prof-continua'],   // 6. alunos sem acompanhamento (professor parado: 346)
  ['semana-pct', 'treinos_prazo', 'mensalidade'],                         // 7. ajustes
];
const GRUPO_NOVO = 5;   // tipo de aviso ainda sem grupo: fica no meio
const grupo = (chave) => {
  const tipo = String(chave || '').split(':')[0];
  const i = GRUPOS.findIndex((g) => g.includes(tipo));
  return i < 0 ? GRUPO_NOVO : i + 1;
};
const pessoas = (a) => Number(a.impacto ?? a.valor) || 0;

// 555 (M1, 25/12/2026): o aviso aberto há 3+ dias úteis sem piorar vem do banco marcado "continua" e fica por último, fora dos 5,
// na linha "Continuam abertos" (atencao-item.js htmlContinuam); volta para cima no dia em que piorar
const continua = (a) => (a?.continua === true ? 1 : 0);

export function ordenarAtencao(lista) {
  return (lista || []).map((a, i) => ({ a, i, c: continua(a), g: grupo(a.chave), n: pessoas(a) }))
    .sort((x, y) => x.c - y.c || x.g - y.g || y.n - x.n || x.i - y.i)
    .map((x) => x.a);
}

export function dividirAtencao(lista, max = MAX_ATENCAO) {
  const l = (lista || []).filter((a) => !continua(a));
  return { primeiros: l.slice(0, max), resto: l.slice(max), continuam: (lista || []).filter(continua) };
}
