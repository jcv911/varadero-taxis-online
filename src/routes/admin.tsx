import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  actualizarEstado,
  estadoInfo,
  listarReservas,
  PASOS,
  type Reserva,
} from "@/lib/reservas";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const TITLE = "Admin | Taxi Varadero Mercedes-Benz";
const PIN_KEY = "vt_admin_pin";

const TABS = ["todas", ...PASOS, "cancelada"] as const;

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: TITLE }],
  }),
  component: Admin,
});

const fieldClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40";

function Admin() {
  const [pin, setPin] = useState(() => sessionStorage.getItem(PIN_KEY) ?? "");
  const [pinInput, setPinInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [intentando, setIntentando] = useState(false);
  const [filtro, setFiltro] = useState<string>("todas");
  const [busqueda, setBusqueda] = useState("");

  const queryClient = useQueryClient();

  const { data: reservas = [], isLoading, isError } = useQuery({
    queryKey: ["admin-reservas", pin],
    queryFn: () => listarReservas(pin),
    enabled: !!pin,
  });

  // Si el PIN guardado deja de ser valido, volvemos al login.
  useEffect(() => {
    if (isError) {
      sessionStorage.removeItem(PIN_KEY);
      setPin("");
      setLoginError("Sesion invalida, vuelve a ingresar el PIN");
    }
  }, [isError]);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError(null);
    const limpio = pinInput.trim();
    if (!limpio) {
      setLoginError("Escribe el PIN");
      return;
    }
    setIntentando(true);
    try {
      await listarReservas(limpio);
      sessionStorage.setItem(PIN_KEY, limpio);
      setPin(limpio);
      setPinInput("");
    } catch {
      setLoginError("PIN incorrecto");
    } finally {
      setIntentando(false);
    }
  };

  const logout = () => {
    sessionStorage.removeItem(PIN_KEY);
    setPin("");
    setFiltro("todas");
    setBusqueda("");
  };

  const updateMutation = useMutation({
    mutationFn: ({ codigo, estado }: { codigo: string; estado: string }) =>
      actualizarEstado(pin, codigo, estado),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reservas"] });
      toast.success("Estado actualizado");
    },
    onError: (err) => toast.error("No se pudo actualizar: " + err.message),
  });

  // Filtro por estado + buscador por codigo o nombre.
  const filtradas = useMemo(() => {
    const porEstado = filtro === "todas" ? reservas : reservas.filter((r) => r.estado === filtro);
    const q = busqueda.trim().toLowerCase();
    if (!q) return porEstado;
    return porEstado.filter(
      (r) => r.codigo.toLowerCase().includes(q) || r.nombre.toLowerCase().includes(q),
    );
  }, [reservas, filtro, busqueda]);

  const contar = (estado: string) =>
    estado === "todas" ? reservas.length : reservas.filter((r) => r.estado === estado).length;

  // Contadores: hoy, este mes, total.
  const hoy = new Date().toISOString().slice(0, 10);
  const primerDiaMes = hoy.slice(0, 8) + "01";
  const reservasDia = reservas.filter((r) => r.fecha === hoy).length;
  const reservasMes = reservas.filter((r) => r.fecha >= primerDiaMes).length;

  // Login
  if (!pin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="w-full max-w-sm">
          <div className="text-center">
            <Link to="/" className="font-display text-3xl tracking-widest">
              TAXI<span className="text-primary">VARADERO</span>
            </Link>
            <p className="mt-2 text-sm text-muted-foreground">Acceso del administrador</p>
          </div>
          <form
            onSubmit={handleLogin}
            className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-lift sm:p-8"
          >
            <label
              htmlFor="admin-pin"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-secondary"
            >
              PIN de acceso
            </label>
            <input
              id="admin-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              className={fieldClass}
              placeholder="••••••"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
            />
            {loginError && <p className="mt-2 text-xs text-destructive">{loginError}</p>}
            <button
              type="submit"
              disabled={intentando}
              className="mt-5 w-full rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {intentando ? "Comprobando..." : "Entrar"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Dashboard
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Link to="/" className="font-display text-2xl tracking-widest">
            TAXI<span className="text-primary">VARADERO</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="rounded-full border border-border px-5 py-2 text-sm font-semibold"
            >
              Ver web
            </Link>
            <button
              type="button"
              onClick={logout}
              className="rounded-full border border-destructive/40 px-5 py-2 text-sm font-semibold text-destructive transition hover:bg-destructive/10"
            >
              Salir
            </button>
          </div>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <h1 className="text-4xl sm:text-5xl">Reservas</h1>

        {/* Contadores */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Contador label="Reservas hoy" valor={reservasDia} />
          <Contador label="Este mes" valor={reservasMes} />
          <Contador label="Total" valor={reservas.length} />
        </div>

        {/* Buscador */}
        <input
          type="search"
          aria-label="Buscar por codigo o nombre"
          placeholder="Buscar por codigo VRD-... o nombre"
          className={`${fieldClass} mt-6 max-w-md`}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        {/* Filtros por estado */}
        <div className="mt-4 flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFiltro(tab)}
              aria-pressed={filtro === tab}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                filtro === tab
                  ? "border-transparent bg-ink text-ink-foreground"
                  : "border-border bg-muted text-foreground hover:border-ring"
              }`}
            >
              {tab === "en_camino" ? "en camino" : tab} · {contar(tab)}
            </button>
          ))}
        </div>

        {isLoading && <p className="mt-10 text-sm text-muted-foreground">Cargando reservas...</p>}

        {!isLoading && filtradas.length === 0 && (
          <p className="mt-10 rounded-2xl border border-border bg-muted p-5 text-sm">
            No hay reservas que coincidan con la busqueda.
          </p>
        )}

        {!isLoading && filtradas.length > 0 && (
          <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
            <Table className="min-w-[860px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Codigo</TableHead>
                  <TableHead>Pasajero</TableHead>
                  <TableHead>Telefono</TableHead>
                  <TableHead>Fecha / hora</TableHead>
                  <TableHead>Ruta</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtradas.map((r) => (
                  <FilaReserva
                    key={r.codigo}
                    reserva={r}
                    ocupado={updateMutation.isPending}
                    onCambiar={(estado) =>
                      updateMutation.mutate({ codigo: r.codigo, estado })
                    }
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </main>
  );
}

function Contador({ label, valor }: { label: string; valor: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="font-display text-4xl text-primary">{valor}</p>
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
    </div>
  );
}

function FilaReserva({
  reserva,
  ocupado,
  onCambiar,
}: {
  reserva: Reserva;
  ocupado: boolean;
  onCambiar: (estado: string) => void;
}) {
  const [detalle, setDetalle] = useState(false);
  const info = estadoInfo(reserva.estado);
  const idx = PASOS.indexOf(reserva.estado as (typeof PASOS)[number]);
  const siguiente = idx >= 0 && idx < PASOS.length - 1 ? PASOS[idx + 1] : null;
  const terminada = reserva.estado === "completada" || reserva.estado === "cancelada";

  return (
    <>
      <TableRow>
        <TableCell className="font-display tracking-widest">{reserva.codigo}</TableCell>
        <TableCell>
          <p className="font-semibold">{reserva.nombre}</p>
          <p className="text-xs text-muted-foreground">{reserva.pasajeros} pasajeros</p>
        </TableCell>
        <TableCell className="text-sm">{reserva.telefono || "—"}</TableCell>
        <TableCell>
          <p>{reserva.fecha}</p>
          <p className="text-xs text-muted-foreground">{reserva.hora}</p>
        </TableCell>
        <TableCell>
          <p className="text-sm">
            {reserva.recogida} <span className="text-accent">-&gt;</span> {reserva.destino}
          </p>
        </TableCell>
        <TableCell>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${info.clase}`}>
            {info.label}
          </span>
        </TableCell>
        <TableCell className="text-right">
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDetalle((v) => !v)}
              aria-expanded={detalle}
              className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold transition hover:border-ring"
            >
              {detalle ? "Ocultar" : "Ver detalles"}
            </button>
            {siguiente && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => onCambiar(siguiente)}
                className="rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-ink-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                Avanzar
              </button>
            )}
            {!terminada && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => onCambiar("cancelada")}
                className="rounded-full border border-destructive/40 px-4 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
              >
                Cancelar
              </button>
            )}
          </div>
        </TableCell>
      </TableRow>

      {detalle && (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={7} className="bg-muted/40">
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
              <Detalle label="Recogida" value={reserva.recogida} />
              <Detalle label="Destino" value={reserva.destino} />
              <Detalle label="Modelo" value={reserva.modelo} />
              <Detalle label="Pasajeros" value={String(reserva.pasajeros)} />
              <Detalle label="Telefono" value={reserva.telefono || "—"} />
              <Detalle label="Fecha" value={reserva.fecha} />
              <Detalle label="Hora" value={reserva.hora} />
              <Detalle label="Creada" value={new Date(reserva.created_at).toLocaleString()} />
              {reserva.notas && <Detalle label="Notas" value={reserva.notas} />}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

function Detalle({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-widest text-secondary">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
    </div>
  );
}
