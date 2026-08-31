# Demo portable — llevar el proyecto en una memoria USB

Permite **demostrar el sistema en cualquier PC con Windows sin instalar nada**
(no hace falta Node, npm, ni permisos de administrador).

## Qué copiar a la memoria

Copia la **carpeta completa del proyecto** a la USB:

```
USB:\varadero-taxis\
├── portable\node\          ← Node.js portable (~110 MB, ya incluido)
├── node_modules\           ← dependencias (313 MB, ya instaladas)
├── src\, public\, .env     ← código y claves de Supabase
├── iniciar-servidor.bat    ← doble click aquí
└── (todo lo demás)
```

Total: ~450 MB. Se copia TODO (incluye `.env` — **no perder ni compartir la USB**).

## Cómo hacer la demo

1. Conectar la USB a cualquier PC con Windows.
2. Doble click en `iniciar-servidor.bat`.
3. Si Windows muestra aviso de SmartScreen: **Más información → Ejecutar de todos modos**.
4. Se abre el navegador en `http://localhost:8080/` automáticamente.
5. Recorrido sugerido para el empresario:
   - **Landing** → ver la web pública y el formulario de reserva.
   - Crear una **reserva de prueba** → mostrar el PDF descargable.
   - **/gestion** (PIN `246810`) → panel de administración, buscador, editar/eliminar.
   - **/seguimiento?codigo=VRD-...** → tracker del cliente.

## Requisitos en la PC de la demo

- Windows (el node portable incluido es para Windows x64).
- **Internet** — la base de datos y las fotos están en Supabase (nube).
  Sin internet la página carga pero sin datos.

## Notas

- El `.bat` usa primero el Node de la memoria (`portable\node`); si no existe,
  usa el Node instalado en la PC (si lo hay).
- Primera carga desde USB 2.0 puede tardar 20–40 s. USB 3.0 recomendada.
- No borrar `portable\node` ni `node_modules` — son lo que hace portable.
- El servidor no se instala en la PC: al cerrar la ventana (Ctrl+C), todo queda igual.
- En Mac/Linux habría que reemplazar `portable\node` por la versión de ese sistema
  (descargar de https://nodejs.org → archivo ZIP correspondiente).
