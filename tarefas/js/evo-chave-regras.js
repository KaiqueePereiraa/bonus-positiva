// Chave da EVO na tela (plano A, 02/12/2026) — regras puras do cartão de cada unidade (testadas em tests/evo-chave-tela.test.js).
// O que o gestor vê: a situação da chave e o que ele pode fazer. A chave em si nunca chega aqui: só o estado (tabela evo_chaves).

const diaMes = (iso) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(new Date(iso));

// k = item de trilha_estado().chaves (ou de juntarChaves) ou null; ativada = a academia já foi ativada
export function estadoDaChave(k, ativada = true) {
  if (!k || !k.instalada) {
    return { selo: 'Sem chave', classe: 'cinza', texto: 'Coloque a chave da EVO desta unidade para as listas rodarem.', acoes: ['salvar'] };
  }
  const antiga = k.origem === 'ambiente';                    // chave instalada pela WasFit (Positiva): não sai por aqui
  const base = antiga ? ['testar', 'trocar'] : ['testar', 'trocar', 'remover'];
  if (!k.ok) {
    return { selo: 'Chave com problema', classe: 'vermelho', texto: k.erro || 'A chave não passou no último teste.', acoes: base };
  }
  const texto = antiga ? 'Conectada (chave instalada pela WasFit).' : k.testada_em ? `Chave testada em ${diaMes(k.testada_em)}.` : 'Chave testada.';
  const r = { selo: 'Conectada', classe: 'verde', texto, acoes: base };
  if (!k.rotinas) {
    if (ativada) return { ...r, acoes: ['ligar', ...base], dica: 'A chave está testada, mas as rotinas desta unidade estão desligadas.' };
    return { ...r, dica: 'As rotinas desta unidade ligam quando você ativar a academia, no último passo.' };
  }
  return r;
}

// Configurações → EVO: monta a mesma forma de trilha_estado().chaves a partir das tabelas (uma linha por unidade, na ordem delas)
export function juntarChaves(unidades, linhasEvoChaves, linhasEvoUnidades) {
  return (unidades || []).map((u) => {
    const k = (linhasEvoChaves || []).find((x) => x.unidade === u.id);
    const e = (linhasEvoUnidades || []).find((x) => x.unidade === u.id);
    return {
      unidade: u.id, instalada: !!k, ok: !!k?.teste_ok, origem: k?.origem ?? null, testada_em: k?.testada_em ?? null,
      erro: k?.teste_erro ?? null, filial: e?.id_branch ?? null, rotinas: u.automacao_ativa !== false,
    };
  });
}

// Trilha, passo 3 (revisão final, 02/12/2026): o que o "Salvar e continuar" faz. Chave digitada e não salva segura o passo (antes
// ela se perdia calada e o passo ganhava ✓); sem nenhuma chave conectada o passo segue sem ✓, igual a "Pular por agora".
// digitadas = cartões com DNS ou token preenchido; conectadas = unidades com a chave testada
export function continuarPassoEvo(digitadas, conectadas) {
  if (digitadas > 0) return { bloquear: 'Você digitou uma chave e ainda não salvou. Clique em "Salvar e testar" no cartão da unidade antes de continuar.' };
  return { feito: conectadas > 0 };
}
