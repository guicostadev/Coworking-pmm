'use client';

import { documentoNormativoSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import { criarDocumento } from '../../../../../src/api-cliente/editais';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { Selecao } from '../../../../../src/ui/Selecao';
import { TIPOS_DE_DOCUMENTO } from '../../../../../src/editais/tiposDeDocumento';

const LISTA = '/editais/documentos';

export default function NovaVersaoDeDocumento() {
  const router = useRouter();
  const [tipo, setTipo] = useState<keyof typeof TIPOS_DE_DOCUMENTO>('REGIMENTO');
  const [identificacao, setIdentificacao] = useState('');
  const [versao, setVersao] = useState('');
  const [vigenteDesde, setVigenteDesde] = useState('');
  const [link, setLink] = useState('');
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function publicar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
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
    setEnviando(true);
    try {
      await criarDocumento(parsed.data);
      guardarAviso(
        'Nova versão publicada. Quem já aceitou a anterior segue com acesso e verá o aviso de aceite a atualizar.',
      );
      router.push(LISTA);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDoFormulario
        titulo="Nova versão de documento"
        descricao="O texto é o que a pessoa lê ao aceitar."
        lista={{ rotulo: 'Documentos normativos', href: LISTA }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={publicar} aria-label="Nova versão de documento">
        <Selecao
          id="doc-tipo"
          rotulo="Tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value as keyof typeof TIPOS_DE_DOCUMENTO)}
          opcoes={Object.entries(TIPOS_DE_DOCUMENTO).map(([valor, rotulo]) => ({ valor, rotulo }))}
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
            O texto é o que a pessoa lê ao aceitar; a API guarda a impressão digital (SHA-256) dele.
          </p>
        </div>
        <BarraDoFormulario voltarHref={LISTA} rotuloSalvar="Publicar versão" enviando={enviando} />
      </form>
    </>
  );
}
