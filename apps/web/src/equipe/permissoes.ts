import { PERMISSOES, type Permissao } from '@coworking/contratos';

/** Rótulos em português da matriz de permissões (data-model.md, seção 5). */
export const ROTULO_PERMISSAO: Record<Permissao, string> = {
  configurar_coworking: 'Configurar o coworking (turnos, funcionamento)',
  gerir_editais_acoes: 'Gerir editais, modalidades e ações',
  gerir_perfis: 'Gerir perfis e permissões',
  gerir_servidores: 'Gerir contas de servidores',
  registrar_decisao: 'Registrar decisões administrativas',
  importar_dados: 'Importar dados',
  exportar_dados_pessoais: 'Exportar dados pessoais',
  configurar_retencao: 'Configurar retenção de dados',
  ver_log_auditoria: 'Ver o log de auditoria',
  aprovar_indicacao: 'Aprovar indicações',
  aprovar_aceite_sei: 'Aprovar aceite pelo SEI',
  aprovar_mudanca_autorizacao: 'Aprovar mudanças na autorização',
  cadastrar_pessoas: 'Cadastrar pessoas e organizações',
  ver_ficha_completa: 'Ver a ficha completa da pessoa',
  emitir_autorizacao: 'Emitir autorizações e indicar pessoas',
  registrar_aceite_terminal: 'Registrar aceite no terminal',
  registrar_termo_responsavel: 'Registrar termo do responsável legal',
  registrar_autorizacao_imagem: 'Registrar autorização de imagem',
  consultar_situacao: 'Consultar situação de acesso',
};
export const TODAS_AS_PERMISSOES: readonly Permissao[] = PERMISSOES;
