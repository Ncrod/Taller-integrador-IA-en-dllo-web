/* ==========================================================================
   BookHub · script.js
   JavaScript vanilla, sin librerías.
   1. Menú móvil (aria-expanded, cierre con Escape)
   2. Validación del formulario de suscripción (simulada, no envía datos)
   3. Año automático en el footer
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Menú móvil
     ------------------------------------------------------------------------ */
  var header = document.getElementById("site-header");
  var navToggle = document.getElementById("nav-toggle");
  var navList = document.getElementById("nav-list");
  var desktopQuery = window.matchMedia("(min-width: 60rem)");

  function isMenuOpen() {
    return navToggle.getAttribute("aria-expanded") === "true";
  }

  function openMenu() {
    navToggle.setAttribute("aria-expanded", "true");
  }

  function closeMenu(returnFocus) {
    navToggle.setAttribute("aria-expanded", "false");
    if (returnFocus) {
      navToggle.focus();
    }
  }

  if (header && navToggle && navList) {
    navToggle.addEventListener("click", function () {
      if (isMenuOpen()) {
        closeMenu(false);
      } else {
        openMenu();
      }
    });

    // Escape cierra el menú; si el foco estaba dentro, vuelve al botón
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || !isMenuOpen()) {
        return;
      }
      var focusInsideHeader = header.contains(document.activeElement);
      closeMenu(focusInsideHeader);
    });

    // Al elegir un enlace del menú, se cierra para mostrar la sección
    navList.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        closeMenu(false);
      }
    });

    // Un clic fuera del header también lo cierra
    document.addEventListener("click", function (event) {
      if (isMenuOpen() && !header.contains(event.target)) {
        closeMenu(false);
      }
    });

    // Al pasar a escritorio, el menú se muestra siempre: se restablece el estado
    function handleViewportChange(event) {
      if (event.matches && isMenuOpen()) {
        closeMenu(false);
      }
    }

    if (typeof desktopQuery.addEventListener === "function") {
      desktopQuery.addEventListener("change", handleViewportChange);
    } else if (typeof desktopQuery.addListener === "function") {
      desktopQuery.addListener(handleViewportChange);
    }
  }

  /* ------------------------------------------------------------------------
     2. Formulario de suscripción (simulado)
     ------------------------------------------------------------------------ */
  var form = document.getElementById("subscription-form");

  if (form) {
    var nameInput = document.getElementById("input-nombre");
    var emailInput = document.getElementById("input-correo");
    var nameError = document.getElementById("error-nombre");
    var emailError = document.getElementById("error-correo");
    var status = document.getElementById("subscription-status");

    // Formato razonable de correo: algo@dominio.ext
    var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function getNameMessage(value) {
      if (value.length === 0) {
        return "Escribe tu nombre.";
      }
      if (value.length < 2) {
        return "El nombre debe tener al menos 2 caracteres.";
      }
      return "";
    }

    function getEmailMessage(value) {
      if (value.length === 0) {
        return "Escribe tu correo electrónico.";
      }
      if (!EMAIL_PATTERN.test(value)) {
        return "Escribe un correo válido, por ejemplo nombre@correo.com.";
      }
      return "";
    }

    function showFieldError(input, errorElement, message) {
      errorElement.textContent = message;
      errorElement.hidden = false;
      input.setAttribute("aria-invalid", "true");
    }

    function clearFieldError(input, errorElement) {
      errorElement.textContent = "";
      errorElement.hidden = true;
      input.removeAttribute("aria-invalid");
    }

    // Valida un campo, actualiza su estado y devuelve true si es válido
    function validateField(input, errorElement, getMessage) {
      var message = getMessage(input.value.trim());
      if (message) {
        showFieldError(input, errorElement, message);
        return false;
      }
      clearFieldError(input, errorElement);
      return true;
    }

    // Mensajes en la región aria-live. Se vacía primero para que los lectores
    // de pantalla anuncien también un mensaje repetido.
    function setStatus(message, isError) {
      status.textContent = "";
      status.classList.toggle("is-error", Boolean(isError));
      if (message) {
        window.setTimeout(function () {
          status.textContent = message;
        }, 50);
      }
    }

    // Revalidación en vivo: solo después de que el campo ya mostró un error
    nameInput.addEventListener("input", function () {
      if (nameInput.getAttribute("aria-invalid") === "true") {
        validateField(nameInput, nameError, getNameMessage);
      }
    });

    emailInput.addEventListener("input", function () {
      if (emailInput.getAttribute("aria-invalid") === "true") {
        validateField(emailInput, emailError, getEmailMessage);
      }
    });

    nameInput.addEventListener("blur", function () {
      if (nameInput.value.trim() !== "") {
        validateField(nameInput, nameError, getNameMessage);
      }
    });

    emailInput.addEventListener("blur", function () {
      if (emailInput.value.trim() !== "") {
        validateField(emailInput, emailError, getEmailMessage);
      }
    });

    form.addEventListener("submit", function (event) {
      // Prototipo: nunca se envían datos reales
      event.preventDefault();

      var nameValid = validateField(nameInput, nameError, getNameMessage);
      var emailValid = validateField(emailInput, emailError, getEmailMessage);

      if (!nameValid || !emailValid) {
        setStatus("Revisa los campos marcados e inténtalo de nuevo.", true);
        (nameValid ? emailInput : nameInput).focus();
        return;
      }

      var firstName = nameInput.value.trim().split(/\s+/)[0];
      form.reset();
      setStatus(
        "¡Gracias, " + firstName + "! Pronto recibirás novedades y recomendaciones en tu correo.",
        false
      );
    });
  }

  /* ------------------------------------------------------------------------
     3. Año automático del footer
     ------------------------------------------------------------------------ */
  var yearElement = document.getElementById("current-year");

  if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
  }
})();