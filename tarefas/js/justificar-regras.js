// Página do link da justificativa de falta (tarefas/justificar.html, 16/12/2026): regras puras, testadas em tests/justificar-regras.test.js.
// Quem decide se o link vale e o que pode ser mandado é o banco (ponto_j_*); aqui só a conferência para a pessoa não perder tempo.

export const MSG_ARQUIVO = 'Arquivo inválido. Mande foto (JPG ou PNG) ou PDF de até 5 MB.';
export const MSG_FOTO = 'Não consegui ler esta foto. Tire pela câmera ou mande em PDF.';
export const PDF_MAX = 5242880;   // 5 MB (a função e o lugar de arquivos aceitam o mesmo)
export const MAX_ARQUIVOS = 3;

export const TIPOS_DOC = [
  { valor: 'atestado', rotulo: 'Atestado médico' },
  { valor: 'declaracao', rotulo: 'Declaração de consulta ou exame' },
  { valor: 'familiar', rotulo: 'Acompanhei familiar' },
  { valor: 'outro', rotulo: 'Outro (luto, casamento, doação de sangue, justiça…)' },
];

// "#" + 32 letras/números (um ponto ou espaço que o WhatsApp colar no fim não atrapalha)
export function lerToken(hash) {
  const m = /^#?([A-Za-z0-9]{32})(?![A-Za-z0-9])/.exec(String(hash ?? ''));
  return m ? m[1] : null;
}

const ddmm = (dia) => { const [, m, d] = String(dia).split('-'); return `${d}/${m}`; };
// "17h" · "17h30" (como _ponto_j_hora)
export const hora = (hhmm) => { const [h, m] = String(hhmm).split(':'); return `${Number(h)}h${m && m !== '00' ? m : ''}`; };

// "17/12 (turno das 17h às 21h)" · "17/12 (turnos das 6h às 10h e das 17h às 21h)" · "17/12 a 19/12" (como _ponto_j_dias_txt)
export function textoDias(dias) {
  if (!Array.isArray(dias) || dias.length === 0) return '';
  if (dias.length > 1) return `${ddmm(dias[0].dia)} a ${ddmm(dias[dias.length - 1].dia)}`;
  const t = dias[0].turnos || [];
  if (t.length === 0) return ddmm(dias[0].dia);
  return `${ddmm(dias[0].dia)} (${t.length === 1 ? 'turno das ' : 'turnos das '}${t.map((x) => `${hora(x.inicio)} às ${hora(x.fim)}`).join(' e das ')})`;
}

// "17/12 às 21h" no horário de Brasília
export function textoPrazo(prazo) {
  if (!prazo) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(prazo)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month} às ${hora(`${p.hour}:${p.minute}`)}`;
}

const HORA_OK = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
export function validarEnvio({ resposta, tipo_doc, arquivos, vale_ate, dia_ini, horas, turnos } = {}) {
  if (resposta === 'sem_documento') return { ok: true };
  if (resposta === 'documento') {
    if (!TIPOS_DOC.some((t) => t.valor === tipo_doc)) return { ok: false, erro: 'Escolha o tipo de documento.' };
    if (!(Number(arquivos) > 0)) return { ok: false, erro: 'Tire a foto ou escolha o arquivo do documento.' };
    if (vale_ate && dia_ini && vale_ate < dia_ini) return { ok: false, erro: 'A data final não pode ser antes do dia da falta.' };
    return { ok: true };
  }
  if (resposta === 'esqueci') {
    for (const t of turnos || []) {
      const h = (horas || []).find((x) => x.dia === t.dia && x.turno === t.turno);
      if (!h || !HORA_OK.test(h.chegou || '') || !HORA_OK.test(h.saiu || '')) return { ok: false, erro: 'Diga a hora que chegou e a que saiu.' };
      if (h.saiu <= h.chegou) return { ok: false, erro: 'A hora de saída tem que ser depois da chegada.' };
    }
    return { ok: true };
  }
  return { ok: false, erro: 'Escolha uma resposta.' };
}

// mantém a proporção; nunca aumenta
export function tamanhoReduzido(w, h, max = 1600) {
  const f = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * f), h: Math.round(h * f) };
}

// foto (qualquer tamanho: vai ser reduzida e virar JPEG) ou PDF até 5 MB
export function aceitaArquivo({ type, name, size } = {}) {
  if (!(size > 0)) return { ok: false, erro: MSG_ARQUIVO };
  const pdf = type === 'application/pdf' || (!type && /\.pdf$/i.test(name || ''));
  if (pdf) return size <= PDF_MAX ? { ok: true, tipo: 'pdf' } : { ok: false, erro: MSG_ARQUIVO };
  if (/^image\//.test(type || '')) return { ok: true, tipo: 'imagem' };
  return { ok: false, erro: MSG_ARQUIVO };
}

// lerImagem(f) → { w, h, desenhar(w, h) → Blob JPEG }; injetado para o teste
export async function reduzirOuErro(lerImagem, f) {
  try {
    const img = await lerImagem(f);
    const t = tamanhoReduzido(img.w, img.h);
    const blob = await img.desenhar(t.w, t.h);
    return blob ? { ok: true, blob } : { ok: false, erro: MSG_FOTO };
  } catch {
    return { ok: false, erro: MSG_FOTO };
  }
}
