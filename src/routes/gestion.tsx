import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  actualizarEstado,
  editarReserva,
  eliminarReserva,
  estadoInfo,
  listarReservas,
  PASOS,
  type Reserva,
} from "@/lib/reservas";
import { iniciarSesion, sesionActual, cerrarSesion, type AdminUser } from "@/lib/auth";
import { WHATSAPP_URL } from "@/lib/constants";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  eliminarModelo,
  guardarModelo,
  listarModelos,
  subirImagenModelo,
  type Modelo,
} from "@/lib/modelos";

const TITLE = "Admin | Taxi Varadero Mercedes-Benz";

const TABS = ["todas", ...PASOS, "cancelada"] as const;

export const Route = createFileRoute("/gestion")({
  head: () => ({
    meta: [{ title: TITLE }],
  }),
  component: Admin,
});

const fieldClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40";

function Admin() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [cargandoSesion, setCargandoSesion] = useState(true);

  // Restaurar sesion al abrir el panel (Supabase persiste el token).
  useEffect(() => {
    sesionActual()
      .then(setAdmin)
      .catch(() => setAdmin(null))
      .finally(() => setCargandoSesion(false));
  }, []);

  const handleLogin = async (user: AdminUser) => {
    setAdmin(user);
    toast.success("Sesion iniciada");
  };

  const handleLogout = async () => {
    await cerrarSesion();
    setAdmin(null);
  };

  if (cargandoSesion) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <p className="text-sm text-muted-foreground">Cargando...</p>
      </main>
    );
  }

  if (!admin) {
    return <Login onLogin={handleLogin} />;
  }

  return <Dashboard admin={admin} onLogout={handleLogout} />;
}

