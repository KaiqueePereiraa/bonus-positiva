// Pequenos utilitários de interface da Central (sem framework).

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

// 'AAAA-MM-DD' -> '30/10'
export const dataCurta = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '—');
export const dataLonga = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '—');
export const diaSemana = (d) => DIAS[new Date(`${d}T12:00:00Z`).getUTCDay()];
export const nomeMes = (ano, mes) => `${MESES[mes - 1]}/${ano}`;
export const nomeMesCap = (ano, mes) => { const s = nomeMes(ano, mes); return s[0].toUpperCase() + s.slice(1); };

export function dataHora(ts) {
  if (!ts) return '—';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
}

export const pct = (feitos, total) => (total > 0 ? Math.round((feitos / total) * 100) : 0);

export const STATUS = {
  nao_iniciada: { rotulo: 'Não iniciada', cor: 'cinza' },
  em_andamento: { rotulo: 'Em andamento', cor: 'azul' },
  concluida: { rotulo: 'Concluída', cor: 'verde' },
  concluida_atraso: { rotulo: 'Concluída com atraso', cor: 'verde-aviso' },
  atrasada: { rotulo: 'Atrasada', cor: 'vermelho' },
};

export function seloStatus(status, prazoProximo = false) {
  if (prazoProximo && (status === 'nao_iniciada' || status === 'em_andamento')) {
    return '<span class="selo laranja">Vence hoje</span>';
  }
  const s = STATUS[status] || { rotulo: status, cor: 'cinza' };
  return `<span class="selo ${s.cor}">${esc(s.rotulo)}</span>`;
}

export function barra(feitos, total, { rotulo = true } = {}) {
  const p = pct(feitos, total);
  return `<div class="barra" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100">
    <div class="barra-fill" style="width:${p}%"></div></div>${rotulo ? `<span class="barra-num">${feitos}/${total} · ${p}%</span>` : ''}`;
}

export const NOMES_CONTROLE = { inadimplencia: 'Inadimplência', risco: 'Risco de abandono', nao_fechou: 'Por que não fechou?', lista_fazer: 'Lista a fazer', renovacao_vencer: 'Renovação: a vencer', renovacao_venceu: 'Renovação: venceu e não renovou',
  experimental_confirmar: 'Experimental: confirmar', experimental_pos: 'Experimental: pós-aula', lead_novo: 'Interessado novo (24h)',
  primeiros_90: 'Primeiros 90 dias', cancelou: 'Cancelou: entrevista de saída', ex_alunos: 'Ex-alunos: campanha de volta',
  assinatura: 'Assinatura do contrato' };
export const ROTA_CONTROLE = { inadimplencia: 'inadimplencia', risco: 'risco', nao_fechou: 'nao-fechou', lista_fazer: 'lista-fazer', renovacao_vencer: 'renovacao', renovacao_venceu: 'renovacao',
  experimental_confirmar: 'vendas', experimental_pos: 'vendas', lead_novo: 'vendas', primeiros_90: 'relacionamento', cancelou: 'relacionamento', ex_alunos: 'vendas', assinatura: 'vendas' };
// listas que chegam todo dia (as demais semanais/mensais)
export const LISTAS_DIARIAS = ['nao_fechou', 'experimental_confirmar', 'experimental_pos', 'lead_novo', 'assinatura'];

// ── Avisos rápidos ──
let toastTimer;
export function toast(texto, tipo = 'ok') {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = texto;
  el.className = `toast ${tipo} visivel`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visivel'), tipo === 'erro' ? 6000 : 3000);
}

// Mostra a mensagem de erro do banco (que já vem em português) ou uma genérica.
export function erro(e) {
  console.error(e);
  const m = e?.message || '';
  const emPortugues = /[ãõçáéíóúâêô]/i.test(m);  // mensagens das funções do banco e da validação
  toast(emPortugues ? m : 'Algo deu errado. Tente de novo.', 'erro');
}

