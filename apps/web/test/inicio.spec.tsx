import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Inicio from '../app/page';

describe('página inicial', () => {
  it('mostra o nome do espaço em português', () => {
    render(<Inicio />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Coworking Impulso Maringá' }),
    ).toBeInTheDocument();
  });
});
