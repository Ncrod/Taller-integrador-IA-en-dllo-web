// Compara los errores que detectó validarLibros() con los errores sembrados a propósito.
const fs = require("fs");
const { validarLibros } = require("./validacion.js");
const sembrados = JSON.parse(fs.readFileSync(__dirname + "/errores_sembrados.json", "utf8"));
const detectados = validarLibros(JSON.parse(fs.readFileSync(__dirname + "/libros_con_errores.json", "utf8")));
const clave = (e) => e.indice + "|" + e.campo;
const dSet = new Set(detectados.map(clave));
const sSet = new Set(sembrados.map(clave));
const noDetectados = sembrados.filter((s) => !dSet.has(clave(s)));
const extra = detectados.filter((d) => !sSet.has(clave(d)));
console.log("Errores sembrados:  ", sembrados.length);
console.log("Errores detectados: ", detectados.length);
console.log("Sembrados NO detectados:", noDetectados.length ? JSON.stringify(noDetectados) : "ninguno");
console.log("Detectados que no se sembraron (falsos positivos):", extra.length ? JSON.stringify(extra) : "ninguno");
