// 25/12/2026 (auditoria ver mais #14, "Master com duas abas: a configuração salva pode cair na academia errada").
// A academia ativa da equipe WasFit é UMA só e fica no servidor (profiles.conta_ativa, trocada por master_entrar_conta). Entrar em
// outra academia numa aba muda a academia de todas as abas, e o que uma aba antiga salvasse sem dizer a academia (mensagens, feriados,
// motivos, modo teste, regras...) cairia na outra, porque o banco grava na academia ativa (conta_id default _minha_conta()).
// Antes de gravar, a aba confere no banco se a academia ainda é a que ela abriu; se mudou, não grava e a Central avisa.
// Só a equipe WasFit troca de academia: para quem é da academia, nenhuma leitura a mais. Testes: tests/academia-da-aba.test.js
export const MSG_OUTRA_ACADEMIA = 'Você entrou em outra academia em outra aba. Nada foi salvo aqui: abra esta aba de novo para ver a academia atual.';
export const EVENTO_OUTRA_ACADEMIA = 'wasfit-outra-academia';

// A academia que a aba abriu, pela resposta de minha_conta() ao abrir: { id, equipe }
export const academiaDaAba = (conta) => (conta?.id ? { id: conta.id, equipe: !!conta.equipe } : null);

// daAba = academiaDaAba(...); lerAtual = () => minha_conta() agora. Recusa (erro com outraAcademia) quando a academia ativa mudou.
export async function conferirAcademia(daAba, lerAtual) {
  if (!daAba?.equipe || !daAba.id) return;
  const atual = await lerAtual();
  if (atual?.id && String(atual.id) !== String(daAba.id)) throw Object.assign(new Error(MSG_OUTRA_ACADEMIA), { outraAcademia: true });
}
