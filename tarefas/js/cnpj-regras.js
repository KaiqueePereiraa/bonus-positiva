// CNPJ da academia (27/12/2026, Kaique: "onde a pessoa faz cadastro pela primeira vez da academia precisa pedir CNPJ").
// JS puro (testado no Node: tests/cnpj-regras.test.js). A mesma conta do dígito está no banco (_cnpj_valido, 590) e na
// função cnpj (supabase/functions/cnpj/mapear.js).
// Desde julho/2026 o CNPJ pode ter letras nas 12 primeiras posições; os 2 dígitos finais são sempre números.
// Dígito: módulo 11, cada caractere vale (código ASCII − 48), pesos 5,4,3,2,9,8,7,6,5,4,3,2 e 6,5,4,3,2,9,8,7,6,5,4,3,2.

const PESOS1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Só letras e números, letras em maiúscula. */
export function limparCnpj(t) {
  return String(t ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

const digito = (base, pesos) => {
  const soma = [...base].reduce((s, c, i) => s + (c.charCodeAt(0) - 48) * pesos[i], 0);
  const resto = soma % 11;
  return resto < 2 ? '0' : String(11 - resto);
};

/** true quando o CNPJ (com ou sem pontuação, antigo ou com letras) tem os dois dígitos certos. */
export function cnpjValido(t) {
  const c = limparCnpj(t);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(c)) return false;
  if (/^(.)\1{13}$/.test(c)) return false;
  const d1 = digito(c.slice(0, 12), PESOS1);
  const d2 = digito(c.slice(0, 12) + d1, PESOS2);
  return c.slice(12) === d1 + d2;
}

/** 00.000.000/0000-00, também enquanto a pessoa digita (formata o que já tem). */
export function formatarCnpj(t) {
  const c = limparCnpj(t).slice(0, 14);
  const partes = [c.slice(0, 2), c.slice(2, 5), c.slice(5, 8), c.slice(8, 12), c.slice(12, 14)];
  let s = partes[0];
  if (partes[1]) s += '.' + partes[1];
  if (partes[2]) s += '.' + partes[2];
  if (partes[3]) s += '/' + partes[3];
  if (partes[4]) s += '-' + partes[4];
  return s;
}

/** Situação na Receita: baixada ou nula não entra; inapta ou suspensa entra e a WasFit confere. */
export function situacaoCnpj(situacao) {
  const s = String(situacao ?? '').trim().toUpperCase();
  if (s === 'BAIXADA' || s === 'NULA') return { bloqueia: true, aviso: null };
  if (s === 'INAPTA') return { bloqueia: false, aviso: 'CNPJ inapto na Receita: a WasFit vai conferir.' };
  if (s === 'SUSPENSA') return { bloqueia: false, aviso: 'CNPJ suspenso na Receita: a WasFit vai conferir.' };
  return { bloqueia: false, aviso: null };
}

/** Aviso no início e em Configurações para o gestor de academia sem CNPJ completo (a Positiva vem completa do banco). */
export function avisoEmpresa(conta) {
  if (!conta || conta.master || !conta.souSuper) return null;
  return conta.empresa_completa === false ? 'Complete o CNPJ da academia em Configurações.' : null;
}

const MOTIVOS = {
  invalido: 'Confira o CNPJ: os dígitos não batem.',
  baixado: 'Este CNPJ está baixado na Receita. Use o CNPJ ativo da academia.',
  repetido: 'Este CNPJ já tem conta na WasFit. Fale com a WasFit.',
  sem_razao: 'Escreva a razão social.',
  email: 'Escreva o e-mail do financeiro.',
  telefone: 'Escreva o telefone do financeiro com DDD.',
};
/** Recusa do empresa_salvar (590) em pt-BR. */
export function textoMotivoEmpresa(motivo) {
  return MOTIVOS[motivo] || 'Não deu para salvar os dados da empresa. Tente de novo.';
}
