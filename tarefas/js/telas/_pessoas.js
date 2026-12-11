// Números clicáveis (Kaique, 03/12/2026: "Pode deixar clicável os números. Coloque como padrão. Todo local que for ter números, poder
// ser clicáveis para olhar quem são essas pessoas dos números"). Peça comum da Central: o número vira botão e abre a janela com a
// lista de quem está nele — exatamente N linhas para o número N, com o código e o nome da EVO (vindo na hora, não fica guardado) e a
// planilha para baixar. Número que não é de pessoas (R$, %, dias) não abre. Testado em tests/numeros-clicaveis.test.js.
import { esc, modal, erro, carregando } from '../ui.js?v=20261211164135';
import { semFormula } from '../planilha-segura.js?v=20261211164135';

// o número vira botão (zero não abre nada). dados = os atributos data-* que dizem qual lista abrir; conteudo = o que aparece
// (já escapado por quem chama; padrão: o próprio número)
export function numLista(n, dados, conteudo = n) {
  if (!n) return conteudo;
  const attrs = Object.entries(dados || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
  return `<button class="num-lista"${attrs} title="Ver quem está neste número">${conteudo}</button>`;
}

// o corpo da janela: a frase do que o número conta, a tabela (a coluna 1 é o nome) e, quando os nomes vêm da EVO, o aviso de que não
// ficam guardados. negrito(celula, coluna) marca o que a tela destaca (ex.: quem saiu).
export function corpoLista({ resumo = '', aviso = '', cab = [], linhas = [], negrito = null, daEvo = true, vazio = 'Ninguém nesta lista.' }) {
  const cel = (c, i) => { const t = esc(c); return `<td${i === 1 ? ' class="nome"' : ''}>${negrito && negrito(c, i) ? `<b>${t}</b>` : t}</td>`; };
  return `<p class="dica" style="margin-bottom:8px">${esc(resumo)}${aviso ? ` ${esc(aviso)}` : ''}${daEvo ? `
      Os nomes vêm da EVO agora e não ficam guardados na plataforma.` : ''}</p>
    <div class="tabela-wrap" style="max-height:60vh;overflow:auto"><table class="tabela"><thead><tr>${cab.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>
    ${linhas.map((l) => `<tr>${l.map(cel).join('')}</tr>`).join('') || `<tr><td colspan="${cab.length}" class="dica">${esc(vazio)}</td></tr>`}
    </tbody></table></div>`;
}

// planilha (Excel abre com acento e separa por ponto e vírgula); texto que viraria fórmula ganha um apóstrofo (planilha-segura)
export function csvTexto(linhas) {
  const cel = (t) => `"${semFormula(t).replace(/"/g, '""')}"`;
  return '﻿' + linhas.map((l) => l.map(cel).join(';')).join('\n');
}
export function baixarCsv(linhas, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csvTexto(linhas)], { type: 'text/csv;charset=utf-8' }));
  a.download = nome;
  a.click();
}
export const nomeArquivo = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');

// janela de espera enquanto a EVO responde: devolve como fechar a janela e se a pessoa já fechou
export function esperar(titulo, texto = 'Buscando os alunos na EVO…') {
  const estado = { fechou: false };
  modal(titulo, carregando(texto, 'medio'), { acoes: [{ rotulo: 'Fechar', valor: 'fechar' }] }).then(() => { estado.fechou = true; });
  estado.fechar = () => { if (!estado.fechou) document.querySelector('.modal-fundo .modal-acoes [data-i="0"]')?.click(); };
  return estado;
}

// mostra a lista pronta ({ resumo, aviso, cab, linhas, arquivo, negrito, daEvo }) com o botão da planilha
export async function mostrarLista(titulo, l) {
  const v = await modal(titulo, corpoLista(l), { acoes: [{ rotulo: 'Baixar planilha (CSV)', classe: 'sec', valor: 'csv' }, { rotulo: 'Fechar', valor: 'fechar' }] });
  if (v === 'csv') baixarCsv([l.cab, ...l.linhas], l.arquivo || 'lista.csv');
}

// busca a lista (buscar() devolve o mesmo objeto de mostrarLista) com a janela de espera; erro vira aviso; se a pessoa fechou a
// espera antes de chegar, não abre nada
export async function abrirLista(titulo, buscar, texto) {
  const espera = esperar(titulo, texto);
  let l;
  try { l = await buscar(); } catch (e) { espera.fechar(); erro(e); return; }
  if (espera.fechou) return;
  espera.fechar();
  await mostrarLista(titulo, l);
}
