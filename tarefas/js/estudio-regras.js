// Regras do Estúdio (22/12/2026), sem tela: tipos de pedido, situações, arquivos aceitos, prazo e cores. O banco (500–502) confere tudo de novo.
export const TIPOS = {
  reels: { nome: 'Reels', o_que: 'Vídeo em pé, até 90 segundos' },
  story: { nome: 'Story', o_que: 'Imagem ou vídeo em pé, até 30 segundos' },
  post: { nome: 'Post', o_que: 'Imagem para o feed, ou carrossel de até 5' },
  editar: { nome: 'Editar meu vídeo', o_que: 'Legenda, marca e destaques no seu vídeo, até 10 minutos' },
};
export const JEITOS = { animado: 'Animado', acolhedor: 'Acolhedor', direto: 'Direto', tecnico: 'Técnico' };
export const SITUACOES = {
  na_fila: ['Na fila', ''], em_producao: ['Em produção', 'laranja'], aguardando_resposta: ['Precisamos de uma informação', 'vermelho'], conferir: ['Esperando você conferir', 'laranja'],
  pronto: ['Pronto', 'verde'], com_a_equipe: ['Com a nossa equipe', 'laranja'], nao_da: ['Não conseguimos fazer', 'vermelho'], cancelado: ['Cancelado', ''],
};
export const EXTENSOES = ['mp4', 'mov', 'jpg', 'jpeg', 'png', 'webp', 'heic', 'mp3', 'm4a', 'wav'];
const GB = 1024 ** 3;
export const MAX_ARQUIVOS = 10, MAX_TOTAL = 2 * GB;

const FUSO = { timeZone: 'America/Sao_Paulo' };
export const tamanho = (b) => (b >= GB ? `${(b / GB).toFixed(1).replace('.', ',')} GB` : b >= 1048576 ? `${Math.round(b / 1048576)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
// "quinta, 24/12"
export function diaDoPrazo(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${new Intl.DateTimeFormat('pt-BR', { ...FUSO, weekday: 'long' }).format(d).replace('-feira', '')}, ${new Intl.DateTimeFormat('pt-BR', { ...FUSO, day: '2-digit', month: '2-digit' }).format(d)}`;
}

// o que falta ou está errado nos arquivos, em uma frase; '' = tudo certo
export function problemaDosArquivos(arquivos, tipo) {
  if (arquivos.length > MAX_ARQUIVOS) return `Mande até ${MAX_ARQUIVOS} arquivos.`;
  const ruim = arquivos.find((a) => !EXTENSOES.includes((a.name.split('.').pop() || '').toLowerCase()) || !a.name.includes('.'));
  if (ruim) return `O arquivo "${ruim.name}" não é aceito. Mande foto, vídeo ou áudio.`;
  const vazio = arquivos.find((a) => !a.size);
  if (vazio) return `O arquivo "${vazio.name}" está vazio.`;
  if (arquivos.reduce((s, a) => s + a.size, 0) > MAX_TOTAL) return 'Os arquivos somam mais de 2 GB. Mande menos ou menores.';
  if (tipo === 'editar' && !arquivos.some((a) => /\.(mp4|mov)$/i.test(a.name))) return 'Mande o vídeo que você quer editar.';
  return '';
}

// nomes sem repetição (o celular manda várias "image.jpg") e curtos, mantendo o final com a extensão: é por eles que cada arquivo acha a sua vaga
export function nomesUnicos(nomes) {
  const usados = new Set();
  return nomes.map((nome) => {
    const n = nome.slice(-100), p = n.lastIndexOf('.');
    let x = n;
    for (let i = 2; usados.has(x); i++) x = `${n.slice(0, p)} (${i})${n.slice(p)}`;
    usados.add(x);
    return x;
  });
}

