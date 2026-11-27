# Estructura del dataset de libros de BookHub

Archivo final: `libros.json` (arreglo JSON de 35 objetos). No contiene el campo `estado`: se calcula en la aplicación.

| Campo | Tipo | Obligatorio | Restricciones | Ejemplo |
|---|---|---|---|---|
| id | Entero | Sí | Único y mayor que 0 | 1 |
| codigo | Texto | Sí | `LIB` + tres dígitos; único | LIB001 |
| titulo | Texto | Sí | 3 a 120 caracteres | Cien años de soledad |
| categoria | Categórico | Sí | Una categoría válida | Literatura |
| precio | Numérico | Sí | Entero positivo; COP | 55000 |
| stock | Entero | Sí | Mayor o igual a 0 | 18 |
| stockMinimo | Entero | Sí | Mayor o igual a 0 | 5 |
| autor | Texto | Sí | 3 a 80 caracteres | Gabriel García Márquez |
| editorial | Texto | Sí | 3 a 80 caracteres | Vintage Español |
| isbn | Texto | Sí | ISBN-13 válido (13 dígitos, dígito de control correcto) y único | 9780307474728 |
| anioPublicacion | Entero | Sí | Entre 1450 y 2026 | 2009 |
| activo | Booleano | Sí | `true` / `false` | true |

Categorías válidas: Literatura, Ciencia y tecnología, Educación, Historia, Infantil y juvenil, Desarrollo personal.

Regla de estado (se calcula, no se guarda):
- Agotado: `stock === 0`
- Stock bajo: `stock > 0` y `stock <= stockMinimo`
- Disponible: `stock > stockMinimo`

## Origen de los datos y ISBN

| Registros | Origen | ISBN |
|---|---|---|
| id 1 a 5 (LIB001–LIB005) | Escritos a mano (ejemplos few-shot) | **Reales**, verificados en Open Library contra título, autor, editorial y año de esa edición |
| id 6 a 35 (LIB006–LIB035) | Generados con IA (Claude) | **Simulados / de prueba**: empiezan por `978999`, con dígito de control ISBN-13 válido. Títulos y autores ficticios. No corresponden a publicaciones reales |

Edición de los cinco registros manuales (el ISBN identifica una edición, no la obra):

| Código | Título | Editorial | Año de la edición | ISBN |
|---|---|---|---|---|
| LIB001 | Cien años de soledad | Vintage Español | 2009 | 9780307474728 |
| LIB002 | Clean Code | Prentice Hall | 2008 | 9780132350884 |
| LIB003 | El principito | Salamandra | 2017 | 9788478887194 |
| LIB004 | Sapiens | Debate | 2015 | 9788499926223 |
| LIB005 | Hábitos atómicos | Diana | 2020 | 9788418118036 |

Archivos de esta carpeta:
- `libros_manuales.json`: los 5 registros escritos a mano.
- `libros_ia_original.json`: los 30 registros tal como los devolvió la IA (sin tocar).
- `libros.json`: dataset inicial de 35 registros (5 manuales + 30 IA).
- `verificar_dataset.js`: comprobación básica de la Fase 3 (la validación formal es `validacion.js` de la Fase 4).
