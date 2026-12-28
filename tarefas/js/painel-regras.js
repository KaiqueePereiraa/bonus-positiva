// Regras do Painel do gestor (puras; testadas em tests/painel.test.js). Recebem os números prontos do banco
// (painel_gestor) e devolvem frases simples com cor e "o que fazer".
import { semanaDe, instanteSP, nomeResultado } from './regras.js?v=20261228162350';
import { rotaDoBonus } from './bonus-moldura.js?v=20261228162350';

export const reais = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function mediana(lista) {
  const v = [...lista].map(Number).sort((a, b) => a - b);
  if (!v.length) return 0;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const soma = (unidades, f) => unidades.reduce((s, u) => s + (Number(f(u)) || 0), 0);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// grupos de listas que os cartões somam (o botão do número abre os contatos de todas as listas do grupo)
export const GRUPOS_PAINEL = {
  novos: ['lead_novo', 'experimental_confirmar', 'experimental_pos', 'ex_alunos'],
  relac: ['renovacao_vencer', 'renovacao_venceu', 'primeiros_90', 'cancelou'],
};

// Os 3 atalhos do topo: Cobrança, Retenção, Vendas (26/11: o de Equipe saiu — repetia a atenção e a tabela da equipe)
// num(n, chave): como mostrar cada número de pessoas (03/12/2026: a tela passa o botão que abre a lista; R$ e % não abrem).
// chave = 'pend:<lista ou grupo>' (contatos em aberto), 'semana:<resultado>' ou 'mes:<resultado>'
export function sinais(unidades, num = (n) => n) {
  const ativas = unidades.filter((u) => u.consultoras?.length);
  const pend = (c) => soma(ativas, (u) => u.pendentes?.[c]);
  const sem = (k) => soma(ativas, (u) => u.semana?.[k]);
  const mes = (k) => soma(ativas, (u) => u.mes?.[k]);
  const plural = (n, chave, um, varios) => `${num(n, chave)} ${n === 1 ? um : varios}`;

  const inad = pend('inadimplencia');
  const risco = pend('risco');
  const nf = pend('nao_fechou');
  const novos = GRUPOS_PAINEL.novos.reduce((s, c) => s + pend(c), 0);
  const relac = GRUPOS_PAINEL.relac.reduce((s, c) => s + pend(c), 0);
  const rc = mes('risco_contato'), rcv = mes('risco_contato_voltou'), rs = mes('risco_sem_contato'), rsv = mes('risco_sem_contato_voltou');
  // QA 30/11: "não voltou sem contato" nunca é gravado (só "voltou sem contato"), então o "sem contato" dava sempre 100%
  // e sugeria que o contato atrapalha. Só compara quando existe algum "não voltou sem contato" registrado.
  const efeito = rc >= 10 && rs >= 10 && rs > rsv ? ` Com contato, ${Math.round(100 * rcv / rc)}% voltaram; sem contato, ${Math.round(100 * rsv / rs)}%.` : '';

  return [
    { area: 'Cobrança', rota: '#/inadimplencia', cor: inad ? 'amarelo' : 'verde',
      titulo: sem('pagou') ? `${plural(sem('pagou'), 'semana:pagou', 'pagou', 'pagaram')} nesta semana` : 'Cobrança da semana',
      texto: `${sem('valor') ? `${reais(sem('valor'))} recebidos depois da cobrança. ` : ''}${inad ? `${plural(inad, 'pend:inadimplencia', 'inadimplente ainda sem contato', 'inadimplentes ainda sem contato')} da equipe.` : 'A equipe já falou com todos os inadimplentes.'}`,
      acao: inad ? 'Cobre da equipe que a lista de hoje seja feita até o fim do dia.' : '' },
    { area: 'Retenção', rota: '#/risco', cor: risco || relac ? 'amarelo' : 'verde',
      titulo: sem('voltou') ? `${plural(sem('voltou'), 'semana:voltou', 'aluno voltou', 'alunos voltaram')} a treinar` : 'Alunos em risco',
      texto: `${risco ? `${plural(risco, 'pend:risco', 'aluno em risco ainda sem contato', 'alunos em risco ainda sem contato')} da equipe.` : 'A equipe já falou com todos os alunos em risco.'}${relac ? ` ${plural(relac, 'pend:relac', 'contato', 'contatos')} de renovação e relacionamento ${relac === 1 ? 'pendente' : 'pendentes'}.` : ''}${efeito}`,
      acao: risco ? 'Oriente a equipe a perguntar o motivo da falta, não só "sentimos sua falta".' : '' },
    { area: 'Vendas', rota: '#/nao-fechou', cor: nf || novos ? 'amarelo' : 'verde',
      titulo: mes('matriculou') ? `${plural(mes('matriculou'), 'mes:matriculou', 'matrícula recuperada', 'matrículas recuperadas')} no mês` : 'Oportunidades não fechadas',
      texto: `${novos ? `${plural(novos, 'pend:novos', 'contato de venda esperando a equipe (interessado, experimental ou ex-aluno)', 'contatos de venda esperando a equipe (interessados, experimentais e ex-alunos)')}. ` : ''}${nf ? `${plural(nf, 'pend:nao_fechou', 'interessado ainda sem motivo registrado pela equipe', 'interessados ainda sem motivo registrado pela equipe')}.` : 'Todos os interessados do mês já têm motivo registrado.'}`,
      acao: novos ? 'Interessado esfria rápido: confira se a equipe faz o contato hoje.' : nf ? 'Oriente a equipe a oferecer um horário de experimental já na primeira mensagem.' : '' },
  ];
}

// ── Números clicáveis do Painel (03/12/2026, migração 237 painel_pessoas) ──
// Kaique: "Todo local que for ter números, poder ser clicáveis para olhar quem são essas pessoas dos números". Cada número abre os
// contatos que formam ele (N linhas para o número N). Os números que a tela soma das tarefas que carregou (pendentes da consultora e
// Listas desta semana) usam as contas abaixo, as mesmas do número: a lista pede ao banco os contatos dessas tarefas.

const concluida = (t) => String(t.status).startsWith('concluida');
const aulaPassou = (t, hoje) => t.controle_id === 'experimental_confirmar' && t.prazo < hoje;   // confirmação de aula que já passou

// Contatos em aberto de cada consultora, somando todas as listas abertas
export function pendentesPorConsultora(tarefas, hoje) {
  const por = {};
  for (const t of tarefas) {
    if (concluida(t) || aulaPassou(t, hoje)) continue;
    por[t.responsavel_id] = (por[t.responsavel_id] || 0) + Math.max(0, (t.total || 0) - (t.feitos || 0));
  }
  return por;
}

// Andamento de cada lista: as abertas e as que venceram nesta semana, somando todas as consultoras (com as tarefas de cada número)
export function andamentoListas(tarefas, hoje) {
  const seg = semanaDe(hoje).inicio;
  const por = new Map();
  for (const t of tarefas) {
    if (aulaPassou(t, hoje)) continue;
    const aberta = !concluida(t);
    if (!aberta && t.prazo < seg) continue;
    const x = por.get(t.controle_id) ?? { feitos: 0, total: 0, atrasadas: 0, prazo: t.prazo, ids: [], idsAtrasadas: [] };
    x.feitos += t.feitos; x.total += t.total; x.ids.push(t.id);
    if (t.status === 'atrasada') { x.atrasadas += t.total - t.feitos; x.idsAtrasadas.push(t.id); }
    if (aberta && t.prazo < x.prazo) x.prazo = t.prazo;
    por.set(t.controle_id, x);
  }
  return [...por].filter(([, x]) => x.total).sort((a, b) => (b[1].total - b[1].feitos) - (a[1].total - a[1].feitos));
}

// o botão (data-*) vira o pedido a painel_pessoas. tela = { tarefas, hoje } (o que a tela carregou) para os números das tarefas
export function pedidoPainel(d, tela = {}) {
  const [tipo, k] = String(d.pp || '').split(':');
  const unidades = String(d.un || '').split(',').filter(Boolean);
  if (tipo === 'pend' && k) return { numero: 'pendentes', unidades, controles: GRUPOS_PAINEL[k] || [k] };
  if ((tipo === 'semana' || tipo === 'mes') && k) return { numero: 'resultado', unidades, controles: [k], periodo: tipo };
  if (tipo === 'feitos_hoje' || tipo === 'atrasados') return { numero: tipo, consultora: d.cons };
  // 27/12/2026: Pendentes da Equipe hoje vem do banco (painel_gestor), com a mesma base dos Atrasados — a lista também (pend_cons)
  if (tipo === 'pend_cons' && d.banco) return { numero: 'pend_cons', consultora: d.cons };
  const { tarefas = [], hoje } = tela;
  if (tipo === 'pend_cons') {
    const ids = tarefas.filter((t) => t.responsavel_id === d.cons && !concluida(t) && !aulaPassou(t, hoje) && t.total > t.feitos).map((t) => t.id);
    return { numero: 'tarefas', tarefas: ids, situacao: 'pendentes' };
  }
  if (tipo === 'lista') {
    const x = andamentoListas(tarefas, hoje).find(([c]) => c === d.ctrl)?.[1];
    if (!x) return null;
    if (d.sit === 'atrasadas') return { numero: 'tarefas', tarefas: x.idsAtrasadas, situacao: 'pendentes' };
    return { numero: 'tarefas', tarefas: x.ids, situacao: d.sit === 'feitos' || d.sit === 'todos' ? d.sit : 'pendentes' };
  }
  return null;
}

// título da janela e a frase do que o número conta (um/varios: singular e plural, escolhidos pelo tamanho da lista)
const RESULTADOS = { pagou: ['pagou', 'pagaram'], voltou: ['voltou a treinar', 'voltaram a treinar'], matriculou: ['se matriculou', 'se matricularam'], renovou: ['renovou', 'renovaram'] };
const NOMES_GRUPO = { novos: 'Vendas (interessados, experimentais e ex-alunos)', relac: 'Renovação e relacionamento' };
export function textosPainel(d, nomeLista = (c) => c) {
  const [tipo, k] = String(d.pp || '').split(':');
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  if (tipo === 'pend') {
    const nome = NOMES_GRUPO[k] || nomeLista(k);
    return { titulo: `Em aberto — ${nome}`, um: `contato em aberto de ${nome}`, varios: `contatos em aberto de ${nome}` };
  }
  if (tipo === 'semana' || tipo === 'mes') {
    const [um, varios] = RESULTADOS[k] || [k, k];
    const per = tipo === 'semana' ? 'nesta semana' : 'neste mês';
    return { titulo: `${cap(varios)} ${per}`, um: `contato que ${um} ${per}`, varios: `contatos que ${varios} ${per}` };
  }
  if (tipo === 'feitos_hoje') return { titulo: 'Contatos feitos hoje', um: 'contato feito hoje', varios: 'contatos feitos hoje' };
  if (tipo === 'atrasados') return { titulo: 'Contatos atrasados', um: 'contato em aberto de lista atrasada', varios: 'contatos em aberto de listas atrasadas' };
  if (tipo === 'pend_cons') return { titulo: 'Contatos pendentes', um: 'contato em aberto nas listas dela', varios: 'contatos em aberto nas listas dela' };
  if (tipo === 'lista') {
    const nome = nomeLista(d.ctrl);
    const S = { pendentes: ['em aberto', 'contato em aberto', 'contatos em aberto'], feitos: ['feitos', 'contato feito', 'contatos feitos'],
      todos: ['todos os contatos', 'contato da lista', 'contatos da lista'], atrasadas: ['atrasados', 'contato atrasado', 'contatos atrasados'] }[d.sit] || ['', 'contato', 'contatos'];
    return { titulo: `${nome} — ${S[0]}`, um: S[1], varios: S[2] };
  }
  return { titulo: 'Contatos', um: 'contato', varios: 'contatos' };
}

// a frase de cima da lista: quantos, e o aviso quando o número da tela já mudou (a página abriu antes de alguém marcar um contato)
// repete: false nas listas de pessoas (cada pessoa uma vez), sem a nota de "uma linha por contato"
// (239) o número que abre a lista dentro de uma frase de "Precisa da sua atenção": num = { n, pos?, dados }. Devolve as três partes
// só se o número estiver mesmo naquela posição (e não for pedaço de um número maior); senão a frase fica como texto.
export function partesDoNumero(texto, num) {
  if (!num || !(Number(num.n) > 0)) return null;
  const t = String(texto ?? ''), s = String(num.n), pos = num.pos || 0;
  if (t.slice(pos, pos + s.length) !== s || /\d/.test(t.charAt(pos + s.length)) || (pos > 0 && /\d/.test(t.charAt(pos - 1)))) return null;
  return { antes: t.slice(0, pos), n: num.n, depois: t.slice(pos + s.length) };
}

export function resumoContatos(n, esperado, um, varios, { repete = true } = {}) {
  let t = `${n} ${n === 1 ? um : varios}.`;
  if (repete && n > 1) t += ' Uma linha por contato: a mesma pessoa pode aparecer em mais de uma lista.';
  if (esperado != null && n !== esperado) t += ` O número na tela era ${esperado}: a lista mudou desde que a página abriu.`;
  return t;
}

export const CAB_CONTATOS = ['Código EVO', 'Nome', 'Lista', 'Unidade', 'Consultora', 'Situação'];
const sp = (ts) => Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  .formatToParts(instanteSP(ts)).map((x) => [x.type, x.value]));   // resultado_em é date: instanteSP (regras.js)
const diaMes = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
// uma linha por contato. nomes = { lista(controle), unidade(id) }, hoje = 'AAAA-MM-DD'
export function linhasContatos(itens, { lista = (c) => c, unidade = (u) => u, hoje = '' } = {}) {
  return (itens || []).map((i) => {
    let sit;
    if (i.resultado && i.resultado_em) { const p = sp(i.resultado_em); sit = `${nomeResultado(i.resultado)} em ${p.day}/${p.month}`; }
    else if (i.feito_em) { const p = sp(i.feito_em); sit = `Feito em ${p.day}/${p.month} ${p.hour}:${p.minute}`; }
    else if (i.prazo) sit = i.prazo < hoje ? `Em aberto · atrasado (prazo ${diaMes(i.prazo)})` : `Em aberto · prazo ${diaMes(i.prazo)}`;
    else sit = 'Em aberto';
    return [i.evo_id || '—', i.nome || '—', lista(i.lista), i.unidade ? unidade(i.unidade) : '—', i.consultora || '—', sit];
  });
}

