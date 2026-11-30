import type { Permissao } from '@coworking/contratos';
import type { NomeDeIcone } from '../ui/Icone';

export interface ItemMenu {
  rotulo: string;
  href: string;
  icone: NomeDeIcone;
  /** Título da seção do menu em que o item aparece (o DS agrupa com `mn-navsection`). */
  secao?: string;
  /** Sem permissão declarada, o item aparece para qualquer pessoa autenticada. */
  permissao?: Permissao;
  /** Fora do MVP: só aparece com `MVP=0` (auditoria, LGPD e retenção ficam para um desenvolvimento futuro). */
  foraDoMvp?: true;
}

/** Cada story acrescenta aqui os seus itens, já com a permissão que os libera. */
export const ITENS_MENU: ItemMenu[] = [
  { rotulo: 'Início', href: '/painel', icone: 'home' },
  {
    rotulo: 'Pessoas',
    href: '/pessoas',
    secao: 'Operação',
    icone: 'user',
    permissao: 'consultar_situacao',
  },
  {
    rotulo: 'Organizações',
    href: '/organizacoes',
    secao: 'Operação',
    icone: 'briefcase',
    permissao: 'consultar_situacao',
  },
  {
    rotulo: 'Autorizações',
    href: '/autorizacoes',
    secao: 'Operação',
    icone: 'fileText',
    permissao: 'consultar_situacao',
  },
  {
    rotulo: 'A vencer',
    href: '/autorizacoes/a-vencer',
    secao: 'Operação',
    icone: 'clock',
    permissao: 'aprovar_mudanca_autorizacao',
  },
  {
    rotulo: 'Recepção',
    href: '/recepcao',
    secao: 'Operação',
    icone: 'inbox',
    permissao: 'consultar_situacao',
  },
  {
    rotulo: 'Decisões',
    href: '/decisoes',
    secao: 'Operação',
    icone: 'shield',
    permissao: 'registrar_decisao',
  },
  {
    rotulo: 'Coworking',
    href: '/coworking',
    secao: 'Administração',
    icone: 'settings',
    permissao: 'configurar_coworking',
  },
  {
    rotulo: 'Editais e ações',
    href: '/editais',
    secao: 'Administração',
    icone: 'book',
    permissao: 'gerir_editais_acoes',
  },
  {
    rotulo: 'Equipe',
    href: '/equipe',
    secao: 'Administração',
    icone: 'users',
    permissao: 'gerir_servidores',
  },
  {
    rotulo: 'Perfis',
    href: '/equipe/perfis',
    secao: 'Administração',
    icone: 'tag',
    permissao: 'gerir_perfis',
  },
  {
    rotulo: 'Dados pessoais',
    href: '/dados-pessoais',
    secao: 'Administração',
    icone: 'lock',
    permissao: 'consultar_situacao',
    foraDoMvp: true,
  },
  {
    rotulo: 'Retenção de dados',
    href: '/dados-pessoais/retencao',
    secao: 'Administração',
    icone: 'layers',
    permissao: 'configurar_retencao',
    foraDoMvp: true,
  },
  {
    rotulo: 'Auditoria',
    href: '/auditoria',
    secao: 'Administração',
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