// 503: 2 dias depois da entrega os arquivos saem; a tela diz o dia e a hora
export function avisoDeApagar(apagaEm, agora = Date.now()) {
  if (!apagaEm) return '';
  const d = new Date(apagaEm), sp = (o) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', ...o });
  if (d <= agora) return 'O prazo para baixar terminou. Os arquivos estão sendo apagados.';
  return `Baixe até ${diaDoPrazo(apagaEm)}, às ${sp({ hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}. Depois disso os arquivos são apagados.`;
}

// 513: em que parte da produção o pedido está. A voz só existe no Reels e no Story em vídeo.
const ETAPAS = { preparo: ['Roteiro', 'Separando o material'], roteiro: ['Roteiro', 'Criando a ideia e o roteiro'], voz: ['Voz e trilha', 'Gravando a narração'], trilha: ['Voz e trilha', 'Compondo a trilha'],
  producao: ['Produção', 'Montando a peça'], revisao: ['Revisão', 'Revisando cada detalhe'], conserto: ['Revisão', 'Melhorando o que a revisão apontou'], espera: ['Revisão', 'Em pausa. Continua sozinho em até 30 minutos'],
  entrega: ['Entrega', 'Preparando a entrega'], conferencia: ['Entrega', 'Peça pronta, na última conferência'] };
export function passos(p) {
  const e = ETAPAS[p.etapa]; if (p.situacao !== 'em_producao' && p.situacao !== 'conferir' || !e) return null;
  const lista = ['Roteiro', ...(p.tipo === 'reels' || e[0] === 'Voz e trilha' ? ['Voz e trilha'] : []), 'Produção', 'Revisão', 'Entrega'];
  return { lista, atual: lista.indexOf(e[0]), agora: e[1] };
}
// "cerca de 3 horas", "cerca de 15 minutos"
export function duracao(min) {
  if (min < 55) return `cerca de ${Math.max(5, Math.round(min / 5) * 5)} minutos`;
  const h = Math.round(min / 30) / 2; return `cerca de ${String(h).replace('.', ',')} ${h < 2 ? 'hora' : 'horas'}`;
}
const costuma = (p) => (p.costuma_levar ? ` ${{ reels: 'Um Reels', story: 'Um Story', post: 'Um post', editar: 'Uma edição' }[p.tipo] || 'Costuma'} costuma levar ${duracao(p.costuma_levar)}${p.ajustes ? ' no ajuste' : ''}.` : '');

// frase embaixo da situação: o que está acontecendo e até quando
export function explicar(p) {
  const ate = p.prazo ? `até ${diaDoPrazo(p.prazo)}` : '';
  if (p.situacao === 'na_fila') return `${p.lugar === 1 ? 'É o próximo da fila' : `${p.lugar}º da fila`}. Entrega ${ate}.`;
  if (p.situacao === 'em_producao') return p.etapa === 'conferencia' ? `Entrega ${ate}.` : `Sendo feito agora.${costuma(p)} Entrega ${ate}.`;
  if (p.situacao === 'aguardando_resposta') return 'Responda abaixo para continuar. O prazo fica parado enquanto espera.';
  if (p.situacao === 'com_a_equipe') return 'Este precisou de um cuidado a mais. A nossa equipe já foi avisada e está vendo.';
  if (p.situacao === 'pronto') return p.pode_ajustar ? `Dá para pedir ${2 - p.ajustes === 1 ? 'mais 1 ajuste' : 'até 2 ajustes'} nos 2 dias depois da entrega.` : '';
  return '';
}
// quem precisa da pessoa vem primeiro; depois o que está andando; por fim o resto, do mais novo para o mais antigo
const PESO = { aguardando_resposta: 0, em_producao: 2, na_fila: 2, com_a_equipe: 2 };
export const ordenar = (lista) => [...lista].sort((a, b) => (PESO[a.situacao] ?? 3) - (PESO[b.situacao] ?? 3) || (PESO[a.situacao] === 2 ? (a.lugar || 0) - (b.lugar || 0) : 0) || String(b.enviado_em).localeCompare(String(a.enviado_em)));

