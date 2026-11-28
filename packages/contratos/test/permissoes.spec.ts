import { describe, expect, it } from 'vitest';
import { PERFIS_PADRAO, PERMISSOES, PERMISSOES_PERFIL_PADRAO } from '../src/index.js';

describe('permissões', () => {
  it('não contém verificação em duas etapas (decisão do responsável pelo produto)', () => {
    expect(PERMISSOES.some((p) => p.includes('2fa'))).toBe(false);
  });

  it('todo perfil padrão usa apenas permissões conhecidas', () => {
    for (const perfil of PERFIS_PADRAO) {
      for (const p of PERMISSOES_PERFIL_PADRAO[perfil]) expect(PERMISSOES).toContain(p);
    }
  });

  it('Administrador mantém gerir_perfis', () => {
    expect(PERMISSOES_PERFIL_PADRAO.Administrador).toContain('gerir_perfis');
  });

  it('toda permissão pertence a ao menos um perfil padrão', () => {
    const usadas = new Set(PERFIS_PADRAO.flatMap((p) => PERMISSOES_PERFIL_PADRAO[p]));
    for (const p of PERMISSOES) expect(usadas.has(p)).toBe(true);
  });

  it('Recepção só consulta', () => {
    expect(PERMISSOES_PERFIL_PADRAO.Recepção).toEqual(['consultar_situacao']);
  });

  it('ficha completa: Administrador, Autorizador e Atendimento têm; Recepção não (FR-013, FR-034)', () => {
    expect(PERMISSOES).toContain('ver_ficha_completa');
    for (const perfil of ['Administrador', 'Autorizador', 'Atendimento'] as const) {
      expect(PERMISSOES_PERFIL_PADRAO[perfil]).toContain('ver_ficha_completa');
    }
    expect(PERMISSOES_PERFIL_PADRAO.Recepção).not.toContain('ver_ficha_completa');
  });

  it('Administrador também cadastra pessoas e organizações (FR-034)', () => {
    expect(PERMISSOES_PERFIL_PADRAO.Administrador).toContain('cadastrar_pessoas');
  });
});
