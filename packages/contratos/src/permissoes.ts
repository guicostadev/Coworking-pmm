/** Permissões da feature 001 (data-model.md, seção 5). Perfis agrupam permissões. */
export const PERMISSOES = [
  'configurar_coworking',
  'gerir_editais_acoes',
  'gerir_perfis',
  'gerir_servidores',
  'registrar_decisao',
  'importar_dados',
  'exportar_dados_pessoais',
  'configurar_retencao',
  'ver_log_auditoria',
  'aprovar_indicacao',
  'aprovar_aceite_sei',
  'aprovar_mudanca_autorizacao',
  'cadastrar_pessoas',
  'ver_ficha_completa',
  'emitir_autorizacao',
  'registrar_aceite_terminal',
  'registrar_termo_responsavel',
  'registrar_autorizacao_imagem',
  'consultar_situacao',
] as const;

export type Permissao = (typeof PERMISSOES)[number];

export const PERFIS_PADRAO = ['Administrador', 'Autorizador', 'Atendimento', 'Recepção'] as const;
export type PerfilPadrao = (typeof PERFIS_PADRAO)[number];

/** Permissões de cada perfil padrão (seed). O Administrador nunca perde `gerir_perfis`. */
export const PERMISSOES_PERFIL_PADRAO: Record<PerfilPadrao, readonly Permissao[]> = {
  Administrador: [
    'configurar_coworking',
    'gerir_editais_acoes',
    'gerir_perfis',
    'gerir_servidores',
    'registrar_decisao',
    'importar_dados',
    'exportar_dados_pessoais',
    'configurar_retencao',
    'ver_log_auditoria',
    'cadastrar_pessoas',
    'ver_ficha_completa',
    'consultar_situacao',
  ],
  Autorizador: [
    'aprovar_indicacao',
    'aprovar_aceite_sei',
    'aprovar_mudanca_autorizacao',
    'ver_ficha_completa',
    'consultar_situacao',
  ],
  Atendimento: [
    'cadastrar_pessoas',
    'ver_ficha_completa',
    'emitir_autorizacao',
    'registrar_aceite_terminal',
    'registrar_termo_responsavel',
    'registrar_autorizacao_imagem',
    'consultar_situacao',
  ],
  Recepção: ['consultar_situacao'],
};