function Login({ onLogin }: { onLogin: (user: AdminUser) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [intentando, setIntentando] = useState(false);

  const enviar = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIntentando(true);
    try {
      const user = await iniciarSesion(email, password);
      onLogin(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesion");
    } finally {
      setIntentando(false);
    }
  };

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
          onSubmit={enviar}
          className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-lift sm:p-8"
        >
          <label
            htmlFor="admin-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-secondary"
          >
            Correo
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            className={fieldClass}
            placeholder="admin@taxisvaradero.cu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label
            htmlFor="admin-password"
            className="mb-1.5 mt-4 block text-xs font-semibold uppercase tracking-widest text-secondary"
          >
            Contrasena
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            className={fieldClass}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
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

function Dashboard({ admin, onLogout }: { admin: AdminUser; onLogout: () => void }) {
  const [filtro, setFiltro] = useState<string>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [seccion, setSeccion] = useState<"reservas" | "modelos">("reservas");
  const [editando, setEditando] = useState<Modelo | null>(null);
  const [creando, setCreando] = useState(false);
  const [editandoReserva, setEditandoReserva] = useState<Reserva | null>(null);
  const [confirmarEliminar, setConfirmarEliminar] = useState<Reserva | null>(null);

  const queryClient = useQueryClient();

  const {
    data: reservas = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["admin-reservas"],
    queryFn: () => listarReservas(),
  });

  const { data: modelos = [], isLoading: cargandoModelos } = useQuery({
    queryKey: ["modelos"],
    queryFn: () => listarModelos(),
  });

  // Si la sesion deja de ser valida (token expirado / revocado), volver al login.
  useEffect(() => {
    if (isError) {
      toast.error("Sesion invalida, vuelve a entrar");
      onLogout();
    }
  }, [isError, onLogout]);

  const updateMutation = useMutation({
    mutationFn: ({ codigo, estado }: { codigo: string; estado: string }) =>
      actualizarEstado(codigo, estado),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reservas"] });
      toast.success("Estado actualizado");
    },
    onError: (err) => toast.error("No se pudo actualizar: " + err.message),
  });

  const editarMutation = useMutation({
    mutationFn: ({
      codigo,
      input,
    }: {
      codigo: string;
      input: Parameters<typeof editarReserva>[1];
    }) => editarReserva(codigo, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reservas"] });
      toast.success("Reserva actualizada");
      setEditandoReserva(null);
    },
    onError: (err) => toast.error("No se pudo editar: " + err.message),
  });

  const eliminarReservaMutation = useMutation({
    mutationFn: (codigo: string) => eliminarReserva(codigo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reservas"] });
      toast.success("Reserva eliminada");
      setConfirmarEliminar(null);
    },
    onError: (err) => toast.error("No se pudo eliminar: " + err.message),
  });

  const guardarMutation = useMutation({
    mutationFn: (input: Omit<Parameters<typeof guardarModelo>[0], never>) => guardarModelo(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["modelos"] });
      toast.success("Modelo guardado");
      setCreando(false);
      setEditando(null);
    },
    onError: (err) => toast.error("No se pudo guardar: " + err.message),
  });

  const eliminarMutation = useMutation({
    mutationFn: (id: string) => eliminarModelo(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["modelos"] });
      toast.success("Modelo desactivado");
    },
    onError: (err) => toast.error("No se pudo desactivar: " + err.message),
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
  // Reservas nuevas: creadas hoy y aun activas (pendiente/confirmada) → notificación.
  const reservasNuevas = reservas.filter(
    (r) => r.fecha === hoy && (r.estado === "pendiente" || r.estado === "confirmada"),
  );

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Link to="/" className="font-display text-2xl tracking-widest">
            TAXI<span className="text-primary">VARADERO</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">{admin.email}</span>
            <Link
              to="/"
              className="rounded-full border border-border px-5 py-2 text-sm font-semibold"
            >
              Ver web
            </Link>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-full border border-destructive/40 px-5 py-2 text-sm font-semibold text-destructive transition hover:bg-destructive/10"
            >
              Salir
            </button>
          </div>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-4xl sm:text-5xl">Panel de control</h1>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSeccion("reservas")}
              aria-pressed={seccion === "reservas"}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                seccion === "reservas"
                  ? "border-transparent bg-ink text-ink-foreground"
                  : "border-border bg-muted text-foreground hover:border-ring"
              }`}
            >
              Reservas
            </button>
            <button
              type="button"
              onClick={() => setSeccion("modelos")}
              aria-pressed={seccion === "modelos"}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                seccion === "modelos"
                  ? "border-transparent bg-ink text-ink-foreground"
                  : "border-border bg-muted text-foreground hover:border-ring"
              }`}
            >
              Modelos
            </button>
          </div>
        </div>

        {seccion === "reservas" && (
          <>
            {/* Contadores */}
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <Contador label="Reservas hoy" valor={reservasDia} />
              <Contador label="Este mes" valor={reservasMes} />
              <Contador label="Total" valor={reservas.length} />
            </div>

            {/* Notificaciones: reservas nuevas del dia */}
            {reservasNuevas.length > 0 && (
              <div className="mt-6 rounded-2xl border border-primary/40 bg-primary/5 p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">
                    <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
                    {reservasNuevas.length} reserva(s) nueva(s) hoy
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      window.open(
                        `${WHATSAPP_URL}?text=${encodeURIComponent(
                          reservasNuevas
                            .map(
                              (r) =>
                                `${r.codigo} - ${r.nombre} - ${r.hora} - ${r.recogida} → ${r.destino}`,
                            )
                            .join("\n"),
                        )}`,
                        "_blank",
                        "noopener,noreferrer",
                      )
                    }
                    className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-ink-foreground"
                  >
                    Avisar por WhatsApp
                  </button>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                  {reservasNuevas.map((r) => (
                    <li key={r.codigo}>
                      <span className="font-semibold text-foreground">{r.codigo}</span> · {r.nombre}{" "}
                      · {r.hora} · {r.recogida} → {r.destino}
                    </li>
                  ))}
                </ul>
              </div>
            )}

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

            {isLoading && (
              <p className="mt-10 text-sm text-muted-foreground">Cargando reservas...</p>
            )}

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
                        onCambiar={(estado) => updateMutation.mutate({ codigo: r.codigo, estado })}
                        onEditar={() => setEditandoReserva(r)}
                        onEliminar={() => setConfirmarEliminar(r)}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {editandoReserva && (
              <FormularioEditarReserva
                reserva={editandoReserva}
                modelos={modelos}
                guardando={editarMutation.isPending}
                onCancel={() => setEditandoReserva(null)}
                onGuardar={(input) =>
                  editarMutation.mutate({ codigo: editandoReserva.codigo, input })
                }
              />
            )}

            {confirmarEliminar && (
              <ConfirmarEliminar
                reserva={confirmarEliminar}
                eliminando={eliminarReservaMutation.isPending}
                onCancel={() => setConfirmarEliminar(null)}
                onConfirmar={() => eliminarReservaMutation.mutate(confirmarEliminar.codigo)}
              />
            )}
          </>
        )}

        {seccion === "modelos" && (
          <ModelosAdmin
            modelos={modelos}
            cargando={cargandoModelos}
            editando={editando}
            setEditando={setEditando}
            creando={creando}
            setCreando={setCreando}
            guardar={(input) => guardarMutation.mutate(input)}
            guardando={guardarMutation.isPending}
            eliminar={(id) => eliminarMutation.mutate(id)}
            eliminando={eliminarMutation.isPending}
          />
        )}
      </section>
    </main>
  );
}

