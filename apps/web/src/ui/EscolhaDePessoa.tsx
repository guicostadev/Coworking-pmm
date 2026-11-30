'use client';

import { useState, type KeyboardEvent } from 'react';
import { mensagemDeErro } from '../api-cliente';
import { listarPessoas, type Pessoa } from '../api-cliente/pessoas';
import { Campo } from './Campo';
import { Selecao } from './Selecao';

/** Busca uma pessoa por nome, e-mail ou projeto e deixa escolher uma entre as encontradas. */
export function EscolhaDePessoa({
  prefixo,
  rotulo = 'Pessoa',
  aoEscolher,
  aoErro,
}: {
  prefixo: string;
  rotulo?: string;
  aoEscolher: (pessoa: Pessoa | null) => void;
  aoErro: (mensagem: string) => void;
}) {
  const [termo, setTermo] = useState('');
  const [achadas, setAchadas] = useState<Pessoa[] | null>(null);

  async function procurar() {
    aoEscolher(null);
    try {
      setAchadas((await listarPessoas({ busca: termo.trim() })).itens);
    } catch (e2) {
      aoErro(mensagemDeErro(e2));
    }
  }

  // Enter na busca procura; não envia o formulário que contém este campo.
  const noEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void procurar();
    }
  };

  return (
    <div role="group" aria-label={`Busca de ${rotulo.toLowerCase()}`}>
      <Campo
        id={`${prefixo}-busca`}
        rotulo={`Buscar ${rotulo.toLowerCase()} (nome, e-mail ou projeto)`}
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        onKeyDown={noEnter}
      />
      <button type="button" className="mn-btn mn-btn-secondary" onClick={() => void procurar()}>
        Procurar {rotulo.toLowerCase()}
      </button>
      {achadas && achadas.length === 0 ? <p>Nenhuma pessoa encontrada.</p> : null}
      {achadas && achadas.length > 0 ? (
        <Selecao
          id={`${prefixo}-escolha`}
          rotulo={rotulo}
          vazio="Escolha"
          onChange={(e) => aoEscolher(achadas.find((p) => p.id === e.target.value) ?? null)}
          opcoes={achadas.map((p) => ({ valor: p.id, rotulo: `${p.nome} (${p.cpfMascarado})` }))}
        />
      ) : null}
    </div>
  );
}
