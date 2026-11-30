'use client';

import { useState } from 'react';
import { DIAS_DA_SEMANA, funcionamentoEm } from '../../../../src/api-cliente/coworking';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { ABAS_COWORKING, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { Filtros } from '../../../../src/ui/Filtros';
import { useCarregar } from '../../../../src/ui/useCarregar';

const brData = (iso: string) => iso.split('-').reverse().join('/');

export default function Funcionamento() {
  const eu = useEu();
  const [consulta, setConsulta] = useState('');
  const {
    dados,
    erro: erroCarga,
    recarregar,
  } = useCarregar(() => funcionamentoEm(consulta || undefined));
  const permitido = podeUsar(eu, 'configurar_coworking');

  return (
    <>
      <CabecalhoDePagina
        titulo="Funcionamento"
        descricao="Horário padrão por dia da semana e exceções em datas específicas."
        abas={ABAS_COWORKING}
        atual="/coworking/funcionamento"
        ariaAbas="Coworking"
      />
      <AvisoDeSucesso />
      {erroCarga ? <Alerta>{erroCarga}</Alerta> : null}

      <Filtros
        rotulo="Consultar o horário numa data"
        aoEnviar={(e) => {
          e.preventDefault();
          void recarregar();
        }}
        aoLimpar={() => setConsulta('')}
        rotuloDoBotao="Consultar"
      >
        <Campo
          id="consulta-data"
          rotulo="Consultar numa data"
          type="date"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
        />
      </Filtros>

      <BlocoDaListagem
        id="lista-horario"
        titulo="Horário em vigor"
        cadastro={{ rotulo: 'Novo horário', href: '/coworking/funcionamento/novo', permitido }}
      >
        {dados ? (
          <>
            <p>
              Em {brData(dados.data)}
              {dados.vigenteDesde
                ? `, vale o horário com início em ${brData(dados.vigenteDesde)}`
                : ', não há horário configurado'}
              .
            </p>
            {dados.feriado ? <p>Feriado: {dados.feriado.descricao}.</p> : null}
            {dados.turnos.length > 0 ? (
              <div className="mn-table-wrap">
                <table className="mn-table">
                  <caption className="mn-visually-hidden">Turnos do horário em vigor</caption>
                  <thead>
                    <tr>
                      <th scope="col">Dia</th>
                      <th scope="col">Turno</th>
                      <th scope="col">Início</th>
                      <th scope="col">Fim</th>
                      <th scope="col">Reserva</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.turnos.map((t, i) => (
                      <tr key={`${t.diaSemana}-${t.inicio}-${i}`}>
                        <td>{DIAS_DA_SEMANA[t.diaSemana]}</td>
                        <td>{t.nome}</td>
                        <td>{t.inicio}</td>
                        <td>{t.fim}</td>
                        <td>{t.exigeReserva ? 'Exige reserva' : 'Livre'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </>
        ) : null}
      </BlocoDaListagem>

      <BlocoDaListagem
        id="lista-excecoes"
        titulo="Exceções na data"
        cadastro={{
          rotulo: 'Nova exceção',
          href: '/coworking/funcionamento/excecoes/nova',
          permitido,
        }}
      >
        {dados && dados.excecoes.length === 0 ? <p>Nenhuma exceção nesta data.</p> : null}
        {dados && dados.excecoes.length > 0 ? (
          <ul>
            {dados.excecoes.map((x) => (
              <li key={x.id}>
                {x.tipo === 'FECHADO' ? 'Fechado' : `Horário especial ${x.inicio}–${x.fim}`}:{' '}
                {x.motivo}
              </li>
            ))}
          </ul>
        ) : null}
      </BlocoDaListagem>
    </>
  );
}
