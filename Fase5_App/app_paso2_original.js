/* ==========================================================================
   BookHub · Fase 5 · app.js
   Paso 2: carga de datos, persistencia, renderizado, búsqueda, filtros y KPIs.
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
    const resultado = validarLibros(libros);
    const errores = Array.isArray(resultado)
      ? resultado
      : resultado && Array.isArray(resultado.errores)
        ? resultado.errores
        : [];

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
   7. Funciones provisionales (se implementan en los siguientes pasos)
   -------------------------------------------------------------------------- */

// Abre el modal de crear (sin id) o editar (con id del libro)
function abrirModal(id) {
  console.log("abrirModal (pendiente de implementar):", id);
}

// Elimina un libro tras confirmar
function eliminarLibro(id) {
  console.log("eliminarLibro (pendiente de implementar):", id);
}

// Dibuja o actualiza el gráfico "Libros por categoría" con Chart.js
function actualizarGrafico() {
  console.log("actualizarGrafico (pendiente de implementar)");
}

/* --------------------------------------------------------------------------
   8. Eventos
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
  el.btnAgregar.addEventListener("click", () => abrirModal(null));
  el.lista.addEventListener("click", manejarClicLista);
}

/* --------------------------------------------------------------------------
   9. Inicio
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