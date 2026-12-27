// Regras da trilha da academia nova (21/12/2026, Kaique: "pode corrigir"). Sem tela aqui: testadas em tests/trilha-academia-nova.test.js.

// ── App da WasFit: sem ele, os passos WhatsApp e Kanban não se aplicam ──
export const PASSOS_WASFIT = ['whatsapp', 'kanban'];
// academia de antes da pergunta (sem resposta) continua vendo todos os passos
export const usaWasfit = (t) => t?.dados?.academia?.usa_wasfit !== false;
export const passosVisiveis = (passos, usa) => (usa ? passos : passos.filter((p) => !PASSOS_WASFIT.includes(p.id)));
export const passosPendentes = (passos, feitos, usa) =>
  passosVisiveis(passos, usa).filter((p) => p.id !== 'revisao' && !(feitos || []).includes(p.id)).map((p) => p.titulo);

// ── Convite: o nome da EVO vale para a Central (nome_evo) e para o Bônus (nome_bonus) ──
const maiusculo = (s) => String(s || '').trim().replace(/\s+/g, ' ').toUpperCase();
export function perfilDoConvite({ nome, papel, unidade, evo, ordem }) {
  const consultora = papel === 'consultora';
  const nomeEvo = maiusculo(evo);
  return {
    nome: String(nome || '').trim(), unidade, nome_evo: nomeEvo || null, acesso_tarefas: true, papel_tarefas: papel,
    ordem_rodizio: consultora ? ordem : null, acesso_bonus: true, papel_bonus: consultora ? 'consultant' : 'coordinator',
    nome_bonus: nomeEvo || maiusculo(nome), ativo: true, ...(consultora ? {} : { unidades_coord: [unidade] }),
  };
}

// Resposta marcada na pergunta "usa o app da WasFit?" (27/12/2026, Asaas): a já respondida; sem resposta, "Sim" para quem já tem a
// assinatura do app da WasFit (Wasbot) no Asaas (trilha_estado.wasbot); senão nenhuma marcada.
export function usaWasfitMarcado(t) {
  const r = t?.dados?.academia?.usa_wasfit;
  if (r === true || r === false) return r;
  return t?.wasbot === true ? true : undefined;
}

// ── Convites guardados até ativar a academia (conta_trilha.dados.equipe.pendentes) ──
export const LIMITE_PENDENTES = 40;   // 40 convites ficam bem abaixo das 20 mil letras que a trilha guarda por passo
const emailNorm = (e) => String(e || '').trim().toLowerCase();
export function juntarPendente(lista, convite, emailsDaEquipe = []) {
  const email = emailNorm(convite.email);
  if ((lista || []).some((p) => emailNorm(p.email) === email)) return { erro: `${email} já está guardado para convidar.` };
  if (emailsDaEquipe.some((e) => emailNorm(e) === email)) return { erro: `${email} já está na equipe.` };
  if ((lista || []).length >= LIMITE_PENDENTES) return { erro: `Guarde no máximo ${LIMITE_PENDENTES} convites: ative a academia ou mande os convites agora.` };
  return { lista: [...(lista || []), { email, perfil: convite.perfil }] };
}
export const tirarPendente = (lista, email) => (lista || []).filter((p) => emailNorm(p.email) !== emailNorm(email));
// um de cada vez: o envio de e-mails tem limite por hora, e o que falhar volta para a lista com o motivo
export async function enviarPendentes(lista, convidar) {
  const enviados = [], falhas = [];
  for (const p of lista || []) {
    try { await convidar(p.email, p.perfil); enviados.push(p.email); }
    catch (e) { falhas.push({ ...p, erro: String(e?.message || e).slice(0, 200) }); }   // curto: a lista fica guardada na trilha (máx. 20000)
  }
  return { enviados, falhas };
}

// ── Chave da EVO: mensagem pronta para o suporte da EVO ──
export function mensagemSuporteEvo(academia, unidades = []) {
  const nomes = unidades.map((u) => u.nome).filter(Boolean).join(', ');
  const quem = !academia ? 'nossa academia' : /^academia\b/i.test(academia.trim()) ? academia.trim() : `academia ${academia.trim()}`;
  return `Olá! Sou da ${quem}. Preciso da chave de integração da API da EVO `
    + `(o DNS da academia e o token da API)${nomes ? ` das unidades: ${nomes}` : ' de cada unidade'}. `
    + 'É para ligar a EVO à plataforma de gestão da WasFit. Obrigado!';
}

// ── Logo por arquivo (pasta pública "logos", migração 499) ──
export const TIPOS_LOGO = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
export const MAX_LOGO = 1_048_576;
export function checarLogo(arquivo) {
  if (!arquivo) return 'Escolha a imagem da logo.';
  if (!TIPOS_LOGO[arquivo.type]) return 'A logo precisa ser uma imagem PNG, JPG ou WEBP.';
  if (arquivo.size > MAX_LOGO) return 'A logo pode ter no máximo 1 MB. Diminua a imagem e tente de novo.';
  return '';
}
export const caminhoLogo = (conta, tipo, arquivo, agora = Date.now()) => `${conta}/${tipo}-${agora}.${TIPOS_LOGO[arquivo.type]}`;
