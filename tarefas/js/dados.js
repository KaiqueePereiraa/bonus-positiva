// Acesso a dados da Central. Toda leitura/escrita passa por aqui (as telas não falam com o Supabase).
// Escritas usam as funções do banco (supabase/migrations/005_funcoes.sql), que conferem permissão.
import { sb } from '../../shared/sessao.js?v=20261231171449';
import { extensaoDoMime } from './ponto-justificativa-regras.js?v=20261231171449';
import { nomesUnicos } from './estudio-regras.js?v=20261231171449';
import { todasAsLinhas } from './paginas.js?v=20261231171449';   // 25/12: o servidor corta em 1000 linhas; leituras de itens e tarefas vêm em páginas
import { academiaDaAba, conferirAcademia, EVENTO_OUTRA_ACADEMIA } from './academia-da-aba.js?v=20261231171449';

const ok = ({ data, error }) => { if (error) throw error; return data; };
// "Ver como consultora" (coordenador): as leituras usam os dados dela e NADA é salvo (rpc e escritas recusam).
// (03/12/2026) A trava fica também na página (globalThis): depois de uma publicação, uma aba aberta antes carrega uma 2ª cópia deste
// arquivo (endereço com a versão nova) para cada tela ainda não aberta; essa cópia começa travada se a página está no "ver como".
let comoId = globalThis.__centralVerComo || null;
export const verComo = (id) => { comoId = id || null; globalThis.__centralVerComo = comoId; };
export const vendoComo = () => comoId;
export const MSG_SO_OLHAR = 'Você está vendo como consultora: neste modo nada é salvo e o WhatsApp não abre.';
// (07/12/2026) "Ver como professor" (gestor): o painel do professor pelo nome dele na agenda da EVO; também só para olhar.
let comoProf = globalThis.__centralVerComoProf || null;
export const verComoProfessor = (nome) => { comoProf = nome || null; globalThis.__centralVerComoProf = comoProf; };
export const vendoComoProfessor = () => comoProf;
export const MSG_SO_OLHAR_PROF = 'Você está vendo como professor: neste modo nada é salvo e as contestações não são enviadas.';
const SO_LEITURA = new Set(['minhas_unidades_coord', 'vitorias_equipe', 'listar_equipe', 'desempenho', 'painel_gestor', 'retorno_mes', 'escala_periodo', 'meu_dia_como', 'minha_meta_semana_como', 'desempenho_comercial', 'meu_kanban', 'minha_fila_espera', 'controles_da_conta', 'bonus_config_ler', 'nomes_vendas_evo', 'bonus_planos_evo', 'bonus_pendencias',
  'painel_pessoas', 'kanban_contatos', 'comercial_pessoas', 'saldo_pessoas', 'kanban_espera_contatos',   // 237/238/239: listas dos números clicáveis (só leitura)
  'retorno_pessoas',   // 553: quem forma cada número do Retorno em R$ (só leitura)
  'meu_painel_professor', 'minha_conta', 'minha_lista_professor',   // 312/314: painel e lista de 15 dias do professor (ver como professor)
  'professor_o_que_fazer',   // 470: o "O que fazer agora" do professor (a mesma lista do aviso das 7h)
  'feedbacks_dos_itens', 'feedback_lista', 'feedback_pessoas', 'feedback_historico',   // 353: retornos dos alunos (leitura; a tela atualiza a situação dos envios)
  'recessos_da_conta', 'recessos_agora',   // 602: férias e recesso (a aba de Configurações e o aviso do Painel)
  'tem_bonus']);   // 07/12: o Bônus está ligado nesta academia? (item Bônus do menu, também no "ver como")
const travar = () => { if (comoProf) throw new Error(MSG_SO_OLHAR_PROF); if (comoId) throw new Error(MSG_SO_OLHAR); };
// (25/12/2026, auditoria ver mais #14, "Master com duas abas") a academia ativa da equipe WasFit é uma só, no servidor: entrar em outra
// academia em outra aba muda a de todas. Antes de gravar, a aba da equipe confere se a academia ainda é a que ela abriu (minhaConta,
// guardada na página como o "ver como"); se mudou, nada é gravado e a Central para a aba e explica (app.js). Quem é da academia não lê
// nada a mais. Regra: academia-da-aba.js.
let lendoConta = null;
const contaAgora = () => (lendoConta ??= sb.rpc('minha_conta').then(ok).finally(() => { lendoConta = null; }));
export async function conferirAcademiaDaAba() {
  try { await conferirAcademia(globalThis.__centralConta, contaAgora); }
  catch (e) {
    if (e?.outraAcademia && typeof globalThis.dispatchEvent === 'function') globalThis.dispatchEvent(new Event(EVENTO_OUTRA_ACADEMIA));
    throw e;
  }
}
const rpc = async (nome, args) => {
  if ((comoId || comoProf) && !SO_LEITURA.has(nome)) travar();
  if (!SO_LEITURA.has(nome)) await conferirAcademiaDaAba();
  return ok(await sb.rpc(nome, args));
};

// ── Leituras ──
export const equipe = () => rpc('listar_equipe');
// coordenador: unidades marcadas + as do mesmo grupo de unidades
export const minhasUnidadesCoord = () => rpc('minhas_unidades_coord');
// histórico de ações (quem fez o quê); o banco só devolve as unidades que o coordenador pode ver
export const historico = (de, ate, unidade) => rpc('historico', { p_de: de, p_ate: ate, p_unidade: unidade || null });
// 26/11 (isolamento 1.4): as mensagens das listas são por academia — a RPC devolve a config da academia ativa (ou a padrão)
export const controles = async () => (await rpc('controles_da_conta')) || [];
// 592 (27/12/2026): unidade desativada some das telas (a tela Plano e pagamento usa plano_estado().unidades_lista)
export const unidades = async () => ok(await sb.from('unidades').select('*').is('desativada_em', null).order('ordem'));
export const salvarUnidade = async (id, campos) => ok(await sb.from('unidades').update(campos).eq('id', id));
// (21/12/2026, 498) comparação entre as consultoras ligada/desligada na unidade (o banco confere se a pessoa coordena a unidade)
export const salvarComparacao = (unidade, ligada) => rpc('unidade_comparacao_salvar', { p_unidade: unidade, p_ligada: ligada });
export const motivos = async () => ok(await sb.from('motivos').select('*').order('ordem'));
export const feriados = async () => ok(await sb.from('feriados').select('*').order('data'));

// Tarefas com status calculado (view tarefas_status). RLS já filtra para a consultora.
export async function tarefas({ controle, responsavel, desde, ate, importacao, unidade } = {}) {
  return todasAsLinhas(() => { let q = sb.from('tarefas_status').select('*').order('prazo', { ascending: false });
    if (controle) q = q.eq('controle_id', controle);
    if (unidade) q = q.eq('unidade', unidade);
    if (responsavel) q = q.eq('responsavel_id', responsavel);
    if (importacao) q = q.eq('importacao_id', importacao);
    if (desde) q = q.gte('prazo', desde);
    if (ate) q = q.lte('prazo', ate);
    return q; });
}

export const tarefa = async (id) => ok(await sb.from('tarefas_status').select('*').eq('id', id).maybeSingle());

export const item = async (id) => ok(await sb.from('itens').select('*').eq('id', id).maybeSingle());

export const itensDaTarefa = (tarefaId) =>
  todasAsLinhas(() => sb.from('itens').select('*').eq('tarefa_id', tarefaId).order('ordem'));

export const itensDaImportacao = (importacaoId) =>
  todasAsLinhas(() => sb.from('itens').select('*').eq('importacao_id', importacaoId).order('ordem'));

export const semResponsavel = (importacaoId) =>
  todasAsLinhas(() => sb.from('itens').select('*').eq('importacao_id', importacaoId).is('responsavel_id', null).order('ordem'));

