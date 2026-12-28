// Menu da Central: telas, grupos e ícones (sem tela, para dar para testar; app.js desenha).
// 03/12/2026 (Kaique: "Vamos seguir a opção A, por objetivo"): a aba Análises deixou de ser gaveta. Cada tela fica no grupo do
// objetivo que ela mede, com item, ícone e nome próprios: Conversão e Kanban em Trazer alunos, Professores em Manter alunos,
// Contatos da equipe, Bônus e Escala em Equipe, Retorno, o que cada lista trouxe e Relatórios em Resultados.
// Um ícone para cada significado. Pesquisa e esboço: docs/specs/2026-12-03-organizacao-menu-pesquisa.md.
// 06/12/2026 (Kaique: "pode colocar separado construa"): os treinos saíram do fim da tela Professores e viraram a tela Treinos dos
// alunos, com item próprio em Manter alunos — só onde a EVO manda treinos (temTreinos; o endereço abre sempre, a tela explica).
// 07/12/2026 (Kaique: "criar a secao de bonus dos professores"): papel novo professor. Ele vê só o Meu painel (as experimentais dele, quem
// comprou no mesmo dia e o bônus); qualquer outro endereço volta para lá. O gestor vê o mesmo painel pelo "Ver como professor".
// 07/12/2026 (Kaique: "Agora construa a parte de bônus dentro da central de tarefas. Vai desativar aquela aba separada."): o Bônus virou tela da Central (#/bonus, telas/bonus.js, a página do Bônus numa moldura); não abre mais
// outra área. Desenho: docs/specs/2026-12-07-bonus-na-central-design.md.
// 07/12/2026 (Kaique: "acho que o dos professores tem que ser separado ali da recepção, né? Então talvez ser bônus recepção, bônus professores"): o item Bônus virou Bônus recepção, e o bônus dos professores (antes um cartão no fim da tela
// Professores) ganhou item próprio logo abaixo: Bônus professores (telas/bonus-professores.js; só o gestor, sem depender do Bônus recepção).

export const ICONES = {
  visao: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  tarefas: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  inad: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  risco: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
  nf: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  escala: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  ind: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
  renov: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  rel_aluno: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  alvo: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  equipe: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  rel: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',   // baixar
  hist: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  conf: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  kanban: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',   // colunas do quadro
  funil: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',   // conversão
  halter: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>',   // treinos dos alunos
  professor: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M17 11l2 2 4-4"/>',   // professores
  medalha: '<circle cx="12" cy="8" r="6"/><path d="M8.2 13.2L7 22l5-3 5 3-1.2-8.8"/>',   // bônus recepção
  taca: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',   // bônus dos professores
  dinheiro: '<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',   // retorno em R$
  cartao: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',   // plano e pagamento (591)
  bandeira: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',   // primeiros passos
  balao: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',   // 09/12/2026: Feedbacks dos alunos
  prancheta: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 14l2 2 4-4"/>',   // painel do professor
  claquete: '<path d="M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8H4z"/><path d="M4 11L3 7l16-4 1 4L4 11zM8.5 5.6l2.5 3.6M13.5 4.4L16 8"/>',   // 22/12/2026: Estúdio
  cracha: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 17h8M10 3v2h4V3"/>',   // 11/12/2026: ponto da equipe (crachá)
};

// Grupos na ordem do menu. O título vazio (início) não aparece.
export const GRUPOS = { inicio: '', vendas: 'Trazer alunos', retencao: 'Manter alunos', cobranca: 'Cobrança', equipe: 'Equipe', resultados: 'Resultados', extras: 'Extras', ajustes: 'Ajustes' };

