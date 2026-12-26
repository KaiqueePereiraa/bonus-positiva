// Celulares com o app WasFit Gestão (24/12/2026; desde a 526 também da consultora e do professor): o texto e a lista da aba
// Usuários de Configurações.
// A lista vem de widget_aparelhos_lista (514): {id, perfil_id, nome, plataforma, criado_em, ultimo_uso}; nunca a chave.
import { hojeSP } from './regras.js?v=20261226060656';

const diaSP = (iso) => hojeSP(new Date(iso));
const ddmm = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const nomeDo = (c) => (c.nome && c.nome !== 'Celular' ? c.nome : (c.plataforma === 'android' ? 'Android' : 'iPhone'));

export function celularesDaPessoa(lista, perfilId, hoje = hojeSP()) {
  const meus = (lista || []).filter((c) => c.perfil_id === perfilId)
    .sort((a, b) => String(b.ultimo_uso || '').localeCompare(String(a.ultimo_uso || '')));
  if (!meus.length) return { texto: '', itens: [] };
  const uso = (c) => {
    if (!c.ultimo_uso) return 'nunca usado';
    const dia = diaSP(c.ultimo_uso);
    return dia === hoje ? 'usado hoje' : `usado em ${ddmm(dia)}`;
  };
  return {
    texto: meus.length === 1 ? '1 celular com o app' : `${meus.length} celulares com o app`,
    itens: meus.map((c) => ({ id: c.id, rotulo: `${nomeDo(c)} · ${uso(c)}` })),
  };
}