// "Sem responsável" do Por que não fechou? que a consultora enxerga (RLS); para o admin, todos.
export const semResponsavelVisiveis = () =>
  todasAsLinhas(() => sb.from('itens').select('*').eq('controle_id', 'nao_fechou').is('responsavel_id', null).order('ordem'));

export async function importacoes(controle, { limite = 20, unidade } = {}) {
  let q = sb.from('importacoes').select('*').eq('controle_id', controle).is('desfeita_em', null);
  if (unidade) q = q.eq('unidade', unidade);
  return ok(await q.order('referencia_inicio', { ascending: false }).limit(limite));
}

// Itens para análises (indicadores, insights, relatórios), com o prazo da tarefa.
// Contatos feitos no período (inadimplência, risco, não fechou) com o resultado conferido na EVO.
export async function itensComResultado({ desde, ate, unidade }) {
  // (11/12/2026) código, nome e data do resultado: cada número de "O que cada lista trouxe" abre a lista de quem está nele
  return todasAsLinhas(() => { let q = sb.from('itens').select('id, evo_id, nome, controle_id, responsavel_id, feito_em, resultado, resultado_em, resultado_valor, tarefas!inner(unidade, cancelada_em)')
    .is('tarefas.cancelada_em', null).in('controle_id', ['inadimplencia', 'risco', 'nao_fechou', 'renovacao_vencer', 'renovacao_venceu', 'experimental_pos', 'lead_novo', 'cancelou', 'ex_alunos', 'assinatura']).not('feito_em', 'is', null);
  if (desde) q = q.gte('feito_em', `${desde}T00:00:00-03:00`);
  if (ate) q = q.lte('feito_em', `${ate}T23:59:59-03:00`);
  if (unidade) q = q.eq('tarefas.unidade', unidade);
  return q; });
}

// Contatos feitos hoje (para o Painel: último contato de cada consultora). Só o admin lê os de todas.
export async function contatosHoje(hoje) {
  const linhas = await todasAsLinhas(() => sb.from('itens').select('feito_por, feito_em').not('feito_por', 'is', null)
    .gte('feito_em', `${hoje}T00:00:00-03:00`));
  const por = {};
  for (const l of linhas) {
    const x = por[l.feito_por] ??= { n: 0, ultimo: null };
    x.n++;
    if (!x.ultimo || l.feito_em > x.ultimo) x.ultimo = l.feito_em;
  }
  return por;
}

export async function itensPeriodo({ controle, desde, ate, unidade }) {
  return todasAsLinhas(() => { let q = sb.from('itens').select('*, tarefas!inner(prazo, periodo_inicio, responsavel_id, cancelada_em, unidade)')
    .is('tarefas.cancelada_em', null);
  if (controle) q = q.eq('controle_id', controle);
  if (desde) q = q.gte('tarefas.prazo', desde);
  if (ate) q = q.lte('tarefas.prazo', ate);
  if (unidade) q = q.eq('tarefas.unidade', unidade);
  return q; });
}

// Todos os interessados das listas escolhidas (inclui quem ainda não tem consultora) — relatório da diretoria.
export async function itensDasImportacoes(ids) {
  if (!ids.length) return [];
  return todasAsLinhas(() => sb.from('itens').select('*').eq('controle_id', 'nao_fechou').in('importacao_id', ids).order('ordem'));
}

// Listas a fazer (título, explicação, prazo). A consultora só enxerga as listas em que tem contatos (RLS).
export async function listasFazer({ unidade } = {}) {
  let q = sb.from('listas_fazer').select('*').order('criada_em', { ascending: false });
  if (unidade) q = q.eq('unidade', unidade);
  return ok(await q);
}
export const editarListaFazer = async (id, campos) => travar() ?? ok(await sb.from('listas_fazer').update(campos).eq('id', id));

// ── Ações da consultora ──
export const marcar = (id) => rpc('marcar_enviada', { p_item: id });
// Lista a fazer: marca como feito e guarda a observação (opcional); chamar de novo atualiza a observação.
export const salvarObservacao = (id, observacao) => rpc('salvar_observacao', { p_item: id, p_obs: observacao || null });
export const marcarListaItem = (id, observacao) => rpc('marcar_lista_item', { p_item: id, p_obs: observacao || null });
// Risco de abandono: marca com observação e tipo do aluno (gympass_convenios | beneficio_colaborador | vazio).
// Com tipo, o aluno fica registrado e sai das próximas listas; chamar de novo atualiza.
export const marcarRisco = (id, observacao, classe) =>
  rpc('marcar_risco_item', { p_item: id, p_observacao: observacao || null, p_classe: classe || null });
export const riscoExcecoes = async (unidade) =>
  ok(await sb.from('risco_excecoes').select('*').eq('unidade', unidade).order('criado_em', { ascending: false }));
export const removerExcecaoRisco = (id) => rpc('remover_excecao_risco', { p_id: id });
export const desmarcar = (id) => rpc('desmarcar', { p_item: id });
export const assumir = (id) => rpc('assumir_item', { p_item: id });
export const salvarMotivo = (id, motivo, texto, observacao) =>
  rpc('salvar_motivo', { p_item: id, p_motivo: motivo, p_texto: texto, p_observacao: observacao });

// ── Arquivos ──
export async function enviarArquivo(controle, userId, arquivo) {
  const nome = arquivo.name.replace(/[^\w.\-]+/g, '_');
  const caminho = `${controle}/${userId}/${Date.now()}-${nome}`;
  travar();
  ok(await sb.storage.from('importacoes').upload(caminho, arquivo, { upsert: false }));
  return caminho;
}

export async function linkArquivo(caminho) {
  const { signedUrl } = ok(await sb.storage.from('importacoes').createSignedUrl(caminho, 120, { download: true }));
  return signedUrl;
}

// ── Importações ──
export const importarRisco = (unidade, data, caminho, nome, registros, proximoPonteiro) =>
  rpc('importar_risco', { p_unidade: unidade, p_data: data, p_arquivo_path: caminho, p_arquivo_nome: nome, p_registros: registros, p_proximo_ponteiro: proximoPonteiro });
export const importarNaoFechou = (unidade, ano, mes, caminho, nome, registros) =>
  rpc('importar_nao_fechou', { p_unidade: unidade, p_ano: ano, p_mes: mes, p_arquivo_path: caminho, p_arquivo_nome: nome, p_registros: registros });
export const importarInadimplencia = (tarefaId, caminho, nome, registros) =>
  rpc('importar_inadimplencia', { p_tarefa: tarefaId, p_arquivo_path: caminho, p_arquivo_nome: nome, p_registros: registros });
export const importarListaFazer = (unidade, titulo, instrucoes, prazo, mensagem, caminho, nome, registros) =>
  rpc('importar_lista_fazer', { p_unidade: unidade, p_titulo: titulo, p_instrucoes: instrucoes, p_prazo: prazo, p_mensagem: mensagem || null,
    p_arquivo_path: caminho, p_arquivo_nome: nome, p_registros: registros });
// Lista própria da consultora (só dela, sem divisão): migration 016.
export const importarListaFazerPropria = (titulo, instrucoes, prazo, mensagem, caminho, nome, registros) =>
  rpc('importar_lista_fazer_propria', { p_titulo: titulo, p_instrucoes: instrucoes, p_prazo: prazo, p_mensagem: mensagem || null,
    p_arquivo_path: caminho, p_arquivo_nome: nome, p_registros: registros });
export const desfazerListaPropria = (id) => rpc('desfazer_lista_propria', { p_importacao: id });
export const desfazerImportacao = (id) => rpc('desfazer_importacao', { p_importacao: id });
// Gestor: muda o prazo da Lista a fazer (de uma consultora ou de todas com contatos em aberto). Devolve quantas mudaram.
export const mudarPrazoLista = (importacao, prazo, tarefa = null) => rpc('lista_mudar_prazo', { p_importacao: importacao, p_prazo: prazo, p_tarefa: tarefa });

