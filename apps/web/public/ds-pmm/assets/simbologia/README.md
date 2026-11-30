# Simbologia oficial — 12 ícones de apoio

Os 12 ícones de apoio do **Manual da Marca 2025 (p. 16)** da Prefeitura de Maringá: pessoas — os cidadãos beneficiados e os agentes da transformação — em blocos quadrados. Desde a v1.5.0 estes arquivos são os **vetores do próprio manual**, extraídos sem redesenho (silhuetas, detalhes e cores originais). **Só para a identidade da Prefeitura.** Não são ícones de interface: para voltar, fechar, menu etc. use `assets/icons/`.

| Arquivo | Tema (texto do manual) |
|---|---|
| `mulher.svg` | Respeito à mulher, valorização, oportunidades iguais |
| `tecnologia.svg` | Tecnologia, inovação, desenvolvimento |
| `saude.svg` | Saúde, atendimento humanizado, cuidados preventivos |
| `acessibilidade.svg` | Acessibilidade, inclusão, atenção aos idosos |
| `qualidade-vida.svg` | Qualidade de vida, sentir-se bem, harmonia com a natureza |
| `causa-animal.svg` | Respeito e boa convivência com os animais e a natureza |
| `seguranca.svg` | Segurança, cuidados, ambiente de paz |
| `familia.svg` | União com a sociedade organizada, família, harmonia, viver bem |
| `leitura.svg` | Leitura, cultura, informação, tranquilidade |
| `zeladoria.svg` | Cuidado com a cidade, dedicação ao serviço, cidade bonita |
| `mobilidade.svg` | Contato com a natureza, ciclovias, mobilidade, lazer |
| `educacao.svg` | Educação, desenvolvimento, capacitação |

**Cores.** Cada ícone usa as cores da sua arte no manual. Algumas são cores próprias dos ícones (CMYK do manual, fora da paleta de interface — por exemplo o magenta de "Mulher" e os verdes de "Zeladoria"); elas só valem dentro da simbologia. A cor principal e o subtom de cada um estão nos tokens `--pict-<tema>` e `--pict-<tema>-sub`.

## Uso em páginas

```html
<!-- depois de css/maringa-ds.css -->
<link rel="stylesheet" href="css/maringa-ds-simbologia.css">

<!-- policromático (padrão), -mono, -bicolor ou -bicolor-inverse -->
<span class="mn-pictogram mn-pictogram-saude" role="img" aria-label="Saúde"></span>
<span class="mn-pictogram mn-pictogram-saude mn-pictogram-bicolor" aria-hidden="true"></span>
```

Onde usar: só com relação com o conteúdo — card de serviço do tema, cabeçalho de seção temática, card de secretaria, destaque de campanha. Nunca como decoração aleatória, repetido em todos os cards de uma seção ou como faixa fixa do rodapé. Faixas, grades e backdrop: componente `mn-brand-pattern` (seção 5 de `docs/REFERENCIA.md`).

## Copiar um ícone sozinho

Vitrine › Fundamentos › Simbologia: cada ícone com prévia, ampliação, cores com HEX, HTML e SVG próprios para copiar e download do SVG, nas aplicações policromático, monocromático, bicolor e backdrop. Em documentos e e-mails, use o SVG direto (`<img src="assets/simbologia/saude.svg" alt="Saúde" width="96" height="96">`).

## Regras do manual (p. 18–21)

- Uma, duas ou mais linhas; em padrões com muita repetição, é permitido espelhar alguns ícones (p. 18).
- Aplicações alternativas: uma única cor (tom + subtom) ou duas cores que criem contraste (p. 19).
- Não esticar, encolher, desalinhar, inclinar, recortar, alterar as cores padrão nem remover o espaço entre os ícones (p. 20).
- Backdrop: ícones colocados entre o logotipo oficial, respeitando as dimensões do manual (p. 21).

## Estrutura dos arquivos

`viewBox="0 0 100 100"`, recortados no quadrado; cada `<path>` tem `data-role="fundo"` (cor principal), `"detalhe"` (demais cores) ou `"silhueta"` (branco). Os papéis permitem as aplicações monocromática e bicolor sem alterar a forma. `npm run sync` (`tools/build-simbologia.mjs`) gera, a partir destes arquivos, `css/maringa-ds-simbologia.css` e os dados da página Simbologia (`src/data/simbologia.js`) — nunca edite os gerados à mão.
