// Aplica las correcciones al dataset con errores y genera libros_corregido.json.
// Cada valor se restaura desde la versión original de la Fase 3 (Fase3_Dataset/libros.json),
// que es la fuente verificada; el campo "estado" se elimina porque se calcula en la aplicación.
const fs = require("fs");
const path = require("path");
const original = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "Fase3_Dataset", "libros.json"), "utf8"));
const conErrores = JSON.parse(fs.readFileSync(path.join(__dirname, "libros_con_errores.json"), "utf8"));
const sembrados = JSON.parse(fs.readFileSync(path.join(__dirname, "errores_sembrados.json"), "utf8"));

const corregido = JSON.parse(JSON.stringify(conErrores));
sembrados.forEach(({ indice, campo }) => {
  if (campo === "estado") delete corregido[indice].estado;
  else corregido[indice][campo] = original[indice][campo];
});
fs.writeFileSync(path.join(__dirname, "libros_corregido.json"), JSON.stringify(corregido, null, 2) + "\n");
console.log("Creado libros_corregido.json (", sembrados.length, "correcciones aplicadas).");