// ── Ações do admin ──
export const dividirSemResponsavel = (importacaoId) => rpc('dividir_sem_responsavel', { p_importacao: importacaoId });
export const moverItem = (id, para) => rpc('mover_item', { p_item: id, p_para: para });
// Remove um interessado do "Por que não fechou?" (ex.: cadastro duplicado). Só admin; fica registrado em `eventos`.
export const excluirInteressado = (id) => rpc('excluir_item_nao_fechou', { p_item: id });
export const trocarPlantao = (tarefaId, nova) => rpc('trocar_plantao', { p_tarefa: tarefaId, p_nova: nova });
export const garantirInadimplencia = () => rpc('garantir_inadimplencia');

// Convite por e-mail (Edge Function convidar-usuario, só admin). O link leva à tela de criar senha.
export async function convidar(email, perfil) {
  await conferirAcademiaDaAba();   // o convite entra na academia ativa (#14)
  const redirectTo = new URL('../index.html', location.href).href;
  const { data, error } = await sb.functions.invoke('convidar-usuario', { body: { email, perfil, redirectTo } });
  if (error) {
    const detalhe = await error.context?.json?.().catch(() => null);
    throw new Error(detalhe?.erro || 'Não foi possível enviar o convite.');
  }
  return data;
}

// Conexão privada com a EVO (Edge Function `evo`, só admin). O DNS e o token ficam nos segredos da função;
// daqui só saem pedidos e só voltam contagens (nunca dados de alunos nem a chave).
export async function evoAcao(acao, extra = {}) {
  await conferirAcademiaDaAba();   // a função usa a academia ativa (#14)
  const { data, error } = await sb.functions.invoke('evo', { body: { acao, ...extra } });
  if (error) {
    const detalhe = await error.context?.json?.().catch(() => null);
    throw new Error(detalhe?.erro || 'Não foi possível falar com a função da EVO.');
  }
  return data;
}
export const testarEvo = () => evoAcao('ping');
// Chave da EVO de cada unidade (plano A, 02/12/2026): vai daqui direto para a função `evo-chave`, que testa na EVO e guarda no
// cofre do banco; nunca volta. Resposta 200 devolve o corpo como veio (ok verdadeiro ou falso, precisa_filial, rotinas);
// só os outros status viram erro, com a frase da função.
export async function evoChave(acao, extra = {}) {
  await conferirAcademiaDaAba();   // a chave vai para a academia ativa (#14)
  const { data, error } = await sb.functions.invoke('evo-chave', { body: { acao, ...extra } });
  if (error) {
    const detalhe = await error.context?.json?.().catch(() => null);
    throw new Error(detalhe?.erro || 'Não foi possível falar com a plataforma agora. Tente de novo em instantes.');
  }
  return data;
}
// estado da chave de cada unidade (nunca a chave): o banco só mostra ao administrador geral, e só as unidades da academia dele
export const evoChaves = async () => ok(await sb.from('evo_chaves').select('unidade, origem, instalada_em, testada_em, teste_ok, teste_erro'));
// Painel do gestor e Retorno do mês (números agregados, só admin)
export const painelGestor = () => rpc('painel_gestor', {});
// (345, 07/12/2026) a lista única do "Precisa da sua atenção" (a mesma do Resumo da Central das 22h); unidade = a escolhida no topo
// (347) comercial = a conversão que a tela já leu (desempenho_comercial do mês atual): o banco não lê de novo (na Acqua leva ~6 s e o site
// corta cada chamada em 8 s); SEM_COMERCIAL = a tela não mostra os avisos de conversão; sem o argumento, o banco lê tudo
export const SEM_COMERCIAL = { pular: true };
export const atencaoLista = (unidade, comercial) => rpc('atencao_lista', { p_unidade: unidade || null, ...(comercial !== undefined ? { p_comercial: comercial } : {}) });
// (532) os contratos de meta da semana de uma consultora: o número do aviso "não chega à Meta real" (só o coordenador dela)
export const metaSemanaContratos = (perfil) => rpc('meta_semana_contratos', { p_user: perfil });
SO_LEITURA.add('meta_semana_contratos');
// (554) quem está no número de um dos cinco avisos da auditoria (fila-lenta, lista-sem-retorno, saidas-alta, novo-sem-vir, saidas-sem-lista)
export const atencaoPessoas = (chave) => rpc('atencao_pessoas', { p_chave: chave });
SO_LEITURA.add('atencao_pessoas');
// (346) professor que parou de montar treino: a resposta do gestor (saiu | ferias | continua) e o desfazer (super ou coordenador da unidade;
// o banco confere); as respostas guardadas (a regra de acesso mostra só as das unidades da pessoa) — onde se desfaz o "Férias"
export const professorSituacao = (unidade, idProfessor, situacao) => rpc('professor_situacao_marcar', { p_unidade: unidade, p_id_professor: Number(idProfessor), p_situacao: situacao });
export const professorSituacaoDesfazer = (unidade, idProfessor) => rpc('professor_situacao_desfazer', { p_unidade: unidade, p_id_professor: Number(idProfessor) });
export const professoresSituacao = async () => ok(await sb.from('professores_situacao').select('unidade, id_professor, professor, situacao, marcado_em').order('marcado_em', { ascending: false }));
// (03/12/2026, números clicáveis, 237) os contatos que formam um número do Painel: N linhas para o número N (pedido de painel-regras.js)
export const painelPessoas = (p) => rpc('painel_pessoas', { p_numero: p.numero, p_unidades: p.unidades || null, p_controles: p.controles || null,
  p_consultora: p.consultora || null, p_tarefas: p.tarefas || null, p_periodo: p.periodo || null, p_situacao: p.situacao || null });
// pendências do Bônus (vendas que faltaram e contratos com valor zerado esperando o coordenador) — 01/12/2026
export const bonusPendencias = () => rpc('bonus_pendencias', {});
// a academia de quem está logado (nome e logos para o topo da plataforma WasFit)
export const minhaConta = async () => {
  const c = await rpc('minha_conta', {});
  if (!globalThis.__centralConta) globalThis.__centralConta = academiaDaAba(c);   // (#14) a academia que esta aba abriu
  return c;
};
// (07/12/2026) Bônus na Central: true = quem está logado tem o Bônus E a academia ativa está com o Bônus ligado (o login fazia isto antes)
export const temBonusAcademia = () => rpc('tem_bonus', {});
export const contaSalvarLicenca = (vence, plano) => rpc('conta_salvar_licenca', { p_vence: vence || null, p_plano: plano || null });
// Plano do dia
export const justificativaPendente = () => rpc('justificativa_pendente', {});
export const justificarDia = (data, texto, naoTrabalhei) => rpc('justificar_dia', { p_data: data, p_texto: texto, p_nao_trabalhei: !!naoTrabalhei });
export const meuDia = () => (comoId ? rpc('meu_dia_como', { p_user: comoId }) : rpc('meu_dia', {}));
// contatos que ELA fez hoje, por lista (missões do Meu dia). Resolvidos sozinhos pela EVO têm feito_por vazio: não contam.
export async function meusFeitosHojePorLista(userId, hoje) {
  const linhas = await todasAsLinhas(() => sb.from('itens').select('tarefa_id').eq('feito_por', userId).gte('feito_em', `${hoje}T00:00:00-03:00`));
  const por = {};
  for (const l of linhas) por[l.tarefa_id] = (por[l.tarefa_id] || 0) + 1;
  return por;
}
// contatos DELA que deram certo (conferidos pela EVO de madrugada): nome, tipo e quando
export async function meusResultados(userId) {
  const linhas = await todasAsLinhas(() => sb.from('itens').select('id,nome,controle_id,resultado,resultado_registrado_em').eq('feito_por', userId)
    .in('resultado', ['voltou', 'pagou', 'matriculou', 'renovou']).order('resultado_registrado_em', { ascending: false }));
  return linhas.map((l) => ({ ...l, quando: l.resultado_registrado_em }));
}
// vitórias da equipe (mesma unidade; o coordenador vê todas) e 👏 — migração 049
export const vitoriasEquipe = (dias = 7) => rpc('vitorias_equipe', { p_dias: dias });
export const aplaudir = (item) => rpc('aplaudir', { p_item: item });
export const aplaudirDia = (consultora, dia) => rpc('aplaudir_dia', { p_consultora: consultora, p_dia: dia });   // migração 050
// recorde pessoal: maior número de contatos DELA num dia antes de hoje, por todo o histórico de itens (o fechamento
// diário só existe desde 17/11/2026, então ele sozinho daria um recorde baixo demais)
export async function meuRecordeDia(userId, hoje) {
  const linhas = await todasAsLinhas(() => sb.from('itens').select('feito_em').eq('feito_por', userId).not('feito_em', 'is', null)
    .lt('feito_em', `${hoje}T00:00:00-03:00`));
  const porDia = {};
  for (const l of linhas) { const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(l.feito_em)); porDia[d] = (porDia[d] || 0) + 1; }
  return Object.values(porDia).reduce((m, n) => Math.max(m, n), 0);
}
// dias úteis já fechados da consultora (sequência e conquistas do Meu dia); RLS só deixa ler os próprios
export const meusDias = async (userId) => ok(await sb.from('dias_consultora').select('data,minimo,feitos,bateu,trabalhou,adiantou')
  .eq('consultora_id', userId).order('data', { ascending: false }).limit(800));
