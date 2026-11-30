import { describe, expect, it } from 'vitest';
import { filtrarMenu, ITENS_MENU, type ItemMenu } from '../src/painel/menu';

const itens: ItemMenu[] = [
  { rotulo: 'Início', href: '/painel', icone: 'home' },
  { rotulo: 'Perfis', href: '/perfis', icone: 'tag', permissao: 'gerir_perfis' },
  { rotulo: 'Pessoas', href: '/pessoas', icone: 'user', permissao: 'cadastrar_pessoas' },
];

describe('menu do painel', () => {
  it('todo item do menu real tem ícone', () => {
    expect(ITENS_MENU.every((i) => i.icone)).toBe(true);
  });

  it('mostra só o que a pessoa pode usar', () => {
    expect(filtrarMenu(itens, ['cadastrar_pessoas']).map((i) => i.rotulo)).toEqual([
      'Início',
      'Pessoas',
    ]);
    expect(filtrarMenu(itens, []).map((i) => i.rotulo)).toEqual(['Início']);
  });
});
