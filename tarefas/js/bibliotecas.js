// Bibliotecas grandes baixadas só quando usadas (09/12/2026, velocidade): antes vinham em toda abertura da Central
// (planilha ~950 KB + gráficos ~200 KB) e seguravam o início do aplicativo, embora só sirvam para importar/exportar e desenhar gráficos.
// 25/12/2026 (auditoria, item 4): as três vêm do próprio site, não mais do jsDelivr (site/shared/vendor/LEIA.txt).
const URLS = {
  excel: new URL('../../shared/vendor/exceljs-4.4.0.min.js', import.meta.url).href,
  graficos: new URL('../../shared/vendor/chart.js-4.4.0.umd.js', import.meta.url).href,
  qr: new URL('../../shared/vendor/qrcode-generator-1.4.4.js', import.meta.url).href,   // QR code do "App no celular" (~55 KB)
};
const GLOBAL = { excel: 'ExcelJS', graficos: 'Chart', qr: 'qrcode' };
const ROTULO = { excel: 'planilha', graficos: 'gráficos', qr: 'QR code' };
const pedidos = {};

function carregar(nome) {
  if (window[GLOBAL[nome]]) return Promise.resolve(window[GLOBAL[nome]]);
  pedidos[nome] ||= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = URLS[nome];
    s.async = true;
    s.onload = () => (window[GLOBAL[nome]] ? ok(window[GLOBAL[nome]]) : falha(new Error(`A biblioteca de ${nome} não carregou.`)));
    s.onerror = () => { delete pedidos[nome]; s.remove(); falha(new Error(`Não foi possível baixar a biblioteca de ${ROTULO[nome]}. Confira a internet e tente de novo.`)); };
    document.head.append(s);
  });
  return pedidos[nome];
}

export const carregarExcel = () => carregar('excel');
export const carregarGraficos = () => carregar('graficos');
export const carregarQr = () => carregar('qr');
