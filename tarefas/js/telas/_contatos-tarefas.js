// Totais de várias listas de contato ("Equipe: X de Y" nas telas das listas) com número clicável (11/12/2026, Kaique: "Todo número de
// qualquer coisa tem que ser clicável e saber quem são as pessoas"). As tarefas já estão na página; os contatos delas vêm na hora pela
// mesma leitura do Painel (painel_pessoas, 237: numero 'tarefas'), com a mesma janela e a mesma planilha.
// situacao: 'feitos' (contatos feitos), 'todos' (a lista inteira) ou 'pendentes'.
import * as dados from '../dados.js?v=20261211223843';
import { NOMES_CONTROLE } from '../ui.js?v=20261211223843';
import { numLista, abrirLista, nomeArquivo } from './_pessoas.js?v=20261211223843';
import { resumoContatos, linhasContatos, CAB_CONTATOS } from '../painel-regras.js?v=20261211223843';

const TXT = { feitos: ['contato feito', 'contatos feitos'], todos: ['contato na lista', 'contatos na lista'], pendentes: ['contato em aberto', 'contatos em aberto'] };

// o número vira botão (zero continua texto); titulo = o que aparece no alto da janela
export const numTarefas = (n, tarefas, situacao, titulo) => numLista(n, { tt: (tarefas || []).map((t) => t.id).join(','), ts: situacao, tit: titulo });

// liga os botões de numTarefas que estão dentro de el (chamar depois de desenhar)
export function ligarTarefas(el, ctx) {
  el.querySelectorAll('button.num-lista[data-tt]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    const ids = String(b.dataset.tt || '').split(',').filter(Boolean);
    const situacao = TXT[b.dataset.ts] ? b.dataset.ts : 'todos';
    const esperado = Number(b.textContent) || null;
    const titulo = b.dataset.tit || 'Contatos';
    abrirLista(titulo, async () => {
      const itens = await dados.painelPessoas({ numero: 'tarefas', tarefas: ids, situacao });
      return { resumo: resumoContatos(itens.length, esperado, ...TXT[situacao]), cab: CAB_CONTATOS,
        linhas: linhasContatos(itens, { lista: (c) => NOMES_CONTROLE[c] || c, unidade: (u) => ctx.nomeUnidade(u), hoje: ctx.hoje() }),
        daEvo: false, arquivo: `${nomeArquivo(titulo)}.csv` };
    }, 'Buscando os contatos…');
  }));
}
