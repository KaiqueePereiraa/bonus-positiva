// Bibliotecas grandes baixadas só quando usadas (09/12/2026, velocidade): antes vinham em toda abertura da Central
// (planilha ~950 KB + gráficos ~200 KB) e seguravam o início do aplicativo, embora só sirvam para importar/exportar e desenhar gráficos.
const URLS = {
  excel: 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',
  graficos: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
};
const GLOBAL = { excel: 'ExcelJS', graficos: 'Chart' };
const pedidos = {};

function carregar(nome) {
  if (window[GLOBAL[nome]]) return Promise.resolve(window[GLOBAL[nome]]);
  pedidos[nome] ||= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = URLS[nome];
    s.async = true;
    s.onload = () => (window[GLOBAL[nome]] ? ok(window[GLOBAL[nome]]) : falha(new Error(`A biblioteca de ${nome} não carregou.`)));
    s.onerror = () => { delete pedidos[nome]; s.remove(); falha(new Error(`Não foi possível baixar a biblioteca de ${nome === 'excel' ? 'planilha' : 'gráficos'}. Confira a internet e tente de novo.`)); };
    document.head.append(s);
  });
  return pedidos[nome];
}

export const carregarExcel = () => carregar('excel');
export const carregarGraficos = () => carregar('graficos');