// "Precisa da sua atenção": só o que pede uma ação do gestor. Cada item tem chave + período (dia, se não disser) + valor (quanto
// maior, pior) para o ✓ Feito: marcado, só volta no próximo período ou se o valor piorar (atencao-feitos.js)
// desligadas: rotinas automáticas da EVO ainda desligadas (nomes), para o gestor simular e ligar
// geral: administrador geral (EVO, WhatsApp e valores do Retorno só ele muda; o coordenador de unidade é avisado para falar com ele)
export function atencao(p, unidades, hora = 12, desligadas = [], geral = true) {
  const lista = [];
  const comGeral = 'Avise o administrador geral.';
  if (desligadas.length && geral) {
    lista.push({ texto: `${desligadas.length === 1 ? 'Uma lista automática ainda está desligada' : `${desligadas.length} listas automáticas ainda estão desligadas`}: ${desligadas.join(', ')}.`,
      acao: 'Em Configurações → EVO, clique em "Simular agora", confira os números e depois em "Ligar automático".', rota: '#/configuracoes/evo',
      chave: 'rotinas-desligadas', periodo: 'semana', valor: desligadas.length });
  }
  for (const u of unidades) {
    if (!u.consultoras?.length) {
      if (u.automacao_ativa === false) continue;   // unidade desligada de propósito: sem alerta
      lista.push({ texto: `${u.nome} está sem consultoras cadastradas: as listas não são distribuídas.`, acao: 'Cadastre as consultoras e coloque-as na divisão das listas.', rota: '#/configuracoes', chave: `sem-consultoras:${u.id}`, periodo: 'semana' });
      continue;
    }
    for (const c of u.consultoras) {
      // num (239): o número da frase abre a mesma lista da Equipe hoje (atrasados / feitos hoje dela); o Y do mínimo é meta e não abre
      if (c.atrasados > 0) lista.push({ texto: `${c.nome} tem ${plural(c.atrasados, 'contato atrasado', 'contatos atrasados')}.`, acao: 'Converse e combine quando ela coloca em dia.', rota: '#/desempenho', chave: `atrasados:${c.id}`, valor: c.atrasados,
        num: { n: c.atrasados, pos: `${c.nome} tem `.length, dados: { pp: 'atrasados', cons: c.id } } });
      else if (hora >= 14 && c.minimo >= 3 && c.feitos_hoje * 2 < c.minimo) lista.push({ texto: `${c.nome} fez ${c.feitos_hoje} de ${c.minimo} contatos do mínimo de hoje.`, acao: 'Veja se algo está travando o dia dela.', verComo: c.id, chave: `minimo-hoje:${c.id}`, impacto: c.minimo - c.feitos_hoje,
        num: { n: c.feitos_hoje, pos: `${c.nome} fez `.length, dados: { pp: 'feitos_hoje', cons: c.id } } });
      if (c.pct_semana_passada != null && c.pct_semana_passada < 80) lista.push({ texto: `${c.nome} fez ${c.pct_semana_passada}% das listas da semana passada.`, rota: '#/desempenho', chave: `semana-pct:${c.id}`, periodo: 'semana' });
    }
    for (const t of u.erros_evo_hoje || []) lista.push({ texto: `A busca automática na EVO (${t}) falhou hoje em ${u.nome}.`, acao: geral ? 'Veja o histórico em Configurações → EVO.' : comGeral, rota: geral ? '#/configuracoes/evo' : undefined, chave: `evo:${u.id}:${t}` });
  }
  if (p.whatsapp_falhas_hoje > 0) lista.push({ texto: `${plural(p.whatsapp_falhas_hoje, 'mensagem de WhatsApp não foi entregue', 'mensagens de WhatsApp não foram entregues')} hoje.`, acao: geral ? 'Confira os números de WhatsApp em Configurações → WhatsApp.' : comGeral, rota: geral ? '#/configuracoes/whatsapp' : undefined, chave: `whatsapp:${unidades.length === 1 ? unidades[0].id : 'todas'}`, valor: p.whatsapp_falhas_hoje });
  const cfg = p.config || {};
  if (geral && !(Number(cfg.mensalidade_media) > 0)) lista.push({ texto: 'Informe a mensalidade média do aluno para a tela Retorno em R$ mostrar quanto valem os alunos recuperados.', rota: '#/retorno', chave: 'mensalidade', periodo: 'semana' });
  return lista;
}

