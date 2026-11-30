'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../src/api-cliente';
import {
  desativarServidor,
  listarServidores,
  reativarServidor,
  redefinirSenhaDoServidor,
} from '../../../src/api-cliente/equipe';
import { podeUsar, useEu } from '../../../src/painel/EuContexto';
import { Alerta } from '../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../src/ui/Campo';
import { EstadoVazio } from '../../../src/ui/EstadoVazio';
import { Filtros } from '../../../src/ui/Filtros';
import { Selecao } from '../../../src/ui/Selecao';
import { useCarregar } from '../../../src/ui/useCarregar';

export default function Equipe() {
  const eu = useEu();
  const servidores = useCarregar(listarServidores);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState('');
  const [aplicado, setAplicado] = useState({ busca: '', situacao: '' });

  async function executar(acao: () => Promise<unknown>, texto: string) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(texto);
      await servidores.recarregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  const termo = aplicado.busca.trim().toLowerCase();
  const itens = (servidores.dados ?? []).filter(
    (s) =>
      (!termo ||
        [s.nome, s.usuario, s.email].some((campo) =>
          (campo ?? '').toLowerCase().includes(termo),
        )) &&
      (!aplicado.situacao || (aplicado.situacao === 'ATIVO') === s.ativo),
  );
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setAplicado({ busca, situacao });
  };
  const limpar = () => {
    setBusca('');
    setSituacao('');
    setAplicado({ busca: '', situacao: '' });
  };
  const mensagem = erro ?? servidores.erro;
  return (
    <>
      <CabecalhoDePagina titulo="Equipe" descricao="Contas de servidores e os perfis de cada um." />
      <AvisoDeSucesso mensagem={aviso} />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <Filtros
        rotulo="Filtrar servidores"
        aoEnviar={enviar}
        aoLimpar={limpar}
        rotuloDoBotao="Filtrar"
      >
        <Campo
          id="filtro-servidor"
          grupo="is-wide"
          rotulo="Nome, usuário ou e-mail"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Selecao
          id="filtro-situacao"
          rotulo="Situação"
          vazio="Todas"
          value={situacao}
          onChange={(e) => setSituacao(e.target.value)}
          opcoes={[
            { valor: 'ATIVO', rotulo: 'Ativo' },
            { valor: 'DESATIVADO', rotulo: 'Desativado' },
          ]}
        />
      </Filtros>
      <BlocoDaListagem
        id="lista-servidores"
        titulo="Servidores"
        cadastro={{
          rotulo: 'Novo servidor',
          href: '/equipe/novo',
          permitido: podeUsar(eu, 'gerir_servidores'),
        }}
      >
        {servidores.dados && itens.length === 0 ? (
          <EstadoVazio titulo="Nenhum servidor encontrado" />
        ) : null}
        {itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Servidores</caption>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Usuário</th>
                  <th scope="col">Perfis</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {s.nome}
                      <br />
                      <span className="mn-form-hint">{s.email}</span>
                    </td>
                    <td>{s.usuario}</td>
                    <td>{s.perfis.map((p) => p.nome).join(', ')}</td>
                    <td>
                      <span
                        className={`mn-badge ${s.ativo ? 'mn-badge-success' : 'mn-badge-danger'}`}
                      >
                        {s.ativo ? 'Ativo' : 'Desativado'}
                      </span>
                      {s.deveTrocarSenha ? (
                        <span className="mn-form-hint"> Senha provisória</span>
                      ) : null}
                    </td>
                    <td>
                      <Link
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        href={`/equipe/${s.id}/editar`}
                        aria-label={`Alterar perfis de ${s.nome}`}
                      >
                        Perfis
                      </Link>{' '}
                      {s.ativo ? (
                        <button
                          type="button"
                          className="mn-btn mn-btn-sm mn-btn-outline-danger"
                          aria-label={`Desativar ${s.nome}`}
                          onClick={() =>
                            executar(
                              () => desativarServidor(s.id),
                              'Conta desativada; as sessões foram encerradas.',
                            )
                          }
                        >
                          Desativar
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="mn-btn mn-btn-sm mn-btn-outline"
                          aria-label={`Reativar ${s.nome}`}
                          onClick={() => executar(() => reativarServidor(s.id), 'Conta reativada.')}
                        >
                          Reativar
                        </button>
                      )}{' '}
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        aria-label={`Redefinir senha de ${s.nome}`}
                        onClick={() =>
                          executar(
                            () => redefinirSenhaDoServidor(s.id),
                            'Nova senha provisória enviada por e-mail.',
                          )
                        }
                      >
                        Redefinir senha
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </BlocoDaListagem>
    </>
  );
}
