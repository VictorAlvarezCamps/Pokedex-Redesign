# Lanzador de Pokédex Redesign

`Pokedex-Redesign.exe` es un lanzador nativo de Windows (sin consola) que:

1. Sirve la carpeta `build` en `http://127.0.0.1:5173` (o el siguiente puerto libre).
2. Abre la Pokédex en el navegador predeterminado.
3. Deja un icono en la bandeja del sistema para volver a abrirla o cerrarla.

## Volver a compilar el lanzador

Si modificas `launcher/Program.cs`, ejecuta desde PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File launcher\build.ps1
```

Requiere el compilador de .NET Framework incluido en Windows
(`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`).

## Actualizar la aplicación

El lanzador sirve lo que haya en `build`. Si cambias el código de React:

```powershell
npm run build
```

## Notas

- La app necesita conexión a Internet para cargar datos de PokéAPI.
- Cerrar la pestaña del navegador no detiene el servidor: usa **Salir** en el menú del icono de la bandeja.
- Abrir el `.exe` de nuevo simplemente vuelve a abrir la pestaña en el servidor ya activo.
