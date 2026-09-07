# INSTRUCCIONES — Varadero Taxi Dreams

Guía para **levantar, desarrollar y hacer backup** del proyecto. Léela completa si vas a continuar el desarrollo (en esta u otra PC).

## ¿Qué es este proyecto?

Web de marketing + reservas de taxis Mercedes-Benz en Varadero, Cuba. Stack:

- **Frontend**: React 19 + TanStack Start/Router/Query + Tailwind v4 + shadcn/ui
- **Backend**: Supabase (PostgreSQL) — la base de datos y las fotos viven en la nube, no en este disco
- **Build**: Vite 8 / Nitro (deploy a Cloudflare/Lovable)

## Cómo arrancar en una PC nueva

```powershell
cd ruta-del-proyecto
npm install          # instala dependencias (node_modules NO se copia en backups)
npm run dev          # arranca en http://localhost:8080/
```

> Requisitos: **Node.js** (v18+) y **npm**. No hace falta Supabase CLI (las migraciones se aplican desde Lovable).

## Estructura importante

| Ruta                                | Qué es                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `src/routes/index.tsx`              | Landing principal                                                                  |
| `src/routes/gestion.tsx`            | **Panel admin** (ruta oculta `/gestion`, login email/contraseña vía Supabase Auth) |
| `src/routes/seguimiento.tsx`        | Tracker del cliente (`/seguimiento?codigo=VRD-...`)                                |
| `src/routes/aeropuerto.tsx`         | Página SEO de aeropuerto                                                           |
| `src/components/BookingForm.tsx`    | Formulario de reserva                                                              |
| `src/lib/modelos.ts`, `reservas.ts` | Clientes de Supabase (RPC)                                                         |
| `src/lib/auth.ts`                   | Login/logout del admin (Supabase Auth)                                             |
| `src/lib/pdf.ts`                    | Generador de PDF de reserva                                                        |
| `supabase/migrations/*.sql`         | Migraciones SQL (se aplican en Lovable)                                            |

## El flujo de trabajo (IMPORTANTE)

1. **Desarrollo local**: `npm run dev` → editas → `npm run typecheck` y `npm test` para verificar.
2. **Guardar cambios (git)**: tras cada tarea terminada se hace `git add -A` + `git commit`.
3. **Backup a otro disco**: ejecutar `scripts\backup.ps1` (copia a `D:\varadero-taxis-backup`). **Hacerlo SIEMPRE al terminar una tarea.**
4. **Cambios de base de datos (migraciones)**: cada cambio que toca la BD se escribe en `supabase/migrations/<fecha>.sql` y **se aplica manualmente** en Lovable:
   - Entrar a Lovable → **SQL editor** → New query → pegar el contenido → Run.
   - **Siempre** que una función cambie de tipo de retorno hay que `DROP FUNCTION` primero (PostgreSQL da error 42P13).

## Seguridad / cosas a no tocar

- **Admin**: login con email + contraseña (Supabase Auth). El usuario admin se crea en el dashboard de Supabase → Authentication → Users, y su UID se registra en la tabla `admins` (migración `20260901060000_auth_admin.sql`). El PIN `246810` ya **no existe**.
- **Claves Supabase**: en `.env` (no se versiona en git). No subirlas a repositorios públicos.
- Las RPCs de administración (`listar_reservas`, `editar_reserva`, `eliminar_reserva`, `guardar_modelo`, ...) solo aceptan usuarios en la tabla `admins`; los datos de clientes (teléfonos) ya no viajan con la anon key.
- **NO reescribir historial git** (el proyecto está conectado a Lovable; fuerza push/amend puede romper la sincronización).

## Cómo continuar desde otra PC

1. Copiar la carpeta del proyecto (o el backup de `D:\varadero-taxis-backup`) a la PC nueva.
2. `npm install` y `npm run dev` (necesitas el `.env` con las claves de Supabase — está en el backup).
3. Seguir este mismo flujo (git + backups + migraciones en Lovable).

## Estado actual (última actualización)

- ✅ Reservas (crear, ver, editar, eliminar), disponibilidad por hora y por modelo/día
- ✅ Panel admin en `/gestion` con **Supabase Auth** (email/contraseña), buscador, filtros, contadores, detalles, CRUD de modelos
- ✅ Fotos de modelos (URL o subida local a Supabase Storage, solo admins pueden subir)
- ✅ PDF de reserva descargable
- ✅ SEO (schema.org, página /aeropuerto)
- ✅ Tests (`npm test`) y verificación de tipos (`npm run typecheck`)
- ✅ **Supabase Auth aplicado y funcionando**: el panel `/gestion` usa email/contraseña y las RPCs valida. con `es_admin()` (la migración `20260901060000_auth_admin.sql` y la creación del admin ya se hicieron en Lovable).

## Supabase Auth — ya aplicado y verificado ✅

> La migración a Supabase Auth (`20260901060000_auth_admin.sql`) y la creación del
> usuario admin **ya se completaron** en el SQL editor de Lovable y se verificaron
> de punta a punta: login del admin OK y `listar_reservas()` responde los datos.
> El panel `/gestion` usa email + contraseña (Supabase Auth) y las RPCs validan con
> `es_admin()`. **No queda ningún paso pendiente.**
