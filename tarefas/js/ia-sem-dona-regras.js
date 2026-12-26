// Cadastros da IA sem dona (495, 17/12/2026). A coordenadora do Club recebeu o aviso, clicou e caiu no Kanban da Central, que não
// diz onde estão as pessoas: elas estão na WasFit, em Funil de vendas. Esta tela diz quem são (com o telefone para procurar) e o que
// fazer. Regras puras, testadas em tests/ia-sem-dona-regras.test.js.
import { telefoneBR } from './fila-espera-regras.js?v=20261226060112';

export const PASSOS = [
  'Abra a WasFit e entre em Funil de vendas.',
  'Procure cada pessoa abaixo pelo telefone (ou pelo nome).',
  'Marque nela a etiqueta da consultora que vai atender (ex.: "Novo lead - nome da consultora"): ela passa a ser a dona.',
];

// "#/ia-sem-dona/laranjeiras,republica" → ['laranjeiras', 'republica'] (no máximo 10, sem repetir, só letras/números/hífen)
export function unidadesDoLink(param) {
  const vistos = new Set();
  for (const u of String(param ?? '').split(',').map((x) => x.trim()).filter((x) => /^[a-z0-9-]+$/.test(x))) vistos.add(u);
  return [...vistos].slice(0, 10);
}

// o número como se procura no Funil de vendas: DDD + número, sem o 55
export function buscaWasfit(tel) {
  const d = String(tel ?? '').replace(/\D/g, '');
  return d.length >= 12 && d.startsWith('55') ? d.slice(2) : d;
}

const ddmm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '—');
const diasEntre = (de, ate) => Math.max(0, Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000));

// as linhas da tela: só os cadastros da IA (o mesmo filtro do número do aviso), o mais antigo sem dona primeiro
export function linhasSemDona(pessoas, hoje, nomeUnidade = (u) => u) {
  return (pessoas || []).filter((x) => x.ia)
    .map((x) => ({ codigo: String(x.id_prospect ?? '—'), nome: x.nome || '—', telefone: telefoneBR(x.telefone), busca: buscaWasfit(x.telefone),
      cadastro: ddmm(x.data_cadastro), dias: x.data_cadastro ? diasEntre(String(x.data_cadastro).slice(0, 10), hoje) : 0, unidade: x.unidade ? nomeUnidade(x.unidade) : '—' }))
    .sort((a, b) => b.dias - a.dias || a.nome.localeCompare(b.nome));
}

// o que acontece depois de marcar: a lista lê a dona na hora, pelos avisos que a WasFit manda à Central a cada etiqueta (497)
export const DEPOIS = 'Quando a etiqueta com o nome da consultora é marcada, ela vira a dona e a pessoa sai desta lista assim que a WasFit avisa a Central '
  + '(em geral na hora: abra esta tela de novo para conferir). Etiqueta com um nome que ainda não é de ninguém não dá dona: veja o aviso abaixo, se houver.';
// Configurações → Comercial e kanban (497): nome sem pessoa não dá a dona a quem marcou (a coordenadora que distribui não vira dona)
export const REGRA_SEM_PESSOA = 'Nome que ainda não é de ninguém: o contato fica sem dona até ligar o nome aqui (depois vai sozinho para a pessoa, '
  + 'desde 17/12). "Não é uma pessoa": vale quem marcou.';

// nomes de etiqueta que ainda não são de ninguém (497): quem for marcado com eles fica sem dona até o nome ser ligado
export function avisoEtiquetas(r) {
  const sem = (r?.etiquetas || []).filter((e) => e.como === 'sem').map((e) => e.nome);
  if (!sem.length) return null;
  const quem = r.pode_mudar ? 'Ligue cada nome à consultora' : 'Peça ao gestor geral para ligar cada nome à consultora';
  return { texto: `${sem.length === 1 ? '1 nome de etiqueta ainda não está ligado' : `${sem.length} nomes de etiqueta ainda não estão ligados`} a uma pessoa (${sem.join(', ')}): `
    + `quem for marcado com ${sem.length === 1 ? 'ele' : 'eles'} fica sem dona até o nome ser ligado; ligado, a dona vem sozinha (vale desde 17/12). `
    + `${quem} em Configurações → Comercial e kanban.`, link: '#/configuracoes/kanban' };
}

// Configurações → Comercial e kanban: como o nome da etiqueta foi ligado à pessoa, em palavras
const COMO = { nome: 'pelo nome na Central', wasfit: 'pelo usuário da WasFit', movimentos: 'pelos movimentos (quase todos dela)', gestor: 'pelo gestor', ninguem: 'não é uma pessoa' };
export function comoLigado(e) {
  if (e?.como in COMO) return COMO[e.como] + (e.inativa ? ' · pessoa inativa: se outra pessoa usa esse nome agora, troque aqui' : '');
  return e?.sugestao_nome ? `sem pessoa — quem mais mexe: ${e.sugestao_nome} (${e.sugestao_mov} de ${e.movimentos} movimentos)` : 'sem pessoa';
}
