/**
 * Maringá Design System — v1.5.0
 * Declarações TypeScript da API global criada por js/maringa-ds.js (window.MaringaDS).
 *
 * O script é um <script defer> clássico (não é um módulo ES): ele registra os comportamentos por delegação
 * em `document` e expõe `window.MaringaDS`. Em projetos TypeScript, inclua este arquivo no tsconfig
 * ("include" ou "files") ou referencie-o com:  /// <reference path="caminho/para/maringa-ds.d.ts" />
 * Em renderização no servidor (Next.js, Nuxt), `window.MaringaDS` só existe no navegador: use-o dentro
 * de efeitos/handlers e com encadeamento opcional (window.MaringaDS?.toast(...)).
 */

export type MaringaDSToastKind = 'success' | 'danger' | 'warning' | 'info';

export interface MaringaDSToastOptions {
  kind?: MaringaDSToastKind;
  /** Texto puro (nunca interpretado como HTML). */
  title?: string;
  /** Texto puro (nunca interpretado como HTML). */
  body?: string;
  /** Milissegundos até fechar sozinho. Padrão: 5000. */
  duration?: number;
}

export type MaringaDSTheme = 'light' | 'dark';
export type MaringaDSDensity = 'comfortable' | 'compact';
type MaringaDSTarget = string | Element;

export interface MaringaDSApi {
  readonly version: string;
  /** Aplica atributos ARIA iniciais (abas, acordeão, menu suspenso, avisos fechados) e o xadrez das faixas de simbologia (v1.5) em conteúdo inserido depois. */
  init(root?: ParentNode): void;
  toast(options?: MaringaDSToastOptions): HTMLDivElement;
  setTheme(theme: MaringaDSTheme): void;
  getTheme(): MaringaDSTheme;
  setDensity(density: MaringaDSDensity): void;
  validateField(field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): boolean;
  openModal(target: MaringaDSTarget, opener?: HTMLElement): void;
  closeModal(target: MaringaDSTarget): void;
  /**
   * Substitui o conteúdo do botão por um indicador de carregamento (manipula o DOM diretamente).
   * Em React/Vue/Svelte, prefira controlar `disabled`/`aria-busy` e o <span class="mn-spinner"> pelo estado
   * do componente: o framework não sabe que o conteúdo do botão foi trocado.
   */
  setLoading(button: HTMLButtonElement | null, loading: boolean, text?: string): void;
  copy(text: string): Promise<void>;
}

export interface MaringaDSEventMap {
  'mn:themechange': CustomEvent<{ theme: MaringaDSTheme }>;
  'mn:densitychange': CustomEvent<{ density: MaringaDSDensity }>;
  'mn:dismiss': CustomEvent<{ element: HTMLElement; key: string | null }>;
  /** v1.4.0 — disparado depois que o modal abre (element = o .mn-modal-overlay). */
  'mn:modalopen': CustomEvent<{ element: HTMLElement }>;
  /** v1.4.0 — disparado quando o modal fecha por qualquer meio (Esc, clique fora, data-mn-modal-close, closeModal). */
  'mn:modalclose': CustomEvent<{ element: HTMLElement }>;
}

declare global {
  interface Window {
    MaringaDS?: MaringaDSApi;
  }
  // eslint-disable-next-line no-var
  var MaringaDS: MaringaDSApi | undefined;
  interface DocumentEventMap extends MaringaDSEventMap {}
}
