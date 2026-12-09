# Tarjetas NASA

Aplicación estática para crear tarjetas de felicitación con la imagen astronómica de NASA correspondiente a una fecha.

## Archivos del proyecto

```text
tarjetas_nasa/
├── index.html
├── tarjetas_nasa.html
├── Tarjetas.js
├── tarjetas_style.css
├── assets/
│   └── images/
│       └── logo_nasa.png
├── .gitignore
└── README.md
```

`index.html` es la página principal que usa GitHub Pages. `tarjetas_nasa.html` redirige a `index.html` para conservar el enlace anterior.

## Ejecutar en Visual Studio Code

Abre la carpeta del proyecto en VS Code, instala la extensión **Live Server** si no la tienes, y abre `index.html` con **Open with Live Server**. No abras la página directamente como archivo `file://`, porque el navegador puede bloquear las peticiones a NASA.

## API y claves

La aplicación consulta el endpoint público `https://science.nasa.gov/wp-json/wp/v2/apod-basic` y recorre su archivo paginado para localizar la fecha. Este endpoint no requiere una clave de API. No agregues claves al JavaScript ni las subas al repositorio.

## Publicar con GitHub Pages

1. Crea un repositorio nuevo en GitHub.
2. Sube los archivos de nivel principal directamente a la raíz del repositorio: `index.html`, `tarjetas_nasa.html`, `Tarjetas.js`, `tarjetas_style.css`, `README.md` y `.gitignore`. No los pongas dentro de otra carpeta `tarjetas_nasa`.
3. Para conservar la carpeta de imágenes al subir desde la página de GitHub:
   - En la raíz del repositorio, selecciona **Add file → Create new file**.
   - Como nombre escribe `assets/images/.gitkeep` y guarda el archivo con **Commit changes**. Esto crea ambas carpetas.
   - Entra a `assets/images`, selecciona **Add file → Upload files** y sube `logo_nasa.png`. Puedes dejar `.gitkeep`; no afecta la página.
4. Comprueba que la estructura del repositorio quede así:

   ```text
   index.html
   Tarjetas.js
   tarjetas_style.css
   assets/
   └── images/
       └── logo_nasa.png
   ```

   Respeta mayúsculas y minúsculas en los nombres: GitHub Pages distingue `Tarjetas.js` de `tarjetas.js`.
5. Abre **Settings → Pages**. En **Build and deployment**, elige **Deploy from a branch**, selecciona la rama `main` y la carpeta `/(root)`, y guarda.
6. Cuando termine la publicación, abre la URL que aparece en esa sección de Pages.

El proyecto no necesita proceso de compilación ni dependencias de Node.js.
