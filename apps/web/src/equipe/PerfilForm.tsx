'use client';

import type { Permissao } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../api-cliente';
import { atualizarPerfil, criarPerfil, type Perfil } from '../api-cliente/equipe';
import { Alerta } from '../ui/Alerta';
import { guardarAviso } from '../ui/aviso';
import { Campo } from '../ui/Campo';
import { BarraDoFormulario } from '../ui/PaginaDeFormulario';
import { ROTULO_PERMISSAO, TODAS_AS_PERMISSOES } from './permissoes';

export const LISTA_DE_PERFIS = '/equipe/perfis';

/** Formulário de perfil com a matriz de permissões, usado nas telas de cadastro e de edição. */
export function PerfilForm({ inicial }: { inicial?: Perfil }) {
  const router = useRouter();
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [permissoes, setPermissoes] = useState<string[]>(inicial?.permissoes ?? []);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    const corpo = { nome, permissoes: permissoes as Permissao[] };
    try {
      if (inicial) await atualizarPerfil(inicial.id, corpo);
      else await criarPerfil(corpo);
      guardarAviso(inicial ? 'Perfil atualizado.' : 'Perfil criado.');
      router.push(LISTA_DE_PERFIS);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={salvar} aria-label="Dados do perfil">
        <Campo
          id="perfil-nome"
          rotulo="Nome do perfil"
          required
          maxLength={60}
          disabled={inicial?.sistema}
          ajuda={inicial?.sistema ? 'Perfis do sistema não podem ser renomeados.' : undefined}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <fieldset className="mn-fieldset">
          <legend className="mn-label">Permissões</legend>
          {TODAS_AS_PERMISSOES.map((perm) => (
            <label key={perm} className="mn-checkbox">
              <input
                type="checkbox"
                checked={permissoes.includes(perm)}
                onChange={(e) =>
                  setPermissoes((m) =>
                    e.target.checked ? [...m, perm] : m.filter((x) => x !== perm),
                  )
                }
              />
              <span>{ROTULO_PERMISSAO[perm]}</span>
            </label>
          ))}
        </fieldset>
        <BarraDoFormulario
          voltarHref={LISTA_DE_PERFIS}
          rotuloSalvar={inicial ? 'Salvar perfil' : 'Criar perfil'}
          enviando={enviando}
        />
      </form>
    </>
  );
}