// prints dos posts para a análise da identidade; devolve o problema ou ''
export function problemaDosPrints(arquivos) {
  if (arquivos.length < 3 || arquivos.length > 6) return 'Escolha de 3 a 6 prints.';
  if (arquivos.some((f) => !/^image\/(png|jpeg|webp)$/.test(f.type))) return 'Mande os prints em PNG, JPG ou WEBP.';
  return arquivos.some((f) => f.size > 5242880) ? 'Cada print pode ter até 5 MB.' : '';
}
// das cores vistas, só as que são mesmo diferentes das que já estão na identidade (dois azuis quase iguais contam como um)
export function coresNovas(tem, vistas) {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), longe = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) > 45;
  return vistas.reduce((l, c) => ([...tem, ...l].every((x) => longe(x, c)) ? [...l, c] : l), []);
}
export const CAMINHOS = { manter: ['Manter o padrão', 'As próximas artes seguem o jeito de hoje.'], melhorar: ['Melhorar o padrão', 'Continua reconhecível, com mais acabamento.'], zero: ['Criar um do zero', 'Uma direção nova com a logo e as cores de vocês.'] };
export const MAX_DESENHOS = 12;
// o que a análise pediu e ainda não chegou ("Bichinhos 2" conta como recebido para "Bichinhos")
export const faltando = (pedir, desenhos, mgb = false) => (pedir || []).filter((p) => !(mgb && /gustavo borges|\bmgb\b|bichinhos d[oe]s? n[ií]ve/i.test(p.nome)) && !desenhos.some((d) => d.nome.trim().toLowerCase().startsWith(p.nome.trim().toLowerCase())));
// nome livre para o próximo desenho: Bichinhos, Bichinhos 2, Bichinhos 3…
export function nomeDoDesenho(base, desenhos) {
  const tem = new Set(desenhos.map((d) => d.nome.trim().toLowerCase())), b = base.trim().slice(0, 54) || 'Desenho'; let n = b, i = 1;
  while (tem.has(n.toLowerCase())) n = `${b} ${++i}`;
  return n;
}
export const MAIS_CORES = 8;   // igual ao limite do banco (506)

// Cores que mais aparecem na logo (pixels RGBA): sugestão de principal e apoio. Ignora transparente, branco e cinza claro.
export function coresDaLogo(px) {
  const conta = new Map();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    if (Math.min(r, g, b) > 225) continue;
    const k = `${r >> 4},${g >> 4},${b >> 4}`, c = conta.get(k) || [0, 0, 0, 0];
    c[0] += r; c[1] += g; c[2] += b; c[3] += 1; conta.set(k, c);
  }
  const cores = [...conta.values()].sort((a, b) => b[3] - a[3]).map((c) => c.slice(0, 3).map((v) => Math.round(v / c[3])));
  const longe = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 120;
  const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  if (!cores.length) return [];
  const segunda = cores.find((c) => longe(c, cores[0]));
  return segunda ? [hex(cores[0]), hex(segunda)] : [hex(cores[0])];
}

// 591 (27/12/2026): contador do mês no topo do Estúdio. hoje = 'AAAA-MM-DD' (São Paulo). cota_desde (592): dia em que o
// Estúdio começou neste mês (cota proporcional); de outro mês, não aparece.
export function textoContadorEstudio(e, hoje) {
  const limite = Number(e?.limite_mes ?? 12), restam = Math.max(limite - Number(e?.usados_mes || 0), 0);
  const m = Number(String(hoje).slice(5, 7));
  const renova = `renova em 01/${String((m % 12) + 1).padStart(2, '0')}`;
  if (restam === 0) return `As ${limite} criações deste mês foram usadas · ${renova}`;
  const desde = e?.cota_desde && String(e.cota_desde).slice(0, 7) === String(hoje).slice(0, 7) && Number(String(e.cota_desde).slice(8, 10)) > 1
    ? ` (o Estúdio começou dia ${Number(String(e.cota_desde).slice(8, 10))})` : '';
  return `${restam === 1 ? 'Resta' : 'Restam'} ${restam} de ${limite} neste mês${desde} · ${renova}`;
}