// Quadrante esforço × retorno (% dos contatos que deram resultado nas listas da Central — não é a conversão de vendas do Comercial)
// 27/12/2026 (documento do Felipe): faixa "Na média" — até 15% da mediana dos contatos e até 5 pontos da mediana do resultado — e
// nunca rótulo negativo para quem está na mediana ou acima (antes, 1 ponto abaixo já virava "Faz pouco e pouco retorno").
export const FAIXA_CONTATOS = 0.15;
export const FAIXA_RESULTADO = 0.05;
export function quadrante(c, medContatos, medTaxa) {
  const nivel = (v, med, faixa) => (v > med + faixa ? 'alto' : v < med - faixa ? 'baixo' : 'medio');
  const e = nivel(c.contatos_30d, medContatos, medContatos * FAIXA_CONTATOS);
  const r = c.decididos_30d ? nivel(c.positivos_30d / c.decididos_30d, medTaxa, FAIXA_RESULTADO) : 'medio';   // sem resultado ainda: não vira negativo
  const treinar = 'Treinar a abordagem: revisar a mensagem e o que ela oferece.';
  const tempo = 'Falta tempo ou organização: veja o que ocupa o dia dela.';
  if (e === 'alto' && r === 'alto') return { icone: '⭐', nome: 'Referência', acao: 'Peça para ela mostrar às colegas como aborda os alunos.' };
  if (e === 'baixo' && r === 'baixo') return { icone: '🚨', nome: 'Faz pouco e pouco retorno', acao: 'Conversa individual: entender o motivo e combinar metas diárias.' };
  if (r === 'baixo') return e === 'alto' ? { icone: '🎯', nome: 'Faz bastante, pouco retorno', acao: treinar } : { icone: '🎯', nome: 'Retorno abaixo da equipe', acao: treinar };
  if (e === 'baixo') return r === 'alto' ? { icone: '⏰', nome: 'Bom retorno, faz pouco', acao: tempo } : { icone: '⏰', nome: 'Faz menos contatos que a equipe', acao: tempo };
  if (e === 'alto' || r === 'alto') return { icone: '👍', nome: 'Acima da média', acao: 'Está indo bem: mantenha o ritmo.' };
  return { icone: '✅', nome: 'Na média', acao: 'No ritmo da equipe: nada a corrigir agora.' };
}

