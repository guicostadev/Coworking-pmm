import type { Permissao } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import type { ServidorAtual } from '../../comum/permissoes/politica.js';
import { ServidoresRepository } from './servidores.repository.js';

/** Consulta de servidores para o restante do sistema (o guard usa este service). */
@Injectable()
export class ServidoresService {
  constructor(private readonly repositorio: ServidoresRepository) {}

  /** Servidor ativo com perfis e permissões efetivas; `null` se não existe ou foi desativado. */
  async carregarAtual(id: string): Promise<ServidorAtual | null> {
    const s = await this.repositorio.comPerfisEPermissoes(id);
    if (!s || !s.ativo) return null; // conta desativada perde o acesso na hora (FR-035)
    return {
      id: s.id,
      nome: s.name,
      usuario: s.username,
      email: s.email,
      deveTrocarSenha: s.deveTrocarSenha,
      perfis: s.perfis.map((p) => p.perfil.nome),
      permissoes: new Set(
        s.perfis.flatMap((p) => p.perfil.permissoes.map((x) => x.permissao as Permissao)),
      ),
    };
  }
}
