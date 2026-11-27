// Comprobación básica de la Fase 3 (Node.js): node verificar_dataset.js
// La validación formal y reutilizable es validacion.js (Fase 4).
const fs = require("fs");

const CATEGORIAS = ["Literatura", "Ciencia y tecnología", "Educación", "Historia", "Infantil y juvenil", "Desarrollo personal"];
const CAMPOS = ["id", "codigo", "titulo", "categoria", "precio", "stock", "stockMinimo", "autor", "editorial", "isbn", "anioPublicacion", "activo"];

const manuales = JSON.parse(fs.readFileSync(__dirname + "/libros_manuales.json", "utf8"));
const ia = JSON.parse(fs.readFileSync(__dirname + "/libros_ia_original.json", "utf8")); // falla si no es JSON válido
const todos = JSON.parse(fs.readFileSync(__dirname + "/libros.json", "utf8"));

const isbn13Valido = (s) =>
  /^\d{13}$/.test(s) &&
  (10 - ([...s.slice(0, 12)].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0) % 10)) % 10 === Number(s[12]);

const estado = (l) => (l.stock === 0 ? "Agotado" : l.stock <= l.stockMinimo ? "Stock bajo" : "Disponible");
const cuenta = (arr, f) => arr.reduce((o, x) => ((o[f(x)] = (o[f(x)] || 0) + 1), o), {});

console.log("JSON.parse manuales:", manuales.length, "registros");
console.log("JSON.parse IA:", ia.length, "registros");
console.log("libros.json:", todos.length, "registros");

const problemas = [];
todos.forEach((l, i) => {
  if (Object.keys(l).join() !== CAMPOS.join()) problemas.push(`id ${l.id}: estructura distinta`);
  if (l.id !== i + 1) problemas.push(`posición ${i + 1}: id ${l.id}`);
  if (l.codigo !== "LIB" + String(i + 1).padStart(3, "0")) problemas.push(`id ${l.id}: código ${l.codigo}`);
  if (!CATEGORIAS.includes(l.categoria)) problemas.push(`id ${l.id}: categoría ${l.categoria}`);
  if (!Number.isInteger(l.precio) || l.precio <= 0) problemas.push(`id ${l.id}: precio`);
  if (!Number.isInteger(l.stock) || l.stock < 0) problemas.push(`id ${l.id}: stock`);
  if (!Number.isInteger(l.stockMinimo) || l.stockMinimo < 0) problemas.push(`id ${l.id}: stockMinimo`);
  if (typeof l.activo !== "boolean") problemas.push(`id ${l.id}: activo no booleano`);
  if (!isbn13Valido(l.isbn)) problemas.push(`id ${l.id}: ISBN inválido ${l.isbn}`);
  if (i >= 5 && !l.isbn.startsWith("978999")) problemas.push(`id ${l.id}: ISBN simulado esperado`);
  if (!Number.isInteger(l.anioPublicacion) || l.anioPublicacion < 1450 || l.anioPublicacion > 2026) problemas.push(`id ${l.id}: año`);
});
["id", "codigo", "isbn", "titulo"].forEach((c) => {
  const vistos = new Set();
  todos.forEach((l) => { if (vistos.has(l[c])) problemas.push(`${c} duplicado: ${l[c]}`); vistos.add(l[c]); });
});

console.log("Problemas:", problemas.length ? problemas : "ninguno");
console.log("Por categoría:", cuenta(todos, (l) => l.categoria));
console.log("Por estado:", cuenta(todos, estado));
console.log("Inactivos (activo=false):", todos.filter((l) => !l.activo).map((l) => l.id));
