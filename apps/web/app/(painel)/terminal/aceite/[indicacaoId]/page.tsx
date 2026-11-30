'use client';

import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import {
  confirmarAceiteTerminal,
  iniciarAceiteTerminal,
  type DocumentoNormativo,
  type InicioDoAceite,
} from '../../../../../src/api-cliente/autorizacoes';
import { brData } from '../../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../../src/ui/Campo';

function Documento({ rotulo, d }: { rotulo: string; d: DocumentoNormativo }) {
  return (
    <li>
      <strong>{rotulo}:</strong> {d.identificacao}, versão {d.versao}, vigente desde{' '}
      {brData(d.vigenteDesde)}.{' '}
      {d.link ? (
        <a href={d.link} target="_blank" rel="noreferrer">
          Ler {rotulo.toLowerCase()} (abre em nova aba)
        </a>
      ) : null}
    </li>
  );
}

/** Aceite eletrônico no balcão: leitura das versões vigentes e código de 6 dígitos por e-mail. */
export default function AceiteNoTerminal() {
  const { indicacaoId } = useParams<{ indicacaoId: string }>();
  const [inicio, setInicio] = useState<InicioDoAceite | null>(null);
  const [lido, setLido] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [menor, setMenor] = useState(false);
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function comecar() {
    setErro(null);
    setOcupado(true);
    try {
      setInicio(await iniciarAceiteTerminal(indicacaoId));
      setLido(false);
      setCodigo('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    if (!inicio) return;
    setErro(null);
    if (!/^\d{6}$/.test(codigo.trim())) {
      setErro('O código tem 6 dígitos.');
      return;
    }
    setOcupado(true);
    try {
      await confirmarAceiteTerminal(indicacaoId, {
        codigo: codigo.trim(),
        textoHash: inicio.textoHash,
        responsavelLegalConfirmou: menor ? true : undefined,
      });
      setFeito(true);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="app-terminal">
      <CabecalhoDePagina
        titulo="Aceite do Regimento e do Termo"
        descricao="A pessoa lê as versões vigentes e informa o código enviado ao e-mail dela."
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {feito ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">Aceite registrado. O acesso já pode ser liberado.</div>
        </div>
      ) : !inicio ? (
        <button
          type="button"
          className="mn-btn mn-btn-primary"
          style={{ width: '100%', minHeight: 48 }}
          disabled={ocupado}
          aria-busy={ocupado}
          onClick={() => void comecar()}
        >
          Começar e enviar código por e-mail
        </button>
      ) : (
        <form className="mn-card mn-form" onSubmit={confirmar} aria-label="Confirmar aceite">
          <p>Um código foi enviado ao e-mail da pessoa. Leia as versões vigentes abaixo.</p>
          <ul>
            <Documento rotulo="Regimento" d={inicio.regimento} />
            <Documento rotulo="Termo de autorização" d={inicio.termo} />
          </ul>
          <label className="mn-checkbox">
            <input type="checkbox" checked={lido} onChange={(e) => setLido(e.target.checked)} />
            <span>Li e concordo com o Regimento e o Termo de autorização.</span>
          </label>
          <label className="mn-checkbox">
            <input type="checkbox" checked={menor} onChange={(e) => setMenor(e.target.checked)} />
            <span>A pessoa tem menos de 18 anos e o responsável legal confirma o aceite.</span>
          </label>
          <Campo
            id="aceite-codigo"
            rotulo="Código de 6 dígitos"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
          />
          <div className="mn-form-actions">
            <button type="button" className="mn-btn mn-btn-outline" onClick={() => void comecar()}>
              Enviar novo código
            </button>
            <button
              type="submit"
              className="mn-btn mn-btn-primary"
              disabled={!lido || ocupado}
              aria-busy={ocupado}
            >
              Confirmar aceite
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
