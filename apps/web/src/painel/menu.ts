import type { Permissao } from '@coworking/contratos';

export interface ItemMenu {
  rotulo: string;
  href: string;
  /** Sem permissão declarada, o item aparece para qualquer pessoa autenticada. */
  permissao?: Permissao;
}

/** Cada story acrescenta aqui os seus itens, já com a permissão que os libera. */
export const ITENS_MENU: ItemMenu[] = [
  { rotulo: 'Início', href: '/painel' },
  { rotulo: 'Coworking', href: '/coworking', permissao: 'configurar_coworking' },
  { rotulo: 'Pessoas', href: '/pessoas', permissao: 'consultar_situacao' },
  { rotulo: 'Organizações', href: '/organizacoes', permissao: 'consultar_situacao' },
  { rotulo: 'Autorizações', href: '/autorizacoes', permissao: 'consultar_situacao' },
  { rotulo: 'A vencer', href: '/autorizacoes/a-vencer', permissao: 'aprovar_mudanca_autorizacao' },
  { rotulo: 'Recepção', href: '/recepcao', permissao: 'consultar_situacao' },
  { rotulo: 'Dados pessoais', href: '/dados-pessoais', permissao: 'consultar_situacao' },
  { rotulo: 'Decisões', href: '/decisoes', permissao: 'registrar_decisao' },
  { rotulo: 'Editais e ações', href: '/editais', permissao: 'gerir_editais_acoes' },
  {
    rotulo: 'Retenção de dados',
    href: '/dados-pessoais/retencao',
    permissao: 'configurar_retencao',
  },
  { rotulo: 'Equipe', href: '/equipe', permissao: 'gerir_servidores' },
  { rotulo: 'Perfis', href: '/equipe/perfis', permissao: 'gerir_perfis' },
  { rotulo: 'Auditoria', href: '/auditoria', permissao: 'ver_log_auditoria' },
];

export function filtrarMenu(itens: ItemMenu[], permissoes: readonly string[]): ItemMenu[] {
  return itens.filter((i) => !i.permissao || permissoes.includes(i.permissao));
}
