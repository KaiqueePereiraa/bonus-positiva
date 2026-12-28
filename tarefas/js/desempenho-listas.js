// Esforço × resultado (620/621, 28/12/2026; plano docs/superpowers/plans/2026-12-27-esforco-resultado-referencia.md): a tabela da tela
// Desempenho. Cada consultora é comparada com as colegas nas mesmas listas, unidade e semana de entrada (desempenho_listas, 8 semanas);
// a unidade com uma consultora só é comparada com ela mesma (últimas 4 semanas × as 8 antes). Aqui só se escrevem as linhas e o que o
// sistema conclui de cada uma; a conta é do banco (a mesma do aviso do Painel). Puro: testado em tests/desempenho-listas.test.js.

const MIN_PESSOA = 30, MIN_UNIDADE = 20;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const alunos = (d) => plural(Math.max(1, Math.round(Math.abs(d))), 'aluno', 'alunos');

// "X em cada 10" com a mesma base para as duas taxas (o mesmo critério do texto do aviso, _lista_ref_taxas)
export function emCada10(k, e, n) {
  if (!(num(n) > 0)) return null;
  const r = (base) => [Math.round((base * num(k)) / num(n)), Math.round((base * num(e)) / num(n))];
  const [a10, b10] = r(10);
  if (a10 !== b10 && a10 > 0) return { a: String(a10), b: String(b10), base: 10 };
  const [a100, b100] = r(100);
  if (a100 !== b100) return { a: String(a100), b: String(b100), base: 100 };
  const um = (v) => (Math.round((1000 * num(v)) / num(n)) / 10).toFixed(1).replace('.', ',');
  return { a: um(k), b: um(e), base: 100 };
}

// o que o sistema conclui de uma consultora: { texto, tom } (tom: alerta, aviso, ref ou neutro)
export function veredito(p) {
  if (!p) return null;
  const n = num(p.n), def = num(p.def);
  if (p.alerta) {
    const ate = /^\d{4}-(\d{2})-(\d{2})$/.exec(String(p.recesso_ate || ''));
    const fim = p.ativa === false ? 'inativa, sem aviso' : ate ? `aviso pausado (férias ou recesso até ${ate[2]}/${ate[1]})` : 'aviso no Painel';
    return { texto: `Abaixo das colegas: ≈ ${alunos(def)} a menos — ${fim}`, tom: 'alerta' };
  }
  if (p.abaixo_hoje) return { texto: 'Abaixo nesta semana; vira aviso se repetir na próxima', tom: 'aviso' };
  if (p.referencia) return { texto: `Acima das colegas: ≈ ${alunos(def)} a mais — é a referência`, tom: 'ref' };
  if (n === 0) {
    return { texto: num(p.fechados) > 0 ? 'Sem colegas nas mesmas listas e semanas' : 'Ainda sem alunos das listas com resultado nas 8 semanas', tom: 'neutro' };
  }
  if (n < MIN_PESSOA) return { texto: `Poucos dados: ${n} de ${MIN_PESSOA} alunos com resultado`, tom: 'neutro' };
  if (p.ncol != null && num(p.ncol) < MIN_PESSOA) return { texto: 'Poucos dados das colegas nas mesmas listas e semanas', tom: 'neutro' };
  return { texto: 'Igual às colegas (a diferença cabe no acaso)', tom: 'neutro' };
}

function vereditoUnidade(u) {
  const n = num(u.n), def = num(u.def);
  if (u.por_pessoa) return { texto: 'Comparada pelas consultoras (tabela de cima)', tom: 'neutro' };
  if (u.alerta) return { texto: `Abaixo das 8 semanas antes: ≈ ${alunos(def)} a menos — aviso no Painel`, tom: 'alerta' };
  if (u.abaixo_hoje) return { texto: 'Abaixo nesta semana; vira aviso se repetir na próxima', tom: 'aviso' };
  if (n < MIN_UNIDADE) return { texto: `Poucos dados: ${n} de ${MIN_UNIDADE} alunos com resultado`, tom: 'neutro' };
  if (def <= -3 && num(u.chance) >= 0.9) return { texto: `Acima das 8 semanas antes: ≈ ${alunos(def)} a mais`, tom: 'ref' };
  return { texto: 'Igual às 8 semanas antes (a diferença cabe no acaso)', tom: 'neutro' };
}

const ORDEM = (p) => (p.alerta ? 0 : p.abaixo_hoje ? 1 : p.referencia ? 2 : 3);
const taxas = (k, e, n) => { const t = emCada10(k, e, n); return t ? `${t.a} em cada ${t.base} · colegas ${t.b} em cada ${t.base}` : ''; };

// as linhas das consultoras; contatos = { perfil: contatos dos últimos 30 dias } (do Painel)
export function linhasPessoas(r, contatos = {}) {
  const nomeLista = (c) => r?.listas?.[c] || c;
  return [...(r?.pessoas || [])]
    .sort((a, b) => ORDEM(a) - ORDEM(b) || num(b.def) - num(a.def) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'))
    .map((p) => ({
      perfil: p.perfil, nome: p.nome, unidade: p.unidade, ativa: p.ativa !== false,
      contatos: contatos[p.perfil] ?? null,
      n: num(p.n), chave: `lista-ref:${p.unidade}:${p.perfil}`,
      deram: String(num(p.k)), seriam: `≈ ${Math.round(num(p.e))}`, taxas: taxas(p.k, p.e, p.n),
      esperando: num(p.esperando), ausentes: num(p.ausentes),
      listas: (p.listas || []).map((l) => `${nomeLista(l.c)}: ${num(l.k)} de ${num(l.n)} deram certo · com as colegas ≈ ${Math.round(num(l.e))}`),
      veredito: veredito(p),
    }));
}

// as linhas das unidades (a unidade contra ela mesma)
export function linhasUnidades(r) {
  return (r?.unidades || []).map((u) => ({
    unidade: u.unidade, n: num(u.n), chave: `lista-ref-unidade:${u.unidade}`,
    deram: String(num(u.k)), seriam: `≈ ${Math.round(num(u.e))}`, veredito: vereditoUnidade(u),
  }));
}
