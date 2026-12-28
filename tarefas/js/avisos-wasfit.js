// Avisos do master na Central (640, 28/12/2026): ao entrar, a janela "Aviso da WasFit" para gestor, coordenador, consultora e
// professor (o banco escolhe por academia e papel; a equipe WasFit e o "ver como" não recebem). "Entendi" grava que a pessoa viu.
// A imagem ou o vídeo vêm do Cloudflare por um endereço de 1 hora que a função avisos-wasfit assina (só para quem pode ver).
import { sb } from '../../shared/sessao.js?v=20261228112829';
import { modal, carregando } from './ui.js?v=20261228112829';
import { avisosParaMostrar, corpoDoAviso, midiaHtml, ligarEstilo } from './avisos-wasfit-regras.js?v=20261228112829';

const NAO_ABRIU = '<p class="dica">Não consegui abrir o arquivo agora. Ele aparece de novo na próxima entrada.</p>';

/** Pede à função o endereço temporário da imagem ou do vídeo e põe no lugar #aw-midia. */
export async function encherMidia(alvo, aviso) {
  if (!alvo) return false;
  try {
    const { data, error } = await sb.functions.invoke('avisos-wasfit', { body: { acao: 'ver', aviso: aviso.id } });
    if (error || !data?.url) throw new Error('sem endereço');
    alvo.innerHTML = midiaHtml(alvo.dataset.tipo || aviso.midia, data.url, aviso.titulo);
    return true;
  } catch {
    alvo.innerHTML = NAO_ABRIU;
    return false;
  }
}

/** Abre os avisos da WasFit desta entrada, um depois do outro. Nunca derruba a Central: sem resposta, segue sem janela. */
export async function mostrarAvisosWasfit() {
  let lista = [];
  try {
    const { data, error } = await sb.rpc('avisos_wasfit_meus');
    if (error) return;
    lista = avisosParaMostrar(data);
  } catch { return; }
  if (lista.length) ligarEstilo();
  for (const a of lista) {
    const promessa = modal(a.titulo, corpoDoAviso(a, { carregandoHtml: carregando('Abrindo o arquivo…', 'mini') }),
      { acoes: [{ rotulo: 'Entendi', valor: 'ok' }], travado: true });
    encherMidia(document.getElementById('aw-midia'), a);   // a janela já está na tela (modal monta na hora)
    await promessa;
    document.querySelectorAll('.aviso-wasfit video').forEach((v) => v.pause());
    try { await sb.rpc('aviso_wasfit_visto', { p_id: a.id }); } catch { /* sem conexão: volta na próxima entrada */ }
  }
}
