// Comparação entre as consultoras (498, 21/12/2026): chave por unidade, ligada por padrão (Configurações → Unidades e grupos).
// Desligada, a consultora daquela unidade não vê ranking nem destaques; o gestor e o coordenador veem tudo.
// Só desliga quando a unidade diz false: sem unidade, unidade desconhecida ou campo ausente (cache antigo) = ligada.
export const comparacaoLigada = (unidades, unidadeId) =>
  !unidadeId || (unidades || []).find((u) => u.id === unidadeId)?.comparacao_consultoras !== false;

// ctx da Central: no "Ver como consultora" ehAdmin é falso e o perfil é o dela, então vale a chave da unidade dela
export const consultoraVeComparacao = (ctx) => !!ctx.ehAdmin || comparacaoLigada(ctx.unidades, ctx.perfil?.unidade);