// Retorno do mês: valor estimado e "cada R$ 1"
// parte = fração da academia que está na conta (filtro de 1 unidade: 1 ÷ unidades) — o "cada R$ 1" usa a parte da unidade no
// valor da plataforma (14/12/2026, auditoria de 12/12); `plataforma` continua o valor inteiro (é o que o campo do gestor mostra)
// parte do valor da plataforma que cabe às unidades mostradas: mostradas ÷ unidades da academia (14/12/2026).
// recebidas = unidades que retorno_mes trouxe (o coordenador só recebe as dele); daAcademia = todas (0 se a leitura falhou)
export function parteRetorno(mostradas, recebidas, daAcademia) {
  const todas = Math.max(daAcademia || 0, recebidas);
  return todas && mostradas < todas ? mostradas / todas : 1;
}

export function retornoTotais(r, parte = 1) {
  const cfg = r.config || {};
  const mensalidade = Number(cfg.mensalidade_media) || 0;
  const plataforma = Number(cfg.plataforma_mensalidade) || 0;
  const plataformaParte = plataforma * parte;
  const t = { pagou: 0, valor: 0, voltou: 0, matriculou: 0, renovou: 0, sozinhos: 0, contatos: 0, listas: 0, rc: 0, rcv: 0, rs: 0, rsv: 0 };
  for (const u of r.unidades) {
    const x = u.resultados || {};
    t.pagou += +x.pagou || 0; t.valor += +x.valor || 0; t.voltou += +x.voltou || 0; t.matriculou += +x.matriculou || 0; t.renovou += +x.renovou || 0;
    t.sozinhos += +x.sozinhos || 0; t.contatos += +u.contatos || 0; t.listas += +u.listas_automaticas || 0;
    t.rc += +x.risco_contato || 0; t.rcv += +x.risco_contato_voltou || 0; t.rs += +x.risco_sem_contato || 0; t.rsv += +x.risco_sem_contato_voltou || 0;
  }
  const mantido = mensalidade * (t.voltou + t.matriculou + t.renovou);
  const total = t.valor + mantido;
  return { ...t, mensalidade, plataforma, mantido, total, porReal: plataformaParte > 0 ? total / plataformaParte : null,
    efeito: t.rc >= 10 && t.rs >= 10 && t.rs > t.rsv ? { com: Math.round(100 * t.rcv / t.rc), sem: Math.round(100 * t.rsv / t.rs) } : null };
}

