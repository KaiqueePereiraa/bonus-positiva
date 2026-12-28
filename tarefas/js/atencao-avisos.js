// 554 (25/12/2026): os cinco avisos da auditoria no "Precisa da sua atenção" — fila-lenta (fila "Em espera" demora mais de 1 h),
// lista-sem-retorno (lista com 30+ contatos e menos de 3% de resultado), saidas-alta (saídas acima do normal), novo-sem-vir (aluno
// novo que não veio nas 2 primeiras semanas) e saidas-sem-lista (quem saiu sem passar por nenhuma lista).
// O número de cada um é o botão data-av (a chave do aviso); o clique busca no banco quem está nele (atencao_pessoas: as mesmas
// funções que contaram, N linhas para N). Os nomes são os que a Central já guardou nas listas; sem nome, a linha fica com o código
// da EVO. Nada é lido da EVO na hora.

export const TEXTOS_AVISO = {
  'fila-lenta': { titulo: 'Esperaram mais de 1 h na fila "Em espera"', um: 'contato esperou mais de 1 h no horário de quem assumiu',
    varios: 'contatos esperaram mais de 1 h no horário de quem assumiu', grupo: 'Quem assumiu' },
  'lista-sem-retorno': { titulo: 'Contatos da lista com resultado', um: 'contato com resultado', varios: 'contatos com resultado', grupo: 'Consultora' },
  'saidas-alta': { titulo: 'Quem saiu nas últimas 4 semanas', um: 'aluno saiu', varios: 'alunos saíram', grupo: 'Saída' },
  'novo-sem-vir': { titulo: 'Alunos novos que ainda não vieram', um: 'aluno novo ainda não veio', varios: 'alunos novos ainda não vieram', grupo: null },
  'saidas-sem-lista': { titulo: 'Saíram sem passar por nenhuma lista', um: 'aluno saiu sem passar por nenhuma lista',
    varios: 'alunos saíram sem passar por nenhuma lista', grupo: 'Saída' },
  // 620/621 (28/12/2026): os alunos das listas que entraram na conta da consultora (8 semanas) e os da unidade (últimas 4 semanas)
  'lista-ref': { titulo: 'Alunos das listas que entraram na conta', um: 'aluno das listas com resultado, comparado com as colegas',
    varios: 'alunos das listas com resultado, comparados com as colegas', grupo: 'Lista' },
  'lista-ref-unidade': { titulo: 'Alunos das listas nas últimas 4 semanas', um: 'aluno das listas com resultado', varios: 'alunos das listas com resultado',
    grupo: 'Lista' },
};

export const tipoDoAviso = (chave) => String(chave || '').split(':')[0];

// a unidade é a última parte da chave (lista-sem-retorno:ex_alunos:club → club); nos lista-ref, a do meio (lista-ref:club:<consultora>)
export function textosAviso(chave, nomeU = (u) => u) {
  const t = TEXTOS_AVISO[tipoDoAviso(chave)] || { titulo: 'Quem está neste número', um: 'pessoa', varios: 'pessoas', grupo: null };
  const partes = String(chave || '').split(':');
  const un = ['lista-ref', 'lista-ref-unidade'].includes(tipoDoAviso(chave)) ? partes[1] : partes.slice(1).pop();
  return { ...t, titulo: `${t.titulo}${un ? ` — ${nomeU(un)}` : ''}` };
}

export function cabAviso(chave) {
  const g = TEXTOS_AVISO[tipoDoAviso(chave)]?.grupo;
  return ['Código EVO', 'Nome', 'Unidade', ...(g ? [g] : []), 'O que aconteceu'];
}

// uma linha por pessoa da lista do banco (sem telefone: o banco não manda)
export function linhasAviso(chave, pessoas, nomeU = (u) => u) {
  const g = !!TEXTOS_AVISO[tipoDoAviso(chave)]?.grupo;
  return (pessoas || []).map((p) => [p.codigo || '—', p.nome || (p.codigo ? 'Sem o nome guardado' : 'Contato sem nome'), nomeU(p.unidade),
    ...(g ? [p.grupo || '—'] : []), p.detalhe || '']);
}