// Desempenho comercial do mês (conversão de quem cadastrou, comparada com a equipe e com o mês anterior)
export const desempenhoComercial = (mes) => rpc('desempenho_comercial', { p_mes: mes, p_como: comoId || null });
// (11/12/2026, 406) rematrículas e renovações de cada consultora no Bônus do mês: só o gestor (no "ver como" não há tabela da equipe)
export const bonusRemRen = (mes) => (comoId || comoProf ? Promise.resolve(null) : rpc('bonus_rem_ren', { p_mes: mes }));
// Kanban da WasFit espelhado e conversão por professor (gestor)
export const kanbanWasfit = () => rpc('kanban_wasfit', {});
// (238, números clicáveis) todos os contatos do kanban (sem o celular), para o "N no kanban" de cada consultora
export const kanbanContatos = () => rpc('kanban_contatos', {});
// (239) a fila de espera inteira do kanban (sem o celular), para o "N contatos esperando na fila" de "Precisa da sua atenção"
export const kanbanEspera = () => rpc('kanban_espera_contatos', {});
// (238) quem forma um número que vem da EVO (comercial: oportunidades/vendas; saldo: quem entrou/saiu): códigos do banco + nomes da EVO
// na hora, pela Edge Function pessoas-evo (não ficam guardados). pedido = { tipo, mes, unidades|unidade, lista, periodo?, dono? }
export async function pessoasEvo(pedido) {
  const { data, error } = await sb.functions.invoke('pessoas-evo', { body: pedido });
  if (error) {
    const detalhe = await error.context?.json?.().catch(() => null);
    throw new Error(detalhe?.erro || 'Não foi possível buscar a lista.');
  }
  return data;
}
// Aba Professores: retenção dos alunos das turmas e conversão da aula experimental, por professor
export const professoresPainel = (mes) => rpc('professores_painel', { p_mes: mes });
// Treinos por professor (plano E, 02/12/2026): unidades de academia com treinos lidos da EVO (só o gestor)
export const professoresTreinos = (mes) => rpc('professores_treinos', { p_mes: mes });
// 06/12/2026: a academia tem treinos lidos da EVO? (item "Treinos dos alunos" no menu; consultora = falso)
export const professoresTemTreinos = () => rpc('professores_tem_treinos', {});
// "As duas": professores com o tipo automático e o escolhido (Configurações → Professores)
export const professoresTipos = () => rpc('professores_tipos', {});
// "Ver alunos" de um professor (Edge Function professores-alunos, só o gestor): códigos do banco + nomes da EVO na hora (não guardados).
// modo: 'grade' | 'carteira' (academia "As duas"); lista: 'treino_vencido' | 'sem_treino' | 'sem_professor' (cartão Treinos)
// todos (235, números clicáveis): a unidade inteira — os totais do topo do cartão (o professor não vai)
export async function professoresAlunos(mes, unidade, professor, { modo, lista, todos } = {}) {
  const { data, error } = await sb.functions.invoke('professores-alunos', { body: { mes, unidade, professor, ...(modo ? { modo } : {}), ...(lista ? { lista } : {}), ...(todos ? { todos: true } : {}) } });
  if (error) {
    const detalhe = await error.context?.json?.().catch(() => null);
    throw new Error(detalhe?.erro || 'Não foi possível buscar a lista de alunos.');
  }
  return data;
}
// ── Bônus dos professores (migrações 310–313, 07/12/2026) ──
// professores da agenda da EVO (últimos 90 dias) e quem já tem usuário: Configurações → Usuários e "Ver como professor" (só o gestor)
export const professoresDaAgenda = () => rpc('professores_da_agenda', {});
// painel do professor (ele mesmo; o gestor pelo "ver como professor")
export const meuPainelProfessor = (mes) => rpc('meu_painel_professor', { p_mes: mes || null, p_como: comoProf });
// cartão "Bônus dos professores" (gestor): por professor e unidade, contestações e planos não lidos
export const professoresBonusGestor = (mes) => rpc('professores_bonus_gestor', { p_mes: mes || null });
export const professoresBonusPendencias = () => rpc('professores_bonus_pendencias', {});
export const professoresBonusConfig = () => rpc('professores_bonus_config', {});
export const professoresBonusConfigSalvar = (bonus, contato) =>
  rpc('professores_bonus_config_salvar', { p_bonus: bonus ?? null, p_contato: contato ?? null });
// professor: "Esta não foi minha" (tipo nao_foi_minha) e "Faltou uma experimental minha" (tipo faltou); do dia 1º ao 10
export const professoresBonusContestar = ({ tipo, mes, unidade, data, hora, idProspect, texto, professorCerto }) =>
  rpc('professores_bonus_contestar', { p_tipo: tipo, p_mes: mes, p_unidade: unidade, p_data: data, p_hora: hora || null,
    p_id_prospect: idProspect ? Number(idProspect) : null, p_texto: texto || null, p_professor_certo: professorCerto || null });
export const professoresBonusDecidir = (id, vale, { motivo, professor, idProspect } = {}) =>
  rpc('professores_bonus_decidir', { p_id: id, p_vale: !!vale, p_motivo: motivo || null, p_professor: professor || null,
    p_id_prospect: idProspect ? Number(idProspect) : null });
export const professoresBonusDecidirPlano = ({ mes, unidade, idProspect, data, vale, motivo }) =>
  rpc('professores_bonus_decidir_plano', { p_mes: mes, p_unidade: unidade, p_id_prospect: Number(idProspect), p_data: data, p_vale: !!vale, p_motivo: motivo || null });
// a lista por trás de cada número (Edge Function professores-bonus-nomes): códigos do banco + nomes da EVO na hora (não guardados).
// pedido = { mes, lista, unidade?, professor?, data? }; o professor recebe só o primeiro nome
export async function professoresBonusNomes(pedido) {
  const { data, error } = await sb.functions.invoke('professores-bonus-nomes', { body: { ...pedido, ...(comoProf ? { como: comoProf } : {}) } });
  if (error) {
    const detalhe = await error.context?.json?.().catch(() => null);
    throw new Error(detalhe?.erro || 'Não foi possível buscar a lista.');
  }
  return data;
}
// (14/12/2026) a mesma lista, só com os códigos EVO (sem a EVO): o relatório de pagamento dos professores usa quando a função dos nomes falha
export const professoresBonusLista = ({ mes, lista, professor, unidade }) =>
  rpc('professores_bonus_lista', { p_mes: mes, p_unidade: unidade || null, p_professor: professor || null, p_lista: lista, p_como: null, p_data: null });
