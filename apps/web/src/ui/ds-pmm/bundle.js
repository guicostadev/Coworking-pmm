/*
  Maringá Design System — v1.5.0
  Comportamentos vanilla JS (sem dependências) para os componentes de css/maringa-ds.css.
  Uso: <script src="js/maringa-ds.js" defer><\/script>
  Tudo aqui é delegado em document, então funciona em conteúdo carregado via AJAX também
  (compatível com telas que recarregam tabelas via jQuery, como no sistema CAC).
  Para aplicar os atributos ARIA iniciais em conteúdo inserido depois do carregamento,
  chame MaringaDS.init(elementoInserido).
*/
(function () {
  'use strict';

  var FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var uid = 0;
  function ensureId(el, prefix) {
    if (!el.id) el.id = (prefix || 'mn') + '-' + ++uid;
    return el.id;
  }
  function visible(el) {
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  // ---- Dropdown ----
  function closeDropdowns(except) {
    document.querySelectorAll('.mn-dropdown.is-open').forEach(function (d) {
      if (d === except) return;
      d.classList.remove('is-open');
      var t = d.querySelector('[data-mn-dropdown-trigger]');
      if (t) t.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-mn-dropdown-trigger]');
    var dropdown = trigger && trigger.closest('.mn-dropdown');
    closeDropdowns(dropdown);
    if (dropdown) {
      var open = dropdown.classList.toggle('is-open');
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  });
  // setas ↑ ↓ percorrem os itens de um menu aberto
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var dropdown = e.target.closest && e.target.closest('.mn-dropdown.is-open');
    if (!dropdown) return;
    var items = Array.prototype.filter.call(
      dropdown.querySelectorAll('.mn-dropdown-item'),
      visible,
    );
    if (!items.length) return;
    e.preventDefault();
    var idx = items.indexOf(document.activeElement);
    var next =
      e.key === 'ArrowDown' ? (idx + 1) % items.length : idx <= 0 ? items.length - 1 : idx - 1;
    items[next].focus();
  });

  // ---- Tabs (.mn-nav-tabs / .mn-nav-pills com data-mn-tab-target) ----
  function selectTab(link, focus) {
    var group = link.closest('[data-mn-tab-group]') || document;
    group.querySelectorAll('[data-mn-tab-target]').forEach(function (l) {
      var on = l === link;
      l.classList.toggle('is-active', on);
      l.setAttribute('aria-selected', on ? 'true' : 'false');
      l.setAttribute('tabindex', on ? '0' : '-1');
    });
    group.querySelectorAll('.mn-tab-panel').forEach(function (p) {
      p.classList.remove('is-active');
    });
    var target = document.querySelector(link.getAttribute('data-mn-tab-target'));
    if (target) target.classList.add('is-active');
    if (focus) link.focus();
  }
  document.addEventListener('click', function (e) {
    var link = e.target.closest('[data-mn-tab-target]');
    if (!link) return;
    e.preventDefault();
    selectTab(link, false);
  });
  document.addEventListener('keydown', function (e) {
    var link = e.target.closest && e.target.closest('[data-mn-tab-target]');
    if (!link || ['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) === -1) return;
    var list = link.parentNode.closest('.mn-nav-tabs, .mn-nav-pills') || link.parentNode;
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[data-mn-tab-target]'));
    var i = tabs.indexOf(link);
    var next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? tabs.length - 1
          : e.key === 'ArrowRight'
            ? (i + 1) % tabs.length
            : (i - 1 + tabs.length) % tabs.length;
    e.preventDefault();
    selectTab(tabs[next], true);
  });

  // ---- Accordion ----
  document.addEventListener('click', function (e) {
    var header = e.target.closest('.mn-accordion-header');
    if (!header) return;
    var open = header.closest('.mn-accordion-item').classList.toggle('is-open');
    header.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // ---- Modal ----
  // Abre com data-mn-modal-open="#id" ou MaringaDS.openModal('#id'). Foco vai para o modal,
  // fica preso nele enquanto aberto (Tab/Shift+Tab) e volta para quem abriu ao fechar.
  function openModal(target, opener) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    // v1.4.0: abrir um modal já aberto não faz nada (antes trocava o elemento que recebe o foco de volta —
    // o que acontecia com frameworks que chamam openModal duas vezes, como o StrictMode do React)
    if (!el || el.classList.contains('is-open')) return;
    el._mnReturnFocus = opener || document.activeElement;
    el.classList.add('is-open');
    document.body.classList.add('mn-modal-open');
    var dialog = el.querySelector('.mn-modal') || el;
    if (!dialog.hasAttribute('role')) dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    var title = dialog.querySelector('.mn-modal-title');
    if (title && !dialog.hasAttribute('aria-labelledby'))
      dialog.setAttribute('aria-labelledby', ensureId(title, 'mn-modal-title'));
    var first =
      dialog.querySelector('[autofocus]') ||
      Array.prototype.filter.call(dialog.querySelectorAll(FOCUSABLE), function (f) {
        return !f.classList.contains('mn-modal-close') && visible(f);
      })[0] ||
      dialog.querySelector('.mn-modal-close');
    if (first) first.focus();
    else {
      dialog.setAttribute('tabindex', '-1');
      dialog.focus();
    }
    emit('mn:modalopen', { element: el });
  }
  function closeModal(target) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el || !el.classList.contains('is-open')) return;
    el.classList.remove('is-open');
    if (!document.querySelector('.mn-modal-overlay.is-open'))
      document.body.classList.remove('mn-modal-open');
    var back = el._mnReturnFocus;
    el._mnReturnFocus = null;
    if (back && back.focus && document.contains(back)) back.focus();
    // v1.4.0: avisa quem controla o modal por estado (React, Vue…) que ele foi fechado por Esc, clique fora ou botão
    emit('mn:modalclose', { element: el });
  }
  function topModal() {
    var open = document.querySelectorAll('.mn-modal-overlay.is-open');
    return open.length ? open[open.length - 1] : null;
  }
  document.addEventListener('click', function (e) {
    var openTrigger = e.target.closest('[data-mn-modal-open]');
    if (openTrigger) openModal(openTrigger.getAttribute('data-mn-modal-open'), openTrigger);
    var closeTrigger = e.target.closest('[data-mn-modal-close]');
    if (closeTrigger) closeModal(closeTrigger.closest('.mn-modal-overlay'));
    // fecha ao clicar no overlay (fora do .mn-modal)
    if (
      e.target.classList &&
      e.target.classList.contains('mn-modal-overlay') &&
      !e.target.hasAttribute('data-mn-static')
    )
      closeModal(e.target);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var overlay = topModal();
    if (!overlay) return;
    var items = Array.prototype.filter.call(overlay.querySelectorAll(FOCUSABLE), visible);
    if (!items.length) return;
    var first = items[0],
      last = items[items.length - 1];
    if (!overlay.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  // ---- Toast ----
  // Uso: MaringaDS.toast({kind:'success', title:'Salvo', body:'...'})
  function ensureToastContainer() {
    var c = document.querySelector('.mn-toast-container');
    if (!c) {
      c = document.createElement('div');
      c.className = 'mn-toast-container';
      document.body.appendChild(c);
    }
    c.setAttribute('aria-live', 'polite');
    return c;
  }

  function toast(opts) {
    opts = opts || {};
    var kind = opts.kind || 'info';
    var icon = { success: '✓', danger: '!', warning: '!', info: 'i' }[kind] || 'i';
    var el = document.createElement('div');
    el.className = 'mn-toast mn-toast-' + kind;
    el.setAttribute('role', kind === 'danger' ? 'alert' : 'status');
    // Montado com textContent (não innerHTML) para nunca interpretar HTML vindo de dados do usuário.
    var iconEl = document.createElement('span');
    iconEl.className = 'mn-toast-icon';
    iconEl.setAttribute('aria-hidden', 'true');
    iconEl.textContent = icon;
    var bodyEl = document.createElement('div');
    bodyEl.className = 'mn-toast-body';
    if (opts.title) {
      var titleEl = document.createElement('span');
      titleEl.className = 'mn-toast-title';
      titleEl.textContent = opts.title;
      bodyEl.appendChild(titleEl);
    }
    if (opts.body) bodyEl.appendChild(document.createTextNode(opts.body));
    var closeEl = document.createElement('button');
    closeEl.type = 'button';
    closeEl.className = 'mn-toast-close';
    closeEl.setAttribute('aria-label', 'Fechar');
    closeEl.textContent = '✕';
    el.appendChild(iconEl);
    el.appendChild(bodyEl);
    el.appendChild(closeEl);
    ensureToastContainer().appendChild(el);
    var timer = setTimeout(remove, opts.duration || 5000);
    closeEl.addEventListener('click', remove);
    function remove() {
      clearTimeout(timer);
      el.remove();
    }
    return el;
  }

  // ---- Tema (claro/escuro) e densidade (confortável/compacta) ----
  // A preferência fica em localStorage ("mn-theme" / "mn-density") e vale para todas as
  // páginas do mesmo endereço. Para evitar o "piscar" do tema claro, coloque no <head>:
  // <script>try{var t=localStorage.getItem('mn-theme');if(t)document.documentElement.setAttribute('data-theme',t);}catch(e){}<\/script>
  function emit(name, detail) {
    try {
      document.dispatchEvent(new CustomEvent(name, { detail: detail }));
    } catch (e) {}
  }
  function setTheme(theme) {
    theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('mn-theme', theme);
    } catch (e) {}
    document.querySelectorAll('[data-mn-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    });
    emit('mn:themechange', { theme: theme });
  }
  function getTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function setDensity(density) {
    if (density === 'compact') document.documentElement.setAttribute('data-density', 'compact');
    else document.documentElement.removeAttribute('data-density');
    try {
      localStorage.setItem('mn-density', density === 'compact' ? 'compact' : 'comfortable');
    } catch (e) {}
    emit('mn:densitychange', { density: density === 'compact' ? 'compact' : 'comfortable' });
  }
  function initFromStorage() {
    try {
      var t = localStorage.getItem('mn-theme');
      var d = localStorage.getItem('mn-density');
      if (t) document.documentElement.setAttribute('data-theme', t);
      if (d === 'compact') document.documentElement.setAttribute('data-density', 'compact');
    } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-mn-theme-toggle]'))
      setTheme(getTheme() === 'dark' ? 'light' : 'dark');
    if (e.target.closest('[data-mn-density-toggle]')) {
      setDensity(
        document.documentElement.getAttribute('data-density') === 'compact'
          ? 'comfortable'
          : 'compact',
      );
    }
  });
  initFromStorage();

  // ---- Sidebar em telas pequenas (v1.1.0) ----
  // Botão: <button class="mn-btn mn-btn-outline mn-btn-icon mn-sidebar-toggle" data-mn-sidebar-toggle aria-controls="..." aria-expanded="false">
  document.addEventListener('click', function (e) {
    // v1.4.0: tocar num link da gaveta aberta fecha a gaveta (aplicações de página única não recarregam a página)
    var navLink = e.target.closest('.mn-app.is-sidebar-open .mn-sidebar a[href]');
    if (navLink) {
      var openApp = navLink.closest('.mn-app');
      openApp.classList.remove('is-sidebar-open');
      openApp.querySelectorAll('[data-mn-sidebar-toggle]').forEach(function (b) {
        b.setAttribute('aria-expanded', 'false');
      });
      return;
    }
    var toggle = e.target.closest('[data-mn-sidebar-toggle]');
    var backdrop = e.target.closest('.mn-sidebar-backdrop');
    if (!toggle && !backdrop) return;
    var app = (toggle || backdrop).closest('.mn-app');
    if (!app) return;
    var open = toggle ? !app.classList.contains('is-sidebar-open') : false;
    app.classList.toggle('is-sidebar-open', open);
    app.querySelectorAll('[data-mn-sidebar-toggle]').forEach(function (b) {
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  // ---- Menu do site em telas pequenas (v1.2.0) ----
  // <button class="mn-btn mn-btn-outline mn-site-nav-toggle" data-mn-nav-toggle aria-controls="nav" aria-expanded="false">Menu</button>
  document.addEventListener('click', function (e) {
    // tocar num link do menu aberto fecha o menu (navegação na mesma página)
    var navLink = e.target.closest('.mn-site-header.is-nav-open .mn-site-nav a');
    if (navLink) {
      var h = navLink.closest('.mn-site-header');
      h.classList.remove('is-nav-open');
      var tb = h.querySelector('[data-mn-nav-toggle]');
      if (tb) tb.setAttribute('aria-expanded', 'false');
    }
    var toggle = e.target.closest('[data-mn-nav-toggle]');
    if (!toggle) return;
    var header = toggle.closest('.mn-site-header');
    if (!header) return;
    var open = header.classList.toggle('is-nav-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // ---- Esc fecha o que estiver aberto (modal do topo, menus e gavetas) ----
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var modal = topModal();
    if (modal) {
      closeModal(modal);
      return;
    }
    var dd = document.querySelector('.mn-dropdown.is-open');
    if (dd) {
      closeDropdowns(null);
      var t = dd.querySelector('[data-mn-dropdown-trigger]');
      if (t && dd.contains(document.activeElement)) t.focus();
    }
    document.querySelectorAll('.mn-app.is-sidebar-open').forEach(function (a) {
      a.classList.remove('is-sidebar-open');
      // v1.4.0: o botão de menu também volta a aria-expanded="false" (antes ficava "true" depois do Esc)
      a.querySelectorAll('[data-mn-sidebar-toggle]').forEach(function (b) {
        b.setAttribute('aria-expanded', 'false');
      });
    });
    document.querySelectorAll('.mn-site-header.is-nav-open').forEach(function (h) {
      h.classList.remove('is-nav-open');
      var b = h.querySelector('[data-mn-nav-toggle]');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  });

  // ---- Mostrar/ocultar senha (v1.1.0) ----
  // <div class="mn-input-group"><input type="password" id="senha" class="mn-input">
  //   <button type="button" class="mn-input-addon" data-mn-password-toggle="#senha">Mostrar</button></div>
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-mn-password-toggle]');
    if (!btn) return;
    var input = document.querySelector(btn.getAttribute('data-mn-password-toggle'));
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Ocultar' : 'Mostrar';
    btn.setAttribute('aria-pressed', show ? 'true' : 'false');
  });

  // ---- Fechar banner/alerta (v1.2.0) ----
  // <div class="mn-banner" data-mn-dismiss-key="aviso-manutencao"> … <button class="mn-banner-close" data-mn-dismiss aria-label="Fechar aviso">✕</button></div>
  // Com data-mn-dismiss-key, o aviso continua fechado nas próximas visitas.
  function dismissKey(el) {
    return el.getAttribute('data-mn-dismiss-key');
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-mn-dismiss]');
    if (!btn) return;
    var box = btn.closest('[data-mn-dismissible], .mn-banner, .mn-alert, .mn-chip');
    if (!box) return;
    box.hidden = true;
    var key = dismissKey(box);
    if (key) {
      try {
        localStorage.setItem('mn-dismissed:' + key, '1');
      } catch (err) {}
    }
    emit('mn:dismiss', { element: box, key: key });
  });

  // ---- Botão em carregamento (v1.2.0) ----
  // MaringaDS.setLoading(botao, true, 'Salvando…') … MaringaDS.setLoading(botao, false)
  function setLoading(btn, loading, text) {
    if (!btn) return;
    if (loading) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn._mnLabel = btn.innerHTML;
      btn._mnWasDisabled = btn.disabled;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      var spinner = document.createElement('span');
      spinner.className = 'mn-spinner';
      spinner.setAttribute('aria-hidden', 'true');
      btn.textContent = '';
      btn.appendChild(spinner);
      btn.appendChild(document.createTextNode(' ' + (text || 'Aguarde…')));
    } else if (btn.getAttribute('aria-busy') === 'true') {
      btn.innerHTML = btn._mnLabel;
      btn.disabled = !!btn._mnWasDisabled;
      btn.removeAttribute('aria-busy');
    }
  }

  // ---- Copiar para a área de transferência (v1.2.0) ----
  // <button data-mn-copy="#codigo">Copiar</button>  ou  <button data-mn-copy-text="texto">Copiar</button>
  function copy(text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch (e) {}
      ta.remove();
    }
    if (navigator.clipboard && window.isSecureContext)
      return navigator.clipboard.writeText(text).catch(fallback);
    fallback();
    return Promise.resolve();
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-mn-copy], [data-mn-copy-text]');
    if (!btn) return;
    var text = btn.getAttribute('data-mn-copy-text');
    if (text === null) {
      var src = document.querySelector(btn.getAttribute('data-mn-copy'));
      text = src
        ? src.value !== undefined && src.tagName !== 'PRE' && src.tagName !== 'CODE'
          ? src.value
          : src.textContent
        : '';
    }
    copy(text).then(function () {
      toast({
        kind: 'success',
        title: 'Copiado',
        body: 'Conteúdo copiado para a área de transferência.',
        duration: 2500,
      });
    });
  });

  // ---- Validação de formulário padronizada (v1.1.0) ----
  // <form class="mn-form" data-mn-validate novalidate> ... campos com required/pattern/type=email etc.
  // Mensagem personalizada opcional por campo: data-mn-error="Informe o CPF completo."
  // A validação usa as regras nativas do HTML; o servidor continua sendo a validação de verdade.
  var DEFAULT_MESSAGES = {
    valueMissing: 'Campo obrigatório.',
    typeMismatch: 'Formato inválido.',
    patternMismatch: 'Formato inválido.',
    tooShort: 'Texto muito curto.',
    tooLong: 'Texto muito longo.',
    rangeUnderflow: 'Valor abaixo do mínimo permitido.',
    rangeOverflow: 'Valor acima do máximo permitido.',
  };
  function fieldMessage(field) {
    if (field.getAttribute('data-mn-error')) return field.getAttribute('data-mn-error');
    var v = field.validity;
    for (var k in DEFAULT_MESSAGES) {
      if (v[k]) return DEFAULT_MESSAGES[k];
    }
    return field.validationMessage || 'Valor inválido.';
  }
  function errorEl(field) {
    var id = (field.id || field.name || 'campo') + '-erro';
    var group = field.closest('.mn-form-group') || field.parentNode;
    var el = group.querySelector('.mn-form-error[data-mn-generated]');
    if (!el) {
      el = document.createElement('div');
      el.className = 'mn-form-error';
      el.id = id;
      el.setAttribute('data-mn-generated', '');
      group.appendChild(el);
    }
    return el;
  }
  function validateField(field) {
    if (!field.willValidate) return true;
    var ok = field.checkValidity();
    var target = field.type === 'checkbox' || field.type === 'radio' ? null : field;
    if (ok) {
      if (target) target.classList.remove('is-invalid');
      field.removeAttribute('aria-invalid');
      // v1.2.0: procura a mensagem pelo id do próprio campo (antes podia apagar a de outro campo)
      var old = document.getElementById((field.id || field.name || 'campo') + '-erro');
      if (old && !old.hasAttribute('data-mn-generated')) old = null;
      if (old) {
        var rest = (field.getAttribute('aria-describedby') || '').split(' ').filter(function (x) {
          return x && x !== old.id;
        });
        if (rest.length) field.setAttribute('aria-describedby', rest.join(' '));
        else field.removeAttribute('aria-describedby');
        old.remove();
      }
      return true;
    }
    if (target) target.classList.add('is-invalid');
    field.setAttribute('aria-invalid', 'true');
    var el = errorEl(field);
    el.textContent = fieldMessage(field);
    var described = (field.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
    if (described.indexOf(el.id) === -1) {
      described.push(el.id);
      field.setAttribute('aria-describedby', described.join(' '));
    }
    return false;
  }
  document.addEventListener(
    'submit',
    function (e) {
      var form = e.target;
      if (!form.matches || !form.matches('form[data-mn-validate]')) return;
      var fields = Array.prototype.slice.call(form.elements);
      var firstInvalid = null;
      fields.forEach(function (f) {
        if (!validateField(f) && !firstInvalid) firstInvalid = f;
      });
      var summary = form.querySelector('[data-mn-error-summary]');
      if (firstInvalid) {
        // Seus próprios ouvintes de submit continuam sendo chamados: verifique e.defaultPrevented neles.
        e.preventDefault();
        if (summary) {
          summary.hidden = false;
        }
        firstInvalid.focus();
      } else if (summary) {
        summary.hidden = true;
      }
    },
    true,
  );
  // v1.2.0: se o campo perde o foco porque a pessoa está clicando em outro elemento, a revalidação
  // (que pode remover a mensagem de erro e mover o conteúdo) espera o clique terminar — senão o
  // conteúdo "pula" entre pressionar e soltar o botão e o clique erra o alvo.
  var pointerDown = false;
  var pendentes = [];
  document.addEventListener(
    'pointerdown',
    function () {
      pointerDown = true;
    },
    true,
  );
  document.addEventListener(
    'pointerup',
    function () {
      pointerDown = false;
      var lista = pendentes;
      pendentes = [];
      setTimeout(function () {
        lista.forEach(validateField);
      }, 0);
    },
    true,
  );
  document.addEventListener(
    'blur',
    function (e) {
      var f = e.target;
      if (!(
        f &&
        f.form &&
        f.form.matches('form[data-mn-validate]') &&
        f.getAttribute('aria-invalid') === 'true'
      ))
        return;
      if (pointerDown) {
        if (pendentes.indexOf(f) === -1) pendentes.push(f);
      } else validateField(f);
    },
    true,
  );
  document.addEventListener('change', function (e) {
    var f = e.target;
    if (!(
      f &&
      f.form &&
      f.form.matches('form[data-mn-validate]') &&
      f.getAttribute('aria-invalid') === 'true'
    ))
      return;
    // campo de texto dispara "change" ao perder o foco: durante um clique em outro elemento, espera o clique terminar
    if (pointerDown && f !== document.activeElement) {
      if (pendentes.indexOf(f) === -1) pendentes.push(f);
    } else validateField(f);
  });

  // ---- Simbologia: xadrez da faixa .mn-brand-pattern (v1.5) ----
  // Marca cada bloco com data-mn-tone="a|b" pelo número REAL de colunas (que muda com a largura),
  // para o modo bicolor alternar azul e verde em xadrez. Sem JS, o CSS alterna pela posição.
  function layoutPatterns(root) {
    var scope = root || document;
    var grids = Array.prototype.slice.call(scope.querySelectorAll('.mn-brand-pattern'));
    if (scope.classList && scope.classList.contains('mn-brand-pattern')) grids.push(scope);
    grids.forEach(function (grid) {
      // visível: lista de larguras ("80px 80px …"); oculto (aba fechada): valor declarado "repeat(6, …)"
      var tpl = getComputedStyle(grid).gridTemplateColumns;
      var rep = /^repeat\((\d+)\s*,/.exec(tpl);
      var cols = rep ? parseInt(rep[1], 10) : tpl.split(' ').filter(Boolean).length || 1;
      Array.prototype.forEach.call(grid.children, function (tile, i) {
        var tone = (Math.floor(i / cols) + (i % cols)) % 2 ? 'b' : 'a';
        if (tile.getAttribute('data-mn-tone') !== tone) tile.setAttribute('data-mn-tone', tone);
      });
    });
  }
  var patternTimer;
  window.addEventListener('resize', function () {
    clearTimeout(patternTimer);
    patternTimer = setTimeout(function () {
      layoutPatterns(document);
    }, 150);
  });

  // ---- Filtros secundários recolhíveis em telas pequenas (v1.5.0) ----
  // <form class="mn-filter-bar"> … campos secundários com .mn-filter-advanced …
  //   <button type="button" class="mn-btn mn-btn-outline mn-filter-toggle" data-mn-filter-toggle aria-expanded="false">
  //     Filtros <span class="mn-badge mn-badge-primary" data-mn-filter-count hidden></span></button>
  // No celular a busca fica sempre visível e os demais filtros abrem pelo botão, que mostra quantos estão ativos.
  function filterCount(bar) {
    var n = 0;
    bar.querySelectorAll('.mn-filter-advanced').forEach(function (g) {
      g.querySelectorAll('input, select, textarea').forEach(function (f) {
        if (f.type === 'checkbox' || f.type === 'radio') {
          if (f.checked) n++;
        } else if (String(f.value).trim() !== '') n++;
      });
    });
    bar.querySelectorAll('[data-mn-filter-count]').forEach(function (c) {
      c.textContent = n;
      c.hidden = n === 0;
    });
    bar.querySelectorAll('[data-mn-filter-toggle]').forEach(function (t) {
      t.setAttribute('aria-label', n ? 'Filtros, ' + n + ' ativo' + (n > 1 ? 's' : '') : 'Filtros');
    });
    return n;
  }
  document.addEventListener('click', function (e) {
    var toggle = e.target.closest('[data-mn-filter-toggle]');
    if (!toggle) return;
    var bar = toggle.closest('.mn-filter-bar');
    if (!bar) return;
    var open = bar.classList.toggle('is-filters-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var first = bar.querySelector('.mn-filter-advanced input, .mn-filter-advanced select');
      if (first) first.focus();
    }
  });
  ['change', 'input'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var bar = e.target.closest && e.target.closest('.mn-filter-bar');
      if (bar && bar.querySelector('[data-mn-filter-count]')) filterCount(bar);
    });
  });
  document.addEventListener('reset', function (e) {
    var bar = e.target.closest && e.target.closest('.mn-filter-bar');
    if (bar)
      setTimeout(function () {
        filterCount(bar);
      }, 0);
  });

  // ---- Atributos ARIA iniciais (abas, accordion, dropdown, avisos já fechados) ----
  function init(root) {
    root = root || document;
    root.querySelectorAll('.mn-nav-tabs, .mn-nav-pills').forEach(function (list) {
      var links = list.querySelectorAll('[data-mn-tab-target]');
      if (!links.length) return;
      list.setAttribute('role', 'tablist');
      links.forEach(function (l) {
        var on = l.classList.contains('is-active');
        l.setAttribute('role', 'tab');
        l.setAttribute('aria-selected', on ? 'true' : 'false');
        l.setAttribute('tabindex', on ? '0' : '-1');
        var panel = document.querySelector(l.getAttribute('data-mn-tab-target'));
        if (panel) {
          l.setAttribute('aria-controls', ensureId(panel, 'mn-panel'));
          panel.setAttribute('role', 'tabpanel');
          panel.setAttribute('aria-labelledby', ensureId(l, 'mn-tab'));
        }
      });
    });
    root.querySelectorAll('.mn-accordion-header').forEach(function (h) {
      var item = h.closest('.mn-accordion-item');
      h.setAttribute(
        'aria-expanded',
        item && item.classList.contains('is-open') ? 'true' : 'false',
      );
      var body = item && item.querySelector('.mn-accordion-body');
      if (body) h.setAttribute('aria-controls', ensureId(body, 'mn-acc'));
    });
    root.querySelectorAll('[data-mn-dropdown-trigger]').forEach(function (t) {
      t.setAttribute('aria-haspopup', 'true');
      if (!t.hasAttribute('aria-expanded')) t.setAttribute('aria-expanded', 'false');
    });
    root.querySelectorAll('[data-mn-dismiss-key]').forEach(function (el) {
      try {
        if (localStorage.getItem('mn-dismissed:' + dismissKey(el)) === '1') el.hidden = true;
      } catch (e) {}
    });
    root.querySelectorAll('[data-mn-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', getTheme() === 'dark' ? 'true' : 'false');
    });
    root.querySelectorAll('.mn-filter-bar').forEach(function (bar) {
      bar.querySelectorAll('[data-mn-filter-toggle]').forEach(function (t) {
        var alvo = bar.querySelector('.mn-filter-advanced');
        if (alvo) t.setAttribute('aria-controls', ensureId(alvo, 'mn-filtros'));
        if (!t.hasAttribute('aria-expanded')) t.setAttribute('aria-expanded', 'false');
      });
      if (bar.querySelector('[data-mn-filter-count]')) filterCount(bar);
    });
    layoutPatterns(root);
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () {
      init(document);
    });
  else init(document);

  window.MaringaDS = {
    version: '1.5.0',
    init: init,
    toast: toast,
    setTheme: setTheme,
    getTheme: getTheme,
    setDensity: setDensity,
    validateField: validateField,
    openModal: openModal,
    closeModal: closeModal,
    setLoading: setLoading,
    copy: copy,
  };
})();
