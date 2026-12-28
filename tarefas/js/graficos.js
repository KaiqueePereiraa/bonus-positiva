// Gráficos (Chart.js 4.4.0). Uma série por gráfico, cor da marca,
// marcas finas, grade discreta e tooltip no passar do mouse.
// 09/12/2026 (velocidade): o Chart.js não vem mais em toda abertura da Central; é baixado aqui, quando uma tela com gráfico
// importa este arquivo. Sem internet para a biblioteca, a tela abre normal e só o gráfico fica em branco.
import { carregarGraficos } from './bibliotecas.js?v=20261228155356';
await carregarGraficos().catch((e) => console.warn(e));

// Cores do Manual da Marca 2026 (28/12/2026), claras ou escuras conforme o tema na hora de desenhar; série no verde da marca
const escuro = () => document.documentElement.dataset.tema === 'escuro';
const C = () => (escuro()
  ? { cor: '#12B07A', destaque: '#15EA9E', tinta: '#E4ECF4', muda: '#9AAABD', grade: 'rgba(169,184,200,0.14)', dica: '#13283D' }
  : { cor: '#0A9E6A', destaque: '#056B48', tinta: '#0B1726', muda: '#475569', grade: 'rgba(11,23,38,0.10)', dica: '#0D1827' });
const FONTE = 'Work Sans';
const ativos = new WeakMap();

function criar(canvas, config) {
  ativos.get(canvas)?.destroy();
  if (!window.Chart || !canvas) return null;
  const g = new window.Chart(canvas, config);
  ativos.set(canvas, g);
  return g;
}

const base = (sufixo) => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: C().dica, padding: 10, cornerRadius: 8, displayColors: false,
      titleFont: { family: FONTE, weight: '600' }, bodyFont: { family: FONTE },
      callbacks: { label: (c) => `${c.formattedValue}${sufixo}` },
    },
  },
});

const eixo = (sufixo, max) => ({
  beginAtZero: true, max, grid: { color: C().grade }, border: { display: false },
  ticks: { color: C().muda, font: { family: FONTE, size: 11 }, callback: (v) => `${v}${sufixo}` },
});
const eixoRotulo = () => ({ grid: { display: false }, border: { color: C().grade }, ticks: { color: C().tinta, font: { family: FONTE, size: 12, weight: '500' } } });

export function barras(canvas, rotulos, valores, { sufixo = '', horizontal = false, max } = {}) {
  return criar(canvas, {
    type: 'bar',
    data: { labels: rotulos, datasets: [{ data: valores, backgroundColor: C().cor, hoverBackgroundColor: C().destaque, borderRadius: 4, borderSkipped: 'start', maxBarThickness: horizontal ? 22 : 44 }] },
    options: {
      ...base(sufixo),
      indexAxis: horizontal ? 'y' : 'x',
      scales: horizontal ? { x: eixo(sufixo, max), y: eixoRotulo() } : { y: eixo(sufixo, max), x: eixoRotulo() },
    },
  });
}

export function linha(canvas, rotulos, valores, { sufixo = '', max } = {}) {
  return criar(canvas, {
    type: 'line',
    data: { labels: rotulos, datasets: [{ data: valores, borderColor: C().cor, backgroundColor: C().cor, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, tension: 0 }] },
    options: { ...base(sufixo), interaction: { mode: 'index', intersect: false }, scales: { y: eixo(sufixo, max), x: eixoRotulo() } },
  });
}

// Imagem do gráfico para o PDF.
export const imagem = (canvas) => (canvas ? canvas.toDataURL('image/png') : '');
