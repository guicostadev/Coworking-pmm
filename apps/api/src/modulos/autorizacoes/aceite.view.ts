/** Camada de apresentação (View) de aceites. */

interface AceiteModelo {
  id: string;
  indicacaoId: string;
  forma: string;
  situacao: string;
  processoSei: string | null;
  regimentoId: string;
  termoId: string;
  responsavelLegalAceite: boolean;
  motivoRecusa: string | null;
  decididoEm: Date | null;
  criadoEm: Date;
}

export const AceiteView = {
  aceite: (a: AceiteModelo) => ({
    id: a.id,
    indicacaoId: a.indicacaoId,
    forma: a.forma,
    situacao: a.situacao,
    processoSei: a.processoSei,
    regimentoId: a.regimentoId,
    termoId: a.termoId,
    responsavelLegalAceite: a.responsavelLegalAceite,
    motivoRecusa: a.motivoRecusa,
    decididoEm: a.decididoEm ? a.decididoEm.toISOString() : null,
    criadoEm: a.criadoEm.toISOString(),
  }),

  documento: (d: {
    id: string;
    identificacao: string;
    versao: string;
    vigenteDesde: string;
    link: string | null;
    textoHash: string;
  }) => ({
    id: d.id,
    identificacao: d.identificacao,
    versao: d.versao,
    vigenteDesde: d.vigenteDesde,
    link: d.link,
    textoHash: d.textoHash,
  }),
};
