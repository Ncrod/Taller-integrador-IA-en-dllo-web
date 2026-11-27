/* ==========================================================================
   BookHub · Fase 2 · dashboard.js
   Menú hamburguesa reutilizable (sin librerías).

   Contrato de marcado:
   - Botón:   [data-sidebar-toggle] con aria-controls="<id del sidebar>"
              y aria-expanded="false".
   - Icono:   un elemento dentro del botón con [data-sidebar-icon].
   - Sidebar: el elemento cuyo id coincide con aria-controls.

   Opciones opcionales (atributos data-* en el botón):
   - data-sidebar-breakpoint="(min-width: 60rem)"  desde ahí el sidebar es fijo
   - data-icon-closed="☰"   data-icon-open="×"
   ========================================================================== */

(function () {
  "use strict";

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

  var DEFAULTS = {
    breakpoint: "(min-width: 60rem)",
    iconClosed: "\u2630", // ☰
    iconOpen: "\u00D7",   // ×
    openClass: "is-open",
    bodyClass: "sidebar-open"
  };

  class SidebarToggle {
    constructor(toggle, sidebar, options) {
      this.toggle = toggle;
      this.sidebar = sidebar;
      this.options = Object.assign({}, DEFAULTS, options);
      this.icon = toggle.querySelector("[data-sidebar-icon]");
      this.desktopQuery = window.matchMedia(this.options.breakpoint);

      this.bindEvents();

      // Sincroniza el estado inicial (por defecto: cerrado)
      this.setState(
        toggle.getAttribute("aria-expanded") === "true" && !this.isDesktop()
      );
    }

    /* Crea una instancia por cada botón [data-sidebar-toggle] de la página */
    static initAll(root) {
      var toggles = (root || document).querySelectorAll("[data-sidebar-toggle]");
      return Array.prototype.map.call(toggles, function (toggle) {
        var sidebar = document.getElementById(toggle.getAttribute("aria-controls"));
        if (!sidebar) {
          return null;
        }
        var data = toggle.dataset;
        var options = {};
        if (data.sidebarBreakpoint) { options.breakpoint = data.sidebarBreakpoint; }
        if (data.iconClosed) { options.iconClosed = data.iconClosed; }
        if (data.iconOpen) { options.iconOpen = data.iconOpen; }
        return new SidebarToggle(toggle, sidebar, options);
      }).filter(Boolean);
    }

    isDesktop() {
      return this.desktopQuery.matches;
    }

    isOpen() {
      return this.toggle.getAttribute("aria-expanded") === "true";
    }

    /* Única función que cambia el estado: atributos, clases e icono */
    setState(open) {
      this.toggle.setAttribute("aria-expanded", String(open));
      this.sidebar.classList.toggle(this.options.openClass, open);
      document.body.classList.toggle(this.options.bodyClass, open);
      if (this.icon) {
        this.icon.textContent = open ? this.options.iconOpen : this.options.iconClosed;
      }
    }

    open() {
      if (this.isDesktop() || this.isOpen()) {
        return;
      }
      this.setState(true);
      // El foco entra al menú para quien navega con teclado
      var first = this.sidebar.querySelector(FOCUSABLE);
      if (first) {
        first.focus();
      }
    }

    close(returnFocus) {
      if (!this.isOpen()) {
        return;
      }
      this.setState(false);
      if (returnFocus) {
        this.toggle.focus();
      }
    }

    bindEvents() {
      var self = this;

      // 1. Clic en el botón: abre o cierra
      this.toggle.addEventListener("click", function () {
        if (self.isOpen()) {
          self.close(false);
        } else {
          self.open();
        }
      });

      // 2. Elegir una opción del menú lo cierra (solo en pantallas pequeñas)
      this.sidebar.addEventListener("click", function (event) {
        if (!self.isDesktop() && event.target.closest("a[href], [data-sidebar-close]")) {
          self.close(false);
        }
      });

      // 3. Clic fuera del sidebar y del botón lo cierra
      document.addEventListener("click", function (event) {
        if (
          self.isOpen() &&
          !self.isDesktop() &&
          !self.sidebar.contains(event.target) &&
          !self.toggle.contains(event.target)
        ) {
          self.close(false);
        }
      });

      // 4. Escape lo cierra y devuelve el foco al botón
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && self.isOpen() && !self.isDesktop()) {
          self.close(true);
        }
      });

      // 5. Si el foco con Tab sale del menú hacia el contenido, se cierra
      function handleFocusOut(event) {
        var next = event.relatedTarget;
        if (
          self.isOpen() &&
          !self.isDesktop() &&
          next &&
          !self.sidebar.contains(next) &&
          next !== self.toggle
        ) {
          self.close(false);
        }
      }
      this.sidebar.addEventListener("focusout", handleFocusOut);
      this.toggle.addEventListener("focusout", handleFocusOut);

      // 6. Al pasar a escritorio el sidebar es fijo: se restablece el estado
      function handleViewportChange(event) {
        if (event.matches) {
          self.setState(false);
        }
      }
      if (typeof this.desktopQuery.addEventListener === "function") {
        this.desktopQuery.addEventListener("change", handleViewportChange);
      } else if (typeof this.desktopQuery.addListener === "function") {
        this.desktopQuery.addListener(handleViewportChange);
      }
    }
  }

  // Disponible para reutilizarlo en otras vistas
  window.BookHub = window.BookHub || {};
  window.BookHub.SidebarToggle = SidebarToggle;

  SidebarToggle.initAll();
})();