// Diagnóstico da equipe no período (ranking): sobrecarga (a maioria abaixo de 80% do mínimo) x individual
export function diagnostico(lista, corte = 80) {
  const com = lista.filter((c) => c.pct != null);
  if (com.length === 0) return null;
  const abaixo = com.filter((c) => c.pct < corte);
  if (com.length >= 2 && abaixo.length * 2 > com.length) {
    return { cor: 'vermelho', titulo: 'Possível sobrecarga', texto: ` ${abaixo.length} de ${com.length} consultoras ficaram abaixo de ${corte}% do mínimo. Quando a maioria não dá conta, o problema costuma ser o volume — vale rever as listas.` };
  }
  if (abaixo.length) {
    return { cor: 'amarelo', titulo: 'Abaixo da equipe', texto: ` ${abaixo.map((c) => `${c.nome.split(' ')[0]} (${c.pct}%)`).join(', ')}. A equipe deu conta — veja as justificativas e converse.` };
  }
  return { cor: 'verde', titulo: 'Equipe no ritmo', texto: ` Todas cumpriram pelo menos ${corte}% do mínimo.` };
}

// Auditoria da justificativa: o que a consultora fez de fato no dia (vem de _atividade_do_dia no banco).
// a = { total, por_lista: [{ controle, titulo, n }], primeiro, ultimo, com_observacao, minutos_rajada }
export function resumoAtividade(a, nomes = {}) {
  if (!a || !a.total) return { texto: 'Nenhum contato marcado nesse dia.', alerta: '' };
  const listas = (a.por_lista || []).map((l) => `${l.titulo || nomes[l.controle] || l.controle} (${l.n})`).join(', ');
  const texto = `${a.total} ${a.total === 1 ? 'contato marcado' : 'contatos marcados'}: ${listas} · das ${a.primeiro} às ${a.ultimo}`
    + (a.com_observacao ? ` · ${a.com_observacao} com observação` : '');
  const alerta = a.minutos_rajada
    ? `${a.minutos_rajada} ${a.minutos_rajada === 1 ? 'minuto' : 'minutos'} com 5 ou mais contatos marcados de uma vez — confira se as mensagens foram enviadas de verdade.`
    : '';
  return { texto, alerta };
}

