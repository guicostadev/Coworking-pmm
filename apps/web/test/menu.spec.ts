import { describe, expect, it } from 'vitest';
import { filtrarMenu, type ItemMenu } from '../src/painel/menu';

const itens: ItemMenu[] = [
  { rotulo: 'Início', href: '/painel' },
  { rotulo: 'Perfis', href: '/perfis', permissao: 'gerir_perfis' },
  { rotulo: 'Pessoas', href: '/pessoas', permissao: 'cadastrar_pessoas' },
];

describe('menu do painel', () => {
  it('mostra só o que a pessoa pode usar', () => {
    expect(filtrarMenu(itens, ['cadastrar_pessoas']).map((i) => i.rotulo)).toEqual([
      'Início',
      'Pessoas',
    ]);
    expect(filtrarMenu(itens, []).map((i) => i.rotulo)).toEqual(['Início']);
  });
});
