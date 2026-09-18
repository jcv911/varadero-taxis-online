# Progreso de Auditoría — Varadero Taxis Online

**Fecha:** 18 de septiembre de 2026
**Proyecto:** varadero-taxis-online (Lovable + React 19 + Supabase)
**Repo GitHub:** jcv911/varadero-taxis-online (rama local `master`, push a `main`)
**Supabase:** rvixvwzgbbrvtgdoupcg (vía Lovable Cloud)

---

## Estado General

| Fase | Descripción | Estado |
|------|-------------|--------|
| 0 | Documentación baseline (AUDITORIA.md) | ✅ Completo |
| 1a | Constantes centralizadas (`src/lib/constants.ts`) | ✅ Completo |
| 1b | WhatsApp hardcodeado reemplazado en 5 archivos | ✅ Completo |
| 1c | Skill auto-resume para OmniRoute timeouts | ✅ Completo |
| 2a | SQL migración completa (RPCs, admin, modelos, soft-delete) | ✅ Completo |
| 2b | Push a GitHub y sync con Lovable | ✅ Completo |
| 2c | SQL ejecutado en Lovable → Cloud → SQL Editor | ✅ Success |
| 3 | Fix SSR env vars (`SUPABASE_URL` sin prefijo VITE_) | ⛔ Bloqueado (sin créditos Lovable) |
| 4 | Verificar login `/gestion` desde navegador externo | ⏳ Pendiente (depende de Fase 3) |
| 5 | Documentación final post-cambios | ⏳ Pendiente |

---

## Lo que se hizo (detalle)

### Fase 0 — Baseline
- Archivo `AUDITORIA.md` creado con análisis completo del proyecto
- Métricas: ~7,900 LOC propios, 205 archivos, stack React 19 + TanStack Start + Tailwind v4 + Supabase
- 17 problemas identificados (3 críticos, 7 importantes, 7 mejoras)
- Procedimiento de rollback documentado

### Fase 1 — Código Frontend

#### 1a. `src/lib/constants.ts` (NUEVO)
```ts
export const WHATSAPP_NUMBER = "5358117692";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
export const RESERVAS_EMAIL = "reservas@taxivaradero.cu";
export const SERVICE_TIMEZONE = "America/Havana";
export const MAX_DAYS_AHEAD = 90;
export const MIN_LEAD_MINUTES = 60;
```

#### 1b. Archivos modificados (WhatsApp/email centralizados)
| Archivo | Cambios |
|---------|---------|
| `src/components/BookingForm.tsx` | Import constantes, reemplazo 2 URLs de WhatsApp |
| `src/routes/gestion.tsx` | Import constantes, reemplazo URL WhatsApp en notificaciones |
| `src/routes/seguimiento.tsx` | Import constantes, reemplazo 2 URLs de WhatsApp |
| `src/routes/index.tsx` | Import constantes, reemplazo WhatsApp + email |
| `src/routes/aeropuerto.tsx` | Import constantes, reemplazo 2 URLs de WhatsApp |

Verificado: `grep` confirma 0 instancias restantes de `wa.me/5358117692` en src/.

#### 1c. Skill `omniroute-auto-resume`
Creada en `~/AppData/Local/hermes/skills/omniroute-auto-resume/SKILL.md`.
Procedimiento de auto-recuperación cuando el modelo gratuito (OmniRoute) da timeout o se cuelga.

### Fase 2 — Base de Datos (SQL)

#### Archivo: `supabase/migrations/20260918000000_auditoria_fase1_2.sql`

**Bloque 1:** Tabla `admins` + función `es_admin()`
- Crea tabla si no existe, habilita RLS, define helper SECURITY DEFINER

**Bloque 2:** Registrar admin existente
- Busca `mi11tpro911@gmail.com` en `auth.users` por email
- Inserta UUID en `public.admins` con ON CONFLICT DO NOTHING
- NO toca auth.users (el usuario ya fue creado correctamente por Lovable UI)

**Bloque 3:** Columnas faltantes (idempotente)
- `reservas.telefono` (text)
- `reservas.deleted_at` (timestamptz) — para soft delete
- `modelos_autos.imagen_url` (text)
- `modelos_autos.unidades_dia` (integer, default 2)

**Bloque 4:** Funciones auxiliares
- `slot_capacidad()` → retorna 2
- `hora_valida(text)` → regex 05:00-23:30 cada 30 min

**Bloque 5:** DROP de todas las firmas viejas
- Borra versiones con PIN (`listar_reservas(text)`, etc.)
- Borra versiones sin PIN que tenían firma distinta (`listar_modelos()` vieja sin imagen_url/unidades_dia)
- **Lección aprendida:** PostgreSQL error 42P13 impide CREATE OR REPLACE si cambia el tipo de retorno. Hay que DROP explícito de TODAS las variantes de firma antes de recrear.

