'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import {
  alterarPerfisDoServidor,
  listarPerfis,
  listarServidores,
} from '../../../../../src/api-cliente/equipe';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../src/ui/useCarregar';

const LISTA = '/equipe';

export default function EditarServidor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const servidores = useCarregar(listarServidores);
  const perfis = useCarregar(listarPerfis);
  const s = servidores.dados?.find((x) => x.id === id);
  const [marcados, setMarcados] = useState<string[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const escolhidos = marcados ?? s?.perfis.map((p) => p.id) ?? [];

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!s) return;
    setErro(null);
    setEnviando(true);
    try {
      await alterarPerfisDoServidor(s.id, escolhidos);
      guardarAviso('Perfis atualizados.');
      router.push(LISTA);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? servidores.erro ?? perfis.erro;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar servidor"
        descricao={s ? `${s.nome} (${s.usuario})` : undefined}
        lista={{ rotulo: 'Equipe', href: LISTA }}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {servidores.dados && !s ? <Alerta>Servidor não encontrado.</Alerta> : null}
      {s ? (
        <form className="mn-card mn-form" onSubmit={salvar} aria-label={`Perfis de ${s.nome}`}>
          <fieldset className="mn-fieldset">
            <legend className="mn-label">Perfis</legend>
            {(perfis.dados ?? []).map((p) => (
              <label key={p.id} className="mn-checkbox">
                <input
                  type="checkbox"
                  checked={escolhidos.includes(p.id)}
                  onChange={(e) =>
                    setMarcados(
                      e.target.checked
                        ? [...escolhidos, p.id]
                        : escolhidos.filter((x) => x !== p.id),
                    )
                  }
                />
                <span>{p.nome}</span>
              </label>
            ))}
          </fieldset>
          <BarraDoFormulario voltarHref={LISTA} rotuloSalvar="Salvar perfis" enviando={enviando} />
        </form>
      ) : null}
    </>
  );
}