// Telas. quem: 'admin' | 'consultora' | 'todos' | 'super' (só o administrador geral) | 'professor' (só o professor; 'todos' não inclui ele). grupo: onde fica no menu (null = fora
// do menu, só por link). lista: é uma lista de contatos (a consultora só vê as listas em que tem algo). area: precisa do acesso
// a essa área. externo: o item abre outra área, não uma tela da Central. frase: embaixo do título, o que fazer na tela.
// soComTreinos: no menu só quando a academia tem treinos lidos da EVO (o endereço abre do mesmo jeito).
export const ROTAS = {
  painel: { titulo: 'Painel do gestor', modulo: 'painel', icone: 'visao', quem: 'admin', grupo: 'inicio', frase: 'O que pede sua atenção hoje e como a equipe está agora. Comece pela lista "Precisa da sua atenção".' },
  'meu-painel': { titulo: 'Meu painel', modulo: 'meu-painel', icone: 'prancheta', quem: 'professor', grupo: 'inicio', frase: 'Suas aulas experimentais do mês, quem comprou no mesmo dia e o seu bônus.' },
  'meu-dia': { titulo: 'Meu dia', modulo: 'meu-dia', icone: 'tarefas', quem: 'consultora', grupo: 'inicio', frase: 'O que fazer hoje, na ordem certa. Toque no botão verde e siga a lista.' },
  // Primeiros passos da academia nova (trilha do 1º acesso, 27/11/2026): no menu só enquanto a academia não foi ativada
  trilha: { titulo: 'Primeiros passos', modulo: 'trilha', icone: 'bandeira', quem: 'super', grupo: 'inicio', soNaTrilha: true, frase: 'Deixe a academia pronta em 8 passos. Pode parar e continuar depois de onde parou.' },
  'minhas-tarefas': { titulo: 'Todas as minhas tarefas', modulo: 'minhas-tarefas', icone: 'tarefas', quem: 'consultora', grupo: null, menu: 'meu-dia', frase: 'Todas as suas listas, separadas por situação.' },
  vendas: { titulo: 'Vendas', modulo: 'vendas', icone: 'alvo', quem: 'todos', grupo: 'vendas', lista: true, frase: 'Assinatura do contrato (todo dia útil) e ex-alunos que saíram há uns 3 ou 6 meses (toda segunda).' },
  'nao-fechou': { titulo: 'Por que não fechou?', modulo: 'nao-fechou', icone: 'nf', quem: 'todos', grupo: 'vendas', lista: true, frase: 'Interessados parados há 5 dias (sem experimental ou fez e não fechou), todo dia útil. Fale com cada um e escolha o motivo.' },
  kanban: { titulo: 'Kanban da WasFit', modulo: 'kanban', icone: 'kanban', quem: 'todos', grupo: 'vendas', frase: 'Os contatos do kanban da WasFit pelo tempo sem nenhuma ação: normal, atrasado e crítico.' },
  // (495, 17/12/2026) aberta pelo aviso "Cadastros da IA estão sem dona" (#/ia-sem-dona/<unidades>): quem são e onde trocar na WasFit
  'ia-sem-dona': { titulo: 'Cadastros da IA sem dona', modulo: 'ia-sem-dona', icone: 'kanban', quem: 'admin', grupo: null, menu: 'kanban', frase: 'Quem a IA cadastrou neste mês e ainda não tem dona: onde achar na WasFit e o que fazer.' },
  comercial: { titulo: 'Conversão da equipe', modulo: 'comercial', icone: 'funil', quem: 'todos', grupo: 'vendas', frase: 'Conversão da carteira de cada consultora (o que ela cadastrou + o que assumiu da IA), comparada entre elas e com o mês anterior; e o funil da IA.' },
  risco: { titulo: 'Risco de abandono', modulo: 'risco', icone: 'risco', quem: 'todos', grupo: 'retencao', lista: true, frase: 'Alunos que pararam de vir. Pergunte o motivo e convide para voltar.' },
  renovacao: { titulo: 'Renovação', modulo: 'renovacao', icone: 'renov', quem: 'todos', grupo: 'retencao', lista: true, frase: 'Contratos vencendo ou vencidos. Ofereça a renovação ou registre o motivo.' },
  relacionamento: { titulo: 'Relacionamento', modulo: 'relacionamento', icone: 'rel_aluno', quem: 'todos', grupo: 'retencao', lista: true, frase: 'Alunos novos e quem cancelou. Um contato atencioso faz a pessoa ficar.' },
  professores: { titulo: 'Professores', modulo: 'professores', icone: 'professor', quem: 'admin', grupo: 'retencao', frase: 'Quanto cada professor segura dos alunos dele e quantas aulas experimentais viram matrícula.' },
  treinos: { titulo: 'Treinos dos alunos', modulo: 'treinos', icone: 'halter', quem: 'admin', grupo: 'retencao', soComTreinos: true, frase: 'Quem está esperando o 1º treino, treino vencido, aluno sem professor e prazo longo. Comece pelo que pede atenção.' },
  feedbacks: { titulo: 'Feedbacks dos alunos', modulo: 'feedbacks', icone: 'balao', quem: 'admin', grupo: 'retencao', frase: 'O que os alunos contaram às consultoras. Guarde ou peça explicação a alguém da equipe; a resposta aprovada volta ao aluno pelo WhatsApp da unidade.' },
  inadimplencia: { titulo: 'Inadimplência', modulo: 'inadimplencia', icone: 'inad', quem: 'todos', grupo: 'cobranca', lista: true, frase: 'Quem está com a mensalidade atrasada. Mande a mensagem pelo botão do WhatsApp.' },
  desempenho: { titulo: 'Contatos da equipe', modulo: 'desempenho', icone: 'equipe', quem: 'todos', grupo: 'equipe', frase: 'Quem cumpriu o mínimo de contatos, quanto deu resultado e como cada uma está comparada com a equipe.',
    fraseSemComparacao: 'O seu mínimo de contatos e o que deu resultado, comparados com você mesma no período anterior.' },
  bonus: { titulo: 'Bônus recepção', modulo: 'bonus', icone: 'medalha', quem: 'todos', grupo: 'equipe', area: 'bonus', frase: 'Seu bônus do mês: vendas, semanas, contestações e ranking.' },
  'bonus-professores': { titulo: 'Bônus professores', modulo: 'bonus-professores', icone: 'taca', quem: 'admin', grupo: 'equipe', frase: 'Quanto cada professor recebe por compra no dia da aula experimental, e o que espera sua decisão (Vale ou Não vale).' },
  // EM PREPARAÇÃO (pedido do usuário, 16/11/2026): só o admin vê a Escala até ele dizer que está 100% pronta.
  // Para abrir para as consultoras: trocar quem para 'todos' e religar o cron (supabase/migrations/021_escala_pausar_lembretes.sql).
  escala: { titulo: 'Escala', modulo: 'escala', icone: 'escala', quem: 'admin', grupo: 'equipe', frase: 'Quem trabalha em cada fim de semana.' },
  // 11/12/2026 (Kaique: "criar dentro da central de tarefas um local para as meninas baterem um ponto"): o gestor vê o ponto aqui; a página
  // do celular da recepção é tarefas/ponto.html (sem login) e a consultora vê o dela no Meu dia.
  ponto: { titulo: 'Ponto', modulo: 'ponto', icone: 'cracha', quem: 'admin', grupo: 'equipe', frase: 'O que resolver no ponto, quem já chegou hoje e o espelho do mês de cada pessoa.' },
  retorno: { titulo: 'Retorno em R$', modulo: 'retorno', icone: 'dinheiro', quem: 'admin', grupo: 'resultados', frase: 'Quanto a equipe trouxe de volta em R$ com a Central.' },
  indicadores: { titulo: 'O que cada lista trouxe', modulo: 'indicadores', icone: 'ind', quem: 'admin', grupo: 'resultados', frase: 'O que cada lista trouxe de verdade, os motivos e o que os números dizem.' },
  relatorios: { titulo: 'Relatórios', modulo: 'relatorios', icone: 'rel', quem: 'admin', grupo: 'resultados', frase: 'Escolha o período e baixe em PDF, Excel ou CSV.' },
  'lista-fazer': { titulo: 'Lista a fazer', modulo: 'lista-fazer', icone: 'lista', quem: 'todos', grupo: 'extras', lista: true, frase: 'Listas extras montadas pelo gestor.' },
  // 22/12/2026 (Kaique): pedidos de vídeo e imagem feitos no Mac dele; no menu só na academia que o dono liberou (soComEstudio)
  estudio: { titulo: 'Estúdio', modulo: 'estudio', icone: 'claquete', quem: 'admin', grupo: 'extras', soComEstudio: true, frase: 'Peça vídeos e imagens para o Instagram com a cara da academia e receba pronto aqui.' },
  historico: { titulo: 'Histórico', modulo: 'historico', icone: 'hist', quem: 'admin', grupo: 'ajustes', frase: 'Tudo o que foi feito na plataforma: quem fez, quando e o quê.' },
  configuracoes: { titulo: 'Configurações', modulo: 'configuracoes', icone: 'conf', quem: 'admin', grupo: 'ajustes', frase: 'Equipe, unidades e grupos, mensagens, WhatsApp e a conexão com a EVO.' },
  // 591 (27/12/2026): plano do WasFit Hub, faturas e troca de plano. Também na academia só com o Estúdio (para poder subir).
  plano: { titulo: 'Plano e pagamento', modulo: 'plano', icone: 'cartao', quem: 'admin', grupo: 'ajustes', tambemSoEstudio: true, frase: 'Seu plano, as faturas e a troca de plano.' },
};

