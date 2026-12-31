// Cliques comuns do "Precisa da sua atenção" lido do banco (resumo da Central novo, tarefa 6, 07/12/2026), no Painel e na tela Treinos
// dos alunos: as respostas sobre o professor que parou de montar treino (Saiu, Férias, Continua na academia e o Desfazer; o banco
// confere que é o super ou o coordenador da unidade) e o número que abre os alunos que ainda estão na carteira de quem saiu.
import * as dados from '../dados.js?v=20261230220427';
import { toast, erro } from '../ui.js?v=20261230220427';
import { PROF_SIT } from '../atencao-item.js?v=20261230220427';
import { abrirLista, nomeArquivo } from './_pessoas.js?v=20261230220427';
import { linhasTreinoAlunos, linhasComProfessor, COLUNAS_TREINO_ALUNOS, nomeProfessor } from '../professores-regras.js?v=20261230220427';

const FEITO = {
  saiu: (n) => `Pronto: ${n} marcado como "Saiu". Aparece o aviso de passar os alunos para outro professor.`,
  ferias: (n) => `Pronto: ${n} marcado como "Férias". O sistema para de perguntar até um treino novo dele aparecer na EVO.`,
  continua: (n) => `Pronto: ${n} marcado como "${PROF_SIT.continua}". Aparece o aviso de passar os alunos para quem monta treino.`,
};

// devolve true quando o clique era daqui; recarregar() busca a lista de novo (a resposta muda os avisos)
export async function cliqueProfessor(e, ctx, recarregar) {
  const s = e.target.closest('[data-prof-sit],[data-prof-desfazer]');
  if (s) {
    e.preventDefault();
    s.disabled = true;
    try {
      if (s.dataset.profSit) {
        await dados.professorSituacao(s.dataset.un, s.dataset.prof, s.dataset.profSit);
        toast(FEITO[s.dataset.profSit](s.dataset.nome));
      } else {
        await dados.professorSituacaoDesfazer(s.dataset.profDesfazer, s.dataset.prof);
        toast(`Resposta sobre ${s.dataset.nome} desfeita: o sistema volta a avaliar esse professor.`);
      }
      await recarregar();
    } catch (err) { s.disabled = false; erro(err); }
    return true;
  }
  const t = e.target.closest('[data-treinos]');
  if (t) { e.preventDefault(); abrirAlunosCarteira(t.dataset, Number(t.textContent) || null, ctx); return true; }
  return false;
}

// os alunos que ainda estão na carteira de quem saiu / não monta treino (a carteira de hoje, lida de madrugada), com nome da EVO na hora
function abrirAlunosCarteira(d, esperado, ctx) {
  const nomes = String(d.profs || '').split('|').filter(Boolean);
  if (!nomes.length) return;
  const nomeUn = ctx.nomeUnidade(d.un).replace('Positiva ', '').replace('Acqua ', '');
  const titulo = `Alunos para passar — ${nomes.map(nomeProfessor).join(', ')} — ${nomeUn}`;
  const mes = `${ctx.hoje().slice(0, 8)}01`;
  abrirLista(titulo, async () => {
    const rs = await Promise.all(nomes.map((n) => dados.professoresAlunos(mes, d.un, n, { lista: 'carteira' })));
    const alunos = rs.flatMap((r, i) => (r.alunos || []).map((a) => ({ ...a, professor: nomes[i] })));
    const varios = nomes.length > 1;
    const linhas = linhasTreinoAlunos(alunos);
    const mudou = esperado != null && alunos.length !== esperado ? ` O número na tela era ${esperado}: a carteira mudou desde a leitura.` : '';
    return {
      resumo: `${alunos.length} ${alunos.length === 1 ? 'aluno ainda está' : 'alunos ainda estão'} na carteira da EVO. Passe cada um para outro professor: na EVO, ficha do aluno → aba Conexões.${mudou}`,
      aviso: [...new Set(rs.map((r) => r.aviso).filter(Boolean))].join(' '),
      cab: varios ? [COLUNAS_TREINO_ALUNOS[0], COLUNAS_TREINO_ALUNOS[1], 'Professor', ...COLUNAS_TREINO_ALUNOS.slice(2)] : COLUNAS_TREINO_ALUNOS,
      linhas: varios ? linhasComProfessor(linhas, alunos) : linhas,
      arquivo: `alunos-para-passar-${nomeArquivo(nomes.map(nomeProfessor).join('-'))}-${nomeArquivo(nomeUn)}.csv`,
    };
  }, 'Buscando os alunos na EVO…');
}

// 620/621 (28/12/2026): "Copiar recado para X" (a consultora sem celular cadastrado) — o Painel e a tela Desempenho
export async function copiarRecado(e) {
  const b = e.target.closest('[data-copiar-recado]');
  if (!b) return false;
  e.preventDefault();
  try { await navigator.clipboard.writeText(b.dataset.copiarRecado); toast('Recado copiado. Cole no WhatsApp da consultora.'); }
  catch { toast('Não deu para copiar: selecione o texto e copie.', 'erro'); }
  return true;
}
