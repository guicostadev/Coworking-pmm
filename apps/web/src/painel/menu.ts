import type { Permissao } from '@coworking/contratos';
import type { NomeDeIcone } from '../ui/Icone';

export interface ItemMenu {
  rotulo: string;
  href: string;
  icone: NomeDeIcone;
  /** Sem permissão declarada, o item aparece para qualquer pessoa autenticada. */
  permissao?: Permissao;
  /** Fora do MVP: só aparece com `MVP=0` (auditoria, LGPD e retenção ficam para um desenvolvimento futuro). */
  foraDoMvp?: true;
}

/** Cada story acrescenta aqui os seus itens, já com a permissão que os libera. */
export const ITENS_MENU: ItemMenu[] = [
  { rotulo: 'Início', href: '/painel', icone: 'home' },
  { rotulo: 'Coworking', href: '/coworking', icone: 'settings', permissao: 'configurar_coworking' },
  { rotulo: 'Pessoas', href: '/pessoas', icone: 'user', permissao: 'consultar_situacao' },
  {
    rotulo: 'Organizações',
    href: '/organizacoes',
    icone: 'briefcase',
    permissao: 'consultar_situacao',
  },
  {
    rotulo: 'Autorizações',
    href: '/autorizacoes',
    icone: 'fileText',
    permissao: 'consultar_situacao',
  },
  {
    rotulo: 'A vencer',
    href: '/autorizacoes/a-vencer',
    icone: 'clock',
    permissao: 'aprovar_mudanca_autorizacao',
  },
  { rotulo: 'Recepção', href: '/recepcao', icone: 'inbox', permissao: 'consultar_situacao' },
  {
    rotulo: 'Dados pessoais',
    href: '/dados-pessoais',
    icone: 'lock',
    permissao: 'consultar_situacao',
    foraDoMvp: true,
  },
  { rotulo: 'Decisões', href: '/decisoes', icone: 'shield', permissao: 'registrar_decisao' },
  { rotulo: 'Editais e ações', href: '/editais', icone: 'book', permissao: 'gerir_editais_acoes' },
  {
    rotulo: 'Retenção de dados',
    href: '/dados-pessoais/retencao',
    icone: 'layers',
    permissao: 'configurar_retencao',
    foraDoMvp: true,
  },
  { rotulo: 'Equipe', href: '/equipe', icone: 'users', permissao: 'gerir_servidores' },
  { rotulo: 'Perfis', href: '/equipe/perfis', icone: 'tag', permissao: 'gerir_perfis' },
  {
    rotulo: 'Auditoria',
    href: '/auditoria',
    icone: 'eye',
    permissao: 'ver_log_auditoria',
    foraDoMvp: true,
  },
];

export function filtrarMenu(
  itens: ItemMenu[],
  permissoes: readonly string[],
  mvp = false,
): ItemMenu[] {
  return itens.filter(
    (i) => !(mvp && i.foraDoMvp) && (!i.permissao || permissoes.includes(i.permissao)),
  );
}
