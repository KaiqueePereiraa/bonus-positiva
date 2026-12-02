// Planilha CSV sem fórmula escondida (02/12/2026, auditoria geral). Texto que começa com = + - @ (ou tabulação/quebra de linha)
// vira fórmula quando o arquivo é aberto no Excel — e esse texto pode ter sido digitado por qualquer pessoa: o nome de um contato
// do WhatsApp, uma observação, o motivo de uma contestação. Com um apóstrofo na frente a planilha lê como texto.
// Número e telefone (só dígitos, com sinal, ponto ou vírgula) ficam como estão.
export function semFormula(v) {
  const s = v == null ? '' : String(v);
  return /^[=+\-@\t\r\n]/.test(s) && !/^[+-]?\d[\d.,]*$/.test(s) ? `'${s}` : s;
}
