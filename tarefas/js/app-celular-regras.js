// "App no celular" no menu da Central (25/12/2026). Kaique: "baixar app no celular ... porque senão às vezes ela nunca vai saber
// que existe o app" e "pode ter lá o QR Code ... mas também deixa o botão ... para enviar no WhatsApp". O link e quem vê vêm do
// banco (app_celular, 560): sem o app na loja, o item não aparece. Aqui só o desenho da janela (testes: tests/app-celular.test.js).
import { esc } from './ui.js?v=20261225135437';

// iPhone e iPad vão direto para a App Store; o iPad novo se apresenta como Mac, mas tem toque
export function aparelhoDe(ua = '', toques = 0) {
  const u = String(ua || '');
  if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && Number(toques) > 1)) return 'iphone';
  if (/Android/.test(u)) return 'android';
  return 'computador';
}

const FRASES = {
  gestor: 'Os números da academia, a equipe, o Bônus e o ponto no celular, e o widget na tela de início.',
  consultora: 'Seu dia, seu bônus e seu ponto no celular.',
  professor: 'Suas aulas experimentais, seu bônus e seu ponto no celular.',
};
export const fraseDoPapel = (papel) => FRASES[papel] || 'A Central de Tarefas no seu celular.';

// No "Ver como", a janela fala com a pessoa vista (o banco responde pelo gestor que está olhando)
export const papelVisto = ({ papel, verComoConsultora = false, verComoProfessor = false }) =>
  (verComoConsultora ? 'consultora' : verComoProfessor ? 'professor' : papel);

export function janelaHtml({ link, papel, mac = false, temWhatsapp = false, aparelho = 'computador', verComo = false }) {
  const l = esc(link);
  const loja = (classe) => `<a class="btn ${classe}" data-app="loja" href="${l}" target="_blank" rel="noopener">Abrir na App Store</a>`;
  const copiar = '<button type="button" class="btn sec" data-app="copiar">Copiar o link</button>';
  const linkVisivel = `<p class="app-cel-link"><span>${l}</span></p>`;
  const frase = `<p class="app-cel-frase">${esc(fraseDoPapel(papel))}</p>`;
  const macLinha = mac ? '<p class="dica">Também funciona no Mac: abra o mesmo link no Mac e baixe pela App Store.</p>' : '';

  if (aparelho === 'iphone') {
    return `${frase}<p>Toque no botão, depois em <b>Obter</b>, e entre com o mesmo e-mail e a mesma senha da Central.</p>
      <div class="app-cel-botoes">${loja('verde')}${copiar}</div>${macLinha}`;
  }
  if (aparelho === 'android') {
    return `${frase}<p><b>Por enquanto, o app é só para iPhone${mac ? ' e Mac' : ''}.</b> A versão para Android ainda não existe.</p>
      ${linkVisivel}<div class="app-cel-botoes">${copiar}</div>`;
  }
  const motivo = verComo ? 'No "Ver como", o envio fica desligado: a mensagem iria para você.'
    : !temWhatsapp ? 'Seu WhatsApp não está cadastrado na Central. Peça ao gestor para cadastrar, ou copie o link.' : '';
  const whats = `<button type="button" class="btn wa" data-app="whats"${motivo ? ' disabled' : ''}>Mandar o link no meu WhatsApp</button>`;
  return `${frase}
    <div class="app-cel-qr"><div id="app-qr" class="app-qr" aria-label="QR code do app na App Store"></div>
      <p>Aponte a câmera do iPhone para o código e toque em <b>Obter</b>. Depois, entre com o mesmo e-mail e a mesma senha da Central.</p></div>
    <p class="dica">Por enquanto, o app é só para iPhone${mac ? ' e Mac' : ''}.</p>
    <div class="app-cel-botoes">${whats}${copiar}${loja('sec')}</div>
    ${motivo ? `<p class="dica">${esc(motivo)}</p>` : ''}${linkVisivel}${macLinha}`;
}

export function resultadoEnvio(r) {
  if (!r || typeof r !== 'object') return { tipo: 'erro', texto: 'Não consegui mandar agora. Copie o link.' };
  return { tipo: r.ok ? 'ok' : 'erro', texto: r.mensagem || (r.ok ? 'Pronto!' : 'Não consegui mandar agora. Copie o link.') };
}
