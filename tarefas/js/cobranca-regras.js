// Cobrança do WasFit Hub pelo Asaas (27/12/2026): o que a Central mostra a partir de minha_conta (587).
// Kaique: "toda vez que entrar na plataforma e tiver com vencimento em atraso, vai abrir uma janela falando pagamento em atraso.
// A pessoa vai ter um prazo de 3 dias"; "a questão de pagamento só aparece para gestores e coordenadores, mas para a recepção,
// professores, tem que aparecer algum aviso falando que o acesso está suspenso"; "se a pessoa comprar só o coordenador, tem que
// ter essa dinâmica de bloquear todos os outros itens" (e vice-versa: só o Estúdio → só o Estúdio).
// Funções puras: usadas pela Central (app.js), pela tela de entrar (index.html) e pelos testes do Node.

const dm = (d) => (typeof d === 'string' && d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '');
const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TEXTO_EQUIPE = 'O acesso da academia está suspenso. Fale com o gestor da academia.';
const TEXTO_SEM_COORDENADOR = 'O Coordenador desta academia não está ativo. Fale com a WasFit para regularizar. Seus dados continuam guardados.';

/** Academia sem o Coordenador ativo e com o Estúdio ativo (comprou só o Estúdio, ou o Coordenador está suspenso). O master vê tudo. */
export function soEstudio(conta) {
  return !!conta && !conta.master && !!conta.coordenador && conta.coordenador !== 'ativo' && conta.estudio === 'ativo';
}

/** Janela "Pagamento em atraso" (só gestor e coordenador recebem `atraso`); null sem cobrança na janela, para o master e já suspensa. */
export function janelaAtraso(conta) {
  if (!conta || conta.master || conta.ativa === false || !Array.isArray(conta.atraso) || !conta.atraso.length) return null;
  const a = [...conta.atraso].sort((x, y) => String(x.bloqueia_em).localeCompare(String(y.bloqueia_em)))[0];
  const d = Array.isArray(a.divisoes) ? a.divisoes : ['coordenador'];
  const rotulo = d.includes('coordenador') && d.includes('estudio') ? 'do WasFit Hub' : d.includes('estudio') ? 'do Estúdio' : 'do Coordenador';
  const efeito = d.includes('coordenador') ? 'o acesso da academia será suspenso' : 'o Estúdio será suspenso';
  return {
    titulo: 'Pagamento em atraso',
    texto: `A mensalidade ${rotulo} de R$ ${reais(a.valor)} venceu em ${dm(a.vencimento)}. Se não for paga até ${dm(a.ultimo_dia)}, ${efeito} no dia ${dm(a.bloqueia_em)}.`,
    link: a.link || null,
  };
}

/** Tela de acesso suspenso (no lugar da Central e na tela de entrar); null quando a pessoa entra. Texto por papel vem do servidor. */
export function telaSuspensa(conta, { ehAdmin = true } = {}) {
  if (!conta || conta.master) return null;
  if (conta.ativa === false) {
    const texto = conta.aviso_suspensa || (conta.encerrada
      ? 'Esta academia foi encerrada no WasFit Hub. Fale com a WasFit se precisar da cópia dos dados.'
      : `Acesso suspenso${conta.bloqueio_motivo ? `: ${conta.bloqueio_motivo}` : ''}. Fale com a WasFit para regularizar. Seus dados continuam guardados.`);
    return { titulo: conta.encerrada ? 'Academia encerrada' : 'Acesso suspenso', texto, link: conta.pagar_link || undefined };
  }
  // academia só com o Estúdio: o Estúdio é do gestor e dos coordenadores; a recepção e os professores não têm o que abrir
  if (soEstudio(conta)) return ehAdmin ? null : { titulo: 'Acesso suspenso', texto: TEXTO_EQUIPE, link: undefined };
  // revisão final (27/12/2026): fora do master, quem abre a Central é o Coordenador. Sem ele ativo e sem o Estúdio para abrir,
  // a tela é de suspenso, mesmo com o banco dizendo "ativa" (o banco já fecha esse caso na 589; aqui é a segunda trava)
  if (conta.coordenador && conta.coordenador !== 'ativo') {
    return ehAdmin
      ? { titulo: 'Acesso suspenso', texto: TEXTO_SEM_COORDENADOR, link: conta.pagar_link || undefined }
      : { titulo: 'Acesso suspenso', texto: TEXTO_EQUIPE, link: undefined };
  }
  return null;
}

/** Coordenador suspenso com o Estúdio em dia: a Central fica só com o Estúdio, e o gestor precisa saber por quê e como pagar. */
export function janelaCoordenadorSuspenso(conta) {
  if (!conta || conta.master || conta.coordenador !== 'suspenso' || conta.estudio !== 'ativo' || !conta.pagar_link) return null;
  return {
    titulo: 'Coordenador suspenso',
    texto: 'O Coordenador está suspenso: pagamento em atraso. Assim que o pagamento cair, as listas, o Bônus e o ponto voltam sozinhos. O Estúdio continua funcionando.',
    link: conta.pagar_link,
  };
}

/**
 * 594 (27/12/2026): de 3 dias antes até o dia do vencimento, uma janela leve "Mensalidade vence em breve" com Pagar agora
 * (só gestor e coordenador recebem vence_logo do banco). Não aparece para o master, com a academia suspensa ou quando a janela
 * de atraso já está aparecendo.
 */
export function janelaVenceLogo(conta) {
  if (!conta || conta.master || conta.ativa === false || !conta.vence_logo) return null;
  if (Array.isArray(conta.atraso) && conta.atraso.length) return null;
  const v = conta.vence_logo;
  return { titulo: 'Mensalidade vence em breve', texto: `A mensalidade do WasFit Hub de R$ ${reais(v.valor)} vence em ${dm(v.vencimento)}.`, link: v.link || null };
}

/** Chave do localStorage que guarda o dia em que a janela já apareceu (uma vez por dia neste aparelho). */
export const chaveVenceLogo = (conta) => `wasfit_vence_logo_${conta}`;