// quem pode abrir a tela (perfil = { ehAdmin, souSuper, temBonus, ehProfessor }). O professor (ou o gestor vendo como professor) abre só as
// telas de professor; ninguém mais abre essas.
export function podeVer(r, { ehAdmin, souSuper, temBonus, ehProfessor } = {}) {
  if (ehProfessor) return r.quem === 'professor';
  if (r.quem === 'professor') return false;
  if (r.area === 'bonus' && !temBonus) return false;
  return r.quem === 'todos' || (r.quem === 'super' ? !!(ehAdmin && souSuper) : (r.quem === 'admin') === !!ehAdmin);
}

// Itens do menu, na ordem dos grupos. trilha: a academia ainda não foi ativada (mostra "Primeiros passos"). temTreinos: a academia
// tem treinos lidos da EVO (mostra "Treinos dos alunos"). soEstudio: a academia comprou só o Estúdio, ou o Coordenador está suspenso (cobranca-regras.js).
export function itensDoMenu({ ehAdmin, souSuper, temBonus, trilha = false, temTreinos = false, temEstudio = false, ehProfessor = false, soEstudio = false } = {}) {
  const ordem = Object.keys(GRUPOS);
  return Object.entries(ROTAS)
    .filter(([, r]) => r.grupo && podeVer(r, { ehAdmin, souSuper, temBonus, ehProfessor }) && (!r.soNaTrilha || trilha) && (!r.soComTreinos || temTreinos) && (!r.soComEstudio || temEstudio))
    .filter(([, r]) => !soEstudio || r.soComEstudio || r.tambemSoEstudio)   // 27/12/2026 (Asaas): academia só com o Estúdio vê só o Estúdio (e o plano, 591)
    .sort(([, a], [, b]) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo))   // sort estável: dentro do grupo, a ordem de ROTAS
    .map(([rota, r]) => ({ rota, titulo: r.titulo, icone: r.icone, grupo: r.grupo, tituloGrupo: GRUPOS[r.grupo], href: r.externo || `#/${rota}`, externo: !!r.externo }));
}

