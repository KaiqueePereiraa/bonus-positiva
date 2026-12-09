// Feedback dos alunos (09/12/2026): regras puras (sem tela, sem banco). Desenho: docs/specs/2026-12-09-feedback-alunos-design.md.
// O retorno anda: novo (com o coordenador) → esperando (pedida explicação) → para_aprovar → enviado | guardado.
import { normalizarTelefone } from './regras.js?v=20261209191007';

export const ABAS = [['novos', 'Novos'], ['esperando', 'Esperando explicação'], ['aprovar', 'Para aprovar'], ['enviados', 'Enviados'], ['guardados', 'Guardados']];

const primeiroNome = (nome) => {
  const p = String(nome ?? '').trim().split(/\s+/)[0] || '';
  return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : '';
};

// texto que vai ao aluno; o coordenador ainda pode editar antes de aprovar
export function textoAoAluno({ nome, unidadeNome, explicacao } = {}) {
  const n = primeiroNome(nome);
  return `Oi${n ? ` ${n}` : ''}, aqui é da ${unidadeNome || 'academia'}. Sobre o que você nos contou: ${String(explicacao ?? '').trim()}`;
}

const diaMes = (ts) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(new Date(ts));

// selo da linha da lista (o que a consultora vê depois de mandar o retorno)
export function seloFeedback(fb) {
  if (!fb) return null;
  switch (fb.situacao) {
    case 'novo': return { texto: 'Retorno com o coordenador', cor: 'azul' };
    case 'esperando': return { texto: 'Pedida explicação', cor: 'laranja' };
    case 'para_aprovar': return { texto: 'Resposta em revisão', cor: 'laranja' };
    case 'enviado':   // envio_status: pelo WasFit a entrega é confirmada depois (356: o selo não diz "enviada" se não chegou)
      if (fb.envio_status === 'falhou') return { texto: 'Resposta não chegou ao aluno: o coordenador vai reenviar', cor: 'laranja' };
      if (fb.envio_status === 'incerto') return { texto: 'Resposta sem confirmação de entrega', cor: 'laranja' };
      if (fb.envio_status === 'pendente') return { texto: 'Resposta saindo', cor: 'azul' };
      return { texto: fb.enviado_em ? `Resposta enviada em ${diaMes(fb.enviado_em)}` : 'Resposta enviada', cor: 'verde' };
    case 'guardado': return { texto: 'Coordenador leu', cor: 'cinza' };
    default: return null;
  }
}

// a consultora escreve ou corrige enquanto o coordenador não mexeu
export const podeEditarFeedback = (fb) => !fb || fb.situacao === 'novo';

// resposta ainda com o modelo vazio (o coordenador tocou em "Eu mesmo respondo" e não completou): não pode sair ao aluno
export const respostaVazia = (msg) => { const t = String(msg ?? '').trim(); return t.length < 5 || /nos contou:$/i.test(t); };

// celular do aluno no cartão de aprovar (356): o coordenador corrige quando o da lista está errado ou incompleto.
// { tel, trocar }: tel = número para o WhatsApp; trocar = o texto digitado quando mudou (null = manter o do retorno). { erro } = incompleto.
export function celularParaEnviar(original, digitado) {
  const d = String(digitado ?? '').trim();
  const tel = normalizarTelefone(d);
  if (!tel) return { erro: 'O celular do aluno está incompleto: corrija no campo "Celular do aluno", com DDD (ex.: 21 99999-8888).' };
  return { tel, trocar: d === String(original ?? '').trim() ? null : d };
}
