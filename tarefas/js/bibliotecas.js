// Bibliotecas grandes baixadas só quando usadas (09/12/2026, velocidade): antes vinham em toda abertura da Central
// (planilha ~950 KB + gráficos ~200 KB) e seguravam o início do aplicativo, embora só sirvam para importar/exportar e desenhar gráficos.
const URLS = {
  excel: 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',
  graficos: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
  qr: 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js',   // 25/12/2026: QR code do "App no celular" (~55 KB)
};
const GLOBAL = { excel: 'ExcelJS', graficos: 'Chart', qr: 'qrcode' };
const ROTULO = { excel: 'planilha', graficos: 'gráficos', qr: 'QR code' };
// conferência do arquivo baixado (se o CDN entregar outro conteúdo, o navegador recusa)
const INTEGRIDADE = { qr: 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k' };
const pedidos = {};

function carregar(nome) {
  if (window[GLOBAL[nome]]) return Promise.resolve(window[GLOBAL[nome]]);
  pedidos[nome] ||= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = URLS[nome];
    s.async = true;
    if (INTEGRIDADE[nome]) { s.integrity = INTEGRIDADE[nome]; s.crossOrigin = 'anonymous'; }
    s.onload = () => (window[GLOBAL[nome]] ? ok(window[GLOBAL[nome]]) : falha(new Error(`A biblioteca de ${nome} não carregou.`)));
    s.onerror = () => { delete pedidos[nome]; s.remove(); falha(new Error(`Não foi possível baixar a biblioteca de ${ROTULO[nome]}. Confira a internet e tente de novo.`)); };
    document.head.append(s);
  });
  return pedidos[nome];
}

export const carregarExcel = () => carregar('excel');
export const carregarGraficos = () => carregar('graficos');
export const carregarQr = () => carregar('qr');
