# Auditoría — Varadero Taxis Online

**Fecha:** 18 de septiembre de 2026
**Proyecto:** varadero-taxis-online-main (Lovable + React 19 + Supabase)
**Auditor:** Hermes Agent (Qwen3.8)
**Estado:** Documento base previo a cambios — sirve como punto de retorno si algo falla.

---

## 1. Resumen del Proyecto

| Métrica | Valor |
|---|---|
| Total líneas de código | ~7,900 (sin node_modules) |
| Lenguaje principal | TSX/TypeScript (5,504 + 894 LOC) |
| SQL (migraciones) | 1,077 LOC en 10 archivos |
| Stack | React 19 + TanStack Start/Router + Tailwind v4 + Supabase + Vite 8 |
| Componentes UI | 50+ (shadcn/ui generados por Lovable) |
| Archivos propios (negocio) | ~20 |
| Tests | 2 archivos (auth.test.ts 72 líneas, reservas.test.ts 54 líneas) |
| Package manager | Bun (bun.lock) + npm (package-lock.json) — conflicto |

### Archivos clave de negocio

| Archivo | Líneas | Función |
|---|---|---|
| `src/routes/gestion.tsx` | 1,215 | Panel admin completo (login, reservas, modelos) |
| `src/components/BookingForm.tsx` | 652 | Formulario de reserva público |
| `src/lib/i18n.tsx` | 333 | Sistema de traducciones ES/EN |
| `src/routes/seguimiento.tsx` | 247 | Página de seguimiento de reserva |
| `src/routes/index.tsx` | 306 | Landing page principal |
| `src/lib/reservas.ts` | 177 | RPCs de reservas (crear, consultar, editar, eliminar) |
| `src/routes/__root.tsx` | 149 | Layout raíz, 404, error boundary |
| `src/lib/modelos.ts` | 86 | CRUD de modelos de autos |
| `src/integrations/supabase/client.ts` | 71 | Cliente Supabase (auto-generado por Lovable) |
| `src/lib/availability.ts` | 65 | Lógica de slots horarios |
| `src/lib/auth.ts` | 44 | Login/logout admin |
| `src/integrations/supabase/types.ts` | 402 | Tipos DB auto-generados |

---

## 2. Problemas Críticos (Seguridad)

### 2.1 Número de WhatsApp hardcodeado en el frontend
- **Archivos afectados:** `BookingForm.tsx:13`, `gestion.tsx:351`, `seguimiento.tsx:169,222`, `index.tsx:276`
- **Valor:** `5358117692` escrito directamente en 4+ archivos
- **Riesgo:** Exposición del número; cambio requiere editar múltiples archivos
- **Solución:** Constante centralizada o variable de entorno `VITE_WHATSAPP_NUMBER`

### 2.2 Autenticación admin sin verificar rol en cliente
- **Archivo:** `src/lib/auth.ts`
- **Problema:** `sesionActual()` verifica que exista usuario con email pero NO comprueba tabla `admins`. Cualquier usuario de Supabase Auth podría acceder a `/gestion`.
- **Mitigación actual:** Las RPCs validan en servidor, pero la UI no protege la ruta
- **Solución:** Llamar `supabase.rpc("es_admin")` tras login

### 2.3 Contraseña de admin en repositorio
- **Archivo:** `PEGAR-EN-LOVABLE.sql` (no listado pero referenciado en memoria)
- **Riesgo:** Credenciales expuestas si el repo es accesible
- **Solución:** Eliminar archivo, rotar contraseña

### 2.4 Eliminación física de reservas sin soft-delete
- **Archivo:** `src/lib/reservas.ts:169-176`
- **Problema:** `eliminarReserva()` borra permanentemente. Sin recuperación ni auditoría.
- **Solución:** Columna `deleted_at` o log de eliminaciones

---

## 3. Problemas Importantes (Funcionamiento)

### 3.1 gestion.tsx monolítico (1,215 líneas)
- Todo en un archivo: Login, Dashboard, ReservasTable, ModelosAdmin, FormularioModelo, FormularioEditarReserva, ConfirmarEliminar, Contador, FilaReserva, Detalle
- **Solución:** Separar en componentes independientes

### 3.2 Contadores sin memoizar
- **Archivo:** `gestion.tsx:264-271`
- `reservasDia`, `reservasMes`, `reservasNuevas` recalculados en cada render
- **Solución:** `useMemo(() => ..., [reservas])`

### 3.3 Validación de pasajeros hardcodeada a máximo 4
- **Archivos:** `BookingForm.tsx:208` (Zod `.max(4)`), `gestion.tsx:1005` (`pax > 4`)
- **Problema:** El formulario de modelo permite hasta 12 pasajeros, pero la reserva bloquea en 4
- **Solución:** Límite dinámico según modelo seleccionado

