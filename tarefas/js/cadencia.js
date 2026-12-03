// Risco com cadência de contatos (02/12/2026, plano D): o que o site precisa saber da cadência — sem tela, para testar no Node.
// A regra de qual contato sai fica na rotina (supabase/functions/evo/cadencia.ts); a padrão e a validação são as mesmas de lá e
// do banco (migração 224): tests/risco-cadencia-site.test.js compara as três.

export const CADENCIA_PADRAO = [
  { dias: 15, mensagem: 'Oi {nome}, tudo bem? Sentimos sua falta aqui na academia! Aconteceu alguma coisa? Se precisar de ajuda com horário ou treino, é só me chamar.' },
  { dias: 30, mensagem: 'Oi {nome}! Faz um tempinho que você não vem. Quer que eu veja um horário que encaixe melhor na sua rotina, ou um treino novo para você voltar no seu ritmo?' },
  { dias: 45, mensagem: 'Oi {nome}, como você está? Seu lugar continua aqui. Se quiser, combino com o professor um treino de retorno, sem pressa.' },
  { dias: 60, mensagem: 'Oi {nome}, passando para saber de você. Se tiver algo que a gente possa fazer para você voltar, me conta. Vou adorar te ver de novo por aqui!' },
];

// null = válida; senão, o que corrigir (as mesmas regras e frases do banco)
export function validarCadencia(x) {
  if (!Array.isArray(x) || x.length < 1 || x.length > 10) return 'A cadência precisa ter de 1 a 10 contatos.';
  let anterior = 0;
  for (let i = 0; i < x.length; i++) {
    const n = `${i + 1}º`;
    const c = x[i];
    const dias = c && typeof c === 'object' ? c.dias : undefined;
    if (typeof dias !== 'number' || !Number.isInteger(dias)) return `Os dias do ${n} contato precisam ser um número inteiro.`;
    if (i === 0 && dias < 7) return 'O 1º contato precisa ser com pelo menos 7 dias sem vir.';
    if (i > 0 && dias < anterior + 7) return `O ${n} contato precisa ser pelo menos 7 dias depois do anterior.`;
    if (dias > 365) return `Os dias do ${n} contato passam de 365.`;
    if (typeof c.mensagem !== 'string' || !c.mensagem.trim()) return `Escreva a mensagem do ${n} contato.`;
    if (c.mensagem.trim().length > 1000) return `A mensagem do ${n} contato passa de 1000 letras.`;
    anterior = dias;
  }
  return null;
}

export function lerCadencia(x) {
  if (validarCadencia(x) !== null) return CADENCIA_PADRAO;
  return x.map((c) => ({ dias: c.dias, mensagem: c.mensagem.trim() }));
}

const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);

// "Contatos com mais de 15, 30, 45 e 60 dias sem vir"
export function textoCadencia(cadencia) {
  const cad = lerCadencia(cadencia);
  return `${cad.length > 1 ? 'Contatos' : 'Contato'} com mais de ${juntar(cad.map((c) => c.dias))} dias sem vir`;
}

// Mensagem do WhatsApp de um item da lista de risco: a do contato dele (se a academia tirou contatos depois, a do último);
// item de antes da cadência (sem contato) usa a mensagem de antes.
export function mensagemDoContato(config, item) {
  const cad = lerCadencia(config?.cadencia);
  const n = Number(item?.dados?.contato);
  if (Number.isInteger(n) && n >= 1) return cad[Math.min(n, cad.length) - 1].mensagem;
  return config?.mensagem_whatsapp || cad[0].mensagem;
}

const DESDE = { vinculo: 'desde o contrato novo', trancamento: 'desde a volta do trancamento' };

// Etiqueta do item na lista: "2º contato · 34 dias sem vir"; null para item de antes da cadência
export function rotuloContato(item) {
  const d = item?.dados;
  const n = Number(d?.contato);
  if (!Number.isInteger(n) || n < 1) return null;
  if (d.fonte_data === 'sem_data') return `${n}º contato · EVO sem data da última vinda`;
  const dias = Number(d.dias_sem_vir);
  if (!Number.isFinite(dias)) return `${n}º contato`;
  return DESDE[d.fonte_data] ? `${n}º contato · ${dias} dias ${DESDE[d.fonte_data]}, sem vir` : `${n}º contato · ${dias} dias sem vir`;
}

// O que vai para controle_salvar_config: a cadência e, no campo antigo, a 1ª mensagem (telas e listas de antes continuam certas)
export const configComCadencia = (config, lista) => ({ ...(config || {}), mensagem_whatsapp: lista[0].mensagem, cadencia: lista });

// Campos do editor (texto) → cadência: número inteiro vira número; o resto fica como está para a validação recusar
export const linhasDoEditor = (linhas) => linhas.map((l) => {
  const d = String(l.dias ?? '').trim();
  return { dias: /^\d+$/.test(d) ? Number(d) : d, mensagem: String(l.mensagem ?? '').trim() };
});

// O que está no editor é diferente do que foi gravado? (espaço a mais não conta) — a trilha grava antes de seguir
export const cadenciaMudou = (tela, salvo) => JSON.stringify(linhasDoEditor(tela)) !== JSON.stringify(linhasDoEditor(salvo));
