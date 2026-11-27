# BookHub · Taller práctico 1 (Desarrollo web con IA)

Plataforma web de una librería digital colombiana construida por fases con apoyo de IA (Claude).
HTML5, CSS3 y JavaScript vanilla; Chart.js solo para el gráfico.

| Carpeta | Contenido |
|---|---|
| `Fase1_Landing/` | Landing page (`index.html`, `styles.css`, `script.js`) |
| `Fase2_Dashboard/` | Dashboard administrativo (`dashboard.html`, `dashboard.css`, `dashboard.js`) |
| `Fase3_Dataset/` | Estructura del dataset, `libros.json` (35 libros), registros manuales y salida original de la IA |
| `Fase4_Validacion/` | `validacion.js`, reportes de validación, dataset de prueba con errores y dataset corregido |
| `Fase5_App/` | Aplicación CRUD con filtros, localStorage y gráfico (ver su `README.md`) |
| `Taller_BookHub_Documento.docx` | Documento con prompts, técnicas, ajustes, pruebas y evidencias |
| `Taller_Practico_1_BookHub.pdf` | Enunciado |

Cada fase tiene una carpeta `evidencias/` con capturas (Fase 1, 2, 3, 4 y 5).

## Cómo ejecutar

`fetch("libros.json")` requiere un servidor local. Desde esta carpeta:

```
python -m http.server 8080
```

- Landing: http://127.0.0.1:8080/Fase1_Landing/index.html
- Dashboard: http://127.0.0.1:8080/Fase2_Dashboard/dashboard.html
- Aplicación: http://127.0.0.1:8080/Fase5_App/index.html

Validación del dataset (Node.js): `node Fase4_Validacion/ejecutar_validacion.js Fase3_Dataset/libros.json`

## Datos de prueba

Libros, autores, reseñas y lectores son ficticios. Los cinco primeros libros usan ISBN reales de ediciones verificadas;
los 30 generados con IA usan ISBN simulados que empiezan por `978999`.

La carpeta `_work/` contiene material de apoyo (texto del enunciado y el script que genera el .docx); se puede omitir del repositorio.
