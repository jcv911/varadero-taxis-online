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
import {
  eliminarModelo,
  guardarModelo,
  listarModelos,
  subirImagenModelo,
  type Modelo,
} from "@/lib/modelos";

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
  const [seccion, setSeccion] = useState<"reservas" | "modelos">("reservas");
  const [editando, setEditando] = useState<Modelo | null>(null);
  const [creando, setCreando] = useState(false);

  const queryClient = useQueryClient();

  const { data: reservas = [], isLoading, isError } = useQuery({
    queryKey: ["admin-reservas", pin],
    queryFn: () => listarReservas(pin),
    enabled: !!pin,
  });

  const { data: modelos = [], isLoading: cargandoModelos } = useQuery({
    queryKey: ["modelos"],
    queryFn: () => listarModelos(),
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

  const guardarMutation = useMutation({
    mutationFn: (input: Omit<Parameters<typeof guardarModelo>[0], "pin">) =>
      guardarModelo({ ...input, pin }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["modelos"] });
      toast.success("Modelo guardado");
      setCreando(false);
      setEditando(null);
    },
    onError: (err) => toast.error("No se pudo guardar: " + err.message),
  });

  const eliminarMutation = useMutation({
    mutationFn: (id: string) => eliminarModelo(id, pin),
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
  guardar: (input: Omit<Parameters<typeof guardarModelo>[0], "pin">) => void;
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
  onGuardar: (input: Omit<Parameters<typeof guardarModelo>[0], "pin">) => void;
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
        <p className="mt-1 text-xs text-muted-foreground">
          Max. reservas de este modelo por dia
        </p>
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
            <img
              src={imagenUrl}
              alt="Vista previa"
              className="h-16 w-24 rounded-lg object-cover"
            />
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Sube la foto desde tu computadora y se guarda automaticamente.
        </p>
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={activo}
            onChange={(e) => setActivo(e.target.checked)}
          />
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
