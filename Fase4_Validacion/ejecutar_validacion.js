// Ejecuta validarLibros() sobre un archivo JSON y guarda el reporte.
// Uso: node ejecutar_validacion.js <archivo.json> [archivo_reporte.txt]
const fs = require("fs");
const path = require("path");
const { validarLibros, formatearReporte } = require("./validacion.js");

const entrada = process.argv[2];
if (!entrada) { console.error("Indica el archivo JSON a validar."); process.exit(2); }
const lista = JSON.parse(fs.readFileSync(entrada, "utf8"));
const errores = validarLibros(lista);
const reporte = "Archivo: " + path.relative(process.cwd(), entrada) + "\nRegistros: " + (Array.isArray(lista) ? lista.length : "no es un arreglo") + "\n\n" + formatearReporte(errores) + "\n";
console.log(reporte);
if (process.argv[3]) fs.writeFileSync(process.argv[3], reporte);
process.exitCode = errores.length ? 1 : 0;