// Pendências do Bônus no "Precisa da sua atenção" (01/12/2026): avisos de "minha venda não apareceu" e contratos com valor zerado
// esperando a decisão do coordenador (bonus_pendencias, um objeto por mês)
export function itensBonus(pend) {
  if (!pend) return [];
  const rota = rotaDoBonus({ mes: pend.mes, aba: 'disputes' });   // (07/12/2026) o Bônus fica na Central: abre já em Disputas, onde se decide
  const l = [];
  if (pend.faltou > 0) l.push({ texto: pend.faltou === 1 ? `1 venda que uma consultora avisou que não apareceu espera sua decisão no Bônus (${pend.mes}).`
      : `${pend.faltou} vendas que as consultoras avisaram que não apareceram esperam sua decisão no Bônus (${pend.mes}).`,
    acao: 'No Bônus, abra Disputas → Vendas que faltaram: a conferência da EVO já diz o motivo.', rota, chave: `bonus-faltou:${pend.mes}`, periodo: 'dia', valor: pend.faltou });
  if (pend.zerados > 0) l.push({ texto: pend.zerados === 1 ? `1 contrato com valor zerado espera sua decisão no Bônus (${pend.mes}).`
      : `${pend.zerados} contratos com valor zerado esperam sua decisão no Bônus (${pend.mes}).`,
    acao: 'No Bônus, abra Disputas → Contratos com valor zerado e decida se vale.', rota, chave: `bonus-zerados:${pend.mes}`, periodo: 'dia', valor: pend.zerados });
  return l;
}
