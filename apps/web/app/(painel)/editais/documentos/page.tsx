'use client';

import { documentosVigentes, type DocumentoNormativo } from '../../../../src/api-cliente/editais';
import { TIPOS_DE_DOCUMENTO } from '../../../../src/editais/tiposDeDocumento';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

const brData = (iso: string) => iso.split('-').reverse().join('/');

function Linha({
  doc,
  tipo,
}: {
  doc: DocumentoNormativo | null;
  tipo: keyof typeof TIPOS_DE_DOCUMENTO;
}) {
  return (
    <tr>
      <td>{TIPOS_DE_DOCUMENTO[tipo]}</td>
      <td>{doc ? doc.identificacao : 'Nenhum em vigor'}</td>
      <td>{doc ? doc.versao : '—'}</td>
      <td>{doc ? brData(doc.vigenteDesde) : '—'}</td>
      <td>
        {doc?.link ? (
          <a href={doc.link} aria-label={`Texto publicado: ${TIPOS_DE_DOCUMENTO[tipo]}`}>
            Texto publicado
          </a>
        ) : (
          '—'
        )}
      </td>
    </tr>
  );
}

export default function Documentos() {
  const eu = useEu();
  const { dados, erro } = useCarregar(documentosVigentes);
  return (
    <>
      <CabecalhoDePagina
        titulo="Documentos normativos"
        descricao="Regimento e Termo de autorização, com versões e data de vigência."
        abas={ABAS_EDITAIS}
        atual="/editais/documentos"
        ariaAbas="Editais e ações"
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <BlocoDaListagem
        id="lista-documentos"
        titulo="Documentos em vigor"
        cadastro={{
          rotulo: 'Nova versão',
          href: '/editais/documentos/nova',
          permitido: podeUsar(eu, 'gerir_editais_acoes'),
        }}
      >
        {dados ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Documentos normativos em vigor</caption>
              <thead>
                <tr>
                  <th scope="col">Documento</th>
                  <th scope="col">Identificação</th>
                  <th scope="col">Versão</th>
                  <th scope="col">Em vigor desde</th>
                  <th scope="col">Texto</th>
                </tr>
              </thead>
              <tbody>
                <Linha tipo="REGIMENTO" doc={dados.REGIMENTO} />
                <Linha tipo="TERMO_AUTORIZACAO" doc={dados.TERMO_AUTORIZACAO} />
              </tbody>
            </table>
          </div>
        ) : null}
      </BlocoDaListagem>
    </>
  );
}
