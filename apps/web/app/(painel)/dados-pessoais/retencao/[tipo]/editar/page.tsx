'use client';

import type { TipoRetencao } from '@coworking/contratos';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../../src/api-cliente';
import {
  regrasDeRetencao,
  ROTULO_RETENCAO,
  salvarRegra,
} from '../../../../../../src/api-cliente/lgpd';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../src/ui/aviso';
import { Campo } from '../../../../../../src/ui/Campo';
import {
  BarraDoFormulario,
  CabecalhoDoFormulario,
} from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

const LISTA = '/dados-pessoais/retencao';

export default function EditarRegra() {
  const { tipo } = useParams<{ tipo: string }>();
  const router = useRouter();
  const { dados, erro: erroCarga } = useCarregar(regrasDeRetencao);
  const regra = dados?.find((r) => r.tipo === tipo);
  const [prazo, setPrazo] = useState<string | null>(null);
  const [referencia, setReferencia] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!regra) return;
    setErro(null);
    setEnviando(true);
    try {
      await salvarRegra(tipo as TipoRetencao, {
        prazoDias: Number(prazo ?? regra.prazoDias),
        referencia: referencia ?? regra.referencia,
      });
      guardarAviso('Regra de retenção atualizada.');
      router.push(LISTA);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar regra de retenção"
        descricao={regra ? (ROTULO_RETENCAO[regra.tipo] ?? regra.tipo) : undefined}
        lista={{ rotulo: 'Retenção de dados', href: LISTA }}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {dados && !regra ? <Alerta>Regra não encontrada.</Alerta> : null}
      {regra ? (
        <form className="mn-card mn-form" onSubmit={salvar} aria-label="Editar regra de retenção">
          <Campo
            id="ret-prazo"
            rotulo="Prazo em dias"
            type="number"
            min={1}
            required
            value={prazo ?? String(regra.prazoDias)}
            onChange={(e) => setPrazo(e.target.value)}
          />
          <Campo
            id="ret-ref"
            rotulo="Referência (norma ou critério)"
            required
            maxLength={255}
            value={referencia ?? regra.referencia}
            onChange={(e) => setReferencia(e.target.value)}
          />
          <BarraDoFormulario voltarHref={LISTA} rotuloSalvar="Salvar regra" enviando={enviando} />
        </form>
      ) : null}
    </>
  );
}
