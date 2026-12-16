// Justificativa de falta na Central (492/493, 16/12/2026; plano docs/superpowers/plans/2026-12-16-ponto-justificativa-falta.md, Task 7):
// regras puras dos botões do "Para resolver" e da conferência da decisão. Testado em tests/ponto-justificativa.test.js.
// Quem decide o que vale é o banco (ponto_justificativa_*); aqui só se mostra o botão certo e se confere antes de mandar,
// com os mesmos textos de erro dele.

// botões de cada item: o documento mandado, a falta sem aviso (sem WhatsApp, celular sem sinal, aberta pelo coordenador) e as pausadas
export function acoesJustificativa(it) {
  if (it?.tipo === 'justificativa_pausada') {
    if (!it.pode_decidir) return [];
    return [{ acao: 'afastado', rotulo: 'Férias ou afastamento' }, { acao: 'faltou_pausa', rotulo: 'Faltou' },
      ...(it.tem_whatsapp ? [{ acao: 'reenviar', rotulo: 'Mandar o link de novo' }] : [])];
  }
  if (it?.tipo !== 'justificativa') return [];
  return [
    ...((it.arquivos || []).length ? [{ acao: 'ver_doc', rotulo: 'Ver o documento' }] : []),
    ...(it.pode_decidir ? [{ acao: 'decidir', rotulo: 'Decidir' }, { acao: 'anexar', rotulo: 'Anexar documento' }] : []),
    ...(it.pode_decidir && it.tem_whatsapp && it.situacao === 'aguardando' ? [{ acao: 'reenviar', rotulo: 'Mandar o link de novo' }] : []),
  ];
}

// 494: botões dentro da janela de decisão (aberta também pelo espelho, onde a falta que espera a resposta não tem item):
// o atestado entregue no papel se anexa aqui; "Mandar o link de novo" só enquanto espera a resposta (o banco recusa nos outros casos)
export function acoesNaJanela(it) {
  if (!it?.pode_decidir) return [];
  return [{ acao: 'anexar', rotulo: 'Anexar documento' },
    ...(it.tem_whatsapp && it.situacao === 'aguardando' ? [{ acao: 'reenviar', rotulo: 'Mandar o link de novo' }] : [])];
}

export const MSG_CONDUTA = 'Confirme a conduta: 3 meses de empresa, no máximo 1 RNC em 3 meses e nenhuma advertência em 12 meses.';
export const MSG_MOTIVO = 'Diga o motivo: ele vai na mensagem para a pessoa.';

// opcao: uma de it.opcoes ({ decisao, rotulo, efeito, pode, motivo, pede_conduta, pede_motivo })
export function podeConfirmar(opcao, { motivo = '', conduta = false } = {}) {
  if (!opcao?.decisao) return { ok: false, erro: 'Escolha uma opção.' };
  if (opcao.pode === false) return { ok: false, erro: opcao.motivo || 'Esta opção não pode ser usada agora.' };
  if (opcao.pede_conduta && !conduta) return { ok: false, erro: MSG_CONDUTA };
  if (opcao.pede_motivo && String(motivo || '').trim().length < 3) return { ok: false, erro: MSG_MOTIVO };
  return { ok: true };
}

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
export const extensaoDoMime = (mime) => EXT[mime] || null;

export const textoSemAcesso = () => 'Só o coordenador da unidade e o gestor da academia abrem o documento.';
export const textoMinhaFalta = () => 'Quem resolve a sua própria falta é o administrador geral.';
