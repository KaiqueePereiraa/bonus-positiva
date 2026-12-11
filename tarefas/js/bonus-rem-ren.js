// Rematrículas e renovações de cada consultora no mês, só para o gestor (Conversão da equipe). Pedido do Kaique em 11/12/2026:
// "quantas rematrículas ela já fez e quantas renovações", seguindo as regras do Bônus (só o que vale para ela no Bônus, não toda
// renovação da EVO); carteira, convertidos e conversão não mudam. No mesmo dia: só o gestor vê; o Meu dia das consultoras mostra só
// o que conta para a meta.
// As linhas vêm do banco (bonus_rem_ren, migração 406) já com a dona da página do Bônus (venda manual, transferência de contestação,
// sem dona, decisão do contrato zerado). Aqui se decide o que conta, com a mesma separação da página (bonus.html → roleBreakdown):
//   rematrícula = renewal que não veio do filtro; renovação = renewal do filtro (o upgrade entra junto, como na barra do Bônus).
// Conta a linha que vale alguma coisa para ela no Bônus: paga (valor > 0) ou conta na meta. Contrato com valor zerado só depois do
// "vale" do coordenador: sem decisão fica "esperando"; "não vale" fica fora. Puro: testado em tests/bonus-rem-ren.test.js, que roda
// a própria página do Bônus e confere que os números batem com os dela.

export function tipoDaLinha(l) {
  if (l?.type !== 'renewal') return null;
  if (l.source === 'filtro') return l.kind === 'upgrade' ? 'upgrade' : 'renovacao';
  return 'rematricula';
}

// 'conta' | 'esperando' (contrato zerado sem decisão) | 'fora' (zerado "não vale", ou não paga e não conta na meta)
export function situacaoDaLinha(l) {
  if (l.zerado === 'pendente') return 'esperando';
  if (l.zerado === 'nao_vale') return 'fora';
  return Number(l.com) > 0 || l.cg !== false ? 'conta' : 'fora';
}

// nome como o banco compara (_norm_nome): maiúsculas, sem acento, espaços simples
export const normNome = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toUpperCase();

const vazia = (chave, nome) => ({ chave, nome, rematriculas: [], renovacoes: [], upgrades: 0, esperando: { rematriculas: [], renovacoes: [] } });

// resp = resposta de bonus_rem_ren; unidades = as do time (null = todas). Devolve as pessoas (na ordem em que aparecem) e as linhas
// sem dona no Bônus, separadas por tipo.
export function contarPorPessoa(resp, unidades = null) {
  const pessoas = new Map();
  const semDona = vazia('', 'Sem dona');
  for (const l of resp?.linhas || []) {
    if (unidades && !unidades.includes(l.unit)) continue;
    const tipo = tipoDaLinha(l);
    if (!tipo) continue;
    const sit = situacaoDaLinha(l);
    if (sit === 'fora') continue;
    let p = semDona;
    if (!l.sem_dona) {
      const ch = normNome(l.chave);
      if (!pessoas.has(ch)) pessoas.set(ch, vazia(ch, l.nome || ch));
      p = pessoas.get(ch);
    }
    const grupo = tipo === 'rematricula' ? 'rematriculas' : 'renovacoes';
    if (sit === 'esperando') p.esperando[grupo].push(l);
    else {
      p[grupo].push(l);
      if (tipo === 'upgrade') p.upgrades++;
    }
  }
  return { pessoas: [...pessoas.values()], semDona };
}

// O mesmo nome da tabela de conversão (p.evo, o nome da EVO já normalizado) e o das vendas do Bônus: igual, ou um é o outro com
// sobrenome a mais (como o banco liga o nome à consultora da Central)
export const mesmoNome = (a, b) => { const x = normNome(a), y = normNome(b); return !!x && !!y && (x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `)); };

// Liga cada linha da tabela (pessoas do desempenho_comercial, na ordem da tela) a uma pessoa do Bônus, sem repetir ninguém. Devolve
// o Bônus de cada linha (índice → pessoa) e quem fez rematrícula/renovação e não está na tabela (sem carteira em nenhum dos 2 meses).
export function ligarTabela(linhasTabela, contagem) {
  const livres = [...(contagem?.pessoas || [])];
  const porLinha = (linhasTabela || []).map((p) => {
    const i = livres.findIndex((b) => mesmoNome(p.evo || p.nome, b.chave));
    return i < 0 ? null : livres.splice(i, 1)[0];
  });
  return { porLinha, sobrando: livres.filter((b) => b.rematriculas.length || b.renovacoes.length || b.esperando.rematriculas.length || b.esperando.renovacoes.length) };
}

// A janela de quem está no número: uma linha por venda (N linhas para o número N)
export const CAB_REM_REN = ['Dia', 'Aluno', 'Tipo', 'Contrato', 'Unidade'];
const TIPO_TXT = { rematricula: 'Rematrícula', renovacao: 'Renovação', upgrade: 'Upgrade' };
export const linhasRemRen = (linhas, nomeUnidade = (u) => u) => (linhas || []).map((l) => [
  String(l.data || '').slice(0, 5) || '—', l.aluno || '—',
  `${TIPO_TXT[tipoDaLinha(l)] || '—'}${l.zerado === 'pendente' ? ' (valor zerado: esperando decisão)' : ''}`,
  l.contrato || '—', l.unit ? nomeUnidade(l.unit) : '—']);

// Frase de cima da janela. grupo: 'rematriculas' | 'renovacoes'; esperando = os contratos zerados sem decisão; semDona = as linhas
// que o Bônus deixou sem dona
export function resumoRemRen(n, grupo, { quem = '', mes = '', esperando = false, upgrades = 0, semDona = false } = {}) {
  const um = grupo === 'rematriculas' ? 'rematrícula' : 'renovação', varios = grupo === 'rematriculas' ? 'rematrículas' : 'renovações';
  const qtd = `${n} ${n === 1 ? um : varios}`, m = n === 1 ? '' : 'm';
  if (semDona) return `${qtd} sem dona no Bônus de ${mes}: fica${m} fora da conta de todas até ter uma dona (na página do Bônus, aba Vendas).`;
  if (esperando) return `${qtd} de ${quem} em ${mes} com valor zerado no contrato: fica${m} fora da conta até o coordenador decidir "vale" no Bônus (aba Disputas).`;
  const up = upgrades ? ` Inclui ${upgrades} upgrade${upgrades === 1 ? '' : 's'}, que o Bônus conta junto com as renovações.` : '';
  return `${qtd} de ${quem} em ${mes} que vale${m} no Bônus dela (as mesmas da página do Bônus).${up}`;
}

// (11/12/2026, Kaique: "compara tudo, até renovação e rematrícula") o Bônus do mês passado até o mesmo dia, para o "vs" da
// Conversão da equipe. corte = 'AAAA-MM-DD' (o corte do mês anterior de desempenho_comercial); sem corte = o mês inteiro.
// ate = o dia do corte, para os textos ("novembro até o dia 11"); null quando o mês vai inteiro.
export function ateODia(resp, corte, mesInteiro = false) {
  if (!resp?.linhas) return resp;
  if (!corte || mesInteiro) return { ...resp, ate: null };
  const iso = (d) => { const [dd, mm, aa] = String(d || '').split('/'); return aa ? `${aa}-${mm}-${dd}` : ''; };
  return { ...resp, ate: String(Number(corte.slice(8, 10))), linhas: resp.linhas.filter((l) => { const x = iso(l.data); return !x || x <= corte; }) };
}
