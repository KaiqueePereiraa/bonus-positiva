// "App no celular" (25/12/2026): item no pé do menu + janela com QR code, App Store, WhatsApp e copiar o link.
// Desenho da janela: app-celular-regras.js · banco: app_celular() e app_celular_mandar_link() (560). Sem o app na loja, nada aparece.
import { sb } from '../../shared/sessao.js?v=20261225145809';
import { modal, toast } from './ui.js?v=20261225145809';
import { carregarQr } from './bibliotecas.js?v=20261225145809';
import { aparelhoDe, abreDireto, papelVisto, janelaHtml, resultadoEnvio } from './app-celular-regras.js?v=20261225145809';

export async function ligarAppCelular({ verComoConsultora = false, verComoProfessor = false } = {}) {
  let r;
  try {
    const { data, error } = await sb.rpc('app_celular');
    if (error) return;   // banco sem a 560 ou fora do ar: o menu fica como sempre
    r = data;
  } catch { return; }
  if (!r?.mostrar || !r.link) return;
  const pe = document.querySelector('#lateral .pe');
  if (!pe || document.getElementById('menu-app')) return;
  const ul = document.createElement('ul');
  ul.className = 'menu menu-app';
  ul.id = 'menu-app';
  ul.innerHTML = '<li><a href="#" role="button" id="abrir-app-celular"><img src="../assets/wasfit/logo-mark.png" alt="" width="19" height="19"><span>App no celular</span></a></li>';
  pe.before(ul);
  ul.querySelector('a').addEventListener('click', (e) => { e.preventDefault(); abrir(r, { verComoConsultora, verComoProfessor }); });
}

function abrir(r, vc) {
  const aparelho = aparelhoDe(navigator.userAgent, navigator.maxTouchPoints);
  if (abreDireto(aparelho)) { location.href = r.link; return; }   // iPhone: direto para a App Store
  modal('App WasFit Gestão', janelaHtml({
    link: r.link, papel: papelVisto({ papel: r.papel, ...vc }), mac: !!r.mac, temWhatsapp: !!r.tem_whatsapp, aparelho,
    verComo: vc.verComoConsultora || vc.verComoProfessor,
  }), { acoes: [{ rotulo: 'Fechar', valor: null }] });
  const fundo = [...document.querySelectorAll('.modal-fundo')].at(-1);
  if (!fundo) return;

  fundo.querySelector('[data-app="copiar"]')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(r.link); toast('Link copiado.'); } catch {
      const s = fundo.querySelector('.app-cel-link span');
      if (s) { const sel = getSelection(); sel.removeAllRanges(); const rg = document.createRange(); rg.selectNodeContents(s); sel.addRange(rg); }
      toast('Não consegui copiar sozinho: o link ficou marcado, é só copiar.', 'erro');
    }
  });

  const whats = fundo.querySelector('[data-app="whats"]');
  whats?.addEventListener('click', async () => {
    if (whats.disabled) return;
    const rotulo = whats.textContent;
    whats.disabled = true;
    whats.textContent = 'Mandando…';
    let res;
    try { const { data, error } = await sb.rpc('app_celular_mandar_link'); res = resultadoEnvio(error ? null : data); } catch { res = resultadoEnvio(null); }
    toast(res.texto, res.tipo);
    whats.textContent = rotulo;
    whats.disabled = false;
  });

  const qr = fundo.querySelector('#app-qr');
  if (qr) {
    carregarQr().then((qrcode) => {
      const q = qrcode(0, 'M');
      q.addData(r.link);
      q.make();
      qr.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    }).catch(() => {
      qr.outerHTML = '<p class="dica">Não consegui desenhar o código agora. Use os botões abaixo.</p>';
    });
  }
}
