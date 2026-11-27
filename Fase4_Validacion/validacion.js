/**
 * validacion.js
 * Validación de integridad del dataset de libros de BookHub.
 *
 * Campos esperados (12): id, codigo, titulo, categoria, precio, stock,
 * stockMinimo, autor, editorial, isbn, anioPublicacion, activo.
 * El campo "estado" NO forma parte del dataset (se calcula en la aplicación),
 * por lo que se reporta como campo inesperado si aparece.
 *
 * Nota sobre ISBN: solo se valida formato (13 dígitos), dígito de control
 * ISBN-13 y unicidad. No se afirma que correspondan a publicaciones reales.
 *
 * Uso en el navegador: <script src="validacion.js"></script>
 *   -> quedan disponibles validarLibros() y formatearReporte() como globales.
 * Uso en Node.js: const { validarLibros, formatearReporte } = require('./validacion.js');
 */

// ---------------------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------------------

/** Campos obligatorios y únicos permitidos en cada libro. */
var CAMPOS_LIBRO = [
  'id', 'codigo', 'titulo', 'categoria', 'precio', 'stock',
  'stockMinimo', 'autor', 'editorial', 'isbn', 'anioPublicacion', 'activo'
];

/** Categorías válidas del catálogo. */
var CATEGORIAS_VALIDAS = [
  'Literatura',
  'Ciencia y tecnología',
  'Educación',
  'Historia',
  'Infantil y juvenil',
  'Desarrollo personal'
];

/** Límites de longitud para los campos de texto. */
var LIMITES_TEXTO = {
  titulo: { min: 3, max: 120 },
  autor: { min: 3, max: 80 },
  editorial: { min: 3, max: 80 }
};

var ANIO_MINIMO = 1450;
var ANIO_MAXIMO = 2026;
var PATRON_CODIGO = /^LIB\d{3}$/;
var PATRON_ISBN = /^\d{13}$/;

// ---------------------------------------------------------------------------
// Utilidades internas
// ---------------------------------------------------------------------------

