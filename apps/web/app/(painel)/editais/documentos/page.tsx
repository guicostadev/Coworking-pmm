'use client';

import { documentoNormativoSchema } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  criarDocumento,
  documentosVigentes,
  type DocumentoNormativo,
} from '../../../../src/api-cliente/editais';
import { Alerta } from '../../../../src/ui/Alerta';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { Selecao } from '../../../../src/ui/Selecao';
import { useCarregar } from '../../../../src/ui/useCarregar';

const TIPOS = { REGIMENTO: 'Regimento', TERMO_AUTORIZACAO: 'Termo de autorização' } as const;

function Vigente({ rotulo, doc }: { rotulo: string; doc: DocumentoNormativo | null }) {
  return (
    <li>
      <strong>{rotulo}:</strong>{' '}
      {doc
        ? `${doc.identificacao}, versão ${doc.versao}, em vigor desde ${doc.vigenteDesde.split('-').reverse().join('/')}`
        : 'nenhum em vigor'}
      {doc?.link ? (
        <>
          {' '}
          (<a href={doc.link}>texto publicado</a>)
        </>
      ) : null}
    </li>
  );
}

export default function Documentos() {
  const { dados, erro: erroCarga, recarregar } = useCarregar(documentosVigentes);
  const [tipo, setTipo] = useState<keyof typeof TIPOS>('REGIMENTO');
  const [identificacao, setIdentificacao] = useState('');
  const [versao, setVersao] = useState('');
  const [vigenteDesde, setVigenteDesde] = useState('');
  const [link, setLink] = useState('');
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function publicar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    const parsed = documentoNormativoSchema.safeParse({
      tipo,
      identificacao,
      versao,
      vigenteDesde,
      link: link || null,
      texto,
    });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    try {
      await criarDocumento(parsed.data);
      setAviso(
        'Nova versão publicada. Quem já aceitou a anterior segue com acesso e verá o aviso de aceite a atualizar.',
      );
      setVersao('');
      setTexto('');
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Documentos normativos"
        descricao="Regimento e Termo de autorização, com versões e data de vigência."
        abas={ABAS_EDITAIS}
        atual="/editais/documentos"
        ariaAbas="Editais e ações"
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}
      {dados ? (
        <ul className="app-bloco">
          <Vigente rotulo="Regimento" doc={dados.REGIMENTO} />
          <Vigente rotulo="Termo de autorização" doc={dados.TERMO_AUTORIZACAO} />
        </ul>
      ) : null}

      <section className="app-bloco" aria-labelledby="titulo-nova-versao">
        <h2 id="titulo-nova-versao" className="mn-h2">
          Publicar nova versão
        </h2>
        <form className="mn-card mn-form" onSubmit={publicar} aria-label="Nova versão de documento">
          <Selecao
            id="doc-tipo"
            rotulo="Tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as keyof typeof TIPOS)}
            opcoes={Object.entries(TIPOS).map(([valor, rotulo]) => ({ valor, rotulo }))}
          />
          <Campo
            id="doc-identificacao"
            rotulo="Identificação"
            ajuda="Por exemplo: Decreto nº 1846/2026."
            required
            maxLength={120}
            value={identificacao}
            onChange={(e) => setIdentificacao(e.target.value)}
          />
          <Campo
            id="doc-versao"
            rotulo="Versão"
            required
            maxLength={20}
            value={versao}
            onChange={(e) => setVersao(e.target.value)}
          />
          <Campo
            id="doc-vigente"
            rotulo="Em vigor desde"
            type="date"
            required
            value={vigenteDesde}
            onChange={(e) => setVigenteDesde(e.target.value)}
          />
          <Campo
            id="doc-link"
            rotulo="Link do texto publicado"
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <div className="mn-form-group">
            <label className="mn-label" htmlFor="doc-texto">
              Texto integral
            </label>
            <textarea
              id="doc-texto"
              className="mn-textarea"
              rows={12}
              required
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
            <p className="mn-form-hint">
              O texto é o que a pessoa lê ao aceitar; a API guarda a impressão digital (SHA-256)
              dele.
            </p>
          </div>
          <div className="mn-form-actions">
            <button type="submit" className="mn-btn mn-btn-primary">
              Publicar versão
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
