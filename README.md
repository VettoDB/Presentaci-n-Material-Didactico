# La Matemática Contra las Epidemias — Presentación Interactiva

Proyecto web autocontenido (HTML + CSS + JS) para la propuesta didáctica
"La Matemática Contra las Epidemias" (IV Seminario Estudiantil de
Ecuaciones Diferenciales y Educación Matemática, UBB 2026).

## Estructura del proyecto

```
.
├── index.html              → estructura de las diapositivas
├── styles.css               → todos los estilos visuales
├── script.js                 → navegación, animación SEIR, zoom por diapositiva
├── assets/
│   └── images/                → logos institucionales (ver nota abajo)
├── Guia_Interactiva/
│   └── guia.html               → guía interactiva embebida (marcador de posición)
└── README.md
```

## Cómo usarlo

1. Descomprime el ZIP.
2. Abre la carpeta en Visual Studio Code.
3. Abre `index.html` con la extensión **Live Server** (recomendado) o
   simplemente haz doble clic para abrirlo directo en el navegador.
   No requiere instalación, servidor, ni build: es HTML/CSS/JS puro.

## Navegación

- **← / →** o **swipe**: avanzar/retroceder diapositiva.
- **+ / −**: agrandar o achicar el contenido de la diapositiva actual.
- **F**: pantalla completa.
- **Ctrl+S**: descarga una copia de `index.html` con los tamaños de zoom
  actuales ya guardados (útil si ajustaste el zoom de alguna diapositiva
  y quieres conservarlo).

## Notas importantes

### 1. Logotipos institucionales (marcadores de posición)
Los archivos en `assets/images/` (`FACI.png`, `CCE.png`, `UBB.png`,
`logo_CMM_25_ES_color.png`, `LOG_SEMINARIO.png`, `FEDUH.png`) son
**marcadores de posición genéricos**, porque los logotipos originales
no fueron proporcionados. Reemplázalos por los archivos PNG reales
respetando el mismo nombre de archivo y quedará automáticamente
integrado en la diapositiva de título.

### 2. Guía interactiva
`Guia_Interactiva/guia.html` es también un marcador de posición.
Sustitúyelo por tu guía interactiva real (manteniendo el mismo nombre
de archivo y carpeta) para que se muestre dentro del iframe de la
diapositiva "Acceso a Guía Interactiva".

### 3. Tipografías (Google Fonts)
El proyecto usa **Source Serif 4** y **Dancing Script** vía Google
Fonts (`<link>` en `index.html`). Con conexión a internet se cargan
automáticamente. **Sin conexión**, el navegador usa las tipografías
de reserva ya definidas en `styles.css` (Georgia / Times New Roman /
cursive), por lo que la presentación sigue siendo 100% funcional,
solo con una tipografía ligeramente distinta.

Si necesitas fidelidad tipográfica exacta sin internet, descarga los
archivos `.woff2` de [Source Serif 4](https://fonts.google.com/specimen/Source+Serif+4)
y [Dancing Script](https://fonts.google.com/specimen/Dancing+Script)
desde Google Fonts, colócalos en `assets/fonts/` y reemplaza el
`<link>` de Google Fonts en `index.html` por una regla `@font-face`
en `styles.css` apuntando a esos archivos locales.

### 4. KaTeX (renderizado de fórmulas)
La plantilla original incluía KaTeX para renderizar fórmulas LaTeX,
pero el contenido actual no usa ninguna fórmula matemática, así que
se removió esa dependencia externa para simplificar el proyecto y
reducir llamadas a internet. Si en el futuro agregas fórmulas con la
sintaxis `\( ... \)` o `\[ ... \]`, puedes reincorporar KaTeX
descargando la librería (CSS + JS + fuentes) desde
https://github.com/KaTeX/KaTeX/releases en `assets/katex/` y
enlazándola en `index.html`.