// Lista de 15 dias do professor (314, "Contato pelo professor", começa desligada): a lista dele (o gestor vê como, só olhando),
// marcar o contato (só o professor de verdade; no "ver como" o travar recusa antes) e os números do gestor por professor
export const minhaListaProfessor = () => rpc('minha_lista_professor', { p_como: comoProf });
// 470 (14/12/2026): o "O que fazer agora" do professor vem do banco (a mesma lista do aviso das 7h no WhatsApp)
export const professorOQueFazer = () => rpc('professor_o_que_fazer', { p_como: comoProf });
// 471 (14/12/2026): aviso do professor no WhatsApp (Configurações → Professores; ligar e o horário só o gestor geral; véspera desde a 476)
export const professoresAvisoConfig = () => rpc('professores_aviso_config');
export const professoresAvisoConfigSalvar = (ligado, hora) => rpc('professores_aviso_config_salvar', { p_ligado: ligado, p_hora: hora });
export const professorMarcarContato = (item) => rpc('professor_marcar_contato', { p_item: item });
export const professoresContatoGestor = () => rpc('professores_contato_gestor', {});
// LGPD: pedido do titular (admin geral da academia)
export const lgpdBuscar = (termo) => rpc('lgpd_buscar_titular', { p_termo: termo });
export const lgpdExportar = (evoId, celular) => rpc('lgpd_exportar_titular', { p_evo_id: evoId || null, p_celular: celular || null });
export const lgpdApagar = (evoId, celular) => rpc('lgpd_apagar_titular', { p_evo_id: evoId || null, p_celular: celular || null });
// Saldo do mês pela EVO (entradas × saídas de alunos, pessoas): mês atual e os 3 anteriores; a regra do banco filtra as unidades
export const saldoMes = async (desde) => ok(await sb.from('evo_saldo_mes').select('unidade, mes, saidas, cancelados, vencidos, entradas, matriculas, rematriculas, ate, fechado, lido_em').gte('mes', desde).order('mes'));
export const kanbanWebhooks = () => rpc('kanban_webhooks', {});
export const kanbanSalvarTagEspera = (nome) => rpc('kanban_salvar_tag_espera', { p_nome: nome });
export const meuKanban = () => rpc('meu_kanban', { p_como: comoId || null });
// Resumo da semana (27/11/2026): quais resumos a pessoa já viu (não reaparece em outro aparelho). No "ver como" não grava.
export const resumosVistos = async (uid) => ok(await sb.from('resumos_vistos').select('chave,visto_em').eq('profile_id', uid));
export const marcarResumoVisto = async (uid, chaves) => {
  if (comoId) return;
  const { error } = await sb.from('resumos_vistos').upsert(chaves.map((chave) => ({ profile_id: uid, chave })), { onConflict: 'profile_id,chave', ignoreDuplicates: true });
  if (error) throw error;
};
export const minhaFilaEspera = () => rpc('minha_fila_espera', { p_como: comoId || null });   // fila "Em espera" no Meu dia (27/11/2026)
export const kanbanSalvarRegras = (regras) => rpc('kanban_salvar_regras', { p_regras: regras });
export const kanbanLigarUsuario = (usuario, profile) => rpc('kanban_ligar_usuario', { p_usuario: usuario, p_profile: profile || null });
// (495, 17/12/2026) o nome do fim da etiqueta ("… - Sol") → a pessoa: a dona do contato é a consultora da etiqueta
export const kanbanEtiquetasPessoas = () => rpc('kanban_etiquetas_pessoas');
export const kanbanEtiquetaLigar = (nome, profile) => rpc('kanban_etiqueta_ligar', { p_nome: nome, p_profile: profile || null });
export const desempenhoProfessores = (mes) => rpc('desempenho_professores', { p_mes: mes });
export async function minhaMetaSemana() {
  const m = await (comoId ? rpc('minha_meta_semana_como', { p_user: comoId }) : rpc('minha_meta_semana', {}));
  // Bônus configurável (27/11/2026): as faixas da semana vêm da configuração da academia (sem a tabela de planos)
  if (m) m.config_versoes = await rpc('bonus_config_ler', { p_planos: false }).catch(() => null);
  return m;
}
export const desempenho = (de, ate) => rpc('desempenho', { p_de: de, p_ate: ate });
// 620 (28/12/2026): esforço × resultado — os alunos das listas de cada consultora comparados com os das colegas (só a gestão)
export const desempenhoListas = (unidade) => rpc('desempenho_listas', { p_unidade: unidade || null });
SO_LEITURA.add('desempenho_listas');
// folgas/atestados/faltas (coordenador marca; RLS: a consultora lê só as dela)
export const ausencias = async (de, ate) => ok(await sb.from('ausencias').select('consultora_id,data,motivo,obs,protege_sequencia').gte('data', de).lte('data', ate).order('data'));
// 602: Férias e recesso (Configurações → Férias e recesso; aviso no Painel)
export const recessosDaConta = () => rpc('recessos_da_conta');
export const recessosAgora = () => rpc('recessos_agora');
export const salvarRecesso = (r) => rpc('recesso_salvar', { p_id: r.id || null, p_nome: r.nome, p_inicio: r.inicio, p_fim: r.fim, p_listas: r.listas, p_pessoas: r.pessoas });
export const apagarRecesso = (id) => rpc('recesso_apagar', { p_id: id });
export const marcarAusencia = (pessoa, de, ate, motivo, obs, protege = true) => rpc('marcar_ausencia', { p_pessoa: pessoa, p_de: de, p_ate: ate || de, p_motivo: motivo, p_obs: obs || null, p_protege_sequencia: !!protege });
export const desmarcarAusencia = (pessoa, data) => rpc('desmarcar_ausencia', { p_pessoa: pessoa, p_data: data });
export const retornoMes = (ano, mes) => rpc('retorno_mes', { p_ano: ano, p_mes: mes });
// 553: as pessoas de um número do Retorno (p = o pedido de retorno-pessoas.js pedidoRetorno)
export const retornoPessoas = (p) => rpc('retorno_pessoas', p);
export const descobrirFiliaisEvo = () => evoAcao('filiais');
// simular = true (padrão) só conta; false roda de verdade e envia a lista
export const rodarEvo = (tipo, unidade, simular = true, substituir = false) => evoAcao('rodar', { tipo, unidade, simular, ...(substituir ? { substituir: true } : {}) });
export const evoUnidades = async () => ok(await sb.from('evo_unidades').select('*'));
export const evoExecucoes = async (limite = 25) =>
  ok(await sb.from('evo_execucoes').select('*').order('criado_em', { ascending: false }).limit(limite));
export const ligarUnidadeEvo = (unidade, idBranch) => rpc('evo_ligar_unidade', { p_unidade: unidade, p_id_branch: idBranch ?? null });

// Novo link para criar/trocar a senha (mesmo e-mail do "Esqueci minha senha"; o convite vence em 24h).
export async function enviarLinkAcesso(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL('../index.html', location.href).href });
  if (error) throw error;
}

export const perfis = async () => ok(await sb.from('profiles').select('*').order('nome'));
// nomes das consultoras como a EVO grava nas vendas (para conferir o "Nome nas vendas do bônus")
export const nomesVendasEvo = () => rpc('nomes_vendas_evo', {});
// ✓ Feito no "Precisa da sua atenção" (marcações da academia toda; desde = refs a partir desta data)
export const atencaoFeitos = async () => ok(await sb.from('atencao_feitos').select('chave, ref, valor, feito_por, feito_em')
  .gte('feito_em', new Date(Date.now() - 40 * 864e5).toISOString()));
export const marcarAtencaoFeito = async (chave, ref, valor) => { travar(); await conferirAcademiaDaAba();   // (#14) a academia inteira
  return ok(await sb.from('atencao_feitos').upsert({ chave, ref, valor: valor ?? null, feito_por: (await sb.auth.getUser()).data.user.id, feito_em: new Date().toISOString() }, { onConflict: 'conta_id,chave,ref' })); };
