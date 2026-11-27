// Crea libros_con_errores.json a partir de libros.json (Fase 3), sembrando errores a propósito.
// Es un dataset DE PRUEBA para demostrar que validarLibros() detecta problemas.
// El dataset real (Fase3_Dataset/libros.json) NO se modifica.
const fs = require("fs");
const path = require("path");

const origen = path.join(__dirname, "..", "Fase3_Dataset", "libros.json");
const libros = JSON.parse(fs.readFileSync(origen, "utf8"));
const copia = JSON.parse(JSON.stringify(libros));

// Cada entrada: índice (posición en el arreglo), campo afectado y el cambio aplicado.
const sembrados = [
  { indice: 7,  campo: "id",              cambio: (l) => { l.id = 7; },                          nota: "ID repetido (igual al del índice 6)" },
  { indice: 8,  campo: "codigo",          cambio: (l) => { l.codigo = "LIB9"; },                 nota: "Código con formato incorrecto" },
  { indice: 10, campo: "titulo",          cambio: (l) => { l.titulo = ""; },                     nota: "Título vacío" },
  { indice: 12, campo: "categoria",       cambio: (l) => { l.categoria = "Ficcion"; },           nota: "Categoría fuera de la lista válida" },
  { indice: 14, campo: "precio",          cambio: (l) => { l.precio = String(l.precio); },       nota: "Precio como texto en lugar de número" },
  { indice: 15, campo: "precio",          cambio: (l) => { l.precio = 0; },                      nota: "Precio igual a cero" },
  { indice: 16, campo: "stock",           cambio: (l) => { l.stock = -3; },                      nota: "Stock negativo" },
  { indice: 18, campo: "stockMinimo",     cambio: (l) => { l.stockMinimo = 2.5; },               nota: "Stock mínimo decimal" },
  { indice: 20, campo: "isbn",            cambio: (l) => { l.isbn = l.isbn.slice(0, 12); },      nota: "ISBN de 12 dígitos" },
  { indice: 22, campo: "isbn",            cambio: (l) => { l.isbn = copia[21].isbn; },           nota: "ISBN duplicado (igual al del índice 21)" },
  { indice: 24, campo: "anioPublicacion", cambio: (l) => { l.anioPublicacion = 2031; },          nota: "Año fuera de rango (> 2026)" },
  { indice: 26, campo: "activo",          cambio: (l) => { l.activo = "true"; },                 nota: "activo como texto en lugar de booleano" },
  { indice: 28, campo: "autor",           cambio: (l) => { l.autor = "Al"; },                    nota: "Autor con menos de 3 caracteres" },
  { indice: 30, campo: "isbn",            cambio: (l) => { l.isbn = l.isbn.slice(0, 12) + ((Number(l.isbn[12]) + 1) % 10); }, nota: "ISBN con dígito de control incorrecto" },
  { indice: 32, campo: "codigo",          cambio: (l) => { l.codigo = copia[31].codigo; },       nota: "Código duplicado (igual al del índice 31)" },
  { indice: 33, campo: "estado",          cambio: (l) => { l.estado = "Disponible"; },           nota: "Campo estado que no debe existir en el dataset" },
];

sembrados.forEach((s) => s.cambio(copia[s.indice]));

fs.writeFileSync(path.join(__dirname, "libros_con_errores.json"), JSON.stringify(copia, null, 2) + "\n");
fs.writeFileSync(
  path.join(__dirname, "errores_sembrados.json"),
  JSON.stringify(sembrados.map(({ indice, campo, nota }) => ({ indice, campo, nota })), null, 2) + "\n"
);
console.log("Creado libros_con_errores.json con", sembrados.length, "errores sembrados.");
