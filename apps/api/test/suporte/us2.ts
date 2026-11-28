import type { Ambiente } from './ambiente.js';
import { cpfDeTeste } from './us1.js';

type Agente = Awaited<ReturnType<Ambiente['entrar']>>;

/** Corpo de cadastro de pessoa maior de idade (Marina, estudante). */
export const pessoaValida = (n = 0, extra: Record<string, string> = {}) => ({
  nomeCompleto: 'Marina Souza Lima',
  cpf: cpfDeTeste(n),
  nascimento: '2000-05-10',
  email: `marina${n}@exemplo.gov.br`,
  telefone: '(44) 99999-0000',
  perfil: 'ESTUDANTE',
  projetoNome: 'App de caronas',
  ...extra,
});

/** Cadastra pessoa por multipart (como o formulário) e devolve a resposta. */
export function cadastrarPessoa(agente: Agente, dados: Record<string, string>, foto?: Buffer) {
  const req = agente.post('/api/v1/pessoas');
  for (const [k, v] of Object.entries(dados)) req.field(k, v);
  if (foto) req.attach('foto', foto, { filename: 'foto.png', contentType: 'image/png' });
  return req;
}

export const organizacaoValida = (extra: Record<string, unknown> = {}) => ({
  tipo: 'STARTUP',
  cnpj: '11222333000181',
  razaoSocial: 'Caronas Tecnologia Ltda',
  nomeFantasia: 'Caronas',
  email: 'contato@caronas.com.br',
  projetoNome: 'Plataforma de caronas',
  ...extra,
});
