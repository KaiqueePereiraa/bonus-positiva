// Dados da empresa (590, 27/12/2026): o mesmo formulário na trilha (passo Academia, obrigatório) e em Configurações.
// CNPJ (com ou sem pontuação, antigo ou com letras) → ao sair do campo, se válido, consulta a função cnpj e preenche razão
// social, nome fantasia e endereço (tudo editável) e mostra a situação na Receita. E-mail e telefone do financeiro pedidos.
// A consulta falhou: a pessoa preenche à mão. Quem grava é empresa_salvar (o banco recusa inválido, baixado e repetido).
// Devolve { salvar } (true quando gravou). Com { botao: true }, desenha o próprio botão Salvar (Configurações).
import * as dados from '../dados.js?v=20261227235759';
import { esc, toast, erro, carregando } from '../ui.js?v=20261227235759';
import { cnpjValido, formatarCnpj, limparCnpj, situacaoCnpj, textoMotivoEmpresa } from '../cnpj-regras.js?v=20261227235759';

const CAMPOS_END = [['cep', 'CEP'], ['logradouro', 'Endereço'], ['numero', 'Número'], ['complemento', 'Complemento'],
  ['bairro', 'Bairro'], ['cidade', 'Cidade'], ['uf', 'UF']];

export async function montarEmpresa(el, { botao = false, aoSalvar = null } = {}) {
  el.innerHTML = carregando('Carregando os dados da empresa…', 'mini');
  let e = {};
  try { e = await dados.empresaEstado(); } catch (err) { erro(err); }
  const pode = e.pode_editar === true;   // 610: sem a resposta do banco (suporte, erro), só leitura
  const end = e.endereco || {};
  let situacao = e.situacao_receita || null;
  let mei = e.mei ?? null;
  const dis = pode ? '' : 'disabled';
  el.innerHTML = `<h3 style="margin:16px 0 6px">Dados da empresa</h3>
    <p class="dica">O CNPJ de quem paga o WasFit Hub. Digite o número: o resto vem preenchido e dá para corrigir.</p>
    <label class="campo">CNPJ<input class="ctrl" data-e="cnpj" inputmode="text" maxlength="18" ${dis}
      value="${esc(e.cnpj ? formatarCnpj(e.cnpj) : '')}" placeholder="00.000.000/0000-00"></label>
    <p class="dica" data-e-situacao></p>
    <label class="campo">Razão social<input class="ctrl" data-e="razao_social" maxlength="150" ${dis} value="${esc(e.razao_social || '')}"></label>
    <label class="campo">Nome fantasia<input class="ctrl" data-e="nome_fantasia" maxlength="150" ${dis} value="${esc(e.nome_fantasia || '')}"></label>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:0 12px">${CAMPOS_END.map(([k, r]) => `<label class="campo">${r}<input class="ctrl" data-end="${k}" maxlength="120" ${dis}
      value="${esc(end[k] || '')}"></label>`).join('')}</div>
    <label class="campo">E-mail do financeiro<input class="ctrl" type="email" data-e="email_financeiro" maxlength="120" ${dis}
      value="${esc(e.email_financeiro || '')}"></label>
    <label class="campo">Telefone do financeiro (com DDD)<input class="ctrl" type="tel" data-e="telefone_financeiro" maxlength="20" ${dis}
      value="${esc(e.telefone_financeiro || '')}"></label>
    ${botao && pode ? '<div class="linha-acoes"><button class="btn" data-e-salvar>Salvar dados da empresa</button></div>' : ''}`;

  const campo = (k) => el.querySelector(`[data-e="${k}"]`);
  const linhaSit = el.querySelector('[data-e-situacao]');
  const mostrarSituacao = () => {
    const s = situacaoCnpj(situacao);
    linhaSit.textContent = situacao ? `Situação na Receita: ${situacao.toLowerCase()}.${s.aviso ? ' ' + s.aviso : ''}` : '';
  };
  mostrarSituacao();

  const inpCnpj = campo('cnpj');
  inpCnpj.addEventListener('input', () => { inpCnpj.value = formatarCnpj(inpCnpj.value); });
  inpCnpj.addEventListener('change', async () => {
    if (!cnpjValido(inpCnpj.value)) { if (limparCnpj(inpCnpj.value).length >= 14) toast(textoMotivoEmpresa('invalido'), 'erro'); return; }
    linhaSit.innerHTML = carregando('Buscando a empresa…', 'mini');
    const r = await dados.consultarCnpj(limparCnpj(inpCnpj.value));
    if (!r?.ok) {
      situacao = null; mei = null;
      linhaSit.textContent = r?.motivo === 'invalido' ? textoMotivoEmpresa('invalido') : 'Não achamos os dados agora. Preencha à mão.';
      return;
    }
    const d = r.dados;
    situacao = d.situacao; mei = d.mei;
    if (d.razao_social) campo('razao_social').value = d.razao_social;
    if (d.nome_fantasia) campo('nome_fantasia').value = d.nome_fantasia;
    for (const [k] of CAMPOS_END) if (d.endereco?.[k]) el.querySelector(`[data-end="${k}"]`).value = d.endereco[k];
    mostrarSituacao();
    if (situacaoCnpj(situacao).bloqueia) toast(textoMotivoEmpresa('baixado'), 'erro');
  });

  async function salvar() {
    if (!pode) return true;
    const empresa = {
      cnpj: limparCnpj(inpCnpj.value),
      razao_social: campo('razao_social').value.trim(), nome_fantasia: campo('nome_fantasia').value.trim(),
      endereco: Object.fromEntries(CAMPOS_END.map(([k]) => [k, el.querySelector(`[data-end="${k}"]`).value.trim()]).filter(([, v]) => v)),
      email_financeiro: campo('email_financeiro').value.trim(), telefone_financeiro: campo('telefone_financeiro').value.trim(),
      mei,
      ...(situacao ? { situacao_receita: situacao } : {}),
    };
    if (!cnpjValido(empresa.cnpj)) { toast(textoMotivoEmpresa('invalido'), 'erro'); return false; }
    try {
      const r = await dados.empresaSalvar(empresa);
      if (!r?.ok) { toast(textoMotivoEmpresa(r?.motivo), 'erro'); return false; }
      if (aoSalvar) aoSalvar(r);
      return true;
    } catch (err) { erro(err); return false; }
  }

  const btn = el.querySelector('[data-e-salvar]');
  if (btn) btn.onclick = async () => {
    btn.disabled = true;
    if (await salvar()) toast('Dados da empresa salvos.');
    btn.disabled = false;
  };
  return { salvar };
}