### 3.4 Sin Realtime en panel admin
- **Archivo:** `gestion.tsx:176-179`
- `listarReservas()` se llama una vez. Nuevas reservas requieren refresh manual.
- **Solución:** Supabase Realtime channel

### 3.5 Zona horaria usa reloj local del navegador
- **Archivo:** `availability.ts:29-31,44-48`
- `todayISO()` y `getSlotsForDate()` usan `new Date()` local
- **Problema:** Turista en Europa ve horarios de Europa, no de Cuba (UTC-4)
- **Solución:** Forzar timezone America/Havana o trabajar en UTC

### 3.6 Schema Zod reconstruido en cada render
- **Archivo:** `BookingForm.tsx:165-260`
- `bookingSchema` en `useMemo` con 5 dependencias que cambian frecuentemente
- **Solución:** Schema estático fuera del componente + validaciones dinámicas separadas

---

## 4. Mejoras Recomendadas

### 4.1 Rutas y precios hardcodeados
- `index.tsx:74-81`: Array `routes` con 6 rutas escritas en código
- Deberían venir de BD (ya existe tabla `zone_fares` en proyecto Vixo)

### 4.2 Imágenes sin optimizar
- `hero-taxi.jpg`: 315 KB, `gla180.jpg`: 157 KB, `c200.jpg`: 163 KB, `b180.jpg`: 144 KB
- Sin WebP, sin `<picture>`, hero sin `loading="eager"` explícito

### 4.3 Componentes shadcn no utilizados
- Instalados pero probablemente sin uso: carousel, chart, recharts, resizable, menubar, navigation-menu, context-menu, hover-card, input-otp, command, drawer, etc.
- Suman peso al bundle innecesariamente

### 4.4 Tests insuficientes
- Solo `auth.test.ts` (72 líneas) y `reservas.test.ts` (54 líneas)
- Sin cobertura para: availability.ts, BookingForm.tsx, i18n.tsx, modelos.ts

### 4.5 Doble lockfile
- `bun.lock` (1,107 líneas) + `package-lock.json` (8,649 líneas)
- Elegir uno solo

### 4.6 Página 404 solo en inglés
- `__root.tsx:22`: "Page not found" hardcodeado

### 4.7 HTML lang hardcodeado
- `__root.tsx:124`: `<html lang="en">` siempre, aunque el idioma sea español

---

## 5. Arquitectura General

### Lo bueno
- Operaciones de BD vía RPCs de Supabase (no queries directos desde frontend)
- Tipos de Supabase auto-generados
- Sistema i18n simple y funcional
- Lógica de disponibilidad sólida (bloqueo horas pasadas, lead time 60 min, cupos diarios)
- Zod para validación de formularios
- Proxy lazy para cliente Supabase (no inicializa hasta primer uso)

### Lo mejorable
- Todo el negocio vive en el frontend
- No hay capa de servicios intermedia
- Lógica duplicada entre frontend y RPCs SQL
- Estado global manejado con useState local en lugar de context/store para datos compartidos

---

## 6. Plan de Correcciones por Fase

### Fase 1 — Seguridad (crítica, bajo esfuerzo)
1. Crear `src/lib/constants.ts` con WHATSAPP_NUMBER y reemplazar en todos los archivos
2. Añadir verificación `es_admin()` en `auth.ts` tras login
3. Documentar que `PEGAR-EN-LOVABLE.sql` debe eliminarse y rotar contraseña

### Fase 2 — Funcionamiento (media prioridad)
4. Memoizar contadores en `gestion.tsx`
5. Hacer dinámico el max de pasajeros según modelo seleccionado
6. Corregir zona horaria a America/Havana en `availability.ts`
7. Añadir Supabase Realtime al panel admin

### Fase 3 — Calidad de código (mejora continua)
8. Separar `gestion.tsx` en componentes
9. Optimizar schema Zod en BookingForm
10. Limpiar componentes shadcn no usados
11. Unificar lockfile (elegir bun o npm)
12. Internacionalizar página 404
13. Corregir HTML lang en SSR

---

## 7. Rollback

Si algo falla durante las correcciones:

```bash
# Revertir todo el código al estado actual
cd C:\Users\jonny\Desktop\varadero-taxis-online-main\varadero-taxis-online-main
git stash  # guarda cambios locales
git checkout .  # restaura archivos tracked

# Reinstalar dependencias
bun install  # o npm install

# Reconstruir
bun run build
```

---

*Documento generado automáticamente como baseline pre-cambios.*
*Siguiente paso: Ejecutar Fase 1 tras aprobación.*

</output>