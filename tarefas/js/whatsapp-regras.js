// Número de envio da academia (460–462, 14/12/2026): textos sem tela, testados em tests/whatsapp-numero-academia.test.js.

// resumo de uma linha (Revisão da trilha); e = whatsapp_envios_estado()
export function resumoEnvio(e) {
  if (!e) return '—';
  if (e.oficial) return 'pelo número da WasFit';
  if (e.academia) return 'número da academia configurado';
  const unidades = e.unidades || [];
  const com = unidades.filter((u) => u.configurado).length;
  if (!com) return 'sem número: nenhuma mensagem sai';
  if (com === unidades.length) return unidades.length === 1 ? 'número da unidade configurado' : 'número em todas as unidades';
  return `número em ${com} de ${unidades.length} unidades; as outras não mandam mensagem`;
}

// confirmação do "Tirar"; k = 'a' (número geral) ou 'u:<unidade>'; oficial = equipe sai pelo número da WasFit
export function textoTirar(k, oficial) {
  if (k === 'a') {
    return oficial
      ? 'Os alunos das unidades sem número próprio deixam de receber o lembrete da aula experimental e a resposta do feedback. Tirar mesmo?'
      : 'As unidades sem número próprio deixam de mandar mensagens para a equipe e para os alunos. Tirar mesmo?';
  }
  return oficial
    ? 'Os alunos desta unidade (lembrete da aula experimental, resposta do feedback) passam a receber pelo número geral da academia; sem ele, nada sai. Tirar mesmo?'
    : 'A equipe e os alunos desta unidade (lembrete da aula experimental, resposta do feedback) passam a receber pelo número geral da academia; sem ele, nada sai. Tirar mesmo?';
}
