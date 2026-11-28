import { describe, expect, it } from 'vitest';
import { type EntradaSituacao, calcularSituacao } from '../../src/modulos/autorizacoes/situacao.js';

const HOJE = '2026-12-10';

/** Pessoa aprovada, com aceite válido das versões vigentes, em autorização em curso. */
function base(mudancas: Partial<EntradaSituacao> = {}): EntradaSituacao {
  return {
    hoje: HOJE,
    situacaoCadastro: 'COMPLETO',
    indicacao: { situacaoBase: 'APROVADA', retiradaEm: null },
    autorizacao: { inicio: '2026-12-01', fim: '2027-05-31', encerradaEm: null },
    aceites: [{ situacao: 'VALIDO', regimentoId: 'r1', termoId: 't1' }],
    vigentes: { regimentoId: 'r1', termoId: 't1' },
    decisoes: [],
    ...mudancas,
  };
}

describe('calcularSituacao: um teste por passo', () => {
  it('passo 1: cadastro anonimizado ou aguardando termo do responsável', () => {
    const a = calcularSituacao(base({ situacaoCadastro: 'AGUARDANDO_TERMO_RESPONSAVEL' }));
    expect(a).toMatchObject({ liberado: false, situacao: 'AGUARDANDO_TERMO_RESPONSAVEL' });
    expect(calcularSituacao(base({ situacaoCadastro: 'ANONIMIZADO' })).liberado).toBe(false);
  });

  it('passo 2: aguardando aprovação, recusada e retirada', () => {
    const ind = (
      situacaoBase: 'AGUARDANDO_APROVACAO' | 'RECUSADA' | 'RETIRADA',
      retiradaEm = null as string | null,
    ) => calcularSituacao(base({ indicacao: { situacaoBase, retiradaEm } }));
    expect(ind('AGUARDANDO_APROVACAO')).toMatchObject({
      liberado: false,
      situacao: 'AGUARDANDO_APROVACAO',
    });
    expect(ind('RECUSADA')).toMatchObject({ liberado: false, situacao: 'RECUSADA' });
    expect(ind('RETIRADA', '2026-12-10')).toMatchObject({ liberado: false, situacao: 'RETIRADA' });
  });

  it('passo 2: retirada com data futura ainda mantém o acesso até o dia anterior', () => {
    const r = calcularSituacao(
      base({ indicacao: { situacaoBase: 'RETIRADA', retiradaEm: '2026-12-15' } }),
    );
    expect(r.liberado).toBe(true);
  });

  it('passo 3: revogação com efeito já iniciado', () => {
    const d = (efeitoInicio: string) => [
      { tipo: 'REVOGACAO' as const, efeitoInicio, suspensaoDias: null, recursoProvido: false },
    ];
    expect(calcularSituacao(base({ decisoes: d('2026-12-10') }))).toMatchObject({
      liberado: false,
      situacao: 'REVOGADA',
    });
    expect(calcularSituacao(base({ decisoes: d('2026-12-11') })).liberado).toBe(true);
  });

  it('passo 4: descredenciamento, salvo recurso provido', () => {
    const d = (recursoProvido: boolean) => [
      {
        tipo: 'DESCREDENCIAMENTO' as const,
        efeitoInicio: '2026-12-05',
        suspensaoDias: null,
        recursoProvido,
      },
    ];
    expect(calcularSituacao(base({ decisoes: d(false) }))).toMatchObject({
      liberado: false,
      situacao: 'DESCREDENCIADA',
    });
    expect(calcularSituacao(base({ decisoes: d(true) })).liberado).toBe(true);
  });

  it('passo 5: encerrada por desistência ou por fim da vigência', () => {
    const porData = calcularSituacao(
      base({ autorizacao: { inicio: '2026-06-01', fim: '2026-12-09', encerradaEm: null } }),
    );
    expect(porData).toMatchObject({ liberado: false, situacao: 'ENCERRADA' });
    const desistencia = calcularSituacao(
      base({ autorizacao: { inicio: '2026-12-01', fim: '2027-05-31', encerradaEm: '2026-12-10' } }),
    );
    expect(desistencia.situacao).toBe('ENCERRADA');
    expect(
      calcularSituacao(
        base({ autorizacao: { inicio: '2026-06-01', fim: '2026-12-10', encerradaEm: null } }),
      ).liberado,
    ).toBe(true);
  });

  it('passo 6: aguardando aceite, aguardando gestor e aceite de versão anterior', () => {
    expect(calcularSituacao(base({ aceites: [] }))).toMatchObject({
      liberado: false,
      situacao: 'AGUARDANDO_ACEITE',
    });
    const sei = calcularSituacao(
      base({
        aceites: [{ situacao: 'AGUARDANDO_APROVACAO_GESTOR', regimentoId: 'r1', termoId: 't1' }],
      }),
    );
    expect(sei).toMatchObject({ liberado: false, situacao: 'AGUARDANDO_APROVACAO_GESTOR' });
    const recusado = calcularSituacao(
      base({ aceites: [{ situacao: 'RECUSADO', regimentoId: 'r1', termoId: 't1' }] }),
    );
    expect(recusado.situacao).toBe('AGUARDANDO_ACEITE');
    const antigo = calcularSituacao(
      base({ aceites: [{ situacao: 'VALIDO', regimentoId: 'r0', termoId: 't1' }] }),
    );
    expect(antigo).toMatchObject({ liberado: true, aceiteAtualizar: true });
    expect(calcularSituacao(base()).aceiteAtualizar).toBe(false);
  });

  it('passo 7: aguardando início, com a data', () => {
    const r = calcularSituacao(
      base({ autorizacao: { inicio: '2026-12-20', fim: '2027-05-31', encerradaEm: null } }),
    );
    expect(r).toMatchObject({
      liberado: false,
      situacao: 'AGUARDANDO_INICIO',
      mudaEm: '2026-12-20',
    });
  });

  it('passo 8: suspensão no período e restabelecimento no dia seguinte ao fim', () => {
    const s = (efeitoInicio: string) => [
      { tipo: 'SUSPENSAO' as const, efeitoInicio, suspensaoDias: 10, recursoProvido: false },
    ];
    expect(calcularSituacao(base({ decisoes: s('2026-12-05') }))).toMatchObject({
      liberado: false,
      situacao: 'SUSPENSA',
      mudaEm: '2026-12-15',
    });
    expect(calcularSituacao(base({ decisoes: s('2026-11-30') })).liberado).toBe(true);
    expect(calcularSituacao(base({ decisoes: s('2026-12-11') })).liberado).toBe(true);
  });

  it('passo 9: acesso liberado; advertência não muda nada', () => {
    const adv = [
      {
        tipo: 'ADVERTENCIA' as const,
        efeitoInicio: null,
        suspensaoDias: null,
        recursoProvido: false,
      },
    ];
    expect(calcularSituacao(base({ decisoes: adv }))).toMatchObject({
      liberado: true,
      rotulo: 'Acesso liberado',
      situacao: 'ATIVA',
      aceiteAtualizar: false,
    });
  });

  it('a ordem importa: revogada vence aceite pendente e início futuro', () => {
    const r = calcularSituacao(
      base({
        aceites: [],
        autorizacao: { inicio: '2027-01-01', fim: '2027-05-31', encerradaEm: null },
        decisoes: [
          {
            tipo: 'REVOGACAO',
            efeitoInicio: '2026-12-01',
            suspensaoDias: null,
            recursoProvido: false,
          },
        ],
      }),
    );
    expect(r.situacao).toBe('REVOGADA');
  });
});

describe('calcularSituacao: sem autorização', () => {
  it('pessoa sem indicação devolve Sem autorização', () => {
    expect(calcularSituacao({ ...base(), indicacao: null })).toMatchObject({
      liberado: false,
      rotulo: 'Sem acesso',
      situacao: 'SEM_AUTORIZACAO',
    });
  });
});