/** Indica si el valor es un objeto simple (no null, no arreglo). */
function esObjetoSimple(valor) {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Indica si el valor es un número entero (tipo number, no texto). */
function esEntero(valor) {
  return typeof valor === 'number' && Number.isInteger(valor);
}

/**
 * Verifica el dígito de control de un ISBN-13.
 * Pesos alternados 1 y 3 sobre los primeros 12 dígitos; el dígito de control
 * es el que completa la suma hasta el siguiente múltiplo de 10.
 */
function digitoControlIsbn13Valido(isbn) {
  var suma = 0;
  for (var i = 0; i < 12; i++) {
    suma += Number(isbn.charAt(i)) * (i % 2 === 0 ? 1 : 3);
  }
  var esperado = (10 - (suma % 10)) % 10;
  return esperado === Number(isbn.charAt(12));
}

/** Crea un objeto de error con la estructura requerida. */
function crearError(indice, id, campo, descripcion) {
  return { indice: indice, id: id, campo: campo, descripcion: descripcion };
}

/** Representación legible de un valor para los mensajes. */
function mostrarValor(valor) {
  if (typeof valor === 'string') return '"' + valor + '"';
  if (valor === undefined) return 'undefined';
  try {
    return JSON.stringify(valor);
  } catch (e) {
    return String(valor);
  }
}

// ---------------------------------------------------------------------------
// Función principal
// ---------------------------------------------------------------------------

/**
 * Revisa la integridad de una lista de libros.
 * @param {Array<Object>} lista - Arreglo de libros de BookHub.
 * @returns {Array<{indice:(number|null), id:*, campo:string, descripcion:string}>}
 *          Arreglo de errores; vacío si el dataset es íntegro.
 */
function validarLibros(lista) {
  var errores = [];

  // 1. La entrada debe ser un arreglo.
  if (!Array.isArray(lista)) {
    errores.push(crearError(
      null, null, 'lista',
      'La entrada debe ser un arreglo de libros, pero se recibió ' +
      (lista === null ? 'null' : typeof lista) + '.'
    ));
    return errores;
  }

  // Mapas para detectar duplicados: valor -> índice de la primera aparición.
  var idsVistos = {};
  var codigosVistos = {};
  var isbnVistos = {};

  for (var indice = 0; indice < lista.length; indice++) {
    var libro = lista[indice];

    // El elemento debe ser un objeto.
    if (!esObjetoSimple(libro)) {
      errores.push(crearError(
        indice, null, 'registro',
        'El elemento debe ser un objeto, pero se recibió ' +
        (libro === null ? 'null' : Array.isArray(libro) ? 'un arreglo' : typeof libro) + '.'
      ));
      continue;
    }

    var id = Object.prototype.hasOwnProperty.call(libro, 'id') ? libro.id : null;
    var existe = function (campo) {
      return Object.prototype.hasOwnProperty.call(libro, campo);
    };

    // 2. Campos faltantes e inesperados.
    var i;
    for (i = 0; i < CAMPOS_LIBRO.length; i++) {
      if (!existe(CAMPOS_LIBRO[i])) {
        errores.push(crearError(indice, id, CAMPOS_LIBRO[i], 'Campo obligatorio faltante.'));
      }
    }
    var claves = Object.keys(libro);
    for (i = 0; i < claves.length; i++) {
      if (CAMPOS_LIBRO.indexOf(claves[i]) === -1) {
        errores.push(crearError(
          indice, id, claves[i],
          'Campo inesperado' + (claves[i] === 'estado'
            ? ' (el estado se calcula en la aplicación y no debe estar en el dataset).'
            : '.')
        ));
      }
    }

    // 3. ID: entero, mayor que cero y único.
    if (existe('id')) {
      if (!esEntero(libro.id) || libro.id <= 0) {
        errores.push(crearError(indice, id, 'id',
          'Debe ser un entero mayor que cero; se recibió ' + mostrarValor(libro.id) + '.'));
      } else if (Object.prototype.hasOwnProperty.call(idsVistos, libro.id)) {
        errores.push(crearError(indice, id, 'id',
          'ID duplicado; ya se usa en el índice ' + idsVistos[libro.id] + '.'));
      } else {
        idsVistos[libro.id] = indice;
      }
    }

    // 4. Código: patrón LIB + 3 dígitos y único.
    if (existe('codigo')) {
      if (typeof libro.codigo !== 'string' || !PATRON_CODIGO.test(libro.codigo)) {
        errores.push(crearError(indice, id, 'codigo',
          'Debe cumplir el patrón LIB seguido de tres dígitos (ej. LIB006); se recibió ' +
          mostrarValor(libro.codigo) + '.'));
      } else if (Object.prototype.hasOwnProperty.call(codigosVistos, libro.codigo)) {
        errores.push(crearError(indice, id, 'codigo',
          'Código duplicado; ya se usa en el índice ' + codigosVistos[libro.codigo] + '.'));
      } else {
        codigosVistos[libro.codigo] = indice;
      }
    }

    // 5. Textos: título, autor y editorial (no vacíos y con longitud permitida).
    var camposTexto = ['titulo', 'autor', 'editorial'];
    for (i = 0; i < camposTexto.length; i++) {
      var nombre = camposTexto[i];
      if (!existe(nombre)) continue;
      var valor = libro[nombre];
      var limites = LIMITES_TEXTO[nombre];
      if (typeof valor !== 'string') {
        errores.push(crearError(indice, id, nombre,
          'Debe ser un texto; se recibió ' + mostrarValor(valor) + '.'));
      } else if (valor.trim().length === 0) {
        errores.push(crearError(indice, id, nombre, 'No puede estar vacío.'));
      } else if (valor.trim().length < limites.min || valor.trim().length > limites.max) {
        errores.push(crearError(indice, id, nombre,
          'La longitud debe estar entre ' + limites.min + ' y ' + limites.max +
          ' caracteres; tiene ' + valor.trim().length + '.'));
      }
    }

    // 6. Categoría dentro de la lista válida.
    if (existe('categoria') && CATEGORIAS_VALIDAS.indexOf(libro.categoria) === -1) {
      errores.push(crearError(indice, id, 'categoria',
        'Categoría no válida (' + mostrarValor(libro.categoria) + '). Valores permitidos: ' +
        CATEGORIAS_VALIDAS.join(', ') + '.'));
    }

    // 7. Precio: entero positivo.
    if (existe('precio') && (!esEntero(libro.precio) || libro.precio <= 0)) {
      errores.push(crearError(indice, id, 'precio',
        'Debe ser un entero positivo; se recibió ' + mostrarValor(libro.precio) + '.'));
    }

    // 8. Stock y stockMinimo: enteros >= 0.
    var camposStock = ['stock', 'stockMinimo'];
    for (i = 0; i < camposStock.length; i++) {
      var campoStock = camposStock[i];
      if (existe(campoStock) && (!esEntero(libro[campoStock]) || libro[campoStock] < 0)) {
        errores.push(crearError(indice, id, campoStock,
          'Debe ser un entero mayor o igual a cero; se recibió ' +
          mostrarValor(libro[campoStock]) + '.'));
      }
    }

    // 9. ISBN: 13 dígitos, dígito de control correcto y único (solo datos de prueba:
    //    se valida estructura, no la existencia real de la publicación).
    if (existe('isbn')) {
      if (typeof libro.isbn !== 'string' || !PATRON_ISBN.test(libro.isbn)) {
        errores.push(crearError(indice, id, 'isbn',
          'Debe ser un texto de exactamente 13 dígitos; se recibió ' + mostrarValor(libro.isbn) + '.'));
      } else {
        if (!digitoControlIsbn13Valido(libro.isbn)) {
          errores.push(crearError(indice, id, 'isbn',
            'El dígito de control ISBN-13 es incorrecto (' + libro.isbn + ').'));
        }
        if (Object.prototype.hasOwnProperty.call(isbnVistos, libro.isbn)) {
          errores.push(crearError(indice, id, 'isbn',
            'ISBN duplicado; ya se usa en el índice ' + isbnVistos[libro.isbn] + '.'));
        } else {
          isbnVistos[libro.isbn] = indice;
        }
      }
    }

    // 10. Año de publicación: entero entre 1450 y 2026.
    if (existe('anioPublicacion') &&
        (!esEntero(libro.anioPublicacion) ||
         libro.anioPublicacion < ANIO_MINIMO || libro.anioPublicacion > ANIO_MAXIMO)) {
      errores.push(crearError(indice, id, 'anioPublicacion',
        'Debe ser un entero entre ' + ANIO_MINIMO + ' y ' + ANIO_MAXIMO +
        '; se recibió ' + mostrarValor(libro.anioPublicacion) + '.'));
    }

    // 11. Activo: booleano real (no texto ni número).
    if (existe('activo') && typeof libro.activo !== 'boolean') {
      errores.push(crearError(indice, id, 'activo',
        'Debe ser un booleano real (true o false); se recibió ' + mostrarValor(libro.activo) +
        ' (tipo ' + typeof libro.activo + ').'));
    }
  }

  return errores;
}

// ---------------------------------------------------------------------------
// Reporte
// ---------------------------------------------------------------------------

/**
 * Convierte el arreglo de errores en un texto legible.
 * Una línea por error y un resumen con el total.
 * @param {Array<Object>} errores - Resultado de validarLibros().
 * @returns {string}
 */
function formatearReporte(errores) {
  if (!Array.isArray(errores) || errores.length === 0) {
    return 'Validación exitosa: no se encontraron errores (0 errores).';
  }

  var lineas = [];
  for (var i = 0; i < errores.length; i++) {
    var e = errores[i];
    var ubicacion = e.indice === null || e.indice === undefined
      ? 'Entrada'
      : 'Índice ' + e.indice + ' (ID ' + (e.id === null || e.id === undefined ? 'sin ID' : e.id) + ')';
    lineas.push((i + 1) + '. ' + ubicacion + ' | Campo "' + e.campo + '": ' + e.descripcion);
  }

  // Resumen: total y cantidad de libros afectados.
  var afectados = {};
  var cantidadAfectados = 0;
  for (var j = 0; j < errores.length; j++) {
    if (errores[j].indice !== null && errores[j].indice !== undefined &&
        !afectados[errores[j].indice]) {
      afectados[errores[j].indice] = true;
      cantidadAfectados++;
    }
  }

  lineas.push('');
  lineas.push('Resumen: ' + errores.length + ' error(es) encontrado(s) en ' +
    cantidadAfectados + ' libro(s).');
  return lineas.join('\n');
}

// ---------------------------------------------------------------------------
// Exportación para Node.js (en el navegador las funciones ya son globales)
// ---------------------------------------------------------------------------
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    validarLibros: validarLibros,
    formatearReporte: formatearReporte
  };
}