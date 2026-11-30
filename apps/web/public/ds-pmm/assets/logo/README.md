# Logo oficial — Prefeitura de Maringá

Desde a v1.5.0 os arquivos desta pasta são os **vetores do próprio Manual da Marca 2025 (p. 4)**, extraídos sem redesenho: composição, proporções e espaçamentos são os do manual. **Não edite, recorte, recolora nem redesenhe estes arquivos.** Se precisar de outra versão, peça à SECOM.

O que mudou em relação ao enxoval anterior: os SVGs antigos tinham "Prefeitura de" maior, mais espaço entre as linhas e cores diferentes do manual (azul `#004985` e verde `#5EA57C` em vez de `#2A588E` e `#0FB286`); os PNGs tinham uma margem transparente grande. Agora os SVGs seguem o manual e os PNGs são gerados deles, justos ao desenho.

## Qual arquivo usar

| Situação | Arquivo |
|---|---|
| Padrão: sistemas e páginas com fundo branco ou claro | `svg/prefeitura-maringa-cor-horizontal.svg` |
| Espaços mais altos que largos (capas, backdrop, celular) | `svg/prefeitura-maringa-cor-vertical.svg` |
| Fundo azul `#2A588E`, verde `#0FB286`, preto ou outra cor sólida do manual (menu lateral, login, rodapé, tema escuro) | `svg/prefeitura-maringa-branco-{horizontal,vertical}.svg` |
| Uma cor sobre branco ou cinza claro (p. 11) | `svg/prefeitura-maringa-azul-{horizontal,vertical}.svg` |
| Impressão em uma cor, documentos em preto e branco | `svg/prefeitura-maringa-preto-{horizontal,vertical}.svg` |
| Onde SVG não é aceito (e-mail, alguns geradores de PDF) | `png/prefeitura-maringa-{cor,branco,azul}-{horizontal,vertical}.png` (fundo transparente, sem margem) |

Prefira sempre o SVG: fica nítido em qualquer tamanho.

## Regras do Manual da Marca 2025

- Sempre com o slogan "Trabalhando por você" (p. 1–4).
- Sobre fundo claro ou branco, a versão colorida; sobre fundo escuro ou cor sólida, a versão branca (p. 11). Sobre foto, só com contraste garantido (p. 7).
- Tamanho mínimo: 88 px de altura na tela, 260 px de largura no horizontal (3,1 cm × 9,17 cm impresso) (p. 9–10).
- Área de proteção: x = largura do "a" minúsculo de "Maringá", em volta de toda a marca (p. 6). Nada de texto, borda ou outro elemento dentro dela.
- Nunca esticar, encolher desproporcionalmente, inclinar, reorganizar, alterar cores, aplicar sombra, textura ou cores fora do padrão, nem criar versões novas (p. 8).
- Assinatura com secretarias e marcas externas: p. 12–14 (hierarquia, 2 ou 3 linhas, alinhadas à direita no horizontal).

## Uso no HTML

```html
<!-- Fundo claro -->
<img class="mn-logo" src="assets/logo/svg/prefeitura-maringa-cor-horizontal.svg"
     alt="Prefeitura de Maringá — Trabalhando por você" width="200" height="64">

<!-- Página que alterna entre tema claro e escuro: as duas versões, o CSS mostra a certa -->
<img class="mn-logo mn-logo-for-light" src=".../prefeitura-maringa-cor-horizontal.svg" alt="Prefeitura de Maringá — Trabalhando por você" width="200" height="64">
<img class="mn-logo mn-logo-for-dark"  src=".../prefeitura-maringa-branco-horizontal.svg" alt="Prefeitura de Maringá — Trabalhando por você" width="200" height="64">
```

Proporções: horizontal 3,12 : 1 (largura ÷ altura); vertical 0,99 : 1 (`width="114" height="115"`). Informe `width` e `height` nessa proporção para a página não "pular" enquanto carrega.
