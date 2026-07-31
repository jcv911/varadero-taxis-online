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

  const filtradas = useMemo(() => {
    if (filtro === "todas") return reservas;
    return reservas.filter((r) => r.estado === filtro);
  }, [reservas, filtro]);

  const contar = (estado: string) =>
    estado === "todas" ? reservas.length : reservas.filter((r) => r.estado === estado).length;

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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl">Reservas</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {reservas.length} reservas en total
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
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
        </div>

        {isLoading && <p className="mt-10 text-sm text-muted-foreground">Cargando reservas...</p>}

        {!isLoading && filtradas.length === 0 && (
          <p className="mt-10 rounded-2xl border border-border bg-muted p-5 text-sm">
            No hay reservas {filtro !== "todas" && `en estado "${filtro}"`} por el momento.
          </p>
        )}

        {!isLoading && filtradas.length > 0 && (
          <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
            <Table className="min-w-[860px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Codigo</TableHead>
                  <TableHead>Pasajero</TableHead>
                  <TableHead>Fecha / hora</TableHead>
                  <TableHead>Ruta</TableHead>
                  <TableHead>Modelo</TableHead>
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

function FilaReserva({
  reserva,
  ocupado,
  onCambiar,
}: {
  reserva: Reserva;
  ocupado: boolean;
  onCambiar: (estado: string) => void;
}) {
  const info = estadoInfo(reserva.estado);
  const idx = PASOS.indexOf(reserva.estado as (typeof PASOS)[number]);
  const siguiente = idx >= 0 && idx < PASOS.length - 1 ? PASOS[idx + 1] : null;
  const terminada = reserva.estado === "completada" || reserva.estado === "cancelada";

  return (
    <TableRow>
      <TableCell className="font-display tracking-widest">{reserva.codigo}</TableCell>
      <TableCell>
        <p className="font-semibold">{reserva.nombre}</p>
        <p className="text-xs text-muted-foreground">{reserva.pasajeros} pasajeros</p>
      </TableCell>
      <TableCell>
        <p>{reserva.fecha}</p>
        <p className="text-xs text-muted-foreground">{reserva.hora}</p>
      </TableCell>
      <TableCell>
        <p className="text-sm">
          {reserva.recogida} <span className="text-accent">-&gt;</span> {reserva.destino}
        </p>
        {reserva.notas && (
          <p className="mt-1 max-w-[220px] truncate text-xs text-muted-foreground" title={reserva.notas}>
            {reserva.notas}
          </p>
        )}
      </TableCell>
      <TableCell className="text-sm">{reserva.modelo}</TableCell>
      <TableCell>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${info.clase}`}>
          {info.label}
        </span>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-2">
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
  );
}