export const desfazerAtencaoFeito = async (chave, ref) => { travar(); await conferirAcademiaDaAba(); return ok(await sb.from('atencao_feitos').delete().eq('chave', chave).eq('ref', ref)); };
export const atualizarPerfil = async (id, campos) => ok(await sb.from('profiles').update(campos).eq('id', id));
// (07/12/2026) igual, mas confere que a linha mudou: a regra de acesso pode filtrar a pessoa sem dar erro (usado no professor, cujo nome da
// agenda é gravado depois do convite). Teste: supabase/tests/professor_usuario_rls.sql
export async function atualizarPerfilConferido(id, campos) {
  const linhas = ok(await sb.from('profiles').update(campos).eq('id', id).select('id'));
  if (!linhas?.length) throw new Error('Não foi possível salvar: esta pessoa não é de uma unidade sua.');
  return linhas;
}
// Só grava a config (mensagens da lista), na academia de quem salva (RPC controle_salvar_config, só admin geral)
export const atualizarControle = async (id, { config }) => rpc('controle_salvar_config', { p_id: id, p_config: config });

export async function config() {
  const linhas = ok(await sb.from('config_central').select('*'));
  return Object.fromEntries(linhas.map((l) => [l.chave, l.valor]));
}
// (#14) estas quatro gravam na academia ativa (o banco põe a academia sozinho): antes, a aba da equipe WasFit confere a academia
export const salvarConfig = async (chave, valor) => { await conferirAcademiaDaAba(); return ok(await sb.from('config_central').upsert({ chave, valor })); };

export const salvarMotivoCadastro = async (m) => { await conferirAcademiaDaAba(); return ok(await sb.from('motivos').upsert(m)); };
export const salvarFeriado = async (f) => { await conferirAcademiaDaAba(); return ok(await sb.from('feriados').upsert(f)); };
export const removerFeriado = async (data) => { await conferirAcademiaDaAba(); return ok(await sb.from('feriados').delete().eq('data', data)); };

// ── Escala de fim de semana e feriados (migration 017) ──
export const escalaPeriodo = (ini, fim) => rpc('escala_periodo', { p_ini: ini, p_fim: fim });
export const escalaConfig = async () => ok(await sb.from('escala_config').select('*').maybeSingle());   // só admin; a regra de acesso devolve a linha da própria academia
export const escalaCiclo = async () => ok(await sb.from('escala_ciclo').select('*'));                              // só admin
export const salvarCicloEscala = (inicio, semanas, ciclo) => rpc('escala_salvar_ciclo', { p_inicio: inicio, p_semanas: semanas, p_ciclo: ciclo });
// Escala: troca o nome de quem não tem cadastro, em toda a escala — por um cadastro (vincular) ou por outro nome.
export const substituirNomeEscala = (nome, pessoa, novoNome) =>
  rpc('escala_substituir_nome', { p_nome: nome, p_pessoa: pessoa || null, p_novo_nome: novoNome || null });
export const definirDiaEscala = (data, pessoas) => rpc('escala_definir_dia', { p_data: data, p_pessoas: pessoas });
export const trocasEscala = async () => ok(await sb.from('escala_trocas').select('*').order('criada_em', { ascending: false }).limit(80));
export const solicitarTrocaEscala = (destino, dataOrigem, dataTroca) =>
  rpc('solicitar_troca_escala', { p_destino: destino, p_data_origem: dataOrigem, p_data_troca: dataTroca || null });
export const responderTrocaEscala = (id, aceitar) => rpc('responder_troca_escala', { p_troca: id, p_aceitar: aceitar });
export const cancelarTrocaEscala = (id) => rpc('cancelar_troca_escala', { p_troca: id });

export const testarWhatsapp = () => rpc('testar_whatsapp');
export const enviosWhatsapp = async () =>
  ok(await sb.from('envios_whatsapp').select('*').order('criado_em', { ascending: false }).limit(100));

// ── Sino ──
export async function vistoAte(userId) {
  const d = ok(await sb.from('avisos_vistos').select('visto_ate').eq('user_id', userId).maybeSingle());
  return d?.visto_ate || null;
}
export const marcarAvisosVistos = async (userId) => {
  travar();
  return ok(await sb.from('avisos_vistos').upsert({ user_id: userId, visto_ate: new Date().toISOString() }));
};

// ── Bônus configurável e trilha do 1º acesso (migrações 400 e 401, 27/11/2026) ──
export const bonusConfigLer = (planos = true) => rpc('bonus_config_ler', { p_planos: planos });
export const bonusConfigSalvar = (mes, regras) => rpc('bonus_config_salvar', { p_vale_de: mes, p_regras: regras });
// (02/12/2026, plano B) o gestor liga/desliga o Bônus da própria academia; ligar exige regras salvas (o banco confere)
export const contaLigarBonus = (ligar) => rpc('conta_ligar_bonus', { p_ligar: !!ligar });
export const trilhaEstado = () => rpc('trilha_estado', {});
export const trilhaSalvar = (passo, d = {}, feito = true) => rpc('trilha_salvar', { p_passo: passo, p_dados: d, p_feito: feito });
export const trilhaAcademia = (nome, logoClaro, logoEscuro) => rpc('trilha_academia', { p_nome: nome, p_logo_claro: logoClaro || null, p_logo_escuro: logoEscuro || null });
// 499 (21/12/2026): planos do catálogo da EVO (para escolher o nome do plano no Bônus) e o pedido do catálogo na hora (trilha)
export const bonusPlanosEvo = () => rpc('bonus_planos_evo', {});
export const trilhaBuscarPlanos = () => rpc('trilha_buscar_planos', {});
// logo da academia por arquivo (pasta pública "logos", só o administrador geral grava na pasta da academia dele): devolve o endereço https
export async function subirLogo(caminho, arquivo) {
  travar();
  ok(await sb.storage.from('logos').upload(caminho, arquivo, { upsert: false, contentType: arquivo.type }));
  return sb.storage.from('logos').getPublicUrl(caminho).data.publicUrl;
}
export const trilhaUnidadeSalvar = (id, nome, grupo) => rpc('trilha_unidade_salvar', { p_id: id || null, p_nome: nome, p_grupo: grupo || null });
export const trilhaUnidadeRemover = (id) => rpc('trilha_unidade_remover', { p_id: id });
// 590 (27/12/2026): CNPJ e dados da empresa. A consulta pelo número vai à função cnpj (só o número sai; nada é guardado lá).
export const empresaEstado = () => rpc('empresa_estado', {});
export const empresaSalvar = (empresa) => rpc('empresa_salvar', { p: empresa });
export async function consultarCnpj(cnpj) {
  const { data, error } = await sb.functions.invoke('cnpj', { body: { cnpj } });
  if (error) return { ok: false, motivo: 'indisponivel' };
  return data;
}
export const trilhaAtivar = () => rpc('trilha_ativar', {});
// 591 (27/12/2026): plano do WasFit Hub, unidades, faturas e se a troca sai sozinha ou vira pedido à WasFit
export const planoEstado = () => rpc('plano_estado', {});
// 592/593 (27/12/2026): troca de plano, unidades e cancelamento. O banco decide; depois de pedir, a função asaas escreve no Asaas
// (com a troca automática desligada, a troca vira pedido à WasFit e a função não chama o Asaas)
export const planoTrocaPrevia = (p) => rpc('plano_troca_previa', { p });
export const planoTrocaPedir = (p) => rpc('plano_troca_pedir', { p });
export const planoTrocaDesfazer = (id) => rpc('plano_troca_desfazer', { p_id: id });
export async function asaasTroca(acao, trocaId) {
  const { data, error } = await sb.functions.invoke('asaas', { body: { acao, troca_id: trocaId } });
  if (error) return { ok: false, erro: 'indisponivel' };
  return data;
}

