// 25/12/2026 (auditoria ver mais #5, "Bônus no navegador: fica guardado no navegador depois de sair"): no "Sair", apaga do navegador o
// que a página do Bônus guarda nele: descontos, contestações e vendas mudadas que versões antigas guardavam (positiva_*), restos do
// login antigo e as regras e réguas da academia (bonus_regras_*, bonus_reguas_*; a régua traz o nome das consultoras), guardadas para
// quando o banco não responde. No computador da recepção, quem usar o navegador depois não lê nada disso.
// Fica só positiva_settings: a chave da exceção do dia 10 (liga/desliga, sem pessoa); sem ela, a próxima entrada mostraria à consultora
// as vendas fora do prazo até o banco responder.
// Usado pelo sair() de sessao.js (Central, login e painel master) e pelo Sair da página do Bônus. Testes: tests/bonus-guardado-navegador.test.js
const CHAVES_DO_BONUS = ['positiva_deductions', 'positiva_disputes', 'positiva_session', 'positiva_users', 'positiva_users_ver'];
export const PREFIXOS_DO_BONUS = ['positiva_overrides_', 'bonus_regras_', 'bonus_reguas_'];

// Devolve quantas chaves apagou. Navegador sem armazenamento (ou bloqueado): não apaga nada e não quebra o Sair.
export function apagarDadosDoBonus(armazenamento = globalThis.localStorage) {
  try {
    if (!armazenamento) return 0;
    const chaves = [];
    for (let i = 0; i < (armazenamento.length || 0); i++) chaves.push(armazenamento.key(i));
    const doBonus = chaves.filter((k) => typeof k === 'string' && (CHAVES_DO_BONUS.includes(k) || PREFIXOS_DO_BONUS.some((p) => k.startsWith(p))));
    doBonus.forEach((k) => armazenamento.removeItem(k));
    return doBonus.length;
  } catch {
    return 0;
  }
}
