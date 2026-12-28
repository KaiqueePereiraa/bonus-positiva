// Avisos do master (640, 28/12/2026): regras puras, usadas pela janela da Central (avisos-wasfit.js), pelo painel master
// (master/avisos.js) e pelos testes do Node. Kaique (28/12): "uma forma do master… poder subir um aviso para todos os usuários…
// só texto, texto e imagem, vídeo, texto e vídeo… enviar para todas as academias, ou selecionar para quais".

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const PAPEIS_AVISO = [['gestor', 'Gestores e coordenadores'], ['consultora', 'Recepção (consultoras)'], ['professor', 'Professores']];
export const ROTULO_PAPEL_AVISO = Object.fromEntries(PAPEIS_AVISO);
export const ESTADOS_AVISO = { rascunho: ['Rascunho', ''], agendado: ['Agendado', 'laranja'], no_ar: ['No ar', 'verde'], terminado: ['Terminado', ''] };
export const MAX_POR_ENTRADA = 3;
export const LIMITES_ARQUIVO = { 'image/png': 5 * 1024 * 1024, 'image/jpeg': 5 * 1024 * 1024, 'video/mp4': 80 * 1024 * 1024 };
export const ACEITA_ARQUIVO = '.png,.jpg,.jpeg,.mp4,image/png,image/jpeg,video/mp4';

/** O desenho da janela (Central e prévia do painel), no próprio arquivo para não mexer nos CSS de todos. */
export const ESTILO_AVISO = `.modal:has(.aviso-wasfit){max-width:640px}
.aviso-wasfit{display:flex;flex-direction:column;gap:10px}
.aviso-wasfit-rot{margin:0;font-size:12px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--primaria-forte)}
.aviso-wasfit p{margin:0;overflow-wrap:anywhere;line-height:1.55}
.aviso-wasfit-midia img,.aviso-wasfit-midia video{display:block;width:100%;max-height:60vh;object-fit:contain;border-radius:12px;background:var(--muted)}
.aviso-wasfit-midia .carregador{min-height:120px}`;

/** Põe o desenho na página uma vez só. */
export function ligarEstilo(doc = globalThis.document) {
  if (!doc || doc.getElementById('estilo-aviso-wasfit')) return;
  const s = doc.createElement('style');
  s.id = 'estilo-aviso-wasfit';
  s.textContent = ESTILO_AVISO;
  doc.head.append(s);
}

/** Os avisos que a janela abre nesta entrada: no máximo 3, na ordem que o banco mandou (o mais novo primeiro). */
export function avisosParaMostrar(lista, max = MAX_POR_ENTRADA) {
  return (Array.isArray(lista) ? lista : []).filter((a) => a && a.id && a.titulo).slice(0, max);
}

/** O texto do aviso em HTML seguro: sem HTML de quem escreveu, com as quebras de linha (parágrafos e <br>). */
export function textoEmHtml(texto) {
  const t = String(texto ?? '').replace(/\r\n?/g, '\n').trim();
  if (!t) return '';
  return t.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
}

/** Corpo da janela "Aviso da WasFit" (Central e prévia do painel). A imagem ou o vídeo entram depois no lugar #aw-midia. */
export function corpoDoAviso(a, { carregandoHtml = '' } = {}) {
  const midia = a?.midia === 'imagem' || a?.midia === 'video' ? a.midia : null;
  return `<div class="aviso-wasfit">
    <p class="aviso-wasfit-rot">Aviso da WasFit</p>
    ${textoEmHtml(a?.texto)}
    ${midia ? `<div class="aviso-wasfit-midia" id="aw-midia" data-tipo="${midia}">${carregandoHtml}</div>` : ''}
  </div>`;
}

