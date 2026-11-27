/* ==========================================================================
   BookHub · Fase 5 · app.js
   Paso 3: carga de datos, persistencia, renderizado, búsqueda, filtros, KPIs
   y CRUD (agregar, editar y eliminar libros) sin recargar la página.
   JavaScript vanilla, sin dependencias (Chart.js se usará en un paso posterior).
   Depende de: validacion.js (expone validarLibros) y de los ids de index.html.
   ========================================================================== */

"use strict";

/* --------------------------------------------------------------------------
   1. Constantes y estado global
   -------------------------------------------------------------------------- */

// Clave con la que se guarda el catálogo en localStorage
const CLAVE_STORAGE = "bookhub_libros";

// Arreglo original del catálogo: es la única fuente de datos.
// Los filtros siempre parten de él; nunca de una lista ya filtrada.
let libros = [];

// Campos del formulario que se validan y muestran errores (name de cada control).
// Cada uno tiene un <span id="error-<name>"> en el HTML.
const CAMPOS_FORMULARIO = [
  "codigo",
  "titulo",
  "categoria",
  "precio",
  "stock",
  "stockMinimo",
  "autor",
  "editorial",
  "isbn",
  "anioPublicacion"
];

// Límites de validación
// ANIO_MINIMO y ANIO_MAXIMO se reutilizan de validacion.js (variables globales).
// Se eliminaron de aqui: declararlas de nuevo con const provocaba un SyntaxError en el navegador.
const MENSAJE_OBLIGATORIO = "Este campo es obligatorio.";

/* ---- Paso 4 · Gráfico: variables auxiliares ---- */

// Las 6 categorías válidas, en el orden en que se muestran en el gráfico
const GRAFICO_CATEGORIAS = [
  "Literatura",
  "Ciencia y tecnología",
  "Educación",
  "Historia",
  "Infantil y juvenil",
  "Desarrollo personal"
];

// Colores de la paleta de BookHub
const GRAFICO_COLORES = {
  verde: "#1F4D47",      // color principal de las barras
  terracota: "#B5472F",  // barra bajo el cursor
  tinta: "#1F2A2E",      // textos principales
  pizarra: "#5B6468",    // textos secundarios
  borde: "#E2D9C8"       // líneas de la cuadrícula
};

// Instancia única del gráfico (se crea la primera vez y luego solo se actualiza)
let graficoCategorias = null;

// Estado del CRUD
let idEnEdicion = null;      // id del libro que se edita (null = modo agregar)
let libroPorEliminar = null; // libro pendiente de confirmar su eliminación
let origenModalLibro = null; // elemento que abrió el modal del formulario
let origenConfirmar = null;  // elemento que abrió el modal de confirmación
let origenPendiente = null;  // botón que pidió la acción actual (lo fijan los clics)
let temporizadorToast = null;

// Formateador de moneda: pesos colombianos sin decimales
const formateadorCOP = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

// Referencias al DOM (se asignan al iniciar)
const el = {};

/* --------------------------------------------------------------------------
   2. Ayudas
   -------------------------------------------------------------------------- */

/**
 * Da formato de pesos colombianos a un valor numérico. Ej.: 1250000 → "$ 1.250.000"
 */
function formatearCOP(valor) {
  const numero = Number(valor);
  return formateadorCOP.format(Number.isFinite(numero) ? numero : 0);
}

/**
 * Devuelve el estado de inventario de un libro:
 *  - Agotado: stock igual a 0
 *  - Stock bajo: stock mayor que 0 y menor o igual al stockMinimo
 *  - Disponible: stock mayor que el stockMinimo
 * `clave` coincide con los valores del select #filtro-estado.
 */
function calcularEstado(libro) {
  const stock = Number(libro.stock);
  const minimo = Number(libro.stockMinimo);

  if (stock === 0) {
    return { clave: "agotado", etiqueta: "Agotado", clase: "badge-out" };
  }
  if (stock > 0 && stock <= minimo) {
    return { clave: "stock-bajo", etiqueta: "Stock bajo", clase: "badge-low" };
  }
  return { clave: "disponible", etiqueta: "Disponible", clase: "badge-available" };
}

/**
 * Normaliza un texto para comparar: minúsculas y sin tildes.
 */
function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Crea un elemento con clase y texto (siempre con textContent, nunca innerHTML).
 */
