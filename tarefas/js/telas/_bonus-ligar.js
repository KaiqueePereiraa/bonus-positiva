// Ligar o Bônus (plano B, 02/12/2026), usado na trilha (passo 5) e em Configurações → Bônus. Quem liga é o gestor (administrador
// geral) da academia, depois de salvar as regras; o banco confere as duas coisas (conta_ligar_bonus). Desligar não apaga nada:
// regras e meses publicados ficam guardados.
import * as dados from '../dados.js?v=20261211123217';
import { toast, erro, confirmar } from '../ui.js?v=20261211123217';

export function blocoLigarBonus(el, { ligado, temRegras, aoMudar = async () => {} }) {
  if (ligado) {
    el.innerHTML = `<div class="linha-acoes" style="flex-wrap:wrap;align-items:center;gap:10px">
        <span class="selo verde">Bônus ligado</span>
        <button class="btn sec peq" data-bonus="desligar">Desligar o Bônus</button></div>`;
  } else if (temRegras) {
    el.innerHTML = '<div class="linha-acoes"><button class="btn verde" data-bonus="ligar">Ligar o Bônus nesta academia</button></div>';
  } else {
    el.innerHTML = `<div class="linha-acoes"><button class="btn verde" disabled>Ligar o Bônus nesta academia</button></div>
      <p class="dica" style="margin-top:6px">Salve as regras do Bônus para poder ligar.</p>`;
  }
  el.onclick = async (e) => {
    const b = e.target.closest('[data-bonus]');
    if (!b || b.disabled) return;
    const ligar = b.dataset.bonus === 'ligar';
    if (!ligar && !(await confirmar('Desligar o Bônus?', 'A equipe deixa de ver o Bônus. As regras e os meses publicados continuam guardados.', 'Desligar'))) return;
    b.disabled = true;
    try {
      const r = await dados.contaLigarBonus(ligar);
      toast(ligar ? 'Bônus ligado. A primeira publicação sai na próxima madrugada; para ver hoje, abra Bônus no menu (em Equipe) e use "Publicar agora".' : 'Bônus desligado.');
      await aoMudar(r);
    } catch (err) { erro(err); b.disabled = false; }
  };
}
