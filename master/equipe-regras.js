// Equipe WasFit no painel master (09/12/2026; desenho docs/specs/2026-12-09-equipe-wasfit-design.md). Regras puras, sem tela.
// O banco é quem garante (master_painel zera o dinheiro do suporte; as funções equipe_wasfit_* recusam quem não é dono/master);
// aqui só decide o que aparece.

export const PAPEIS = { dono: 'Dono', master: 'Master', suporte: 'Suporte' };

// o que cada papel vê no painel: suporte só a lista de academias, a busca por e-mail e o "Entrar"
export function podeVer(papel) {
  const sim = papel === 'dono' || papel === 'master';
  return { dinheiro: sim, editar: sim, equipe: sim };
}

// botões da linha de uma pessoa da equipe: o dono e a própria pessoa não têm botão; quem trabalha numa academia (promovido)
// só sai da equipe; quem nasceu na equipe muda de papel e é desativado/reativado
export function acoesDaPessoa(p) {
  if (!p || p.papel === 'dono' || p.eu) return [];
  if (p.de_academia) return ['tirar'];
  return p.ativo === false ? ['reativar'] : ['papel', 'desativar'];
}

export function situacao(p) {
  if (!p) return '';
  if (p.ativo === false) return 'desativado';
  if (p.papel !== 'dono' && p.convite_pendente) return 'convite enviado';
  return 'ativo';
}