function ModelosAdmin({
  modelos,
  cargando,
  editando,
  setEditando,
  creando,
  setCreando,
  guardar,
  guardando,
  eliminar,
  eliminando,
}: {
  modelos: Modelo[];
  cargando: boolean;
  editando: Modelo | null;
  setEditando: (m: Modelo | null) => void;
  creando: boolean;
  setCreando: (b: boolean) => void;
  guardar: (input: Omit<Parameters<typeof guardarModelo>[0], never>) => void;
  guardando: boolean;
  eliminar: (id: string) => void;
  eliminando: boolean;
}) {
  if (cargando) return <p className="mt-8 text-sm text-muted-foreground">Cargando modelos...</p>;

  if (creando || editando) {
    return (
      <FormularioModelo
        modelo={editando}
        guardando={guardando}
        onCancel={() => {
          setCreando(false);
          setEditando(null);
        }}
        onGuardar={guardar}
      />
    );
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {modelos.length} modelos · gestiona la flota sin tocar codigo
        </p>
        <button
          type="button"
          onClick={() => setCreando(true)}
          className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-ink-foreground transition hover:opacity-90"
        >
          + Nuevo modelo
        </button>
      </div>

      {modelos.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-border bg-muted p-5 text-sm">
          Aun no hay modelos. Crea el primero con el boton de arriba.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modelos.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl border border-border bg-card p-5 shadow-lift ${
                !m.activo ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold">{m.nombre}</h3>
                  <p className="text-xs text-muted-foreground">{m.anios || "Flota"}</p>
                </div>
                {m.activo ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                    Activo
                  </span>
                ) : (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                    Inactivo
                  </span>
                )}
              </div>
              {m.imagen_url && (
                <img
                  src={m.imagen_url}
                  alt={m.nombre}
                  loading="lazy"
                  className="mt-3 h-28 w-full rounded-xl object-cover"
                />
              )}
              <p className="mt-3 text-sm text-muted-foreground">
                {m.pasajeros} pasajeros · {m.maletas} maletas
                {m.precio != null ? ` · desde ${m.precio} USD` : ""}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {m.unidades_dia} unidad(es) por dia
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {m.descripcion || "Sin descripcion"}
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditando(m)}
                  className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold transition hover:border-ring"
                >
                  Editar
                </button>
                {m.activo && (
                  <button
                    type="button"
                    disabled={eliminando}
                    onClick={() => eliminar(m.id)}
                    className="rounded-full border border-destructive/40 px-4 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
                  >
                    Desactivar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const modeloField =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40";
const modeloLabel = "mb-1.5 block text-xs font-semibold uppercase tracking-widest text-secondary";

function FormularioModelo({
  modelo,
  guardando,
  onCancel,
  onGuardar,
}: {
  modelo: Modelo | null;
  guardando: boolean;
  onCancel: () => void;
  onGuardar: (input: Omit<Parameters<typeof guardarModelo>[0], never>) => void;
}) {
  const [nombre, setNombre] = useState(modelo?.nombre ?? "");
  const [pasajeros, setPasajeros] = useState(String(modelo?.pasajeros ?? 4));
  const [maletas, setMaletas] = useState(String(modelo?.maletas ?? 4));
  const [precio, setPrecio] = useState(modelo?.precio != null ? String(modelo.precio) : "");
  const [anios, setAnios] = useState(modelo?.anios ?? "");
  const [descripcion, setDescripcion] = useState(modelo?.descripcion ?? "");
  const [imagenUrl, setImagenUrl] = useState(modelo?.imagen_url ?? "");
  const [unidadesDia, setUnidadesDia] = useState(String(modelo?.unidades_dia ?? 2));
  const [activo, setActivo] = useState(modelo?.activo ?? true);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const precioNum = precio.trim() === "" ? null : Number(precio);
    if (Number.isNaN(precioNum ?? 0)) {
      setError("Precio invalido");
      return;
    }
    onGuardar({
      id: modelo?.id ?? null,
      nombre,
      pasajeros: Number(pasajeros) || 4,
      maletas: Number(maletas) || 4,
      precio: precioNum,
      anios,
      descripcion,
      activo,
      imagen_url: imagenUrl,
      unidades_dia: Number(unidadesDia) || 2,
    });
  };

  const subirFoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSubiendo(true);
    setError(null);
    try {
      const url = await subirImagenModelo(file);
      setImagenUrl(url);
    } catch {
      setError("No se pudo subir la imagen");
    } finally {
      setSubiendo(false);
      event.target.value = "";
    }
  };

  return (
    <form onSubmit={enviar} className="mt-6 grid max-w-2xl gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={modeloLabel} htmlFor="m-nombre">
          Nombre del modelo
        </label>
        <input
          id="m-nombre"
          className={modeloField}
          maxLength={80}
          required
          placeholder="Mercedes-Benz C200"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="m-pasajeros">
          Pasajeros
        </label>
        <input
          id="m-pasajeros"
          type="number"
          min={1}
          max={12}
          className={modeloField}
          value={pasajeros}
          onChange={(e) => setPasajeros(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="m-maletas">
          Maletas
        </label>
        <input
          id="m-maletas"
          type="number"
          min={0}
          max={20}
          className={modeloField}
          value={maletas}
          onChange={(e) => setMaletas(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="m-precio">
          Precio (USD, "desde")
        </label>
        <input
          id="m-precio"
          type="number"
          min={0}
          className={modeloField}
          placeholder="25"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="m-anios">
          Anios (ej. 2015 - 2018)
        </label>
        <input
          id="m-anios"
          className={modeloField}
          maxLength={40}
          value={anios}
          onChange={(e) => setAnios(e.target.value)}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={modeloLabel} htmlFor="m-descripcion">
          Descripcion
        </label>
        <textarea
          id="m-descripcion"
          rows={3}
          maxLength={300}
          className={modeloField}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="m-unidades">
          Unidades por dia
        </label>
        <input
          id="m-unidades"
          type="number"
          min={1}
          max={50}
          className={modeloField}
          value={unidadesDia}
          onChange={(e) => setUnidadesDia(e.target.value)}
        />
        <p className="mt-1 text-xs text-muted-foreground">Max. reservas de este modelo por dia</p>
      </div>
      <div>
        <label className={modeloLabel} htmlFor="m-imagen">
          URL de la imagen
        </label>
        <input
          id="m-imagen"
          type="url"
          className={modeloField}
          placeholder="https://..."
          value={imagenUrl}
          onChange={(e) => setImagenUrl(e.target.value)}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={modeloLabel}>Subir foto local</label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer rounded-full border border-border bg-muted px-4 py-2 text-sm font-semibold transition hover:border-ring">
            {subiendo ? "Subiendo..." : "Elegir archivo"}
            <input
              type="file"
              accept="image/*"
              disabled={subiendo}
              onChange={subirFoto}
              className="hidden"
            />
          </label>
          {imagenUrl && (
            <img src={imagenUrl} alt="Vista previa" className="h-16 w-24 rounded-lg object-cover" />
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Sube la foto desde tu computadora y se guarda automaticamente.
        </p>
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
          Activo (visible en reservas y web)
        </label>
      </div>
      {error && <p className="text-xs text-destructive sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2 flex gap-3">
        <button
          type="submit"
          disabled={guardando}
          className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {guardando ? "Guardando..." : modelo ? "Guardar cambios" : "Crear modelo"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-border px-7 py-3 font-semibold"
        >
          Cancelar
        </button>
      </div>
    </form>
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
  onEditar,
  onEliminar,
}: {
  reserva: Reserva;
  ocupado: boolean;
  onCambiar: (estado: string) => void;
  onEditar: () => void;
  onEliminar: () => void;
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
            <button
              type="button"
              onClick={onEditar}
              className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold transition hover:border-ring"
            >
              Editar
            </button>
            <button
              type="button"
              onClick={onEliminar}
              className="rounded-full border border-destructive/40 px-4 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/10"
            >
              Eliminar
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

function FormularioEditarReserva({
  reserva,
  modelos,
  guardando,
  onCancel,
  onGuardar,
}: {
  reserva: Reserva;
  modelos: Modelo[];
  guardando: boolean;
  onCancel: () => void;
  onGuardar: (input: Parameters<typeof editarReserva>[1]) => void;
}) {
  const [nombre, setNombre] = useState(reserva.nombre);
  const [telefono, setTelefono] = useState(reserva.telefono ?? "");
  const [recogida, setRecogida] = useState(reserva.recogida);
  const [destino, setDestino] = useState(reserva.destino);
  const [fecha, setFecha] = useState(reserva.fecha);
  const [hora, setHora] = useState(reserva.hora);
  const [pasajeros, setPasajeros] = useState(String(reserva.pasajeros));
  const [modelo, setModelo] = useState(reserva.modelo);
  const [notas, setNotas] = useState(reserva.notas ?? "");
  const [error, setError] = useState<string | null>(null);

  const nombresModelos = useMemo(() => {
    const activos = modelos.filter((m) => m.activo).map((m) => m.nombre);
    return activos.includes(modelo) ? activos : [modelo, ...activos];
  }, [modelos, modelo]);

  const enviar = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const pax = Number(pasajeros);
    if (!nombre.trim() || !recogida.trim() || !destino.trim() || !fecha || !hora) {
      setError("Completa los campos obligatorios");
      return;
    }
    if (pax < 1 || pax > 4) {
      setError("Las pasajeros deben estar entre 1 y 4");
      return;
    }
    onGuardar({
      nombre,
      fecha,
      hora,
      recogida,
      destino,
      pasajeros: pax,
      modelo,
      notas: notas || undefined,
      telefono: telefono || undefined,
    });
  };

  return (
    <form
      onSubmit={enviar}
      className="mt-6 grid max-w-2xl gap-5 rounded-2xl border border-border bg-card p-6 sm:grid-cols-2"
    >
      <div className="sm:col-span-2">
        <p className="font-display text-2xl">Editar reserva {reserva.codigo}</p>
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-nombre">
          Nombre
        </label>
        <input
          id="r-nombre"
          className={modeloField}
          maxLength={80}
          required
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-telefono">
          Telefono
        </label>
        <input
          id="r-telefono"
          className={modeloField}
          maxLength={20}
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-recogida">
          Recogida
        </label>
        <input
          id="r-recogida"
          className={modeloField}
          maxLength={120}
          required
          value={recogida}
          onChange={(e) => setRecogida(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-destino">
          Destino
        </label>
        <input
          id="r-destino"
          className={modeloField}
          maxLength={120}
          required
          value={destino}
          onChange={(e) => setDestino(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-fecha">
          Fecha
        </label>
        <input
          id="r-fecha"
          type="date"
          className={modeloField}
          required
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-hora">
          Hora
        </label>
        <input
          id="r-hora"
          type="time"
          step={1800}
          className={modeloField}
          required
          value={hora}
          onChange={(e) => setHora(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-pasajeros">
          Pasajeros
        </label>
        <input
          id="r-pasajeros"
          type="number"
          min={1}
          max={4}
          className={modeloField}
          value={pasajeros}
          onChange={(e) => setPasajeros(e.target.value)}
        />
      </div>
      <div>
        <label className={modeloLabel} htmlFor="r-modelo">
          Modelo
        </label>
        <select
          id="r-modelo"
          className={modeloField}
          value={modelo}
          onChange={(e) => setModelo(e.target.value)}
        >
          {nombresModelos.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={modeloLabel} htmlFor="r-notas">
          Notas
        </label>
        <textarea
          id="r-notas"
          rows={2}
          maxLength={400}
          className={modeloField}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
        />
      </div>
      {error && <p className="text-xs text-destructive sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2 flex gap-3">
        <button
          type="submit"
          disabled={guardando}
          className="rounded-full bg-ink px-7 py-3 font-semibold text-ink-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {guardando ? "Guardando..." : "Guardar cambios"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-border px-7 py-3 font-semibold"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

function ConfirmarEliminar({
  reserva,
  eliminando,
  onCancel,
  onConfirmar,
}: {
  reserva: Reserva;
  eliminando: boolean;
  onCancel: () => void;
  onConfirmar: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-lift">
        <h3 className="text-xl font-semibold">Eliminar reserva</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Estas por eliminar la reserva{" "}
          <span className="font-semibold text-foreground">{reserva.codigo}</span> de{" "}
          <span className="font-semibold text-foreground">{reserva.nombre}</span>. Esta accion no se
          puede deshacer.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-border px-6 py-2 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={eliminando}
            onClick={onConfirmar}
            className="rounded-full bg-destructive px-6 py-2 text-sm font-semibold text-destructive-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            {eliminando ? "Eliminando..." : "Sí, eliminar"}
          </button>
        </div>
      </div>
    </div>
  );
}
