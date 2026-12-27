// Ponto no celular da recepção (tarefas/ponto.html, 11/12/2026, Kaique: "um link ... aberto no telefone o tempo todo ... a pessoa vai
// digitar o código dela ... tirar a foto dela e registra esse ponto"). Regras puras (testadas em tests/ponto-quiosque.test.js):
// teclado, código de ativação, chave do celular, quando tirar a foto, fila sem internet e textos da tela.

export const TIPOS = {
  entrada: 'Entrada',
  saida_intervalo: 'Saída para o intervalo',
  volta_intervalo: 'Volta do intervalo',
  saida: 'Saída',
};
export const textoTipo = (t) => TIPOS[t] || '';

export const TAM_CODIGO = 4;
export function digitar(atual, tecla) {
  const a = String(atual || '');
  if (tecla === 'apagar') return a.slice(0, -1);
  if (tecla === 'limpar') return '';
  if (/^\d$/.test(String(tecla)) && a.length < TAM_CODIGO) return a + tecla;
  return a;
}

// mesmo alfabeto do banco (ponto_ativacao_criar): sem 0/O, 1/I/L, para não confundir ao digitar
const ALFABETO_ATIVACAO = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;
export function codigoAtivacao(s) {
  const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!ALFABETO_ATIVACAO.test(c)) return { ok: false };
  return { ok: true, codigo: c, texto: `${c.slice(0, 4)}-${c.slice(4)}` };
}

// 32 bytes aleatórios (crypto.getRandomValues) → base64 de endereço, sem "=" (43 letras)
export function chaveDeBytes(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Foto: só sai quando aparece um rosto. Se em 6 s não achar (luz ruim, rosto de lado), tira assim mesmo e marca "sem rosto" para o gestor
// conferir — o ponto nunca fica travado. Sem detector (não baixou), espera 2 s para a câmera ajustar a luz. Sem câmera, registra sem foto.
export const ESPERA_ROSTO_S = 6;
export function decidirFoto({ cameraOk, semDetector = false, rosto, segundos }) {
  if (!cameraOk) return 'sem_camera';
  if (semDetector) return segundos >= 2 ? 'sem_rosto' : 'esperar';
  if (rosto) return 'tirar';
  return segundos >= ESPERA_ROSTO_S ? 'sem_rosto' : 'esperar';
}

// mono/sessao: relógio próprio da página (performance.now, que não volta quando alguém mexe no relógio do celular) e de qual página
// aberta ele é (performance.timeOrigin). Itens guardados antes desta versão não têm: vão sem essa conferência.
export function itemFila({ id, codigo, foto, semRosto, agora, mono = null, sessao = null }) {
  const it = { id_local: id, codigo, foto: foto || null, sem_rosto: !!semRosto, hora_batida: agora.toISOString(), tentativas: 0 };
  if (mono != null && sessao != null) { it.mono = mono; it.sessao = sessao; }
  return it;
}

// a hora de agora do celular vai junto: o servidor calcula a hora da batida pelo tempo que passou no próprio celular. Na mesma página
// aberta vai também o tempo que passou pelo relógio próprio dela (decorrido_s): se não bater, o gestor vê "hora duvidosa".
export function pedidoSincronizar(item, quiosque, agora, relogio = null) {
  const mesma = relogio && item.mono != null && item.sessao != null && relogio.sessao === item.sessao && relogio.mono >= item.mono;
  return { acao: 'sincronizar', quiosque: quiosque.id, chave: quiosque.chave, id_local: item.id_local, codigo: item.codigo,
    foto: item.foto, sem_rosto: item.sem_rosto, hora_batida: item.hora_batida, agora_aparelho: agora.toISOString(),
    decorrido_s: mesma ? Math.round((relogio.mono - item.mono) / 100) / 10 : null };
}

// detector de rosto que não baixou (internet ruim): tenta de novo depois de 5 min (e quando a internet volta)
export const DETECTOR_DE_NOVO_MS = 5 * 60000;
export const podeTentarDetector = (falhouEm, agoraMs) => falhouEm == null || agoraMs - falhouEm >= DETECTOR_DE_NOVO_MS;

export function respostaDaFila(r) {
  if (r && r.ok) return 'remover';                 // entrou, ou foi para o "Para resolver" do gestor
  if (r && r.erro === 'aparelho') return 'parar';  // o celular foi desativado: guarda e mostra a tela de ativação
  if (r && r.erro === 'pedido') return 'remover';  // o servidor recusou o pedido como está: reenviar igual não muda nada
  return 'tentar_depois';
}

export function mensagemErro(r, agora = new Date()) {
  const e = r && r.erro;
  if (e === 'codigo') return 'Código não encontrado. Confira e digite de novo.';
  if (e === 'travado') {
    const s = r.travado_ate ? Math.max(1, Math.ceil((Date.parse(r.travado_ate) - agora.getTime()) / 1000)) : 60;
    return s > 120 ? `Muitos códigos errados. Espere ${Math.ceil(s / 60)} min.` : `Muitos códigos errados. Espere ${s} s.`;
  }
  if (e === 'aparelho') return 'Este celular não está ativado para o ponto. Peça ao gestor um código de ativação.';
  return (r && r.mensagem) || 'Não consegui registrar agora. Tente de novo em instantes.';
}

const TZ = 'America/Sao_Paulo';
export const textoRelogio = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
export const textoData = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(d);

// descanso de 11 h (418): "amanhã às 09:00", "hoje às 23:30", "domingo (13/12) às 09:00"
const DIA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export function textoVolta(iso, agora = new Date()) {
  if (!iso) return '';
  const v = new Date(iso);
  if (Number.isNaN(v.getTime())) return '';
  const dia = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
  const dv = dia(v), dh = dia(agora);
  const diff = Math.round((Date.parse(`${dv}T12:00:00Z`) - Date.parse(`${dh}T12:00:00Z`)) / 86400000);
  const quando = diff === 0 ? 'hoje' : diff === 1 ? 'amanhã'
    : `${DIA_SEMANA[new Date(`${dv}T12:00:00Z`).getUTCDay()]} (${dv.slice(8, 10)}/${dv.slice(5, 7)})`;
  return `${quando} às ${textoRelogio(v)}`;
}

export function textoFila(n) {
  if (!n) return '';
  return n === 1
    ? '1 ponto guardado sem internet: será conferido quando a internet voltar.'
    : `${n} pontos guardados sem internet: serão conferidos quando a internet voltar.`;
}

// 27/12/2026 (Asaas): o que o celular do ponto mostra a partir da resposta de "estado". Academia suspensa = aviso em tela cheia e
// nenhuma batida nova (o banco também recusa); as batidas guardadas sem internet continuam tentando subir. null = não muda a tela.
const TEXTO_SUSPENSA = 'O acesso da academia está suspenso. Fale com o gestor da academia.';
export function telaDoEstado(r) {
  if (!r) return null;
  if (!r.ok) return r.erro === 'aparelho' ? { tela: 'aparelho' } : null;
  if (r.suspensa) return { tela: 'suspensa', texto: r.mensagem || TEXTO_SUSPENSA };
  return { tela: 'teclado' };
}
