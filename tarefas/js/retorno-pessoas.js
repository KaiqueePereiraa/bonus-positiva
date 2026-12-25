// Números clicáveis do Retorno em R$ (25/12/2026, migração 553 retorno_pessoas). Regra do Kaique (03/12, reforçada em 11/12): todo
// número de pessoas abre a lista de quem está nele — N linhas para o número N. Aqui só o que é regra pura: o pedido ao banco a partir
// do botão, o título e a frase de cada número e as linhas da tabela. Número que não é de pessoas (R$, %, listas) não abre.
// Testado em tests/retorno-pessoas.test.js.
import { instanteSP } from './regras.js?v=20261225150139';

// os números de pessoas da tela: por unidade (e Todas, que é a soma) e por consultora (a linha da tabela da unidade)
export const NUMEROS_UNIDADE = ['voltou', 'pagou', 'matriculou', 'renovou', 'sozinhos', 'contatos'];
export const NUMEROS_CONSULTORA = ['contatos', 'voltou', 'pagou', 'matriculou'];

// os atributos do botão (numLista): rp = o número; un = a unidade ('' = todas as que a pessoa vê); cons = a consultora
export const botaoRetorno = (numero, unidade = '', consultora = '') => ({ rp: numero, un: unidade || '', ...(consultora ? { cons: consultora } : {}) });

// o botão (data-*) vira o pedido a retorno_pessoas; botão torto = null (não abre nada)
export function pedidoRetorno(d, { ano, mes }) {
  const numero = String(d?.rp || '');
  const cons = d?.cons || null;
  if (!(cons ? NUMEROS_CONSULTORA : NUMEROS_UNIDADE).includes(numero)) return null;
  if (cons && !d.un) return null;
  return { p_ano: ano, p_mes: mes, p_numero: numero, p_unidade: d.un || null, p_consultora: cons };
}

// título da janela e a frase do que o número conta (um/varios: singular e plural, escolhidos pelo tamanho da lista)
const TEXTOS = {
  voltou: ['Voltaram a treinar', 'aluno que voltou a treinar depois do contato do risco', 'alunos que voltaram a treinar depois do contato do risco'],
  pagou: ['Inadimplentes que pagaram', 'inadimplente que pagou depois do contato', 'inadimplentes que pagaram depois do contato'],
  matriculou: ['Matrículas recuperadas', 'matrícula (interessado, experimental ou ex-aluno)', 'matrículas (interessados, experimentais e ex-alunos)'],
  renovou: ['Renovações', 'renovação depois do contato da renovação', 'renovações depois do contato da renovação'],
  sozinhos: ['Resolveram sozinhos', 'pessoa que resolveu sozinha e saiu da lista antes do contato', 'pessoas que resolveram sozinhas e saíram das listas antes do contato'],
  contatos: ['Contatos feitos', 'contato feito pela equipe', 'contatos feitos pela equipe'],
};
// quem = nome da unidade, "todas as unidades" ou o primeiro nome da consultora; mes = "Dezembro/2026"
export function textosRetorno(numero, { quem = '', mes = '' } = {}) {
  const [titulo, um, varios] = TEXTOS[numero] || ['Pessoas', 'pessoa', 'pessoas'];
  const per = mes ? ` em ${mes}` : '';
  return { titulo: `${titulo}${per}${quem ? ` — ${quem}` : ''}`, um: `${um}${per}`, varios: `${varios}${per}` };
}

// os resultados com nome (o que a EVO confirmou); "_sem_contato" = resolveu sozinho, antes do contato da equipe
const RESULTADO = { pagou: 'Pagou', voltou: 'Voltou a treinar', matriculou: 'Matriculou', renovou: 'Renovou', assinou: 'Assinou o contrato' };
const NAO = { pagou: 'Não pagou', voltou: 'Não voltou', matriculou: 'Não se matriculou', renovou: 'Não renovou', assinou: 'Não assinou' };
export function nomeResultado(r) {
  const s = String(r || '');
  if (!s) return '';
  const sozinho = s.endsWith('_sem_contato');
  const base = sozinho ? s.slice(0, -'_sem_contato'.length) : s;
  const nao = base.startsWith('nao_');
  const k = nao ? base.slice(4) : base;
  const nome = (nao ? NAO[k] : RESULTADO[k]) || s;
  if (!sozinho || nome === s) return nome;
  return nao ? `${nome} (sem contato da equipe)` : `${nome} sozinho (sem contato da equipe)`;
}

const sp = (ts) => Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  .formatToParts(instanteSP(ts)).map((x) => [x.type, x.value]));   // resultado_em é date: instanteSP (regras.js)
const reais = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// uma linha por pessoa (o nome na coluna 1, como as outras listas). nomes = { lista(controle), unidade(id) }
export const CAB_RETORNO = ['Código EVO', 'Nome', 'Lista', 'Unidade', 'Consultora', 'Contato feito em', 'Resultado', 'Valor'];
export function linhasRetorno(itens, { lista = (c) => c, unidade = (u) => u } = {}) {
  return (itens || []).map((i) => {
    let feito = '—';
    if (i.feito_em) { const p = sp(i.feito_em); feito = `${p.day}/${p.month} ${p.hour}:${p.minute}`; }
    let res = '—';
    if (i.resultado) { res = nomeResultado(i.resultado); if (i.resultado_em) { const p = sp(i.resultado_em); res += ` em ${p.day}/${p.month}`; } }
    const valor = i.valor != null && i.valor !== '' ? reais(i.valor) : '—';
    return [i.evo_id || '—', i.nome || '—', i.lista ? lista(i.lista) : '—', i.unidade ? unidade(i.unidade) : '—', i.consultora || '—', feito, res, valor];
  });
}
