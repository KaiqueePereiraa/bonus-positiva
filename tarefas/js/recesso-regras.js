// Férias e recesso (602, 27/12/2026): textos da aba de Configurações e do aviso do Painel, e a leitura do formulário.
// Quem está fora não tem mínimo do dia nem lista nova, o ponto não conta falta e os avisos sobre a pessoa ficam pausados;
// as listas vão para quem está trabalhando. Tudo volta sozinho no dia seguinte ao último dia. Teste: tests/recesso-regras.test.js.

export const OPCOES_LISTAS = [
  { id: 'urgentes', rotulo: 'Passar as urgentes para quem fica (recomendado)',
    explica: 'Inadimplência, renovação, assinatura e não fechou vão para quem está trabalhando. O resto espera a volta, com o prazo andando junto.' },
  { id: 'todas', rotulo: 'Passar todas para quem fica', explica: 'Todos os contatos abertos de quem sai vão para quem está trabalhando.' },
  { id: 'esperar', rotulo: 'Esperar a volta', explica: 'Nada muda de mãos. O prazo dos contatos anda os dias do recesso.' },
];

const ddmm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function voltaDe(fim) {
  const d = new Date(`${fim}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const textoPeriodo = (r) => `${r.inicio === r.fim ? ddmm(r.inicio) : `${ddmm(r.inicio)} a ${ddmm(r.fim)}`} · volta ${ddmm(voltaDe(r.fim))}`;

const primeiro = (nome) => {
  const p = String(nome || '').trim().split(/\s+/)[0] || '';
  return p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1).toLocaleLowerCase('pt-BR');
};
const juntar = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);
const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// consultoras pelo primeiro nome; professores e gestão pela conta
export function resumoPessoas(pessoas, { consultoras, professores, outros } = {}) {
  const lista = pessoas || [];
  const nomes = consultoras ?? lista.filter((p) => p.papel === 'consultora').map((p) => primeiro(p.nome));
  const nProf = professores ?? lista.filter((p) => p.papel === 'professor').length;
  const nOut = outros ?? lista.filter((p) => p.papel !== 'consultora' && p.papel !== 'professor').length;
  const partes = [];
  if (nomes.length) partes.push(juntar(nomes));
  if (nProf) partes.push(conta(nProf, 'professor', 'professores'));
  if (nOut) partes.push(`${nOut} da gestão`);
  return partes.join(' · ') || 'ninguém';
}

// a lista que o número de pessoas abre (padrão da plataforma: número de pessoas clicável mostra quem é), por grupo
export function gruposPessoas(pessoas) {
  const lista = pessoas || [];
  const grupos = [
    [(n) => conta(n, 'consultora', 'consultoras'), lista.filter((p) => p.papel === 'consultora')],
    [(n) => conta(n, 'professor', 'professores'), lista.filter((p) => p.papel === 'professor')],
    [(n) => `${n} da gestão`, lista.filter((p) => p.papel !== 'consultora' && p.papel !== 'professor')],
  ];
  return grupos.filter(([, xs]) => xs.length).map(([titulo, xs]) => ({ titulo: titulo(xs.length), nomes: xs.map((p) => String(p.nome || '').trim()) }));
}

// aviso do Painel (recessos_agora: os de agora e os que começam nos próximos 7 dias)
export function faixaPainel(recessos) {
  return (recessos || []).map((r) => {
    const quem = resumoPessoas(null, { consultoras: r.consultoras || [], professores: r.professores || 0, outros: r.outros || 0 });
    const titulo = r.agora
      ? `🏖️ ${r.nome} até ${ddmm(r.fim)} (volta ${ddmm(voltaDe(r.fim))})`
      : `🏖️ ${r.nome} começa em ${ddmm(r.inicio)} (até ${ddmm(r.fim)})`;
    const listas = r.equipe_toda
      ? 'Sem mínimo do dia para quem está fora; as listas novas param até a volta.'
      : 'Sem mínimo do dia e sem lista nova para quem está fora; as listas vão para quem está trabalhando.';
    return { titulo, texto: `Fora: ${quem}. ${listas}` };
  });
}

// 28/12/2026 (Rodada 2 do Felipe, visual novo): número zerado de quem está fora ganha "pausado no recesso · volta DD/MM" em vez
// de um zero sem contexto. Só o que está acontecendo agora; unidade só quando a equipe inteira dela está fora (unidades_paradas,
// 642) — num grupo de unidades, quando todas estão. Pessoa em dois recessos ao mesmo tempo: vale a volta mais tarde.
export function pausasDoRecesso(recessos) {
  const cons = new Map(); const uns = new Map();
  const guardar = (m, id, fim, nome) => { const a = m.get(id); if (!a || fim > a.fim) m.set(id, { fim, nome }); };
  for (const r of recessos || []) {
    if (!r?.agora || !r.fim) continue;
    (r.consultora_ids || []).forEach((id) => guardar(cons, id, r.fim, r.nome));
    (r.unidades_paradas || []).forEach((id) => guardar(uns, id, r.fim, r.nome));
  }
  const texto = (x) => `pausado ${/f[ée]rias/i.test(x.nome || '') ? 'nas férias' : 'no recesso'} · volta ${ddmm(voltaDe(x.fim))}`;
  return {
    consultora: (id) => (cons.has(id) ? texto(cons.get(id)) : null),
    unidade: (ids) => {
      const lista = (ids || []).map((id) => uns.get(id));
      if (!lista.length || lista.some((x) => !x)) return null;
      return texto(lista.reduce((a, b) => (b.fim > a.fim ? b : a)));
    },
  };
}

// campos do modal (ui.js modal com ler: true): r-nome, r-inicio, r-fim, r-listas e p-<id> de cada pessoa
export function lerFormRecesso(campos, pessoas) {
  const inicio = campos['r-inicio'] || ''; const fim = campos['r-fim'] || '';
  if (!inicio || !fim) return { erro: 'Escolha o primeiro e o último dia.' };
  if (fim < inicio) return { erro: 'O último dia vem antes do primeiro.' };
  if ((new Date(`${fim}T12:00:00Z`) - new Date(`${inicio}T12:00:00Z`)) / 86400000 > 62) return { erro: 'No máximo 2 meses de uma vez.' };
  const marcadas = (pessoas || []).filter((p) => campos[`p-${p.id}`] === true).map((p) => p.id);
  if (!marcadas.length) return { erro: 'Marque quem vai estar fora.' };
  const listas = OPCOES_LISTAS.some((o) => o.id === campos['r-listas']) ? campos['r-listas'] : 'urgentes';
  return { ok: true, recesso: { nome: String(campos['r-nome'] || '').trim() || 'Recesso', inicio, fim, listas, pessoas: marcadas } };
}