// ── Janela modal simples ──
// Com { ler: true } resolve { valor, campos } — campos = valores dos inputs/selects pelo id.
// travado: não fecha com Esc nem clicando fora (só pelos botões) — usado na justificativa obrigatória
// validar(campos, valor): chamado antes de fechar por um botão de valor verdadeiro; se devolver false a janela fica aberta com o que
// foi digitado (21/12/2026: o cadastro recusado não apaga o formulário; a checagem já mostra o aviso)
export function modal(titulo, corpoHtml, { acoes = [], ler = false, travado = false, validar = null } = {}) {
  return new Promise((resolve) => {
    const fundo = document.createElement('div');
    fundo.className = 'modal-fundo';
    fundo.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">
      <h2 id="modal-titulo">${esc(titulo)}</h2>
      <div class="modal-corpo">${corpoHtml}</div>
      <div class="modal-acoes">${acoes.map((a, i) => `<button class="btn ${a.classe || ''}" data-i="${i}">${esc(a.rotulo)}</button>`).join('')}</div>
    </div>`;
    const lerCampos = () => Object.fromEntries([...fundo.querySelectorAll('[id]')].filter((c) => 'value' in c)
      .map((c) => [c.id, c.type === 'checkbox' ? c.checked : c.value]));
    const fechar = (valor) => {
      const campos = lerCampos();
      if (validar && valor && validar(campos, valor) === false) return;
      fundo.remove(); document.removeEventListener('keydown', tecla);
      resolve(ler ? { valor, campos } : valor);
    };
    const tecla = (e) => { if (e.key === 'Escape' && !travado) fechar(null); };
    fundo.addEventListener('click', (e) => {
      if (e.target === fundo) return travado ? undefined : fechar(null);
      const b = e.target.closest('[data-i]');
      if (b) fechar(acoes[b.dataset.i].valor ?? acoes[b.dataset.i].rotulo);
    });
    document.addEventListener('keydown', tecla);
    document.body.append(fundo);
    (fundo.querySelector('input,select,textarea') || fundo.querySelector('.btn'))?.focus();
  });
}

export const confirmar = (titulo, texto, rotuloOk = 'Confirmar') =>
  modal(titulo, `<p>${esc(texto)}</p>`, { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: false }, { rotulo: rotuloOk, valor: true }] });

export const vazio = (texto) => `<div class="vazio">${esc(texto)}</div>`;
// Carregando a página (07/12/2026, Kaique: "cria um ícone de carregamento de página melhor"): a marca da WasFit num anel que gira nas
// cores da marca, com uma frase curta. Só aparece se a tela demorar mais de 0,15 s (carga rápida não pisca). Mesmo desenho no Bônus.
// 09/12/2026 (Kaique): todo dado carregando usa esta logo da WasFit girando. tamanho: '' (tela inteira), 'medio' (dentro de um
// cartão) ou 'mini' (numa linha, célula ou texto; sem texto, só a logo). Estilo em shared/marca.css.
export const carregando = (texto = 'Carregando…', tamanho = '') => {
  const tag = tamanho === 'mini' ? 'span' : 'div';
  return `<${tag} class="carregador${tamanho ? ` ${tamanho}` : ''}" role="status" aria-live="polite"${texto ? '' : ' aria-label="Carregando"'}>
  <span class="carregador-anel" aria-hidden="true"><img src="../assets/wasfit/logo-mark.png" alt=""></span>${texto ? `<span>${esc(texto)}</span>` : ''}</${tag}>`;
};

export const ehCelular = () => matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);

// "1 contato" / "3 contatos" (revisão 26/11: acabar com "1 matrículas" e "contato(s)")
export const plural = (n, um, varios) => `${n} ${Number(n) === 1 ? um : varios}`;

// Nome da academia logada (01/12/2026, estrutura geral): era "Positiva" fixo em PDF, planilha, medalha e exemplo de mensagem.
// app.js (mostrarConta) guarda em window.__contaNome; vazio até carregar.
export const academia = () => (typeof window !== 'undefined' && window.__contaNome) || '';
// Nome curto da unidade: tira o nome da academia da frente ("Positiva Acqua Laranjeiras" → "Laranjeiras"); se sobrar nada
// (academia de uma unidade só, "Positiva Club"), fica o nome inteiro
export function unidadeCurta(nome) {
  const n = String(nome || '').trim(), a = academia().trim();
  const resto = a && n.toLowerCase().startsWith(a.toLowerCase()) ? n.slice(a.length).trim() : n;
  return resto || n;
}
