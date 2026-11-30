'use client';

import { editalSchema, type EditalEntrada } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import type { Edital, Programa } from '../api-cliente/editais';
import { Campo } from '../ui/Campo';
import { BarraDoFormulario } from '../ui/PaginaDeFormulario';
import { Selecao } from '../ui/Selecao';

interface Props {
  programas: Programa[];
  inicial?: Edital;
  rotuloBotao: string;
  /** Para onde Cancelar volta (a listagem ou a ficha de origem). */
  voltarHref: string;
  aoSalvar: (corpo: EditalEntrada) => Promise<void>;
  aoErro: (mensagem: string) => void;
}

/** Formulário de edital, usado para criar e para alterar. */
export function EditalForm({
  programas,
  inicial,
  rotuloBotao,
  voltarHref,
  aoSalvar,
  aoErro,
}: Props) {
  const [programaId, setProgramaId] = useState(inicial?.programaId ?? '');
  const [numero, setNumero] = useState(inicial?.numero ?? '');
  const [ano, setAno] = useState(String(inicial?.ano ?? new Date().getFullYear()));
  const [link, setLink] = useState(inicial?.link ?? '');
  const [inicio, setInicio] = useState(inicial?.vigenciaInicio ?? '');
  const [fim, setFim] = useState(inicial?.vigenciaFim ?? '');
  const [vagas, setVagas] = useState(String(inicial?.vagasTotal ?? ''));
  const [meses, setMeses] = useState(String(inicial?.vigenciaPadraoMeses ?? 6));
  const [renova, setRenova] = useState(inicial?.permiteRenovacao ?? true);
  const [exigePj, setExigePj] = useState(inicial?.exigePjRenovacaoPf ?? false);
  const [idadeMinima, setIdadeMinima] = useState(String(inicial?.idadeMinima ?? 0));
  const [menores, setMenores] = useState(inicial?.aceitaMenores ?? false);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!programaId) {
      aoErro('Escolha o programa do edital.');
      return;
    }
    const parsed = editalSchema.safeParse({
      programaId,
      numero,
      ano: Number(ano),
      link: link || null,
      vigenciaInicio: inicio,
      vigenciaFim: fim,
      vagasTotal: Number(vagas),
      vigenciaPadraoMeses: Number(meses),
      permiteRenovacao: renova,
      exigePjRenovacaoPf: exigePj,
      idadeMinima: Number(idadeMinima),
      aceitaMenores: menores,
    });
    if (!parsed.success) {
      aoErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setEnviando(true);
    try {
      await aoSalvar(parsed.data);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados do edital">
      <Selecao
        id="edital-programa"
        rotulo="Programa"
        vazio="Escolha o programa"
        required
        value={programaId}
        onChange={(e) => setProgramaId(e.target.value)}
        opcoes={programas.map((p) => ({ valor: p.id, rotulo: p.nome }))}
      />
      <Campo
        id="edital-numero"
        rotulo="Número"
        required
        maxLength={20}
        value={numero}
        onChange={(e) => setNumero(e.target.value)}
      />
      <Campo
        id="edital-ano"
        rotulo="Ano"
        type="number"
        required
        value={ano}
        onChange={(e) => setAno(e.target.value)}
      />
      <Campo
        id="edital-link"
        rotulo="Link da publicação"
        type="url"
        value={link}
        onChange={(e) => setLink(e.target.value)}
      />
      <Campo
        id="edital-inicio"
        rotulo="Vigência: início"
        type="date"
        required
        value={inicio}
        onChange={(e) => setInicio(e.target.value)}
      />
      <Campo
        id="edital-fim"
        rotulo="Vigência: fim"
        type="date"
        required
        value={fim}
        onChange={(e) => setFim(e.target.value)}
      />
      <Campo
        id="edital-vagas"
        rotulo="Vagas do edital"
        type="number"
        min={0}
        required
        value={vagas}
        onChange={(e) => setVagas(e.target.value)}
      />
      <Campo
        id="edital-meses"
        rotulo="Vigência padrão da autorização (meses)"
        type="number"
        min={1}
        required
        value={meses}
        onChange={(e) => setMeses(e.target.value)}
      />
      <Campo
        id="edital-idade"
        rotulo="Idade mínima"
        type="number"
        min={0}
        value={idadeMinima}
        onChange={(e) => setIdadeMinima(e.target.value)}
      />
      <label className="mn-checkbox">
        <input type="checkbox" checked={renova} onChange={(e) => setRenova(e.target.checked)} />
        <span>Permite renovação</span>
      </label>
      <label className="mn-checkbox">
        <input type="checkbox" checked={exigePj} onChange={(e) => setExigePj(e.target.checked)} />
        <span>Renovação de pessoa física exige pessoa jurídica</span>
      </label>
      <label className="mn-checkbox">
        <input type="checkbox" checked={menores} onChange={(e) => setMenores(e.target.checked)} />
        <span>Aceita menores de 18 anos</span>
      </label>
      <BarraDoFormulario voltarHref={voltarHref} rotuloSalvar={rotuloBotao} enviando={enviando} />
    </form>
  );
}