**Bloque 6:** RPCs nuevas (sin PIN, con `es_admin()`)
- `listar_reservas()` — filtra `deleted_at IS NULL`
- `actualizar_estado(codigo, estado)`
- `editar_reserva(...)` — valida disponibilidad hora + cupo modelo/día
- `eliminar_reserva(codigo)` — SOFT DELETE (set deleted_at + cancelada)
- `consultar_reserva(codigo)` — filtra soft-deleted
- `crear_reserva(...)` — zona horaria `America/Havana`, lead time 60 min, max 90 días, filtro soft-deleted en conteo
- `horarios_ocupados(fecha)` — filtra soft-deleted
- `guardar_modelo(...)` — upsert con ON CONFLICT
- `eliminar_modelo(id)` — desactiva (activo=false)
- `listar_modelos()` — incluye imagen_url y unidades_dia
- `disponibilidad_modelo(fecha)` — cuenta reservadas vs unidades_dia

**Bloque 7:** Permisos
- Admin RPCs: solo `authenticated`
- Públicas (crear/consultar/horarios/modelos): `anon, authenticated`

**Bloque 8:** Seed de modelos
- C200, B180, GLA180 con ON CONFLICT DO NOTHING

**Bloque 9:** Storage policy
- Upload a bucket `modelos` solo si `es_admin()`

**Resultado:** Usuario pegó el SQL en Lovable → Cloud → SQL Editor → dio SUCCESS.

### Git / Deploy
- Commit `78c598a`: Fase 1 (constantes + WhatsApp)
- Commit `849c357`: SQL fix (DROPs de firmas viejas)
- Push: `git push origin master:main` (rama local es `master`, Lovable lee `main`)
- Lovable reconstruyó y publicó (tuvo que resolver pérdida de conexión GitHub)

---

## ⛔ Bloqueo Actual: Variables SSR sin prefijo VITE_

### Problema
La app publicada en `varadero-taxis-online.lovable.app/gestion` muestra:
> Missing Supabase environment variable(s): SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY

El preview interno de Lovable funciona bien, pero la versión publicada no inyecta las variables sin prefijo `VITE_` al SSR.

### Código causante
En `src/integrations/supabase/client.ts` línea 35-37:
```ts
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
```
El SSR (TanStack Start/Nitro) usa `process.env.SUPABASE_URL` que no tiene prefijo VITE_.

### Intentos fallidos
1. Agregar `VITE_*` como Secrets en Lovable → Error: "VITE_ prefixed variables are build-time browser values and should be defined in .env files, not in secrets"
2. Pedirle a Lovable por chat que agregue las vars sin prefijo → Lovable dice que ya existen pero el SSR publicado sigue fallando

### Solución pendiente (requiere créditos Lovable o acción manual)
Opción A: Decirle a Lovable por chat que modifique `.env` para incluir ambas versiones:
```
VITE_SUPABASE_URL=https://rvixvwzgbbrvtgdoupcg.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_21mGzO2D9-vU32A0OKMXoA_kP2H8So2
SUPABASE_URL=https://rvixvwzgbbrvtgdoupcg.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_21mGzO2D9-vU32A0OKMXoA_kP2H8So2
```

Opción B: Modificar `client.ts` para que el SSR también lea las VITE_ (cambio de código, requiere push + rebuild).

---

## Pendientes cuando se desbloquee

- [ ] Resolver variables SSR
- [ ] Verificar login `/gestion` desde navegador externo
- [ ] Verificar que panel admin muestra reservas y modelos
- [ ] Verificar que landing page muestra los 3 modelos (no "Pronto actualizamos")
- [ ] Correr verificación SQL: `SELECT count(*) FROM public.modelos_autos WHERE activo=true;` → debe dar 3
- [ ] Correr verificación SQL: `SELECT count(*) FROM public.admins;` → debe dar 1
- [ ] Documentación final post-cambios (actualizar AUDITORIA.md)
- [ ] Limpiar doble lockfile (bun.lock vs package-lock.json)
- [ ] Considerar separar `gestion.tsx` (1215 líneas) en componentes

---

## Lecciones Aprendidas (para skills)

1. **PostgreSQL 42P13:** No se puede cambiar el tipo de retorno de una función con CREATE OR REPLACE. Siempre hacer DROP FUNCTION IF EXISTS de TODAS las firmas históricas antes de recrear.

2. **Lovable Secrets vs .env:** Lovable rechaza variables con prefijo `VITE_` en Secrets porque son de frontend. Las variables SSR necesitan estar en `.env` sin prefijo.

3. **Git branch mismatch:** El repo local usa rama `master` pero Lovable lee de `main`. El push correcto es `git push origin master:main --force`.

4. **Admin user creation:** Nunca hacer INSERT directo en `auth.users`. Usar Lovable → Cloud → Users → Add user, luego registrar el UUID en `public.admins`.

5. **Lovable reconstrucción:** Al forzar push a GitHub, Lovable puede perder la sincronización temporal. Usar Git → Re-check para restaurarla.

</content>