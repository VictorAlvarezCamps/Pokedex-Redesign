# Pokédex Redesign

Aplicación web para consultar Pokémon por región, buscar por nombre o número, filtrar por tipo y ver la ficha completa de cada uno. Está construida con React y se alimenta de la [PokéAPI](https://pokeapi.co/).

## Capturas

Vista principal:

![Vista principal de la Pokédex con la región de Kanto](docs/preview.png)

Ficha de detalle:

![Ficha de detalle de Charizard](docs/detalle.png)

Vista móvil:

![Vista móvil con el buscador y la rejilla de Pokémon](docs/movil.png)

## Funcionalidad

- Diez regiones: Kanto, Johto, Hoenn, Sinnoh, Teselia, Kalos, Alola, Galar, Hisui y Paldea.
- Buscador por nombre o número de Pokédex.
- Filtro por tipo y botones de acceso rápido a los tipos más habituales.
- Favoritos guardados en el navegador mediante `localStorage`.
- Ficha de detalle con tipos, altura, peso, estadísticas base y habilidades.
- Información de especie: descripción, hábitat, color, tasa de captura, felicidad base y grupos huevo.
- Variantes macho, hembra y shiny, además de formas alternativas cuando la API las ofrece.
- Sprites animados de Pokémon Showdown.
- Interfaz adaptable a escritorio, tablet y móvil.

## Tecnologías

- React 16.12 con hooks, sin librerías externas de estado.
- Create React App 3.3.1 para el desarrollo y la compilación.
- CSS propio, sin framework.
- [PokéAPI v2](https://pokeapi.co/) para los datos.
- [PokeAPI/sprites](https://github.com/PokeAPI/sprites) para los sprites animados.

## Puesta en marcha

Requisitos: Node.js y npm.

```bash
npm install
npm start
```

La aplicación queda disponible en `http://localhost:3000`.

Para generar la versión de producción:

```bash
npm run build
```

### Nota sobre la versión de Node

El proyecto usa Create React App 3.3.1, que trabaja con webpack 4. Con Node 17 o superior, `npm start` falla con el error `ERR_OSSL_EVP_UNSUPPORTED`. Para evitarlo hay que habilitar el proveedor OpenSSL anterior:

```powershell
$env:NODE_OPTIONS = "--openssl-legacy-provider"
npm start
```

En `cmd.exe`:

```bat
set NODE_OPTIONS=--openssl-legacy-provider
npm start
```

## Lanzador para Windows

En la raíz del proyecto está `Pokedex-Redesign.exe`, un lanzador que sirve la carpeta `build` en `http://127.0.0.1:5173` y abre la aplicación en el navegador. Deja un icono en la bandeja del sistema para volver a abrirla o cerrarla.

El ejecutable no compila el proyecto: sirve el contenido de `build`. Antes de usarlo hay que ejecutar `npm run build`. Su código está en `launcher/Program.cs` y se recompila con:

```powershell
powershell -ExecutionPolicy Bypass -File launcher\build.ps1
```

## Estructura

```
Pokedex-Redesign/
├── public/
│   ├── favicon.ico
│   └── index.html
├── src/
│   ├── App.js          # componente principal y lógica de datos
│   ├── index.js        # punto de entrada
│   ├── styles.css      # estilos
│   └── img/            # imágenes auxiliares
├── docs/               # capturas para el README
├── launcher/
│   ├── Program.cs      # servidor local y bandeja del sistema
│   ├── build.ps1
│   └── README.md
├── build/              # generado por npm run build (ignorado en Git)
├── package.json
└── Pokedex-Redesign.exe
```

## Datos y créditos

- Datos de Pokémon, especies y regiones: [PokéAPI](https://pokeapi.co/).
- Sprites animados: [PokeAPI/sprites](https://github.com/PokeAPI/sprites), basados en Pokémon Showdown.
- Tipografías DM Sans y Space Grotesk, servidas por Google Fonts.

## Aviso legal

Proyecto personal y sin ánimo de lucro, sin relación con Nintendo, Creatures Inc. ni GAME FREAK inc. Pokémon y los nombres de sus personajes son marcas registradas de sus respectivos propietarios. Los datos y sprites pertenecen a sus autores.

## Notas

- La aplicación necesita conexión a Internet para consultar la API y cargar los sprites.
- Al cambiar de región se hace una petición por cada Pokémon, así que la primera carga puede tardar unos segundos.
- Los favoritos se guardan por navegador y no se sincronizan entre dispositivos.
- `node_modules`, `build`, los registros y el ejecutable están excluidos mediante `.gitignore`.