// Feedback dos alunos (353, 09/12/2026): o retorno que a consultora ouviu → coordenador → explicação → resposta ao aluno
export const feedbacksDosItens = async (ids) => (ids?.length ? rpc('feedbacks_dos_itens', { p_itens: ids }) : []);
export const feedbackRegistrar = (item, texto) => rpc('feedback_registrar', { p_item: item, p_texto: texto });
export const feedbackLista = (aba) => rpc('feedback_lista', { p_aba: aba || 'novos' });
export const feedbackHistorico = (id) => rpc('feedback_historico', { p_id: id });
export const feedbacksParaMim = () => rpc('feedbacks_para_mim');
export const feedbackPessoas = () => rpc('feedback_pessoas');
export const feedbackPedir = (id, pessoa, nota) => rpc('feedback_pedir', { p_id: id, p_pessoa: pessoa, p_nota: nota || null });
export const feedbackExplicar = (id, texto) => rpc('feedback_explicar', { p_id: id, p_texto: texto });
export const feedbackAprovar = (id, mensagem, celular) => rpc('feedback_aprovar', { p_id: id, p_mensagem: mensagem, p_celular: celular || null });
export const feedbackReenviar = (id) => rpc('feedback_reenviar', { p_id: id });
export const feedbackGuardar = (id) => rpc('feedback_guardar', { p_id: id });

// ── Horário de trabalho da equipe (11/12/2026, migração 410): Configurações → Horários e ponto ──
export const equipeHorarios = () => rpc('equipe_horarios', {});
export const equipeHorarioSalvar = (pessoa, horario) => rpc('equipe_horario_salvar', { p_profile: pessoa, p_horario: horario });   // null = volta ao padrão
export const horarioPadraoSalvar = (horario) => rpc('horario_padrao_salvar', { p_horario: horario });

// ── Ponto da equipe (11/12/2026, migração 413): Configurações → Horários e ponto; Equipe → Ponto; Meu dia → Meu ponto ──
// O celular da recepção (tarefas/ponto.html) não passa por aqui: fala só com a função "ponto".
export const pontoConfig = () => rpc('ponto_config', {});
export const pontoAtivacaoCriar = (unidade) => rpc('ponto_ativacao_criar', { p_unidade: unidade });
export const pontoCelularDesativar = (id) => rpc('ponto_celular_desativar', { p_id: id });
export const pontoCodigoGerar = (pessoa) => rpc('ponto_codigo_gerar', { p_profile: pessoa });
export const pontoToleranciaSalvar = (t) => rpc('ponto_tolerancia_salvar', { p: t });
export const pontoHoje = (unidade) => rpc('ponto_hoje', { p_unidade: unidade || null });
export const pontoEspelho = (pessoa, mes) => rpc('ponto_espelho', { p_profile: pessoa, p_mes: mes || null });
export const pontoResolver = () => rpc('ponto_resolver', {});
export const pontoCorrigir = ({ registro = null, pessoa = null, tipo = null, hora = null, motivo, remover = false }) =>
  rpc('ponto_corrigir', { p_registro: registro, p_profile: pessoa, p_tipo: tipo, p_hora: hora, p_motivo: motivo, p_remover: remover });
export const pontoConferir = (registro) => rpc('ponto_conferir', { p_registro: registro });
export const pontoDiaVisto = (pessoa, dia, assunto, nota = null) => rpc('ponto_dia_visto', { p_profile: pessoa, p_dia: dia, p_assunto: assunto, p_nota: nota });
export const pontoDiasResponder = (pessoa, de, ate, nota, aplicar) => rpc('ponto_dias_responder', { p_profile: pessoa, p_de: de, p_ate: ate, p_nota: nota, p_aplicar: !!aplicar });   // 429
export const pontoPendenteResolver = (id, pessoa, tipo = null, hora = null) => rpc('ponto_pendente_resolver', { p_id: id, p_profile: pessoa, p_tipo: tipo, p_hora: hora });
// jornada da semana e limite (418)
export const pontoSemana = (segunda = null, unidade = null) => rpc('ponto_semana', { p_segunda: segunda, p_unidade: unidade || null });
export const pontoJornadaSalvar = (limiteMin) => rpc('ponto_jornada_salvar', { p: { limite_semana_min: limiteMin } });
// banco de horas (419)
export const pontoBanco = (unidade = null, mes = null) => rpc('ponto_banco', { p_unidade: unidade || null, p_mes: mes || null });
export const pontoBancoLancar = (pessoa, dia, minutos, tipo, motivo) => rpc('ponto_banco_lancar', { p_profile: pessoa, p_dia: dia, p_minutos: minutos, p_tipo: tipo, p_motivo: motivo });
export const pontoBancoConfigSalvar = (acordo, desde = null) => rpc('ponto_banco_config_salvar', { p_acordo: acordo, p_desde: desde || null });
export const pontoSalarioSalvar = (pessoa, salario) => rpc('ponto_salario_salvar', { p_profile: pessoa, p_salario: salario });
// atrasos do mês e espelho de todos (420)
export const pontoAtrasos = (mes = null, unidade = null) => rpc('ponto_atrasos', { p_mes: mes || null, p_unidade: unidade || null });
export const pontoEspelhoTodos = (mes = null, unidade = null) => rpc('ponto_espelho_todos', { p_mes: mes || null, p_unidade: unidade || null });
// foto: o banco confere quem pode ver e devolve o caminho; o Storage dá um link que vale 1 minuto (a regra do bucket confere de novo)
export async function pontoFotoUrl({ registro = null, pendente = null }) {
  const c = await rpc('ponto_foto_caminho', { p_registro: registro, p_pendente: pendente });
  if (!c) return null;
  const { signedUrl } = ok(await sb.storage.from('ponto-fotos').createSignedUrl(c, 60));
  return signedUrl;
}
// Meu ponto da consultora; no "Ver como consultora" o coordenador vê o dela (só leitura: o banco confere se ele pode ver essa pessoa)
export const meuPonto = (mes = null) => rpc('meu_ponto', { p_mes: mes, p_como: comoId || null });
SO_LEITURA.add('meu_ponto');
// pedido de correção (421): só a própria pessoa pede (no "Ver como" o rpc trava, e o banco usa o login); o gestor decide
export const meuPontoPedir = ({ dia, oQue, registro = null, tipo = null, hora = null, motivo, texto }) =>
  rpc('meu_ponto_pedir', { p_dia: dia, p_o_que: oQue, p_registro: registro, p_tipo: tipo, p_hora: hora, p_motivo: motivo, p_texto: texto });
export const meuPontoPedidoCancelar = (id) => rpc('meu_ponto_pedido_cancelar', { p_id: id });
export const meuPontoDia = (dia) => rpc('meu_ponto_dia', { p_dia: dia, p_como: comoId || null });
SO_LEITURA.add('meu_ponto_dia');
export const pontoPedidoDecidir = (id, aprovar, texto = null) => rpc('ponto_pedido_decidir', { p_id: id, p_aprovar: aprovar, p_texto: texto });
// "de acordo" do mês (422): ela confere o mês fechado (o banco grava para quem está logado; no "ver como" o rpc trava)
export const meuPontoMesOk = (mes) => rpc('meu_ponto_mes_ok', { p_mes: mes });
// Ponto dos professores × Regulamento de Prêmios 2027 (484, 16/12/2026): regra em Configurações, "Prêmios do mês" em Equipe → Ponto,
// resposta do turno sem batida no Para resolver e o bloco do Meu ponto (no "Ver como" mostra o da pessoa; o banco confere se pode ver)
export const pontoPremiosSalvar = (ligado, desde) => rpc('ponto_premios_salvar', { p: { ligado: !!ligado, desde: desde || null } });
export const pontoPremios = (mes = null, unidade = null) => rpc('ponto_premios', { p_mes: mes || null, p_unidade: unidade || null });
export const pontoPremioResponder = (pessoa, dia, turno, resposta, motivo = null) =>
  rpc('ponto_premio_responder', { p_profile: pessoa, p_dia: dia, p_turno: turno, p_resposta: resposta, p_motivo: motivo });