// Endereços antigos que continuam valendo (links salvos, favoritos). Devolve a rota nova, '' para a tela inicial do perfil,
// ou null quando a rota não é antiga.
const ABAS_ANALISES = { comercial: 'comercial', kanban: 'kanban', equipe: 'desempenho', resultados: 'indicadores', professores: 'professores', retorno: 'retorno' };
export function rotaAntiga(rota, aba) {
  if (rota === 'analises') return ABAS_ANALISES[aba] || 'comercial';
  if (rota === 'insights') return 'indicadores';
  if (rota === 'visao-geral') return '';
  return null;
}

// A consultora só vê as listas de contato em que tem algo (a aberta agora não some). Telas que não são lista ficam sempre.
export function escondeNoMenu(rota, { ehAdmin, temTarefa, aberta }) {
  return !ehAdmin && !!ROTAS[rota]?.lista && !temTarefa && !aberta;
}

// O número ao lado de um item do menu pode juntar mais de uma lista (ex.: Vendas = assinatura do contrato + ex-alunos). 27/12/2026
// (documento do Felipe): ao passar o mouse, a divisão. porLista = { controle: contatos em aberto }; só quando junta 2+ listas com algo.
export function tituloContador(porLista, nomes = {}) {
  const partes = Object.entries(porLista || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return partes.length < 2 ? '' : partes.map(([c, n]) => `${n} em ${nomes[c] || c}`).join(' + ');
}
