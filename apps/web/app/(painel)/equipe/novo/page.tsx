'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import { criarServidor, listarPerfis } from '../../../../src/api-cliente/equipe';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function NovoServidor() {
  const router = useRouter();
  const perfis = useCarregar(listarPerfis);
  const [usuario, setUsuario] = useState('');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (marcados.length === 0) {
      setErro('Escolha ao menos um perfil.');
      return;
    }
    setEnviando(true);
    try {
      await criarServidor({ usuario, nome, email, perfis: marcados });
      router.push('/equipe');
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDePagina
        titulo="Novo servidor"
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Equipe', href: '/equipe' },
          { rotulo: 'Novo servidor' },
        ]}
        descricao="A senha provisória é enviada ao e-mail da pessoa, que deve trocá-la no primeiro acesso."
      />
      {(erro ?? perfis.erro) ? <Alerta>{erro ?? perfis.erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados do servidor">
        <Campo
          id="srv-usuario"
          rotulo="Usuário"
          required
          autoComplete="off"
          value={usuario}
          onChange={(e) => setUsuario(e.target.value)}
        />
        <Campo
          id="srv-nome"
          rotulo="Nome completo"
          required
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <Campo
          id="srv-email"
          rotulo="E-mail"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <fieldset className="mn-fieldset">
          <legend className="mn-label">Perfis</legend>
          {(perfis.dados ?? []).map((p) => (
            <label key={p.id} className="mn-checkbox">
              <input
                type="checkbox"
                checked={marcados.includes(p.id)}
                onChange={(e) =>
                  setMarcados((m) =>
                    e.target.checked ? [...m, p.id] : m.filter((x) => x !== p.id),
                  )
                }
              />
              <span>{p.nome}</span>
            </label>
          ))}
        </fieldset>
        <div className="mn-form-actions">
          <button
            type="submit"
            className="mn-btn mn-btn-primary"
            disabled={enviando}
            aria-busy={enviando}
          >
            Criar servidor
          </button>
        </div>
      </form>
    </>
  );
}
