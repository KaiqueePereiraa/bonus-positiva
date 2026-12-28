// Exportação de relatórios: CSV, Excel (ExcelJS) e PDF (impressão do navegador).
import { esc } from './ui.js?v=20261228162350';
import { semFormula } from './planilha-segura.js?v=20261228162350';
import { carregarExcel } from './bibliotecas.js?v=20261228162350';   // 09/12/2026: baixada só na hora de gerar o Excel

function baixar(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// CSV com ";" e BOM — abre direto no Excel em português.
export function csv(nome, linhas) {
  const campo = (v) => {
    const s = semFormula(v);   // célula que começa com = + - @ não vira fórmula
    return /[;"\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const texto = '﻿' + linhas.map((l) => l.map(campo).join(';')).join('\r\n');
  baixar(new Blob([texto], { type: 'text/csv;charset=utf-8' }), nome);
}

// abas: [{ nome, linhas: [[cabeçalho...], [valores...]] }]
export async function excel(nome, abas) {
  const ExcelJS = await carregarExcel();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WasFit Hub';
  for (const aba of abas) {
    const ws = wb.addWorksheet(aba.nome.slice(0, 31));
    aba.linhas.forEach((l) => ws.addRow(l));
    const cab = ws.getRow(1);
    cab.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cab.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A1D23' } };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.columns.forEach((c) => {
      let max = 10;
      c.eachCell({ includeEmpty: false }, (cel) => { max = Math.max(max, String(cel.value ?? '').length + 2); });
      c.width = Math.min(max, 60);
    });
  }
  const buf = await wb.xlsx.writeBuffer();
  baixar(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nome);
}

// Abre o relatório numa janela própria (A4, marca da conta) e chama a impressão — "Salvar como PDF".
export function pdf(titulo, corpoHtml) {
  const w = window.open('', '_blank');
  if (!w) { alert('Permita pop-ups para gerar o PDF.'); return; }
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=Work+Sans:wght@400..700&display=swap" rel="stylesheet">
  <style>
    @page{size:A4;margin:14mm}
    *{box-sizing:border-box}
    body{font-family:'Work Sans',system-ui,sans-serif;color:#0B1726;font-size:11px;margin:0}
    header{display:flex;align-items:center;gap:12px;border-bottom:2px solid #15EA9E;padding-bottom:10px;margin-bottom:16px}
    header img{height:38px}
    header h1{font-family:'Chakra Petch','Work Sans',sans-serif;font-size:18px;font-weight:700;margin:0;color:#0D1827}
    header p{margin:2px 0 0;color:#475569}
    h2{font-family:'Chakra Petch','Work Sans',sans-serif;font-size:13px;font-weight:700;margin:18px 0 8px;break-after:avoid;color:#0D1827}
    .numeros{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
    .numero{border:1px solid #D3EAF3;border-radius:10px;padding:8px}
    .numero small{display:block;font-size:9px;text-transform:uppercase;color:#475569;font-weight:600}
    .numero b{font-family:'Chakra Petch','Work Sans',sans-serif;font-size:18px;color:#0D1827}
    table{width:100%;border-collapse:collapse;margin-bottom:8px}
    th{text-align:left;font-size:9px;text-transform:uppercase;color:#475569;border-bottom:2px solid #D3EAF3;padding:5px 6px}
    td{border-bottom:1px solid #D3EAF3;padding:5px 6px;font-variant-numeric:tabular-nums}
    tr{break-inside:avoid}
    img.grafico{width:100%;max-height:260px;object-fit:contain}
    .insight{border:1px solid #D3EAF3;border-radius:10px;padding:6px 10px;margin-bottom:6px;background:#ECF6F9}
    .insight small{display:block;color:#475569}
    footer{margin-top:20px;color:#475569;font-size:9px}
  </style></head><body>${corpoHtml}
  <footer>Gerado pelo WasFit Hub em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.</footer>
  <script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>`);
  w.document.close();
}
