'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import { funcionamentoEm } from '../../../../../src/api-cliente/coworking';
import {
  alterarEdital,
  alterarModalidade,
  criarModalidade,
  listarProgramas,
  obterEdital,
} from '../../../../../src/api-cliente/editais';
import { EditalForm } from '../../../../../src/editais/EditalForm';
import { ModalidadeForm } from '../../../../../src/editais/ModalidadeForm';
import { Alerta } from '../../../../../src/ui/Alerta';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../../src/ui/useCarregar';

export default function DetalheDoEdital() {
  const { id } = useParams<{ id: string }>();
  const edital = useCarregar(() => obterEdital(id));
  const programas = useCarregar(listarProgramas);
  const funcionamento = useCarregar(() => funcionamentoEm());
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);

  const turnosDisponiveis = [...new Set(funcionamento.dados?.turnos.map((t) => t.nome) ?? [])];
  const mensagem = erro ?? edital.erro ?? programas.erro;
  const e = edital.dados;
  const somaVagas = e?.modalidades.reduce((s, m) => s + m.vagas, 0) ?? 0;

  async function executar(acao: () => Promise<unknown>, textoAviso: string) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(textoAviso);
      setEditando(null);
      await edital.recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  return (
    <>
      <CabecalhoDePagina
        titulo={e ? `Edital ${e.numero}/${e.ano}` : 'Edital'}
        descricao={
          e ? `${somaVagas} de ${e.vagasTotal} vagas distribuídas em modalidades.` : undefined
        }
        abas={ABAS_EDITAIS}
        atual="/editais/lista"
        ariaAbas="Editais e ações"
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}

      {e && programas.dados ? (
        <>
          <section className="app-bloco" aria-labelledby="titulo-dados">
            <h2 id="titulo-dados" className="mn-h2">
              Dados do edital
            </h2>
            <EditalForm
              key={`${e.id}-${e.vagasTotal}-${e.numero}`}
              programas={programas.dados.itens}
              inicial={e}
              rotuloBotao="Salvar edital"
              aoErro={setErro}
              aoSalvar={(corpo) => executar(() => alterarEdital(e.id, corpo), 'Edital salvo.')}
            />
          </section>

          <section className="app-bloco" aria-labelledby="titulo-modalidades">
            <h2 id="titulo-modalidades" className="mn-h2">
              Modalidades
            </h2>
            {e.modalidades.length === 0 ? <p>Nenhuma modalidade cadastrada.</p> : null}
            {e.modalidades.map((m) => (
              <article key={m.id} className="mn-card app-bloco">
                <div className="mn-card-body">
                  <h3 className="mn-card-title">{m.nome}</h3>
                  <p>
                    {m.frequenciaMinDias} dia(s) por semana, {m.cargaHorariaSemanalMin / 60} h
                    semanais, {m.vagas} vaga(s). Turnos: {m.turnos.join(', ')}.
                  </p>
                  {editando === m.id ? (
                    <ModalidadeForm
                      prefixo={`mod-${m.id}`}
                      turnosDisponiveis={turnosDisponiveis}
                      inicial={m}
                      rotuloBotao="Salvar modalidade"
                      aoErro={setErro}
                      aoSalvar={(corpo) =>
                        executar(() => alterarModalidade(e.id, m.id, corpo), 'Modalidade salva.')
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      className="mn-btn mn-btn-sm mn-btn-outline"
                      onClick={() => setEditando(m.id)}
                      aria-label={`Editar a modalidade ${m.nome}`}
                    >
                      Editar
                    </button>
                  )}
                </div>
              </article>
            ))}
            <h3 className="mn-h3 app-bloco">Nova modalidade</h3>
            <ModalidadeForm
              key={e.modalidades.length}
              prefixo="nova"
              turnosDisponiveis={turnosDisponiveis}
              rotuloBotao="Adicionar modalidade"
              aoErro={setErro}
              aoSalvar={(corpo) =>
                executar(() => criarModalidade(e.id, corpo), 'Modalidade criada.')
              }
            />
          </section>
        </>
      ) : null}
    </>
  );
}