/** A imagem ou o vídeo, a partir do endereço temporário (o vídeo não toca sozinho; o som fica com a pessoa). */
export function midiaHtml(tipo, url, titulo = '') {
  if (!url) return '';
  return tipo === 'video'
    ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>`
    : `<img src="${esc(url)}" alt="${esc(titulo ? `Imagem do aviso: ${titulo}` : 'Imagem do aviso')}">`;
}

// ── datas (horário de São Paulo; desde 2019 sem horário de verão, então -03:00 o ano todo) ──
const dois = (n) => String(n).padStart(2, '0');
/** "2026-12-28T23:00" (campo de data e hora da tela, em São Paulo) → ISO com -03:00; vazio → null. */
export function localParaIso(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(v ?? '').trim());
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00` : null;
}
/** ISO → "2026-12-28T23:00" em São Paulo (para preencher o campo de data e hora). */
export function isoParaLocal(iso) {
  const t = Date.parse(iso ?? '');
  if (Number.isNaN(t)) return '';
  const d = new Date(t - 3 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}T${dois(d.getUTCHours())}:${dois(d.getUTCMinutes())}`;
}
/** ISO → "28/12 às 23h" ou "28/12 às 23h30" (São Paulo). */
export function quando(iso) {
  const l = isoParaLocal(iso);
  if (!l) return '';
  const [, mes, dia] = l.slice(0, 10).split('-'), h = Number(l.slice(11, 13)), m = l.slice(14, 16);
  return `${dia}/${mes} às ${h}h${m === '00' ? '' : m}`;
}

/** A linha "Quando" da lista do painel. */
export function textoQuando(a, agora = Date.now()) {
  const ini = Date.parse(a?.inicio ?? ''), fim = a?.fim ? quando(a.fim) : '';
  const comeco = !Number.isNaN(ini) && ini > agora ? `Começa ${quando(a.inicio)}` : a?.publicado_em ? `Desde ${quando(a.publicado_em)}` : a?.inicio ? `A partir de ${quando(a.inicio)}` : '';
  return [comeco, fim ? `até ${fim}` : 'sem data de fim'].filter(Boolean).join(' ');
}

/** "Todas as academias" ou os nomes; e quem vê. */
export function textoParaQuem(a, academias = []) {
  const nomes = new Map((academias || []).map((c) => [c.id, c.nome]));
  const onde = a?.todas_academias ? 'Todas as academias' : (a?.academias || []).map((id) => nomes.get(id) || 'academia removida').join(', ');
  const papeis = Array.isArray(a?.papeis) ? a.papeis : [];
  const quem = papeis.length === PAPEIS_AVISO.length ? 'toda a equipe' : papeis.map((p) => ROTULO_PAPEL_AVISO[p] || p).join(' e ').toLowerCase();
  return `${onde} · ${quem}`;
}

/** Tamanho legível: "12,3 MB", "850 KB". */
export function tamanhoLegivel(b) {
  const n = Number(b) || 0;
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

/** Confere o arquivo escolhido antes de enviar; null = ok, senão o texto do problema. */
export function problemaDoArquivo(arquivo) {
  if (!arquivo) return null;
  let tipo = arquivo.type;
  if (!tipo && /\.mp4$/i.test(arquivo.name || '')) tipo = 'video/mp4';
  if (/\.(mov|qt)$/i.test(arquivo.name || '') || tipo === 'video/quicktime') return 'Vídeo .MOV não abre em muitos computadores. Envie em MP4 (no iPhone: Ajustes → Câmera → Formatos → "Mais compatível").';
  if (!LIMITES_ARQUIVO[tipo]) return 'Envie imagem PNG ou JPG, ou vídeo MP4.';
  if (!(arquivo.size > 0)) return 'O arquivo está vazio.';
  if (arquivo.size > LIMITES_ARQUIVO[tipo]) return tipo === 'video/mp4' ? `O vídeo tem ${tamanhoLegivel(arquivo.size)}; o máximo é 80 MB.` : `A imagem tem ${tamanhoLegivel(arquivo.size)}; o máximo é 5 MB.`;
  return null;
}
/** O tipo que vai para o servidor (alguns computadores não dizem o tipo do .mp4). */
export const tipoDoArquivo = (arquivo) => arquivo?.type || (/\.mp4$/i.test(arquivo?.name || '') ? 'video/mp4' : /\.png$/i.test(arquivo?.name || '') ? 'image/png' : /\.jpe?g$/i.test(arquivo?.name || '') ? 'image/jpeg' : '');

/**
 * Confere o formulário do painel. f: { titulo, texto, todas, academias[], papeis[], comecaAgora, inicio, fim, temArquivo }.
 * publicar = true também exige texto ou arquivo. Devolve a lista de problemas (vazia = ok).
 */
export function problemasDoForm(f, { publicar = false, agora = Date.now() } = {}) {
  const p = [];
  const titulo = String(f?.titulo ?? '').trim(), texto = String(f?.texto ?? '').trim();
  if (!titulo) p.push('Escreva o título do aviso.');
  if (titulo.length > 80) p.push('O título tem no máximo 80 letras.');
  if (texto.length > 2000) p.push('O texto tem no máximo 2.000 letras.');
  if (!f?.todas && !(f?.academias || []).length) p.push('Escolha pelo menos uma academia.');
  if (!(f?.papeis || []).length) p.push('Escolha quem vê o aviso.');
  const ini = f?.comecaAgora ? agora : Date.parse(localParaIso(f?.inicio) ?? '');
  if (!f?.comecaAgora && Number.isNaN(ini)) p.push('Escolha o dia e a hora em que o aviso começa.');
  const fim = f?.fim ? Date.parse(localParaIso(f.fim) ?? '') : null;
  if (f?.fim && Number.isNaN(fim)) p.push('A data de fim está incompleta.');
  if (fim != null && !Number.isNaN(fim) && !Number.isNaN(ini) && fim <= ini) p.push('O fim tem que ser depois do começo.');
  if (publicar && fim != null && !Number.isNaN(fim) && fim <= agora) p.push('A data de fim já passou.');
  if (publicar && !texto && !f?.temArquivo) p.push('Escreva o texto ou envie uma imagem ou um vídeo.');
  return p;
}

/** O pedido para master_aviso_salvar a partir do formulário. */
export function pedidoDoForm(f, id = null) {
  return {
    ...(id ? { id } : {}),
    titulo: String(f.titulo ?? '').trim(), texto: String(f.texto ?? '').trim(),
    todas: !!f.todas, academias: f.todas ? [] : [...(f.academias || [])], papeis: [...(f.papeis || [])],
    repetir: !!f.repetir,
    inicio: f.comecaAgora ? (f.inicioAtual || null) : localParaIso(f.inicio),
    fim: localParaIso(f.fim),
  };
}

/** "Viram: 12 de 25". */
export const textoViram = (a) => `${Number(a?.viram) || 0} de ${Number(a?.alvo) || 0}`;

/** Botões de cada aviso no painel, pelo estado. */
export function acoesDoAviso(a) {
  const e = a?.estado;
  if (e === 'rascunho') return ['editar', 'previa', 'publicar', 'apagar'];
  if (e === 'agendado' || e === 'no_ar') return ['editar', 'previa', 'encerrar', 'apagar'];
  return ['previa', 'apagar'];
}
