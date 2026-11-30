import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AlertaDeHistorico } from '../src/pessoas/AlertaDeHistorico';

const h = (tipo: 'REVOGACAO' | 'DESCREDENCIAMENTO', recursoProvido = false) => ({
  tipo,
  dataDecisao: '2026-03-10',
  efeitoInicio: null,
  processoSei: '00000.000123/2026-11',
  recursoProvido,
});

describe('AlertaDeHistorico (FR-015)', () => {
  it('não aparece sem histórico', () => {
    const { container } = render(<AlertaDeHistorico historico={null} sujeito="organização" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('informa sem bloquear e marca o que foi revertido em recurso', () => {
    render(
      <AlertaDeHistorico
        historico={[h('REVOGACAO'), h('DESCREDENCIAMENTO', true)]}
        sujeito="organização"
      />,
    );
    const nota = screen.getByRole('note');
    expect(nota).toHaveTextContent('revogação em 10/03/2026');
    expect(nota).toHaveTextContent('descredenciamento em 10/03/2026 (revertido em recurso)');
    expect(nota).toHaveTextContent('não bloqueia nova indicação da organização');
  });
});