function crearElemento(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

/**
 * Muestra el bloque #mensaje-error con un título y un texto.
 */
function mostrarError(titulo, texto) {
  if (!el.mensajeError) return;
  const tituloEl = el.mensajeError.querySelector(".message-error-title");
  const textoEl = el.mensajeError.querySelector(".message-error-text");
  if (tituloEl) tituloEl.textContent = titulo;
  if (textoEl) textoEl.textContent = texto;
  el.mensajeError.hidden = false;
}

/**
 * Muestra un aviso breve en #toast (región aria-live).
 * tipo: "success" (por defecto) o "error".
 */
function mostrarToast(texto, tipo = "success") {
  clearTimeout(temporizadorToast);

  el.toast.classList.remove("is-success", "is-error", "is-visible");
  el.toast.textContent = "";
  el.toast.classList.add(tipo === "error" ? "is-error" : "is-success");

  // El texto se escribe un instante después de hacer visible el aviso para que
  // los lectores de pantalla lo anuncien de forma fiable.
  el.toast.classList.add("is-visible");
  setTimeout(() => {
    el.toast.textContent = texto;
  }, 50);

  temporizadorToast = setTimeout(
    () => el.toast.classList.remove("is-visible"),
    tipo === "error" ? 6000 : 4000
  );
}

/**
 * Deja solo los dígitos de un texto (para comparar ISBN con o sin guiones).
 */
function soloDigitos(texto) {
  return String(texto ?? "").replace(/\D/g, "");
}

/**
 * Convierte un texto en entero. Devuelve NaN si está vacío o no es un entero.
 */
function aEntero(texto) {
  const limpio = String(texto ?? "").trim();
  if (limpio === "") return NaN;
  const numero = Number(limpio);
  return Number.isInteger(numero) ? numero : NaN;
}

/**
 * Comprueba el dígito de control de un ISBN-13 (13 dígitos, pesos 1 y 3).
 */
function esIsbn13Valido(digitos) {
  if (!/^\d{13}$/.test(digitos)) return false;
  let suma = 0;
  for (let i = 0; i < 12; i++) {
    suma += Number(digitos[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const control = (10 - (suma % 10)) % 10;
  return control === Number(digitos[12]);
}

/**
 * Devuelve el id numérico siguiente al mayor existente.
 */
function siguienteId() {
  const ids = libros.map((libro) => Number(libro.id)).filter(Number.isFinite);
  return (ids.length ? Math.max(...ids) : 0) + 1;
}

/**
 * Sugiere el código siguiente al mayor existente: "LIB" + tres dígitos.
 */
function siguienteCodigo() {
  const numeros = libros
    .map((libro) => /^LIB(\d+)$/i.exec(String(libro.codigo ?? "")))
    .filter(Boolean)
    .map((coincidencia) => Number(coincidencia[1]));
  const siguiente = (numeros.length ? Math.max(...numeros) : 0) + 1;
  return "LIB" + String(siguiente).padStart(3, "0");
}

/* --------------------------------------------------------------------------
   3. Carga y persistencia
   -------------------------------------------------------------------------- */

/**
 * Lee el catálogo guardado. Devuelve el arreglo, o null si no hay datos
 * guardados o no son válidos.
 */
function leerLibrosGuardados() {
  try {
    const crudo = localStorage.getItem(CLAVE_STORAGE);
    if (crudo === null) return null;

    const datos = JSON.parse(crudo);
    const esValido =
      Array.isArray(datos) &&
      datos.every((item) => item !== null && typeof item === "object" && !Array.isArray(item));

    return esValido ? datos : null;
  } catch (error) {
    console.warn("Los datos guardados en localStorage no son válidos:", error);
    return null;
  }
}

/**
 * Carga el catálogo: primero desde localStorage; si no hay datos válidos,
 * desde libros.json (y los guarda). Si todo falla, avisa sin romper la página.
 */
async function cargarLibros() {
  const guardados = leerLibrosGuardados();

  if (guardados) {
    libros = guardados;
  } else {
    try {
      const respuesta = await fetch("libros.json");
      if (!respuesta.ok) {
        throw new Error("HTTP " + respuesta.status);
      }
      const datos = await respuesta.json();
      if (!Array.isArray(datos)) {
        throw new Error("libros.json debe contener un arreglo de libros");
      }
      libros = datos;
      guardarLibros();
    } catch (error) {
      console.error("No se pudo cargar libros.json:", error);
      libros = [];
      mostrarError(
        "No se pudo cargar el catálogo",
        "Verifica que el archivo libros.json esté disponible y que abras la aplicación desde un servidor local. Luego recarga la página."
      );
      return;
    }
  }

  validarDatosCargados();
}

/**
 * Ejecuta validarLibros() (de validacion.js) sobre los datos cargados.
 * Si hay errores, los muestra en consola y avisa; la aplicación continúa.
 */
function validarDatosCargados() {
  if (typeof validarLibros !== "function") {
    console.warn("validarLibros() no está disponible: se omite la validación.");
    return;
  }

  try {
    const errores = extraerErrores(validarLibros(libros));

    if (errores.length > 0) {
      console.error("Errores de validación en los datos (" + errores.length + "):", errores);
      mostrarError(
        "Datos con inconsistencias",
        "Se encontraron " + errores.length + " errores de validación en los datos cargados. Revisa la consola del navegador para ver el detalle; la aplicación sigue funcionando."
      );
    }
  } catch (error) {
    console.error("Falló la validación de los datos:", error);
  }
}

/**
 * Normaliza el resultado de validarLibros() a un arreglo de errores.
 * Admite que devuelva un arreglo o un objeto con la propiedad `errores`.
 */
function extraerErrores(resultado) {
  if (Array.isArray(resultado)) return resultado;
  if (resultado && Array.isArray(resultado.errores)) return resultado.errores;
  return [];
}

/**
 * Guarda el arreglo `libros` en localStorage.
 * Devuelve true si se guardó; false si el navegador no lo permitió.
 */
function guardarLibros() {
  try {
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify(libros));
    return true;
  } catch (error) {
    console.error("No se pudo guardar el catálogo en localStorage:", error);
    return false;
  }
}

/* --------------------------------------------------------------------------
   4. Renderizado
   -------------------------------------------------------------------------- */

/**
 * Construye la tarjeta (li > article) de un libro con createElement y textContent.
 */
function crearTarjetaLibro(libro) {
  const estado = calcularEstado(libro);
  const activo = libro.activo === true;

  const item = document.createElement("li");
  const tarjeta = crearElemento("article", "book-card");
  if (!activo) tarjeta.classList.add("is-inactive");

  // Fila superior: código, estado y etiqueta de inactivo
  const superior = crearElemento("div", "book-card-top");
  superior.appendChild(crearElemento("span", "book-code", libro.codigo));
  superior.appendChild(crearElemento("span", "badge " + estado.clase, estado.etiqueta));
  if (!activo) {
    superior.appendChild(crearElemento("span", "book-inactive-label", "Inactivo"));
  }
  tarjeta.appendChild(superior);

  // Título
  tarjeta.appendChild(crearElemento("h3", "book-title", libro.titulo));

  // Categoría y año
  const meta = crearElemento("p", "book-meta");
  meta.appendChild(crearElemento("span", "book-category", libro.categoria));
  meta.appendChild(crearElemento("span", "book-year", String(libro.anioPublicacion)));
  tarjeta.appendChild(meta);

  // Autor, editorial e ISBN
  tarjeta.appendChild(crearElemento("p", "book-author", "Autor: " + libro.autor));
  tarjeta.appendChild(crearElemento("p", "book-publisher", "Editorial: " + libro.editorial));
  tarjeta.appendChild(crearElemento("p", "book-isbn", "ISBN: " + libro.isbn));

  // Precio y stock
  const pie = crearElemento("div", "book-footer");
  pie.appendChild(crearElemento("span", "book-price", formatearCOP(libro.precio)));
  pie.appendChild(crearElemento("span", "book-stock", "Stock: " + libro.stock));
  tarjeta.appendChild(pie);

  // Acciones (se atienden por delegación en #lista-libros)
  const acciones = crearElemento("div", "book-actions");

  const botonEditar = crearElemento("button", "card-button card-button-edit", "Editar");
  botonEditar.type = "button";
  botonEditar.dataset.id = String(libro.id);
  botonEditar.dataset.accion = "editar";
  botonEditar.setAttribute("aria-label", "Editar " + libro.titulo);

  const botonEliminar = crearElemento("button", "card-button card-button-delete", "Eliminar");
  botonEliminar.type = "button";
  botonEliminar.dataset.id = String(libro.id);
  botonEliminar.dataset.accion = "eliminar";
  botonEliminar.setAttribute("aria-label", "Eliminar " + libro.titulo);

  acciones.append(botonEditar, botonEliminar);
  tarjeta.appendChild(acciones);

  item.appendChild(tarjeta);
  return item;
}

/**
 * Pinta en #lista-libros las tarjetas de la lista recibida, muestra el estado
 * vacío si no hay resultados y actualiza el contador.
 */
function renderizarLibros(lista) {
  const fragmento = document.createDocumentFragment();
  lista.forEach((libro) => fragmento.appendChild(crearTarjetaLibro(libro)));

  el.lista.replaceChildren(fragmento);

  const hayResultados = lista.length > 0;
  el.lista.hidden = !hayResultados;
  el.estadoVacio.hidden = hayResultados;

  el.contador.textContent = "Mostrando " + lista.length + " de " + libros.length + " libros";
}

/**
 * Refresca toda la vista tras un cambio en el catálogo. Primero se vuelven a
 * poblar los selects (puede aparecer o desaparecer una categoría o editorial)
 * y después se filtra, para que un filtro que ya no existe se reinicie.
 */
function refrescarVista() {
  poblarFiltros();
  filtrarLibros();
  actualizarKPIs();
  actualizarGrafico();
}

/* --------------------------------------------------------------------------
   5. Búsqueda y filtros
   -------------------------------------------------------------------------- */

/**
 * Aplica búsqueda + categoría + editorial + estado siempre sobre `libros`
 * (el arreglo original), pinta el resultado y lo devuelve.
 */
function filtrarLibros() {
  const consulta = normalizarTexto(el.buscador.value);
  const consultaSinGuiones = consulta.replace(/[\s-]/g, "");
  const categoria = el.filtroCategoria.value;
  const editorial = el.filtroEditorial.value;
  const estado = el.filtroEstado.value;

  const resultado = libros.filter((libro) => {
    // Búsqueda por título, autor, editorial o ISBN (con o sin guiones)
    if (consulta) {
      const isbn = normalizarTexto(libro.isbn);
      const coincide =
        normalizarTexto(libro.titulo).includes(consulta) ||
        normalizarTexto(libro.autor).includes(consulta) ||
        normalizarTexto(libro.editorial).includes(consulta) ||
        isbn.includes(consulta) ||
        (consultaSinGuiones !== "" && isbn.replace(/[\s-]/g, "").includes(consultaSinGuiones));
      if (!coincide) return false;
    }

    if (categoria && libro.categoria !== categoria) return false;
    if (editorial && libro.editorial !== editorial) return false;
    if (estado && calcularEstado(libro).clave !== estado) return false;

    return true;
  });

  renderizarLibros(resultado);
  return resultado;
}

/**
 * Llena los selects de categoría y editorial con los valores presentes en los
 * datos (sin repetir y en orden alfabético). Conserva la selección actual.
 */
function poblarFiltros() {
  llenarSelect(el.filtroCategoria, libros.map((libro) => libro.categoria));
  llenarSelect(el.filtroEditorial, libros.map((libro) => libro.editorial));
}

/**
 * Reemplaza las opciones de un select (salvo la primera, "Todas…") por los valores dados.
 */
function llenarSelect(select, valores) {
  const seleccionado = select.value;
  const unicos = [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

  // Se conserva la primera opción ("Todas las…")
  while (select.options.length > 1) {
    select.remove(1);
  }

  unicos.forEach((valor) => {
    const opcion = document.createElement("option");
    opcion.value = valor;
    opcion.textContent = valor;
    select.appendChild(opcion);
  });

  // Restaura la selección si todavía existe
  select.value = unicos.includes(seleccionado) ? seleccionado : "";
}

/**
 * Reinicia búsqueda y filtros y vuelve a mostrar todo el catálogo.
 */
function limpiarFiltros() {
  el.buscador.value = "";
  el.filtroCategoria.value = "";
  el.filtroEditorial.value = "";
  el.filtroEstado.value = "";
  filtrarLibros();
  el.buscador.focus();
}

/* --------------------------------------------------------------------------
   6. KPIs
   -------------------------------------------------------------------------- */

/**
 * Calcula y escribe los tres indicadores (solo con títulos activos):
 *  - Libros registrados: títulos con activo true
 *  - Inventario bajo: activos con stock <= stockMinimo
 *  - Valor del inventario: suma de precio × stock, en COP
 */
function actualizarKPIs() {
  const activos = libros.filter((libro) => libro.activo === true);
  const inventarioBajo = activos.filter((libro) => Number(libro.stock) <= Number(libro.stockMinimo));
  const valorInventario = activos.reduce(
    (total, libro) => total + (Number(libro.precio) || 0) * (Number(libro.stock) || 0),
    0
  );

  escribirKPI(el.kpiRegistrados, activos.length, String(activos.length));
  escribirKPI(el.kpiBajo, inventarioBajo.length, String(inventarioBajo.length));
  escribirKPI(el.kpiValor, valorInventario, formatearCOP(valorInventario));
}

/**
 * Escribe el texto visible y el atributo value de un elemento <data>.
 */
function escribirKPI(elemento, valor, texto) {
  elemento.value = String(valor);
  elemento.textContent = texto;
}

/* --------------------------------------------------------------------------
   7. Foco: recordar quién abrió un modal y devolverle el foco al cerrarlo
   -------------------------------------------------------------------------- */

/**
 * Describe el elemento que abrió un modal. Si es un botón de tarjeta, guarda
 * también su id y acción para encontrarlo de nuevo cuando la lista se repinte.
 */
function describirOrigen(elemento) {
  const base = elemento || document.activeElement;
  if (!base || base === document.body) return null;
  return {
    elemento: base,
    id: base.dataset ? base.dataset.id : undefined,
    accion: base.dataset ? base.dataset.accion : undefined
  };
}

/**
 * Devuelve el foco al elemento de origen. Si la lista se repintó y el botón ya
 * no existe, busca su equivalente; si tampoco está (p. ej. se eliminó el libro),
 * lleva el foco al buscador.
 */
function restaurarFoco(origen) {
  if (origen && origen.elemento && origen.elemento.isConnected) {
    origen.elemento.focus();
    return;
  }

  if (origen && origen.id !== undefined && origen.accion) {
    const boton = Array.from(el.lista.querySelectorAll("button[data-accion]")).find(
      (candidato) => candidato.dataset.id === origen.id && candidato.dataset.accion === origen.accion
    );
    if (boton) {
      boton.focus();
      return;
    }
  }

  el.buscador.focus();
}

/**
 * Toma (y consume) el botón que pidió la acción actual.
 */
function tomarOrigen() {
  const origen = describirOrigen(origenPendiente);
  origenPendiente = null;
  return origen;
}

/* --------------------------------------------------------------------------
   8. Formulario: abrir, errores y lectura
   -------------------------------------------------------------------------- */

/**
 * Obtiene el control del formulario por su atributo name.
 */
function controlDe(nombre) {
  return el.form.elements.namedItem(nombre);
}

/**
 * Oculta el mensaje de error de un campo y quita aria-invalid.
 */
function limpiarErrorCampo(nombre) {
  const control = controlDe(nombre);
  const mensaje = document.getElementById("error-" + nombre);
  if (control && control.removeAttribute) control.removeAttribute("aria-invalid");
  if (mensaje) {
    mensaje.textContent = "";
    mensaje.hidden = true;
  }
}

/**
 * Limpia los errores de todos los campos.
 */
function limpiarErrores() {
  CAMPOS_FORMULARIO.forEach(limpiarErrorCampo);
}

/**
 * Muestra los errores en sus spans, marca aria-invalid y enfoca el primer
 * campo con error (en el orden en que aparecen en el formulario).
 */
function mostrarErroresFormulario(errores) {
  limpiarErrores();
  let primerControl = null;

  CAMPOS_FORMULARIO.forEach((nombre) => {
    if (!errores[nombre]) return;

    const control = controlDe(nombre);
    const mensaje = document.getElementById("error-" + nombre);

    control.setAttribute("aria-invalid", "true");
    mensaje.textContent = errores[nombre];
    mensaje.hidden = false;

    if (!primerControl) primerControl = control;
  });

  if (primerControl) primerControl.focus();
}

/**
 * Abre el formulario. Sin id (o con null): modo "Agregar libro" con el código
 * siguiente sugerido y activo marcado. Con id: precarga el libro para editarlo.
 */
function abrirModal(id) {
  const esEdicion = id !== undefined && id !== null;
  let libro = null;

  if (esEdicion) {
    libro = libros.find((item) => String(item.id) === String(id));
    if (!libro) {
      console.warn("No se encontró el libro con id", id);
      return;
    }
  }

  origenModalLibro = tomarOrigen();
  idEnEdicion = esEdicion ? libro.id : null;

  // Estado limpio: valores por defecto y sin errores
  el.form.reset();
  limpiarErrores();

  if (esEdicion) {
    el.tituloModalLibro.textContent = "Editar libro";
    el.campoId.value = String(libro.id);
    CAMPOS_FORMULARIO.forEach((nombre) => {
      controlDe(nombre).value = libro[nombre] === undefined || libro[nombre] === null ? "" : String(libro[nombre]);
    });
    controlDe("activo").checked = libro.activo === true;
  } else {
    el.tituloModalLibro.textContent = "Agregar libro";
    el.campoId.value = "";
    controlDe("codigo").value = siguienteCodigo();
    controlDe("activo").checked = true;
  }

  el.modalLibro.showModal();
  controlDe("codigo").focus();
}

/**
 * Lee los valores del formulario como texto (sin convertir tipos todavía).
 */
function leerFormulario() {
  const valores = {};
  CAMPOS_FORMULARIO.forEach((nombre) => {
    valores[nombre] = controlDe(nombre).value.trim();
  });
  valores.codigo = valores.codigo.toUpperCase();
  valores.activo = controlDe("activo").checked;
  return valores;
}

/* --------------------------------------------------------------------------
   9. Formulario: validación
   -------------------------------------------------------------------------- */

/**
 * Valida los campos del formulario. `otros` es el resto del catálogo
 * (sin el libro que se edita) para detectar códigos e ISBN repetidos.
 * Devuelve un objeto { campo: mensaje } (vacío si todo es válido).
 */
function validarCampos(valores, otros) {
  const errores = {};

  // Código: LIB + tres dígitos, único
  if (!valores.codigo) {
    errores.codigo = MENSAJE_OBLIGATORIO;
  } else if (!/^LIB\d{3}$/.test(valores.codigo)) {
    errores.codigo = "Usa el formato LIB seguido de tres dígitos (ej.: LIB036).";
  } else if (otros.some((libro) => String(libro.codigo).toUpperCase() === valores.codigo)) {
    errores.codigo = "Ya existe un libro con este código.";
  }

  // Título: 3 a 120 caracteres
  if (!valores.titulo) {
    errores.titulo = MENSAJE_OBLIGATORIO;
  } else if (valores.titulo.length < 3 || valores.titulo.length > 120) {
    errores.titulo = "El título debe tener entre 3 y 120 caracteres.";
  }

  // Categoría: una de la lista
  const categoriasValidas = Array.from(controlDe("categoria").options)
    .map((opcion) => opcion.value)
    .filter(Boolean);
  if (!valores.categoria) {
    errores.categoria = "Selecciona una categoría.";
  } else if (!categoriasValidas.includes(valores.categoria)) {
    errores.categoria = "Selecciona una categoría de la lista.";
  }

  // Precio: entero positivo
  if (valores.precio === "") {
    errores.precio = MENSAJE_OBLIGATORIO;
  } else {
    const precio = aEntero(valores.precio);
    if (!(precio > 0)) errores.precio = "Ingresa un precio entero mayor que 0.";
  }

  // Stock y stock mínimo: enteros >= 0
  ["stock", "stockMinimo"].forEach((nombre) => {
    if (valores[nombre] === "") {
      errores[nombre] = MENSAJE_OBLIGATORIO;
    } else if (!(aEntero(valores[nombre]) >= 0)) {
      errores[nombre] = "Ingresa un número entero mayor o igual a 0.";
    }
  });

  // Autor y editorial: 3 a 80 caracteres
  ["autor", "editorial"].forEach((nombre) => {
    if (!valores[nombre]) {
      errores[nombre] = MENSAJE_OBLIGATORIO;
    } else if (valores[nombre].length < 3 || valores[nombre].length > 80) {
      errores[nombre] = "Debe tener entre 3 y 80 caracteres.";
    }
  });

  // ISBN: 13 dígitos (se aceptan guiones o espacios), dígito de control correcto y único
  if (!valores.isbn) {
    errores.isbn = MENSAJE_OBLIGATORIO;
  } else {
    const digitos = soloDigitos(valores.isbn);
    if (!/^\d{13}$/.test(digitos) || /[^\d\s-]/.test(valores.isbn)) {
      errores.isbn = "El ISBN debe tener 13 dígitos.";
    } else if (!esIsbn13Valido(digitos)) {
      errores.isbn = "El dígito de control del ISBN no es correcto.";
    } else if (otros.some((libro) => soloDigitos(libro.isbn) === digitos)) {
      errores.isbn = "Ya existe un libro con este ISBN.";
    }
  }

  // Año: entero entre 1450 y 2026
  if (valores.anioPublicacion === "") {
    errores.anioPublicacion = MENSAJE_OBLIGATORIO;
  } else {
    const anio = aEntero(valores.anioPublicacion);
    if (!(anio >= ANIO_MINIMO && anio <= ANIO_MAXIMO)) {
      errores.anioPublicacion = "Ingresa un año entero entre " + ANIO_MINIMO + " y " + ANIO_MAXIMO + ".";
    }
  }

  return errores;
}

/**
 * Construye el objeto libro (con tipos correctos) a partir de valores ya validados.
 */
function construirLibro(valores, id) {
  return {
    id: id,
    codigo: valores.codigo,
    titulo: valores.titulo,
    categoria: valores.categoria,
    precio: aEntero(valores.precio),
    stock: aEntero(valores.stock),
    stockMinimo: aEntero(valores.stockMinimo),
    autor: valores.autor,
    editorial: valores.editorial,
    isbn: soloDigitos(valores.isbn),
    anioPublicacion: aEntero(valores.anioPublicacion),
    activo: valores.activo
  };
}

/**
 * Intenta saber a qué campo se refiere un error devuelto por validarLibros().
 * Admite errores como objeto (campo/field/propiedad) o como texto que nombra el campo.
 * Devuelve el name del campo o null si no se puede determinar.
 */
function campoDeError(error) {
  let texto = "";

  if (typeof error === "string") {
    texto = error;
  } else if (error && typeof error === "object") {
    const campo = error.campo ?? error.field ?? error.propiedad;
    if (CAMPOS_FORMULARIO.includes(campo)) return campo;
    texto = error.mensaje ?? error.message ?? JSON.stringify(error);
  }

  const buscado = normalizarTexto(texto).replace(/[\s_-]/g, "");
  // Se prueban primero los nombres más largos ("stockMinimo" antes que "stock")
  const candidatos = [...CAMPOS_FORMULARIO].sort((a, b) => b.length - a.length);
  return candidatos.find((nombre) => buscado.includes(nombre.toLowerCase())) || null;
}

/**
 * Texto legible de un error de validarLibros().
 */
function textoDeError(error) {
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    return String(error.mensaje ?? error.message ?? JSON.stringify(error));
  }
  return String(error);
}

/**
 * Reutiliza validarLibros(): valida el resto del catálogo con y sin el libro
 * nuevo y devuelve únicamente los errores que aparecen por añadirlo
 * (así se detectan duplicados sin arrastrar problemas de datos antiguos).
 */
function erroresNuevosDeValidacion(otros, libro) {
  if (typeof validarLibros !== "function") return [];

  try {
    const antes = extraerErrores(validarLibros(otros)).map((e) => JSON.stringify(e));
    const despues = extraerErrores(validarLibros([...otros, libro]));

    // Se descuenta cada error previo una sola vez (comparación de multiconjuntos)
    return despues.filter((error) => {
      const clave = JSON.stringify(error);
      const posicion = antes.indexOf(clave);
      if (posicion === -1) return true;
      antes.splice(posicion, 1);
      return false;
    });
  } catch (error) {
    console.error("Falló validarLibros() al validar el formulario:", error);
    return [];
  }
}

/* --------------------------------------------------------------------------
   10. CRUD: guardar (agregar o editar)
   -------------------------------------------------------------------------- */

/**
 * Se ejecuta al enviar #form-libro: valida y, si todo es correcto,
 * agrega o actualiza el libro, guarda y refresca la vista sin recargar.
 */
function guardarLibro(evento) {
  evento.preventDefault();

  const esEdicion = idEnEdicion !== null;
  const valores = leerFormulario();

  // Resto del catálogo: todo menos el libro que se edita
  const otros = esEdicion
    ? libros.filter((libro) => String(libro.id) !== String(idEnEdicion))
    : libros.slice();

  // 1) Validación propia de cada campo
  const errores = validarCampos(valores, otros);
  if (Object.keys(errores).length > 0) {
    mostrarErroresFormulario(errores);
    return;
  }

  // 2) Validación con validarLibros() junto con el resto del catálogo
  const libroNuevo = construirLibro(valores, esEdicion ? idEnEdicion : siguienteId());
  const sinCampo = [];

  erroresNuevosDeValidacion(otros, libroNuevo).forEach((error) => {
    const campo = campoDeError(error);
    if (campo && !errores[campo]) {
      errores[campo] = textoDeError(error);
    } else if (!campo) {
      sinCampo.push(textoDeError(error));
    }
  });

  if (Object.keys(errores).length > 0 || sinCampo.length > 0) {
    mostrarErroresFormulario(errores);
    if (sinCampo.length > 0) {
      console.error("Errores de validarLibros() sin campo asociado:", sinCampo);
      mostrarToast(sinCampo[0], "error");
    }
    return;
  }

  // 3) Todo válido: agregar o actualizar
  if (esEdicion) {
    const indice = libros.findIndex((libro) => String(libro.id) === String(idEnEdicion));
    libros[indice] = { ...libros[indice], ...libroNuevo };
  } else {
    libros.push(libroNuevo);
  }

  const guardado = guardarLibros();
  // Primero se repinta la lista y después se cierra, para que el foco vuelva
  // al botón nuevo de la tarjeta
  refrescarVista();
  el.modalLibro.close();

  const accion = esEdicion ? "Libro actualizado" : "Libro agregado";
  if (guardado) {
    mostrarToast(accion);
  } else {
    mostrarToast(accion + ", pero no se pudo guardar en este navegador", "error");
  }
}

/* --------------------------------------------------------------------------
   11. CRUD: eliminar
   -------------------------------------------------------------------------- */

/**
 * Abre el diálogo #modal-confirmar con el título del libro. No elimina nada
 * hasta que la persona pulsa "Eliminar".
 */
function eliminarLibro(id) {
  const libro = libros.find((item) => String(item.id) === String(id));
  if (!libro) {
    console.warn("No se encontró el libro con id", id);
    return;
  }

  libroPorEliminar = libro;
  origenConfirmar = tomarOrigen();
  el.confirmarTitulo.textContent = libro.titulo;

  el.modalConfirmar.showModal();
  // El botón Cancelar tiene autofocus; se refuerza por si el navegador no lo aplica
  el.btnCancelarEliminar.focus();
}

/**
 * Elimina el libro pendiente tras la confirmación.
 */
function confirmarEliminacion() {
  if (!libroPorEliminar) return;

  const idEliminar = libroPorEliminar.id;
  libros = libros.filter((libro) => String(libro.id) !== String(idEliminar));

  const guardado = guardarLibros();
  refrescarVista();
  el.modalConfirmar.close();

  if (guardado) {
    mostrarToast("Libro eliminado");
  } else {
    mostrarToast("Libro eliminado, pero no se pudo guardar en este navegador", "error");
  }
}

/* --------------------------------------------------------------------------
   12. Funciones provisionales (se implementan en el siguiente paso)
   -------------------------------------------------------------------------- */

// Dibuja o actualiza el gráfico "Libros por categoría" con Chart.js
/**
 * Texto con la cantidad y su unidad: "1 libro", "7 libros".
 */
function textoCantidadLibros(cantidad) {
  return cantidad + (cantidad === 1 ? " libro" : " libros");
}

/**
 * Dibuja (la primera vez) o actualiza (las siguientes) el gráfico de barras
 * "Libros por categoría" con Chart.js. Cuenta todos los libros del arreglo
 * `libros`, también los inactivos. Actualiza además el texto de apoyo y el
 * aria-label del canvas, y muestra un mensaje si Chart.js no está disponible.
 */
function actualizarGrafico() {
  const canvas = document.getElementById("grafico-categorias");
  const descripcion = document.getElementById("grafico-descripcion");
  if (!canvas) return;

  // Cantidad de libros por cada categoría (0 si no tiene ninguno)
  const cantidades = GRAFICO_CATEGORIAS.map(
    (categoria) => libros.filter((libro) => libro.categoria === categoria).length
  );
  const total = cantidades.reduce((suma, cantidad) => suma + cantidad, 0);
  const resumen = GRAFICO_CATEGORIAS
    .map((categoria, i) => categoria + ": " + textoCantidadLibros(cantidades[i]))
    .join("; ");

  // Alternativas de texto para lectores de pantalla (se actualizan siempre)
  canvas.setAttribute(
    "aria-label",
    "Gráfico de barras con la cantidad de libros por categoría. " + resumen + "."
  );
  if (descripcion) {
    descripcion.textContent =
      "Gráfico de barras con la cantidad de libros por categoría. " + resumen +
      ". Total: " + textoCantidadLibros(total) + ".";
  }

  // Si Chart.js no cargó (por ejemplo, falla el CDN), se muestra un mensaje claro
  let aviso = document.getElementById("grafico-aviso");
  if (typeof Chart === "undefined") {
    canvas.hidden = true;
    if (!aviso) {
      aviso = document.createElement("p");
      aviso.id = "grafico-aviso";
      aviso.className = "empty-state-text";
      canvas.parentElement.appendChild(aviso);
    }
    aviso.hidden = false;
    aviso.textContent =
      "No se pudo cargar el gráfico. Revisa tu conexión a internet y recarga la página. " +
      "Libros por categoría: " + resumen + ".";
    return;
  }
  canvas.hidden = false;
  if (aviso) aviso.hidden = true;

  // Sin animación si la persona prefiere movimiento reducido
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animacion = sinMovimiento ? false : { duration: 500 };

  // Siguientes llamadas: se actualizan los datos del mismo gráfico
  if (graficoCategorias) {
    graficoCategorias.data.datasets[0].data = cantidades;
    graficoCategorias.options.animation = animacion;
    graficoCategorias.update();
    return;
  }

  // Primera llamada: se crea el gráfico
  graficoCategorias = new Chart(canvas, {
    type: "bar",
    data: {
      labels: GRAFICO_CATEGORIAS,
      datasets: [
        {
          label: "Libros",
          data: cantidades,
          backgroundColor: GRAFICO_COLORES.verde,
          hoverBackgroundColor: GRAFICO_COLORES.terracota,
          borderRadius: 6,
          maxBarThickness: 56
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false, // la altura la define .chart-wrapper
      animation: animacion,
      font: { family: '"Inter", system-ui, sans-serif', size: 13 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: GRAFICO_COLORES.tinta,
          padding: 10,
          callbacks: {
            label: (contexto) => " " + textoCantidadLibros(contexto.parsed.y)
          }
        }
      },
      scales: {
        x: {
          title: {
            display: true,
            text: "Categoría",
            color: GRAFICO_COLORES.tinta,
            font: { size: 13, weight: "600" }
          },
          ticks: { color: GRAFICO_COLORES.tinta, font: { size: 12 }, autoSkip: false },
          grid: { display: false }
        },
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: "Cantidad de libros",
            color: GRAFICO_COLORES.tinta,
            font: { size: 13, weight: "600" }
          },
          ticks: { color: GRAFICO_COLORES.pizarra, font: { size: 12 }, stepSize: 1, precision: 0 },
          grid: { color: GRAFICO_COLORES.borde }
        }
      }
    }
  });
}

/* --------------------------------------------------------------------------
   13. Eventos
   -------------------------------------------------------------------------- */

/**
 * Delegación de eventos: un único listener en #lista-libros atiende los
 * botones Editar y Eliminar de todas las tarjetas.
 */
function manejarClicLista(evento) {
  const boton = evento.target.closest("button[data-accion]");
  if (!boton || !el.lista.contains(boton)) return;

  // Se busca el libro para conservar el tipo original del id (número o texto)
  const libro = libros.find((item) => String(item.id) === boton.dataset.id);
  if (!libro) return;

  // Se recuerda el botón para devolverle el foco al cerrar el modal
  origenPendiente = boton;

  if (boton.dataset.accion === "editar") {
    abrirModal(libro.id);
  } else if (boton.dataset.accion === "eliminar") {
    eliminarLibro(libro.id);
  }
}

function iniciarEventos() {
  // Búsqueda en tiempo real y filtros
  el.buscador.addEventListener("input", filtrarLibros);
  el.filtroCategoria.addEventListener("change", filtrarLibros);
  el.filtroEditorial.addEventListener("change", filtrarLibros);
  el.filtroEstado.addEventListener("change", filtrarLibros);

  // Limpiar filtros (barra de herramientas y estado vacío)
  el.btnLimpiar.addEventListener("click", limpiarFiltros);
  el.btnLimpiarVacio.addEventListener("click", limpiarFiltros);

  // Agregar libro y acciones de las tarjetas
  el.btnAgregar.addEventListener("click", () => {
    origenPendiente = el.btnAgregar;
    abrirModal(null);
  });
  el.lista.addEventListener("click", manejarClicLista);

  // Formulario: enviar, cancelar y limpiar el error de un campo al corregirlo
  el.form.addEventListener("submit", guardarLibro);
  el.btnCancelarLibro.addEventListener("click", () => el.modalLibro.close());
  el.form.addEventListener("input", (evento) => {
    if (evento.target.name) limpiarErrorCampo(evento.target.name);
  });
  el.form.addEventListener("change", (evento) => {
    if (evento.target.name) limpiarErrorCampo(evento.target.name);
  });

  // Al cerrar el formulario (Guardar, Cancelar o Escape) se devuelve el foco
  el.modalLibro.addEventListener("close", () => {
    idEnEdicion = null;
    restaurarFoco(origenModalLibro);
    origenModalLibro = null;
  });

  // Confirmación de eliminación
  el.btnConfirmarEliminar.addEventListener("click", confirmarEliminacion);
  el.btnCancelarEliminar.addEventListener("click", () => el.modalConfirmar.close());
  el.modalConfirmar.addEventListener("close", () => {
    libroPorEliminar = null;
    restaurarFoco(origenConfirmar);
    origenConfirmar = null;
  });
}

/* --------------------------------------------------------------------------
   14. Inicio
   -------------------------------------------------------------------------- */

function obtenerReferencias() {
  el.mensajeError = document.getElementById("mensaje-error");
  el.kpiRegistrados = document.getElementById("kpi-libros-registrados-valor");
  el.kpiBajo = document.getElementById("kpi-inventario-bajo-valor");
  el.kpiValor = document.getElementById("kpi-valor-inventario-valor");
  el.buscador = document.getElementById("buscador");
  el.filtroCategoria = document.getElementById("filtro-categoria");
  el.filtroEditorial = document.getElementById("filtro-editorial");
  el.filtroEstado = document.getElementById("filtro-estado");
  el.btnLimpiar = document.getElementById("btn-limpiar-filtros");
  el.btnLimpiarVacio = document.getElementById("btn-limpiar-vacio");
  el.btnAgregar = document.getElementById("btn-agregar-libro");
  el.contador = document.getElementById("contador-resultados");
  el.lista = document.getElementById("lista-libros");
  el.estadoVacio = document.getElementById("estado-vacio");

  // Modal del formulario
  el.modalLibro = document.getElementById("modal-libro");
  el.tituloModalLibro = document.getElementById("modal-libro-titulo");
  el.form = document.getElementById("form-libro");
  el.campoId = document.getElementById("campo-id");
  el.btnCancelarLibro = document.getElementById("btn-cancelar-libro");

  // Modal de confirmación y avisos
  el.modalConfirmar = document.getElementById("modal-confirmar");
  el.confirmarTitulo = document.getElementById("confirmar-titulo-libro");
  el.btnConfirmarEliminar = document.getElementById("btn-confirmar-eliminar");
  el.btnCancelarEliminar = document.getElementById("btn-cancelar-eliminar");
  el.toast = document.getElementById("toast");
}

document.addEventListener("DOMContentLoaded", async () => {
  obtenerReferencias();
  iniciarEventos();

  await cargarLibros();
  poblarFiltros();
  filtrarLibros();
  actualizarKPIs();
  actualizarGrafico();
});