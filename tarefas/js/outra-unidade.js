// Contatos de outra unidade feitos por outra pessoa (30/11/2026, pedido do Kaique): quando uma lista de uma unidade é
// dividida com consultora de outra unidade (grupo de unidades ou divisão à mão), tem que ficar claro em todo lugar que
// o contato é daquela unidade e sai pelo WhatsApp DE LÁ. Testado em tests/outra-unidade.test.js.

// unidade da lista × unidade da pessoa que vai fazer: só avisa quando as duas são conhecidas e diferentes
export const deOutraUnidade = (unidadeLista, unidadePessoa) => !!unidadeLista && !!unidadePessoa && unidadeLista !== unidadePessoa;

// "Positiva Acqua República" → "Acqua República"; o nome curto para o WhatsApp → "República"
export const nomeCurto = (nome) => String(nome || '').replace(/^Positiva\s+/, '');
export const nomeWhats = (nome) => nomeCurto(nome).replace(/^Acqua\s+/, '');

// selo curto (cartão do Meu dia e botão do contato)
export const seloWhats = (nomeUnidade) => `📱 WhatsApp da ${nomeWhats(nomeUnidade)}`;

// aviso no topo da lista. pessoa = nome de quem faz (só na visão do coordenador); null = a própria consultora vendo
export function avisoOutraUnidade(nomeUnidadeLista, nomeUnidadePessoa, pessoa = null) {
  const lista = nomeCurto(nomeUnidadeLista), w = nomeWhats(nomeUnidadeLista), dela = nomeCurto(nomeUnidadePessoa);
  return pessoa
    ? `📱 Contatos da ${lista} feitos por ${pessoa} (${dela}): ela envia pelo WhatsApp da ${w}.`
    : `📱 Estes contatos são da ${lista}: envie pelo WhatsApp da ${w}, não pelo da ${dela}. A lista é da ${lista} e foi dividida com você.`;
}
