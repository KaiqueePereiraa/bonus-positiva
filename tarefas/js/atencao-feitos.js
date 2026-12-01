// "Precisa da sua atenção" com ✓ Feito (30/11/2026, pedido do Kaique): o gestor marca o que já resolveu e o aviso some.
// Ele só volta se o padrão que gerou o aviso continuar:
//   • no próximo período do aviso (dia, semana ou mês, conforme o tipo) o aviso ainda existir; ou
//   • ainda no mesmo período, o número que gerou o aviso PIORAR (ex.: marcou com 3 atrasados e agora são 5).
// Testado em tests/atencao-feitos.test.js.
import { semanaDe } from './regras.js?v=20261201112506';

// Chave do período em que a marcação vale
export function refPeriodo(periodo, hoje) {
  if (periodo === 'semana') return `semana:${semanaDe(hoje).inicio}`;
  if (periodo === 'mes') return `mes:${hoje.slice(0, 7)}`;
  return `dia:${hoje}`;
}

// lista: itens com { chave, periodo = 'dia', valor? }; feitos: [{ chave, ref, valor, feito_por_nome? }]
// Devolve os avisos ainda abertos e os que estão marcados como feitos (com quem marcou), para poder desfazer.
export function separarFeitos(lista, feitos, hoje) {
  const por = new Map((feitos || []).map((f) => [`${f.chave}|${f.ref}`, f]));
  const abertos = [], marcados = [];
  for (const a of lista || []) {
    if (!a.chave) { abertos.push(a); continue; }
    const ref = refPeriodo(a.periodo, hoje);
    const f = por.get(`${a.chave}|${ref}`);
    const piorou = f && a.valor != null && f.valor != null && Number(a.valor) > Number(f.valor);
    if (f && !piorou) marcados.push({ ...a, ref, feito: f });
    else abertos.push({ ...a, ref });
  }
  return { abertos, marcados };
}