export const pontoPremioDesconsiderar = (id, motivo) => rpc('ponto_premio_desconsiderar', { p_id: id, p_motivo: motivo });
export const meuPontoPremios = (mes = null) => rpc('meu_ponto_premios', { p_mes: mes, p_como: comoId || null });
SO_LEITURA.add('meu_ponto_premios');
// Justificativa de falta (492, 16/12/2026): Para resolver, espelho, Configurações e Meu ponto. Abrir o documento registra quem abriu e o
// lugar de arquivos dá um link de 5 minutos só para essa pessoa; anexar sobe na pasta da justificativa (a regra do lugar confere quem
// pode). No "Ver como" só a lista do Meu ponto (abrir, anexar e decidir ficam travados).
export const pontoJustificativaItem = (id) => rpc('ponto_justificativa_item', { p_id: id });
export const pontoJustificativasPessoa = (pessoa, mes = null) => rpc('ponto_justificativas_pessoa', { p_profile: pessoa, p_mes: mes || null });
export const pontoJustificativaDecidir = (id, decisao, motivo = null, conduta = false) =>
  rpc('ponto_justificativa_decidir', { p_id: id, p_decisao: decisao, p_motivo: motivo || null, p_conduta: !!conduta });
export async function pontoJustificativaArquivoUrl(arquivoId) {
  const c = await rpc('ponto_justificativa_arquivo', { p_arquivo: arquivoId });
  if (!c) return null;
  const { signedUrl } = ok(await sb.storage.from('ponto-justificativas').createSignedUrl(c, 300));
  return signedUrl;
}
// arquivo: { blob, mime } (foto já reduzida a JPEG ou PDF até 5 MB); tipoDoc só quando a falta ainda não tem resposta
export async function pontoJustificativaAnexar(it, arquivo, tipoDoc = null) {
  travar();
  const ext = extensaoDoMime(arquivo.mime);
  if (!ext) throw new Error('Arquivo inválido. Mande foto (JPG ou PNG) ou PDF de até 5 MB.');
  const caminho = `${it.caminho_base}${crypto.randomUUID()}.${ext}`;
  ok(await sb.storage.from('ponto-justificativas').upload(caminho, arquivo.blob, { upsert: false, contentType: arquivo.mime }));
  return rpc('ponto_justificativa_anexar', { p_id: it.id, p_caminho: caminho, p_mime: arquivo.mime, p_tamanho: arquivo.blob.size, p_tipo_doc: tipoDoc || null });
}
export const pontoJustificativaReenviar = (id) => rpc('ponto_justificativa_reenviar', { p_id: id });
export const pontoJustificativaAfastamento = (pessoa, ate, motivo = null) => rpc('ponto_justificativa_afastamento', { p_profile: pessoa, p_ate: ate, p_motivo: motivo || null });
export const pontoJustificativaFaltou = (pessoa) => rpc('ponto_justificativa_faltou', { p_profile: pessoa });
export const pontoJustificativaCriar = (pessoa, dia, turno = null) => rpc('ponto_justificativa_criar', { p_profile: pessoa, p_dia: dia, p_turno: turno ?? null });
export const pontoJustificativaConfigSalvar = (ligado) => rpc('ponto_justificativa_config_salvar', { p_ligado: !!ligado });
export const meuPontoJustificativas = () => rpc('meu_ponto_justificativas', { p_como: comoId || null });
SO_LEITURA.add('meu_ponto_justificativas');
export const meuPontoJustificar = (id) => rpc('meu_ponto_justificar', { p_id: id });
// ── Estúdio (500–502, 22/12/2026) ── os arquivos dos pedidos vão direto para o Cloudflare por endereços temporários da função "estudio"
export const estudioEstado = () => rpc('estudio_estado', {});
SO_LEITURA.add('estudio_estado');
export const estudioSalvarMarca = (p) => rpc('estudio_salvar_marca', { p });
export const estudioAjustar = (id, texto) => rpc('estudio_ajustar', { p_id: id, p_texto: texto });
export const estudioCancelar = (id) => rpc('estudio_cancelar', { p_id: id });
export const estudioApagar = (id) => rpc('estudio_apagar', { p_id: id });
export const estudioHistorico = (antes = null, busca = null, unidade = null) => rpc('estudio_historico', { p_antes: antes, p_busca: busca, p_unidade: unidade });
SO_LEITURA.add('estudio_historico');
export async function estudioSubirLogo(conta, arquivo) {
  travar();
  const caminho = `${conta}/${crypto.randomUUID()}.${{ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[arquivo.type]}`;
  ok(await sb.storage.from('estudio-marca').upload(caminho, arquivo, { upsert: false, contentType: arquivo.type }));
  return caminho;
}
// prints dos posts, para a análise da identidade: mesmo lugar das logos
export async function estudioPedirAnalise(conta, arquivos) {
  const caminhos = []; for (const f of arquivos) caminhos.push(await estudioSubirLogo(conta, f));
  return rpc('estudio_pedir_analise', { p_prints: caminhos });
}
export const estudioLogoUrl = async (caminho) => ok(await sb.storage.from('estudio-marca').createSignedUrl(caminho, 600)).signedUrl;
async function estudioFuncao(body) {
  const { data, error } = await sb.functions.invoke('estudio', { body });
  if (error || data?.erro) throw new Error(data?.erro || (await error?.context?.json?.().catch(() => null))?.erro || 'Não foi possível falar com o lugar dos arquivos. Tente de novo.');
  return data;
}
export const estudioBaixar = async (arquivo) => (await estudioFuncao({ acao: 'baixar', arquivo })).url;
export const estudioMinis = async (pedidos) => (pedidos.length ? (await estudioFuncao({ acao: 'minis', pedidos })).urls : {});
// cria o rascunho, sobe cada arquivo e só então entra na fila; andamento recebe de 0 a 1
export async function estudioPedir(p, arquivos, andamento) {
  const nomes = nomesUnicos(arquivos.map((a) => a.name));
  const { id, arquivos: vagas } = await rpc('estudio_criar', { p: { ...p, arquivos: arquivos.map((a, i) => ({ nome: nomes[i], tamanho: a.size })) } });
  await subirVagas(vagas, nomes, arquivos, andamento);
  return rpc('estudio_enviar', { p_id: id });
}
// responde à pergunta da produção; os arquivos que ela pediu sobem antes
export async function estudioResponder(id, texto, arquivos = [], andamento) {
  if (arquivos.length) {
    const nomes = nomesUnicos(arquivos.map((a) => a.name));
    await subirVagas(await rpc('estudio_anexar', { p_id: id, p_arquivos: arquivos.map((a, i) => ({ nome: nomes[i], tamanho: a.size })) }), nomes, arquivos, andamento);
  }
  return rpc('estudio_responder', { p_id: id, p_texto: texto || 'Enviei os arquivos.' });
}
async function subirVagas(vagas, nomes, arquivos, andamento = () => {}) {
  const total = arquivos.reduce((s, a) => s + a.size, 0) || 1;
  let feito = 0;
  for (const [i, a] of arquivos.entries()) {
    const vaga = vagas.find((v) => v.nome === nomes[i]);
    const { url } = await estudioFuncao({ acao: 'enviar', arquivo: vaga.id });
    await new Promise((certo, falhou) => {
      const x = new XMLHttpRequest(); x.open('PUT', url);
      x.upload.onprogress = (ev) => andamento((feito + ev.loaded) / total);
      x.onload = () => (x.status < 300 ? certo() : falhou(new Error('O envio de um arquivo não terminou. Tente de novo.')));
      x.onerror = () => falhou(new Error('A internet caiu no meio do envio. Tente de novo.')); x.send(a);
    });
    await estudioFuncao({ acao: 'recebido', arquivo: vaga.id });
    feito += a.size;
  }
}

// ── Celulares com o resumo do dia (app WasFit Gestão, 24/12/2026, migração 514): Configurações → Usuários ──
// O app e o widget não passam por aqui: falam só com a função "widget" (pela chave do celular).
export const widgetAparelhos = () => rpc('widget_aparelhos_lista', {});
export const widgetDesligar = (id) => rpc('widget_desligar', { p_aparelho: id });
