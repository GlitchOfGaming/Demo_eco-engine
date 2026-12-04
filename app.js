/**
 * Eco-engine · Demo funcional del Módulo de Registro de Inventario de
 * Materiales Reciclados (RAEE).
 *
 * Reproduce en el navegador el funcionamiento del módulo real:
 *   - Inicio de sesión con dos roles: Administrador y Operador/Almacenero.
 *   - Recepciones con entregante, varios materiales, documentos PDF exigidos
 *     por reglas (procedencia + peligrosidad) y comprobante REC-AAAA-NNNNNN.
 *   - Inventario con clasificación categoría › subcategoría › tipo.
 *   - Movimientos: entradas (por recepción) y salidas con control de stock.
 *   - Catálogos y reglas de documentos (solo Administrador).
 *
 * Diferencia con el módulo real: no hay servidor ni base de datos. Los datos
 * se guardan en el navegador (localStorage) y los PDF solo en memoria.
 */
"use strict";

(() => {
  // ===================================================================
  // Constantes
  // ===================================================================

  const CLAVE_DATOS = "eco-engine-demo:datos:v1";
  const CLAVE_SESION = "eco-engine-demo:sesion";
  const ADMIN = "Administrador";
  const OPERADOR = "Operador/Almacenero";
  const ESTADOS = { disponible: "Disponible", clasificado: "Clasificado", procesado: "Procesado" };
  const TAMANO_MAXIMO_PDF = 5 * 1024 * 1024;
  const POR_PAGINA = 10;

  /** Cuentas de la demo (no son las del módulo real). */
  const CUENTAS_DEMO = [
    { id: 1, nombre: "Administrador del módulo", correo: "admin@ecoengine.local", clave: "Demo2026", rol: ADMIN },
    { id: 2, nombre: "Operador de almacén", correo: "operador@ecoengine.local", clave: "Demo2026", rol: OPERADOR },
  ];

  /** PDF cargados en esta sesión del navegador: id_documento → URL temporal. */
  const pdfEnMemoria = new Map();

  // ===================================================================
  // Iconos (SVG en línea)
  // ===================================================================

  const svg = (d, extra = "") =>
    `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const ICONO = {
    hoja: svg('<path d="M5 19c9 0 14-5 14-14-9 0-14 5-14 14Z"/><path d="M5 19 13 11"/>'),
    inicio: svg('<path d="M4 11 12 4l8 7"/><path d="M6 10v9h12v-9"/>'),
    recepcion: svg('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/>'),
    inventario: svg('<path d="M5 7h14M5 12h14M5 17h9"/>'),
    movimientos: svg('<path d="M7 7h12l-3-3M17 17H5l3 3"/>'),
    catalogos: svg('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>'),
    mas: svg('<path d="M12 5v14M5 12h14"/>'),
    ver: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
    editar: svg('<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>'),
    eliminar: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>'),
    reactivar: svg('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4h4"/>'),
    desactivar: svg('<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>'),
    pdf: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>'),
    imprimir: svg('<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14h10v6H7z"/>'),
    cerrar: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    volver: svg('<path d="M15 6l-6 6 6 6"/>'),
    candado: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  };

  // ===================================================================
  // Utilidades
  // ===================================================================

  const $ = (selector, raiz = document) => raiz.querySelector(selector);
  const $$ = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];

  const escapar = (texto) =>
    String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const formatoNumero = new Intl.NumberFormat("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cantidad = (valor, abreviatura = "") => `${formatoNumero.format(Number(valor))} ${abreviatura}`.trim();
  const redondear = (valor) => Math.round(Number(valor) * 100) / 100;

  const dos = (n) => String(n).padStart(2, "0");
  /** Fecha local en formato AAAA-MM-DD. */
  const fechaISO = (fecha = new Date()) => `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
  /** "2026-12-03" → "03/12/2026" (sin pasar por zona horaria). */
  function fechaCorta(valor) {
    if (!valor) return "—";
    const [a, m, d] = String(valor).slice(0, 10).split("-");
    return `${d}/${m}/${a}`;
  }
  function fechaHora(valor) {
    const f = new Date(valor);
    return `${dos(f.getDate())}/${dos(f.getMonth() + 1)}/${f.getFullYear()} ${dos(f.getHours())}:${dos(f.getMinutes())}`;
  }
  const fechaLarga = () => new Date().toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const formatoTamano = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 1 });
  const tamanoArchivo = (bytes) => (bytes < 1024 * 1024 ? `${formatoTamano.format(bytes / 1024)} KB` : `${formatoTamano.format(bytes / 1024 / 1024)} MB`);
  const normalizar = (texto) => String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

  /** Cantidad escrita por el usuario (acepta coma decimal) o null si no es válida. */
  function leerCantidad(texto) {
    const limpio = String(texto ?? "").trim().replace(",", ".");
    return /^[0-9]+(\.[0-9]{1,2})?$/.test(limpio) ? Number(limpio) : null;
  }

  /** Cédula (10 dígitos) o RUC (13 dígitos terminado en 001), como valida el módulo. */
  const identificacionValida = (valor) => /^\d{10}$/.test(valor) || /^\d{10}001$/.test(valor);

  /** Huella SHA-256 de un archivo, como la calcula el servidor real. */
  async function huellaSha256(archivo) {
    if (!window.crypto?.subtle) return "(no disponible en este navegador)";
    const resumen = await crypto.subtle.digest("SHA-256", await archivo.arrayBuffer());
    return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  /** Huella ficticia para los documentos de ejemplo. */
  function huellaDemo(texto) {
    let h = 2166136261;
    let salida = "";
    for (let vuelta = 0; vuelta < 8; vuelta++) {
      for (const c of texto + vuelta) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
      salida += h.toString(16).padStart(8, "0");
    }
    return salida;
  }

  // ===================================================================
  // Almacenamiento en el navegador (con protección ante bloqueos)
  // ===================================================================

  function almacen(tipo) {
    try { return tipo === "sesion" ? window.sessionStorage : window.localStorage; } catch { return null; }
  }
  function leer(clave, tipo) {
    try { return JSON.parse(almacen(tipo)?.getItem(clave) ?? "null"); } catch { return null; }
  }
  function escribir(clave, valor, tipo) {
    try { almacen(tipo)?.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento: la demo sigue en memoria */ }
  }
  function borrar(clave, tipo) {
    try { almacen(tipo)?.removeItem(clave); } catch { /* nada */ }
  }

  // ===================================================================
  // Datos
  // ===================================================================

  let bd = null; // "base de datos" de la demo
  let sesionMemoria = null;

  const guardar = () => escribir(CLAVE_DATOS, bd);
  const siguienteId = (tabla) => (bd.secuencias[tabla] = (bd.secuencias[tabla] ?? 0) + 1);
  const buscarPorId = (tabla, id) => bd[tabla].find((r) => r.id === Number(id));

  function cargarDatos() {
    const guardado = leer(CLAVE_DATOS);
    if (guardado?.version === 1) {
      bd = guardado;
    } else {
      crearDatosIniciales();
    }
  }

  function crearDatosIniciales() {
    bd = {
      version: 1,
      secuencias: {},
      usuarios: CUENTAS_DEMO.map(({ clave, ...u }) => ({ ...u, activo: 1 })),
      categorias: [], subcategorias: [], tipos: [], unidades: [], procedencias: [], documentos: [], reglas: [],
      recepciones: [], materiales: [], movimientos: [],
    };

    const agregar = (tabla, datos) => {
      const registro = { id: siguienteId(tabla), descripcion: "", activo: 1, ...datos };
      bd[tabla].push(registro);
      return registro;
    };

    // Clasificación de tres niveles (igual a datos_iniciales.sql)
    const clasificacion = [
      ["Cables y conductores", "Cables de energía, datos y comunicación.", [
        ["Cables eléctricos y de datos", [["Cables de alimentación", 0], ["Cables de red", 0]]],
      ]],
      ["Equipos completos", "Aparatos enteros, sin desarmar.", [
        ["Equipos de cómputo", [["Laptops", 0], ["Computadoras de escritorio", 0], ["Servidores", 0]]],
        ["Periféricos", [["Impresoras", 0], ["Monitores CRT", 1]]],
      ]],
      ["Materiales recuperados", "Materia prima obtenida al desarmar los equipos.", [
        ["Metales", [["Cobre", 0], ["Aluminio", 0], ["Acero", 0]]],
        ["Plásticos", [["Plástico ABS", 0]]],
      ]],
      ["Partes electrónicas", "Componentes retirados de los equipos.", [
        ["Componentes de dispositivos electrónicos", [["Baterías de litio", 1], ["Discos duros", 0], ["Tarjetas madre", 0]]],
        ["Fuentes de alimentación", [["Fuentes de poder", 0]]],
      ]],
    ];
    for (const [categoria, descripcion, subcategorias] of clasificacion) {
      const c = agregar("categorias", { nombre: categoria, descripcion });
      for (const [subcategoria, tipos] of subcategorias) {
        const s = agregar("subcategorias", { id_categoria: c.id, nombre: subcategoria });
        for (const [tipo, peligroso] of tipos) agregar("tipos", { id_subcategoria: s.id, nombre: tipo, peligroso });
      }
    }

    agregar("unidades", { nombre: "Kilogramo", abreviatura: "kg" });
    agregar("unidades", { nombre: "Unidad", abreviatura: "und" });

    const procedencias = {};
    for (const [nombre, descripcion] of [
      ["Persona natural", "Ciudadano que entrega sus propios equipos."],
      ["Empresa o institución", "Entrega con RUC de una organización."],
      ["Campaña de acopio", "Material reunido en una campaña de recolección."],
      ["Recolección municipal", "Material entregado por el municipio."],
      ["Gestor ambiental autorizado", "Gestor con licencia ambiental vigente."],
    ]) procedencias[nombre] = agregar("procedencias", { nombre, descripcion });

    const documentos = {};
    for (const [nombre, descripcion] of [
      ["Acta de entrega o donación", "Firmada por quien entrega el material."],
      ["Manifiesto de residuos peligrosos", "Obligatorio cuando hay material peligroso."],
      ["Hoja de ruta", "Recorrido del transporte hasta el centro de acopio."],
      ["Guía de remisión", "Documento tributario del traslado."],
    ]) documentos[nombre] = agregar("documentos", { nombre, descripcion });

    // Reglas: qué documento exige cada procedencia (10 reglas)
    const regla = (procedencia, documento, solo_peligrosos) =>
      agregar("reglas", { id_procedencia: procedencias[procedencia].id, id_tipo_documento: documentos[documento].id, solo_peligrosos });
    regla("Persona natural", "Acta de entrega o donación", 0);
    regla("Persona natural", "Manifiesto de residuos peligrosos", 1);
    regla("Empresa o institución", "Guía de remisión", 0);
    regla("Empresa o institución", "Manifiesto de residuos peligrosos", 1);
    regla("Campaña de acopio", "Acta de entrega o donación", 0);
    regla("Campaña de acopio", "Manifiesto de residuos peligrosos", 1);
    regla("Recolección municipal", "Hoja de ruta", 0);
    regla("Recolección municipal", "Manifiesto de residuos peligrosos", 1);
    regla("Gestor ambiental autorizado", "Hoja de ruta", 0);
    regla("Gestor ambiental autorizado", "Manifiesto de residuos peligrosos", 0);

    // Historial de ejemplo, registrado con las mismas reglas del módulo
    const tipo = (nombre) => bd.tipos.find((t) => t.nombre === nombre).id;
    const kg = 1;
    const und = 2;
    const hace = (dias, hora) => {
      const f = new Date();
      f.setDate(f.getDate() - dias);
      f.setHours(hora, 15, 0, 0);
      return f;
    };
    const documentosDemo = (procedencia, peligroso, entregante) =>
      exigidos(procedencias[procedencia].id, peligroso).map((d) => ({
        id_tipo_documento: d.id,
        nombre_original: `${d.nombre}.pdf`,
        tamano: 44000 + Math.round(Math.random() * 6000),
        hash: huellaDemo(d.nombre + entregante),
      }));

    const ejemplos = [
      { dias: 9, hora: 9, usuario: 2, procedencia: "Empresa o institución", nombre: "Tecnoservicios del Litoral S.A.", id: "0992345678001", tel: "042345678",
        origen: "Av. Francisco de Orellana, Guayaquil", condiciones: "Equipos dados de baja del área administrativa.",
        items: [{ id_tipo: tipo("Computadoras de escritorio"), id_unidad: und, cantidad: 18, estado: "disponible" },
                { id_tipo: tipo("Baterías de litio"), id_unidad: kg, cantidad: 42.5, estado: "disponible", observacion: "Baterías retiradas de laptops" }] },
      { dias: 7, hora: 11, usuario: 1, procedencia: "Persona natural", nombre: "Carlos Andrés Mendoza Vera", id: "0912345678", tel: "0991234567",
        origen: "Cdla. Kennedy Norte, Guayaquil",
        items: [{ id_tipo: tipo("Laptops"), id_unidad: und, cantidad: 4, estado: "disponible", observacion: "Laptops sin disco duro" }] },
      { dias: 5, hora: 10, usuario: 2, procedencia: "Campaña de acopio", nombre: "Diana Isabel Muñoz Cevallos", id: "1703456789", tel: "",
        origen: "Parque La Carolina, Quito", condiciones: "Campaña «Recicla tu tecnología».",
        items: [{ id_tipo: tipo("Cables de alimentación"), id_unidad: kg, cantidad: 155.32, estado: "disponible" },
                { id_tipo: tipo("Impresoras"), id_unidad: und, cantidad: 25, estado: "clasificado" },
                { id_tipo: tipo("Monitores CRT"), id_unidad: und, cantidad: 12, estado: "disponible" }] },
      { dias: 3, hora: 15, usuario: 1, procedencia: "Gestor ambiental autorizado", nombre: "Ricardo Miguel Benítez Cedeño", id: "1304567890", tel: "0987654321",
        origen: "Bodega norte, Manta",
        items: [{ id_tipo: tipo("Cobre"), id_unidad: kg, cantidad: 273.11, estado: "clasificado" },
                { id_tipo: tipo("Aluminio"), id_unidad: kg, cantidad: 215.61, estado: "procesado" }] },
    ];
    for (const e of ejemplos) {
      const peligroso = e.items.some((i) => buscarPorId("tipos", i.id_tipo).peligroso);
      registrarRecepcion({
        id_procedencia: procedencias[e.procedencia].id,
        entregante_nombre: e.nombre, entregante_identificacion: e.id, entregante_telefono: e.tel,
        origen: e.origen, condiciones: e.condiciones ?? "",
        items: e.items.map((i) => ({ modo: "nuevo", observacion: "", ...i })),
        documentos: documentosDemo(e.procedencia, peligroso, e.nombre),
      }, buscarPorId("usuarios", e.usuario), hace(e.dias, e.hora));
    }
    const material = (nombre) => bd.materiales.find((m) => buscarPorId("tipos", m.id_tipo).nombre === nombre).id;
    registrarSalida({ id_registro: material("Cobre"), cantidad: 157.75, destino: "Planta de reciclaje", observacion: "Guía de despacho n.º 5577" }, buscarPorId("usuarios", 1), hace(2, 10));
    registrarSalida({ id_registro: material("Baterías de litio"), cantidad: 10, destino: "Gestor ambiental autorizado", observacion: "Guía de despacho n.º 9045" }, buscarPorId("usuarios", 2), hace(1, 16));
    registrarSalida({ id_registro: material("Computadoras de escritorio"), cantidad: 6, destino: "Reutilización interna", observacion: "" }, buscarPorId("usuarios", 2), hace(0, 9));

    guardar();
  }

  // ---- Consultas ------------------------------------------------------

  /** Tipo de material con su subcategoría y categoría. */
  function clasificacionDe(idTipo) {
    const tipo = buscarPorId("tipos", idTipo);
    const subcategoria = buscarPorId("subcategorias", tipo.id_subcategoria);
    const categoria = buscarPorId("categorias", subcategoria.id_categoria);
    return { tipo, subcategoria, categoria, activa: !!(tipo.activo && subcategoria.activo && categoria.activo) };
  }

  /** Material del inventario con los datos que muestra la interfaz. */
  function detalleMaterial(registro) {
    const { tipo, subcategoria, categoria } = clasificacionDe(registro.id_tipo);
    const unidad = buscarPorId("unidades", registro.id_unidad);
    return { ...registro, tipo, subcategoria, categoria, unidad, usuario: buscarPorId("usuarios", registro.id_usuario) };
  }

  /** Documentos que exigen las reglas activas para una procedencia. */
  function exigidos(idProcedencia, peligroso) {
    const vistos = new Set();
    return bd.reglas
      .filter((r) => r.activo && r.id_procedencia === Number(idProcedencia) && (!r.solo_peligrosos || peligroso))
      .map((r) => ({ regla: r, documento: buscarPorId("documentos", r.id_tipo_documento) }))
      .filter(({ documento }) => documento.activo && !vistos.has(documento.id) && vistos.add(documento.id))
      .map(({ regla, documento }) => ({ ...documento, solo_peligrosos: regla.solo_peligrosos }));
  }

  const movimientosOrdenados = () => [...bd.movimientos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  const activos = (tabla) => bd[tabla].filter((r) => r.activo);
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es");

  // ---- Operaciones (las mismas reglas que valida la API real) ---------

  class ErrorValidacion extends Error {
    constructor(mensaje, errores = {}) {
      super(mensaje);
      this.errores = errores;
    }
  }

  /**
   * Registra una recepción completa: materiales nuevos o sumados a uno
   * existente, una ENTRADA por cada material y los documentos de respaldo.
   */
  function registrarRecepcion(datos, usuario, fecha = new Date()) {
    const procedencia = buscarPorId("procedencias", datos.id_procedencia);
    if (!procedencia?.activo) throw new ErrorValidacion("Seleccione una procedencia activa.");
    if (!datos.entregante_nombre?.trim()) throw new ErrorValidacion("Indique quién entrega el material.");
    if (!identificacionValida(datos.entregante_identificacion)) throw new ErrorValidacion("La cédula o RUC no es válida.");
    if (!datos.items?.length) throw new ErrorValidacion("Agregue al menos un material.");

    let peligroso = false;
    for (const item of datos.items) {
      if (!(item.cantidad > 0)) throw new ErrorValidacion("Cada material debe tener una cantidad mayor que cero.");
      if (item.modo === "sumar") {
        const existente = buscarPorId("materiales", item.id_registro);
        if (!existente?.activo) throw new ErrorValidacion("El material seleccionado ya no está en el inventario.");
        peligroso ||= !!buscarPorId("tipos", existente.id_tipo).peligroso;
      } else {
        const c = clasificacionDe(item.id_tipo);
        if (!c.activa) throw new ErrorValidacion(`El tipo «${c.tipo.nombre}» no está activo.`);
        if (!buscarPorId("unidades", item.id_unidad)?.activo) throw new ErrorValidacion("Seleccione una unidad activa.");
        peligroso ||= !!c.tipo.peligroso;
      }
    }
    const adjuntos = new Set(datos.documentos.map((d) => d.id_tipo_documento));
    const faltantes = exigidos(procedencia.id, peligroso).filter((d) => !adjuntos.has(d.id));
    if (faltantes.length) {
      throw new ErrorValidacion(`Falta adjuntar: ${faltantes.map((d) => d.nombre).join(", ")}.`);
    }

    // Código único REC-AAAA-NNNNNN, correlativo por año
    const anio = fecha.getFullYear();
    const correlativo = bd.recepciones.filter((r) => r.codigo.startsWith(`REC-${anio}-`)).length + 1;
    const recepcion = {
      id: siguienteId("recepciones"),
      codigo: `REC-${anio}-${String(correlativo).padStart(6, "0")}`,
      fecha: fecha.toISOString(),
      id_procedencia: procedencia.id,
      entregante_nombre: datos.entregante_nombre.trim(),
      entregante_identificacion: datos.entregante_identificacion,
      entregante_telefono: datos.entregante_telefono ?? "",
      origen: datos.origen?.trim() ?? "",
      condiciones: datos.condiciones?.trim() ?? "",
      id_usuario: usuario.id,
      items: [],
      documentos: [],
    };

    for (const item of datos.items) {
      const monto = redondear(item.cantidad);
      let registro;
      if (item.modo === "sumar") {
        registro = buscarPorId("materiales", item.id_registro);
        registro.cantidad = redondear(registro.cantidad + monto);
      } else {
        registro = {
          id: siguienteId("materiales"),
          id_tipo: Number(item.id_tipo),
          id_unidad: Number(item.id_unidad),
          cantidad: monto,
          fecha_ingreso: fechaISO(fecha),
          origen: recepcion.origen,
          estado: item.estado || "disponible",
          activo: 1,
          id_usuario: usuario.id,
        };
        bd.materiales.push(registro);
      }
      recepcion.items.push({ id_registro: registro.id, cantidad: monto, observacion: item.observacion ?? "", estado: registro.estado });
      bd.movimientos.push({
        id: siguienteId("movimientos"), tipo: "ENTRADA", cantidad: monto, fecha: fecha.toISOString(),
        destino: null, observacion: item.observacion ?? "", id_registro: registro.id, id_recepcion: recepcion.id, id_usuario: usuario.id,
      });
    }

    for (const documento of datos.documentos) {
      const id = siguienteId("documentosCargados");
      recepcion.documentos.push({
        id, id_tipo_documento: documento.id_tipo_documento, nombre_original: documento.nombre_original,
        tamano: documento.tamano, hash: documento.hash, fecha: fecha.toISOString(),
      });
      if (documento.archivo) pdfEnMemoria.set(id, URL.createObjectURL(documento.archivo));
    }

    bd.recepciones.push(recepcion);
    guardar();
    return recepcion;
  }

  /** Registra una SALIDA. El stock nunca queda negativo. */
  function registrarSalida(datos, usuario, fecha = new Date()) {
    const registro = buscarPorId("materiales", datos.id_registro);
    if (!registro?.activo) throw new ErrorValidacion("Seleccione un material del inventario.", { id_registro: "Seleccione el material." });
    const monto = redondear(datos.cantidad);
    if (!(monto > 0)) throw new ErrorValidacion("La cantidad debe ser mayor que cero.", { cantidad: "Debe ser mayor que cero." });
    if (!datos.destino?.trim()) throw new ErrorValidacion("Indique el destino.", { destino: "Indique a dónde se envía el material." });
    const unidad = buscarPorId("unidades", registro.id_unidad);
    if (monto > registro.cantidad) {
      throw new ErrorValidacion("Stock insuficiente.", { cantidad: `Stock insuficiente. Disponible: ${cantidad(registro.cantidad, unidad.abreviatura)}.` });
    }
    registro.cantidad = redondear(registro.cantidad - monto);
    const movimiento = {
      id: siguienteId("movimientos"), tipo: "SALIDA", cantidad: monto, fecha: fecha.toISOString(),
      destino: datos.destino.trim(), observacion: datos.observacion?.trim() ?? "",
      id_registro: registro.id, id_recepcion: null, id_usuario: usuario.id,
    };
    bd.movimientos.push(movimiento);
    guardar();
    return { movimiento, registro };
  }

  // ===================================================================
  // Sesión
  // ===================================================================

  function usuarioActual() {
    const id = leer(CLAVE_SESION, "sesion") ?? sesionMemoria;
    const usuario = id ? buscarPorId("usuarios", id) : null;
    return usuario ? { ...usuario, esAdministrador: usuario.rol === ADMIN } : null;
  }
  function iniciarSesion(usuario) {
    sesionMemoria = usuario.id;
    escribir(CLAVE_SESION, usuario.id, "sesion");
  }
  function cerrarSesion() {
    sesionMemoria = null;
    borrar(CLAVE_SESION, "sesion");
    location.hash = "#/";
    render();
  }

  // ===================================================================
  // Avisos, ventanas y confirmaciones
  // ===================================================================

  function notificar(mensaje, tipo = "exito") {
    const contenedor = $("#avisos");
    const aviso = document.createElement("div");
    aviso.className = `toast align-items-center ${tipo}`;
    aviso.setAttribute("role", tipo === "error" ? "alert" : "status");
    aviso.innerHTML = `<div class="d-flex"><div class="toast-body">${escapar(mensaje)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>`;
    contenedor.append(aviso);
    const toast = bootstrap.Toast.getOrCreateInstance(aviso, { delay: 4500 });
    aviso.addEventListener("hidden.bs.toast", () => aviso.remove());
    toast.show();
  }

  const elementoModal = () => $("#modal");
  const modal = () => bootstrap.Modal.getOrCreateInstance(elementoModal());

  /** Abre la ventana reutilizable con el contenido indicado y devuelve su contenido. */
  function abrirModal({ titulo, cuerpo, pie = "", tamano = "", formulario = false }) {
    $("#modalDialogo").className = `modal-dialog modal-dialog-centered modal-dialog-scrollable ${tamano}`;
    const etiqueta = formulario ? "form" : "div";
    $("#modalDialogo").innerHTML = `
      <${etiqueta} class="modal-content" ${formulario ? "novalidate" : ""}>
        <div class="modal-header">
          <h2 class="modal-title fs-5" id="modalTitulo">${titulo}</h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
        </div>
        <div class="modal-body">${cuerpo}</div>
        ${pie ? `<div class="modal-footer">${pie}</div>` : ""}
      </${etiqueta}>`;
    modal().show();
    return $("#modalDialogo .modal-content");
  }
  const cerrarModal = () => modal().hide();

  function confirmar({ titulo, mensaje, textoAceptar = "Aceptar", peligro = false }) {
    return new Promise((resolver) => {
      let aceptado = false;
      const contenido = abrirModal({
        titulo: escapar(titulo),
        cuerpo: `<p class="mb-0">${mensaje}</p>`,
        pie: `<button type="button" class="btn btn-eco-secundario" data-bs-dismiss="modal">Cancelar</button>
              <button type="button" class="btn ${peligro ? "btn-eco-peligro" : "btn-eco"}" data-aceptar>${escapar(textoAceptar)}</button>`,
      });
      $("[data-aceptar]", contenido).addEventListener("click", () => { aceptado = true; cerrarModal(); });
      elementoModal().addEventListener("hidden.bs.modal", () => resolver(aceptado), { once: true });
    });
  }

  // ===================================================================
  // Fragmentos reutilizables
  // ===================================================================

  const insigniaEstado = (estado) => `<span class="insignia insignia-${estado}">${ESTADOS[estado] ?? estado}</span>`;
  const insigniaActivo = (activo, textoInactivo = "Inactivo") =>
    activo ? '<span class="insignia insignia-activo">Activo</span>' : `<span class="insignia insignia-inactivo">${textoInactivo}</span>`;
  const insigniaPeligroso = (peligroso) => (peligroso ? '<span class="insignia insignia-peligroso">Peligroso</span>' : "");
  const insigniaMovimiento = (tipo) =>
    tipo === "SALIDA" ? '<span class="insignia insignia-salida">Salida</span>' : '<span class="insignia insignia-entrada">Entrada</span>';
  const botonAccion = (accion, id, icono, titulo, peligro = false) =>
    `<button type="button" class="boton-accion ${peligro ? "peligro" : ""}" data-accion="${accion}" data-id="${id}" title="${titulo}" aria-label="${titulo}">${icono}</button>`;
  const estadoVacio = (columnas, texto) => `<tr><td colspan="${columnas}" class="estado-vacio">${texto}</td></tr>`;

  function filaMovimiento(m) {
    const material = detalleMaterial(buscarPorId("materiales", m.id_registro));
    const salida = m.tipo === "SALIDA";
    const recepcion = m.id_recepcion ? buscarPorId("recepciones", m.id_recepcion) : null;
    const referencia = salida
      ? escapar(m.destino)
      : `<a class="codigo" href="#/comprobante/${recepcion.id}">${recepcion.codigo}</a>`;
    return `<tr>
      <td class="text-nowrap">${fechaHora(m.fecha)}</td>
      <td>${insigniaMovimiento(m.tipo)}</td>
      <td><a class="enlace-material" href="#/inventario?id=${material.id}">${escapar(material.tipo.nombre)}</a></td>
      <td class="text-end cantidad ${salida ? "cantidad-salida" : "cantidad-entrada"}">${salida ? "−" : "+"}${cantidad(m.cantidad, material.unidad.abreviatura)}</td>
      <td>${referencia}${m.observacion ? `<span class="celda-secundaria">${escapar(m.observacion)}</span>` : ""}</td>
      <td>${escapar(buscarPorId("usuarios", m.id_usuario).nombre)}</td>
    </tr>`;
  }
  const cabeceraMovimientos = `<thead><tr><th>Fecha</th><th>Tipo</th><th>Material</th><th class="text-end">Cantidad</th><th>Recepción / Destino</th><th>Realizado por</th></tr></thead>`;

  /** Paginación sencilla: devuelve los registros de la página y el pie. */
  function paginar(registros, pagina) {
    const paginas = Math.max(1, Math.ceil(registros.length / POR_PAGINA));
    const actual = Math.min(Math.max(1, pagina), paginas);
    const inicio = (actual - 1) * POR_PAGINA;
    const visibles = registros.slice(inicio, inicio + POR_PAGINA);
    const pie = registros.length
      ? `<div class="paginacion">
          <span>Mostrando ${inicio + 1}–${inicio + visibles.length} de ${registros.length} registros</span>
          ${paginas > 1 ? `<div class="d-flex gap-1">
            <button type="button" class="btn btn-eco-secundario" data-pagina="${actual - 1}" ${actual === 1 ? "disabled" : ""}>Anterior</button>
            <span class="px-2 align-self-center">Página ${actual} de ${paginas}</span>
            <button type="button" class="btn btn-eco-secundario" data-pagina="${actual + 1}" ${actual === paginas ? "disabled" : ""}>Siguiente</button>
          </div>` : ""}
        </div>`
      : "";
    return { visibles, pie, actual };
  }

  /** Opciones de un select. */
  const opciones = (lista, seleccionado, vacio = "Seleccione…", texto = (r) => r.nombre) =>
    (vacio !== null ? `<option value="">${vacio}</option>` : "") +
    lista.map((r) => `<option value="${r.id}" ${String(r.id) === String(seleccionado) ? "selected" : ""}>${escapar(texto(r))}</option>`).join("");

  // ===================================================================
  // Enrutador
  // ===================================================================

  /** Lee "#/ruta/param?clave=valor". */
  function rutaActual() {
    const [ruta, consulta = ""] = location.hash.replace(/^#\/?/, "").split("?");
    return { partes: ruta.split("/").filter(Boolean), parametros: new URLSearchParams(consulta) };
  }

  function render() {
    const usuario = usuarioActual();
    if (!usuario) {
      vistaAcceso();
      return;
    }
    const { partes, parametros } = rutaActual();
    const [pagina = "inicio", detalle] = partes;

    const vistas = {
      inicio: () => vistaInicio(usuario),
      recepciones: () => (detalle === "nueva" ? vistaNuevaRecepcion(usuario) : vistaRecepciones(usuario)),
      comprobante: () => vistaComprobante(usuario, detalle, parametros),
      inventario: () => vistaInventario(usuario, parametros),
      movimientos: () => vistaMovimientos(usuario, parametros),
      catalogos: () => (usuario.esAdministrador ? vistaCatalogos(usuario, detalle) : vistaRestringida()),
    };
    const menu = pagina === "comprobante" ? "recepciones" : pagina;
    pintarEstructura(usuario, vistas[pagina] ? menu : "inicio");
    (vistas[pagina] ?? vistas.inicio)();
    window.scrollTo(0, 0);
  }

  function pintarEstructura(usuario, activo) {
    const enlaces = [
      ["inicio", "Inicio", ICONO.inicio],
      ["recepciones", "Recepciones", ICONO.recepcion],
      ["inventario", "Inventario", ICONO.inventario],
      ["movimientos", "Movimientos", ICONO.movimientos],
      ...(usuario.esAdministrador ? [["catalogos", "Catálogos", ICONO.catalogos]] : []),
    ];
    const iniciales = usuario.nombre.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase();
    $("#raiz").innerHTML = `
      <nav class="navbar navbar-expand-lg barra-eco">
        <div class="container-xl">
          <a class="marca me-4" href="#/inicio"><span class="marca-icono">${ICONO.hoja}</span>Eco-engine</a>
          <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menuPrincipal" aria-controls="menuPrincipal" aria-expanded="false" aria-label="Abrir menú">
            <span class="navbar-toggler-icon"></span>
          </button>
          <div class="collapse navbar-collapse" id="menuPrincipal">
            <ul class="navbar-nav me-auto">
              ${enlaces.map(([ruta, texto, icono]) => `
                <li class="nav-item"><a class="nav-link ${ruta === activo ? "activo" : ""}" href="#/${ruta}" ${ruta === activo ? 'aria-current="page"' : ""}>${icono}${texto}</a></li>`).join("")}
            </ul>
            <div class="dropdown">
              <button class="usuario-boton dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                <span class="avatar">${iniciales}</span>
                <span><span class="usuario-nombre">${escapar(usuario.nombre)}</span><span class="usuario-rol">${usuario.rol}</span></span>
              </button>
              <ul class="dropdown-menu dropdown-menu-end">
                <li><button class="dropdown-item" type="button" data-menu="restablecer">Restablecer datos de la demo</button></li>
                <li><hr class="dropdown-divider"></li>
                <li><button class="dropdown-item" type="button" data-menu="salir">Cerrar sesión</button></li>
              </ul>
            </div>
          </div>
        </div>
      </nav>
      <main class="container-xl contenido-app" id="vista"></main>`;

    $('[data-menu="salir"]').addEventListener("click", cerrarSesion);
    $('[data-menu="restablecer"]').addEventListener("click", async () => {
      const ok = await confirmar({
        titulo: "Restablecer la demo",
        mensaje: "Se borrarán las recepciones, movimientos y cambios de catálogos hechos en este navegador y se cargarán de nuevo los datos de ejemplo.",
        textoAceptar: "Restablecer", peligro: true,
      });
      if (!ok) return;
      pdfEnMemoria.forEach((url) => URL.revokeObjectURL(url));
      pdfEnMemoria.clear();
      crearDatosIniciales();
      notificar("Se restablecieron los datos de ejemplo.");
      location.hash = "#/inicio";
      render();
    });
  }

  const vista = () => $("#vista");

  // ===================================================================
  // Vista: inicio de sesión
  // ===================================================================

  function vistaAcceso() {
    $("#raiz").innerHTML = `
      <div class="acceso">
        <section class="acceso-marca">
          <span class="marca"><span class="marca-icono">${ICONO.hoja}</span>Eco-engine</span>
          <div>
            <h2 class="acceso-titulo">Inventario de materiales reciclados con trazabilidad completa.</h2>
            <p class="acceso-texto">Registre cada entrega de RAEE con su documento de respaldo, controle el stock y sepa siempre de dónde vino cada material.</p>
            <ul class="acceso-lista">
              <li>Clasificación en tres niveles: categoría, subcategoría y tipo de material.</li>
              <li>Documentos PDF exigidos según la procedencia y la peligrosidad.</li>
              <li>Comprobante de recepción con código único REC-AAAA-NNNNNN.</li>
              <li>Entradas y salidas con control de stock e historial.</li>
            </ul>
          </div>
          <p class="acceso-pie">Módulo de Registro de Inventario de Materiales Reciclados</p>
        </section>

        <section class="acceso-formulario">
          <form class="acceso-tarjeta" id="formAcceso" novalidate>
            <h1>Iniciar sesión</h1>
            <p class="text-secondary mb-4">Elija un rol para probar la demo.</p>

            <div class="roles-demo" role="group" aria-label="Rol de la demo">
              ${CUENTAS_DEMO.map((c) => `
                <button type="button" class="rol-demo" data-correo="${c.correo}">
                  <strong>${c.rol === ADMIN ? "Administrador" : "Operador"}</strong>
                  <span>${c.rol === ADMIN ? "Acceso completo y catálogos" : "Recepciones, inventario y salidas"}</span>
                </button>`).join("")}
            </div>

            <div class="alert alert-danger py-2" id="errorAcceso" role="alert" hidden></div>

            <div class="mb-3">
              <label for="correo" class="form-label">Correo</label>
              <input type="email" id="correo" name="correo" class="form-control" autocomplete="username" required>
            </div>
            <div class="mb-4">
              <label for="clave" class="form-label">Contraseña</label>
              <input type="password" id="clave" name="clave" class="form-control" autocomplete="current-password" required>
            </div>
            <button type="submit" class="btn btn-eco w-100 py-2">Ingresar</button>

            <p class="credenciales mb-0">
              Cuentas de la demo (solo funcionan aquí):<br>
              <code>admin@ecoengine.local</code> · <code>operador@ecoengine.local</code><br>
              Contraseña de ambas: <code>Demo2026</code>
            </p>
          </form>
        </section>
      </div>`;

    const formulario = $("#formAcceso");
    $$(".rol-demo").forEach((boton) =>
      boton.addEventListener("click", () => {
        $$(".rol-demo").forEach((b) => b.classList.toggle("elegido", b === boton));
        formulario.correo.value = boton.dataset.correo;
        formulario.clave.value = "Demo2026";
        formulario.querySelector("[type=submit]").focus();
      }),
    );

    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const correo = formulario.correo.value.trim().toLowerCase();
      const cuenta = CUENTAS_DEMO.find((c) => c.correo === correo && c.clave === formulario.clave.value);
      const error = $("#errorAcceso");
      if (!correo || !formulario.clave.value) {
        error.textContent = "Escriba su correo y su contraseña.";
        error.hidden = false;
        return;
      }
      if (!cuenta) {
        error.textContent = "Correo o contraseña incorrectos.";
        error.hidden = false;
        return;
      }
      iniciarSesion(cuenta);
      if (!location.hash || location.hash === "#/") location.hash = "#/inicio";
      render();
      notificar(`Bienvenido, ${cuenta.nombre}.`, "info");
    });
  }

  function vistaRestringida() {
    vista().innerHTML = `
      <div class="restringido">
        <span class="marca-icono">${ICONO.candado}</span>
        <h1 class="h4">Acceso restringido</h1>
        <p class="text-secondary">Los catálogos y las reglas de documentos solo los administra el rol <strong>Administrador</strong>.
        En el módulo real la API responde con el código 403.</p>
        <a class="btn btn-eco" href="#/inicio">Volver al inicio</a>
      </div>`;
  }

  // ===================================================================
  // Vista: inicio
  // ===================================================================

  function vistaInicio(usuario) {
    const materiales = activos("materiales");
    const contar = (estado) => materiales.filter((m) => m.estado === estado).length;
    const ultimos = movimientosOrdenados().slice(0, 6);
    vista().innerHTML = `
      <div class="encabezado-pagina">
        <div>
          <p class="encabezado-fecha">${fechaLarga()}</p>
          <h1 class="encabezado-titulo">Hola, ${escapar(usuario.nombre.split(" ")[0])}</h1>
          <p class="encabezado-texto">Resumen del inventario de materiales reciclados.</p>
        </div>
        <div class="encabezado-acciones">
          <a class="btn btn-eco" href="#/recepciones/nueva">${ICONO.mas}Nueva recepción</a>
          <a class="btn btn-eco-secundario" href="#/movimientos">Registrar salida</a>
        </div>
      </div>

      <div class="indicadores">
        <a class="indicador" href="#/inventario"><div class="indicador-etiqueta">Materiales activos</div><div class="indicador-valor">${materiales.length}</div><div class="indicador-nota">Registros vigentes en el inventario</div></a>
        <a class="indicador" href="#/inventario?estado=disponible"><div class="indicador-etiqueta">Disponibles</div><div class="indicador-valor">${contar("disponible")}</div><div class="indicador-nota">Listos para clasificar o entregar</div></a>
        <a class="indicador" href="#/inventario?estado=clasificado"><div class="indicador-etiqueta">Clasificados</div><div class="indicador-valor">${contar("clasificado")}</div><div class="indicador-nota">Separados por tipo de material</div></a>
        <a class="indicador" href="#/inventario?estado=procesado"><div class="indicador-etiqueta">Procesados</div><div class="indicador-valor">${contar("procesado")}</div><div class="indicador-nota">Con el tratamiento completado</div></a>
      </div>

      <section class="tarjeta-app">
        <div class="tarjeta-encabezado">
          <h2 class="tarjeta-titulo">Últimos movimientos</h2>
          <a href="#/movimientos" class="fw-semibold text-decoration-none">Ver todos</a>
        </div>
        <div class="table-responsive">
          <table class="table tabla-eco">${cabeceraMovimientos}
            <tbody>${ultimos.length ? ultimos.map(filaMovimiento).join("") : estadoVacio(6, "Todavía no hay movimientos.")}</tbody>
          </table>
        </div>
      </section>`;
  }

  // ===================================================================
  // Vista: listado de recepciones
  // ===================================================================

  const filtrosRecepciones = { buscar: "", id_procedencia: "", desde: "", hasta: "", pagina: 1 };

  function vistaRecepciones() {
    vista().innerHTML = `
      <div class="encabezado-pagina">
        <div>
          <p class="encabezado-fecha">Trazabilidad</p>
          <h1 class="encabezado-titulo">Recepciones</h1>
          <p class="encabezado-texto">Cada entrega de material con quien la entregó, quien la recibió y sus documentos de respaldo.</p>
        </div>
        <a class="btn btn-eco" href="#/recepciones/nueva">${ICONO.mas}Nueva recepción</a>
      </div>

      <section class="tarjeta-app">
        <form class="filtros" id="filtros" role="search" novalidate>
          <div class="filtro-ancho">
            <label class="form-label" for="fBuscar">Buscar</label>
            <input class="form-control" id="fBuscar" name="buscar" type="search" placeholder="Código, entregante o cédula/RUC" value="${escapar(filtrosRecepciones.buscar)}">
          </div>
          <div>
            <label class="form-label" for="fProcedencia">Procedencia</label>
            <select class="form-select" id="fProcedencia" name="id_procedencia">${opciones([...bd.procedencias].sort(porNombre), filtrosRecepciones.id_procedencia, "Todas")}</select>
          </div>
          <div>
            <label class="form-label" for="fDesde">Desde</label>
            <input class="form-control" id="fDesde" name="desde" type="date" value="${filtrosRecepciones.desde}">
          </div>
          <div>
            <label class="form-label" for="fHasta">Hasta</label>
            <input class="form-control" id="fHasta" name="hasta" type="date" value="${filtrosRecepciones.hasta}">
          </div>
          <div class="filtros-botones al-final">
            <button class="btn btn-eco" type="submit">Filtrar</button>
            <button class="btn btn-eco-secundario" type="button" data-limpiar>Limpiar</button>
          </div>
        </form>
        <div class="table-responsive">
          <table class="table tabla-eco">
            <thead><tr><th>Código</th><th>Fecha</th><th>Procedencia</th><th>Entregado por</th><th class="text-end">Materiales</th><th class="text-end">Documentos</th><th>Recibido por</th><th></th></tr></thead>
            <tbody id="tabla"></tbody>
          </table>
        </div>
        <div id="pie"></div>
      </section>`;

    const formulario = $("#filtros");
    const pintar = () => {
      const f = filtrosRecepciones;
      const texto = normalizar(f.buscar);
      const lista = [...bd.recepciones]
        .filter((r) => !f.id_procedencia || r.id_procedencia === Number(f.id_procedencia))
        .filter((r) => !f.desde || fechaISO(new Date(r.fecha)) >= f.desde)
        .filter((r) => !f.hasta || fechaISO(new Date(r.fecha)) <= f.hasta)
        .filter((r) => !texto || normalizar(`${r.codigo} ${r.entregante_nombre} ${r.entregante_identificacion}`).includes(texto))
        .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
      const { visibles, pie, actual } = paginar(lista, f.pagina);
      f.pagina = actual;
      $("#tabla").innerHTML = visibles.length
        ? visibles.map((r) => `<tr>
            <td><a class="codigo" href="#/comprobante/${r.id}">${r.codigo}</a></td>
            <td class="text-nowrap">${fechaHora(r.fecha)}</td>
            <td>${escapar(buscarPorId("procedencias", r.id_procedencia).nombre)}</td>
            <td><span class="celda-principal">${escapar(r.entregante_nombre)}</span><span class="celda-secundaria">${r.entregante_identificacion}</span></td>
            <td class="text-end">${r.items.length}</td>
            <td class="text-end">${r.documentos.length}</td>
            <td>${escapar(buscarPorId("usuarios", r.id_usuario).nombre)}</td>
            <td class="acciones-fila"><a class="boton-accion" href="#/comprobante/${r.id}" title="Ver comprobante" aria-label="Ver comprobante">${ICONO.ver}</a></td>
          </tr>`).join("")
        : estadoVacio(8, "No hay recepciones que coincidan con los filtros.");
      $("#pie").innerHTML = pie;
    };

    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      if (formulario.desde.value && formulario.hasta.value && formulario.desde.value > formulario.hasta.value) {
        notificar("La fecha «Desde» no puede ser posterior a «Hasta».", "error");
        return;
      }
      Object.assign(filtrosRecepciones, {
        buscar: formulario.buscar.value.trim(), id_procedencia: formulario.id_procedencia.value,
        desde: formulario.desde.value, hasta: formulario.hasta.value, pagina: 1,
      });
      pintar();
    });
    $("[data-limpiar]", formulario).addEventListener("click", () => {
      Object.assign(filtrosRecepciones, { buscar: "", id_procedencia: "", desde: "", hasta: "", pagina: 1 });
      formulario.reset();
      $$("input", formulario).forEach((i) => (i.value = ""));
      formulario.id_procedencia.value = "";
      pintar();
    });
    $("#pie").addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-pagina]");
      if (!boton) return;
      filtrosRecepciones.pagina = Number(boton.dataset.pagina);
      pintar();
    });
    pintar();
  }

  // ===================================================================
  // Vista: nueva recepción
  // ===================================================================

  function vistaNuevaRecepcion(usuario) {
    let uid = 0;
    const materiales = [];
    const documentos = [];
    let errores = {};

    const nuevaFilaMaterial = (modo = "nuevo") =>
      materiales.push({ uid: ++uid, modo, id_categoria: "", id_subcategoria: "", id_tipo: "", id_registro: "", cantidad: "", id_unidad: "", estado: "disponible", observacion: "" });
    const nuevaFilaDocumento = (idTipo = "") =>
      documentos.push({ uid: ++uid, id_tipo_documento: idTipo ? String(idTipo) : "", archivo: null, error: "" });

    nuevaFilaMaterial();

    vista().innerHTML = `
      <a class="enlace-volver" href="#/recepciones">${ICONO.volver}Recepciones</a>
      <div class="encabezado-pagina">
        <div>
          <h1 class="encabezado-titulo">Nueva recepción</h1>
          <p class="encabezado-texto">Registre quién entrega el material, qué se recibe y el documento que respalda su procedencia.</p>
        </div>
      </div>

      <form id="formRecepcion" novalidate>
        <div class="recepcion-grid">
          <div>
            <div class="alert alert-danger alerta-errores" id="alertaErrores" role="alert" hidden></div>

            <section class="tarjeta-app tarjeta-cuerpo seccion-formulario">
              <h2 class="seccion-titulo"><span class="seccion-numero">1</span>Datos de la entrega</h2>
              <p class="seccion-ayuda">La procedencia define qué documentos se exigen.</p>
              <div class="row g-3">
                <div class="col-md-6">
                  <label class="form-label" for="rProcedencia">Procedencia *</label>
                  <select class="form-select" id="rProcedencia" name="id_procedencia">${opciones(activos("procedencias").sort(porNombre), "")}</select>
                  <div class="invalid-feedback"></div>
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="rOrigen">Origen <span class="opcional">(opcional)</span></label>
                  <input class="form-control" id="rOrigen" name="origen" maxlength="150" placeholder="Dirección o lugar de donde proviene">
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="rNombre">Entregado por *</label>
                  <input class="form-control" id="rNombre" name="entregante_nombre" maxlength="150" placeholder="Nombres y apellidos o razón social">
                  <div class="invalid-feedback"></div>
                </div>
                <div class="col-sm-6 col-md-3">
                  <label class="form-label" for="rIdentificacion">Cédula o RUC *</label>
                  <input class="form-control" id="rIdentificacion" name="entregante_identificacion" inputmode="numeric" maxlength="13" placeholder="10 o 13 dígitos">
                  <div class="invalid-feedback"></div>
                </div>
                <div class="col-sm-6 col-md-3">
                  <label class="form-label" for="rTelefono">Teléfono <span class="opcional">(opcional)</span></label>
                  <input class="form-control" id="rTelefono" name="entregante_telefono" inputmode="tel" maxlength="10" placeholder="09XXXXXXXX">
                  <div class="invalid-feedback"></div>
                </div>
                <div class="col-12">
                  <label class="form-label" for="rCondiciones">Condiciones de recepción <span class="opcional">(opcional)</span></label>
                  <textarea class="form-control" id="rCondiciones" name="condiciones" rows="2" maxlength="255" placeholder="Ej. Material entregado en cajas selladas"></textarea>
                </div>
              </div>
              <p class="nota-sesion">Recibido por: <strong>${escapar(usuario.nombre)}</strong> (${usuario.rol}). Se registra automáticamente con su sesión.</p>
            </section>

            <section class="tarjeta-app tarjeta-cuerpo seccion-formulario">
              <h2 class="seccion-titulo"><span class="seccion-numero">2</span>Materiales recibidos</h2>
              <p class="seccion-ayuda">Clasifique cada material por categoría, subcategoría y tipo. Si el material ya está en el inventario, puede sumarle esta entrega.</p>
              <div id="filasMateriales"></div>
              <div class="d-flex flex-wrap gap-3 align-items-center">
                <button type="button" class="btn btn-eco-secundario btn-sm" data-agregar-material="nuevo">${ICONO.mas}Agregar material</button>
                <button type="button" class="btn-enlace" data-agregar-material="sumar">Sumar a un material del inventario</button>
              </div>
            </section>

            <section class="tarjeta-app tarjeta-cuerpo seccion-formulario">
              <h2 class="seccion-titulo"><span class="seccion-numero">3</span>Documentos de respaldo</h2>
              <p class="seccion-ayuda">Archivos PDF de hasta 5 MB. Los documentos que exige la procedencia se agregan automáticamente.</p>
              <div id="filasDocumentos"></div>
              <button type="button" class="btn btn-eco-secundario btn-sm" data-agregar-documento>${ICONO.mas}Agregar documento</button>
            </section>
          </div>

          <aside class="recepcion-resumen">
            <div class="resumen-tarjeta">
              <h2 class="resumen-titulo">Resumen</h2>
              <div class="resumen-fila"><span>Materiales</span><strong id="resMateriales">0</strong></div>
              <div class="resumen-fila"><span>Material peligroso</span><strong id="resPeligroso">No</strong></div>
              <div class="resumen-fila"><span>Documentos adjuntos</span><strong id="resDocumentos">0</strong></div>
              <p class="resumen-subtitulo">Documentos exigidos</p>
              <div id="resExigidos"></div>
              <button type="submit" class="btn btn-eco w-100 py-2 mt-3" id="btnRegistrar">Registrar recepción</button>
              <a class="btn btn-eco-secundario w-100 mt-2" href="#/recepciones">Cancelar</a>
              <p class="resumen-nota">Una vez registrada, la recepción y sus documentos no se pueden modificar.</p>
            </div>
          </aside>
        </div>
      </form>`;

    const formulario = $("#formRecepcion");

    // ---- Materiales ----
    const tiposActivos = () => bd.tipos.filter((t) => clasificacionDe(t.id).activa);
    const materialesInventario = () =>
      activos("materiales").map(detalleMaterial).sort((a, b) => a.tipo.nombre.localeCompare(b.tipo.nombre, "es") || a.id - b.id);

    function htmlFilaMaterial(fila, indice) {
      const error = (campo) => errores[`m${fila.uid}.${campo}`];
      const invalido = (campo) => (error(campo) ? "is-invalid" : "");
      const feedback = (campo) => `<div class="invalid-feedback">${escapar(error(campo) ?? "")}</div>`;
      const cabecera = `<div class="fila-cabecera">
          <strong>Material ${indice + 1}</strong>
          <span class="fila-modo">${fila.modo === "sumar" ? "Suma a un material existente" : "Material nuevo"}</span>
          <span data-insignia></span>
          ${materiales.length > 1 ? `<button type="button" class="boton-accion boton-quitar" data-quitar-material="${fila.uid}" title="Quitar material" aria-label="Quitar material ${indice + 1}">${ICONO.cerrar}</button>` : ""}
        </div>`;

      if (fila.modo === "sumar") {
        const existente = fila.id_registro ? detalleMaterial(buscarPorId("materiales", fila.id_registro)) : null;
        return `<div class="fila-dinamica" data-material="${fila.uid}">${cabecera}
          <div class="row g-3">
            <div class="col-md-8">
              <label class="form-label">Material del inventario *</label>
              <select class="form-select ${invalido("id_registro")}" data-campo="id_registro">
                ${opciones(materialesInventario(), fila.id_registro, "Seleccione…", (m) => `#${m.id} · ${m.tipo.nombre} — ${m.subcategoria.nombre} (${cantidad(m.cantidad, m.unidad.abreviatura)})`)}
              </select>${feedback("id_registro")}
            </div>
            <div class="col-md-4">
              <label class="form-label">Cantidad *</label>
              <div class="input-group has-validation">
                <input class="form-control ${invalido("cantidad")}" data-campo="cantidad" inputmode="decimal" maxlength="12" placeholder="0,00" value="${escapar(fila.cantidad)}">
                <span class="input-group-text">${existente?.unidad.abreviatura ?? "—"}</span>${feedback("cantidad")}
              </div>
            </div>
            <div class="col-12">
              <label class="form-label">Observación <span class="opcional">(opcional)</span></label>
              <input class="form-control" data-campo="observacion" maxlength="255" value="${escapar(fila.observacion)}">
            </div>
          </div></div>`;
      }

      const categorias = activos("categorias").filter((c) => tiposActivos().some((t) => clasificacionDe(t.id).categoria.id === c.id)).sort(porNombre);
      const subcategorias = fila.id_categoria
        ? activos("subcategorias").filter((s) => s.id_categoria === Number(fila.id_categoria) && tiposActivos().some((t) => t.id_subcategoria === s.id)).sort(porNombre)
        : [];
      const tipos = fila.id_subcategoria ? tiposActivos().filter((t) => t.id_subcategoria === Number(fila.id_subcategoria)).sort(porNombre) : [];
      const unidad = buscarPorId("unidades", fila.id_unidad);
      return `<div class="fila-dinamica" data-material="${fila.uid}">${cabecera}
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label">Categoría *</label>
            <select class="form-select ${invalido("id_tipo")}" data-campo="id_categoria">${opciones(categorias, fila.id_categoria)}</select>
          </div>
          <div class="col-md-6">
            <label class="form-label">Subcategoría *</label>
            <select class="form-select ${invalido("id_tipo")}" data-campo="id_subcategoria" ${fila.id_categoria ? "" : "disabled"}>${opciones(subcategorias, fila.id_subcategoria, fila.id_categoria ? "Seleccione…" : "Elija la categoría")}</select>
          </div>
          <div class="col-md-6">
            <label class="form-label">Tipo de material *</label>
            <select class="form-select ${invalido("id_tipo")}" data-campo="id_tipo" ${fila.id_subcategoria ? "" : "disabled"}>
              ${opciones(tipos, fila.id_tipo, fila.id_subcategoria ? "Seleccione…" : "Elija la subcategoría", (t) => t.nombre + (t.peligroso ? " (peligroso)" : ""))}
            </select>${feedback("id_tipo")}
          </div>
          <div class="col-6 col-md-3">
            <label class="form-label">Cantidad *</label>
            <div class="input-group has-validation">
              <input class="form-control ${invalido("cantidad")}" data-campo="cantidad" inputmode="decimal" maxlength="12" placeholder="0,00" value="${escapar(fila.cantidad)}">
              <span class="input-group-text" data-abreviatura>${unidad?.abreviatura ?? "—"}</span>${feedback("cantidad")}
            </div>
          </div>
          <div class="col-6 col-md-3">
            <label class="form-label">Unidad *</label>
            <select class="form-select ${invalido("id_unidad")}" data-campo="id_unidad">${opciones(activos("unidades"), fila.id_unidad, "Seleccione…", (u) => `${u.nombre} (${u.abreviatura})`)}</select>${feedback("id_unidad")}
          </div>
          <div class="col-md-4">
            <label class="form-label">Estado</label>
            <select class="form-select" data-campo="estado">${Object.entries(ESTADOS).map(([v, t]) => `<option value="${v}" ${fila.estado === v ? "selected" : ""}>${t}</option>`).join("")}</select>
          </div>
          <div class="col-md-8">
            <label class="form-label">Observación <span class="opcional">(opcional)</span></label>
            <input class="form-control" data-campo="observacion" maxlength="255" value="${escapar(fila.observacion)}">
          </div>
        </div></div>`;
    }

    const esPeligrosa = (fila) => {
      if (fila.modo === "sumar") {
        const m = buscarPorId("materiales", fila.id_registro);
        return !!(m && buscarPorId("tipos", m.id_tipo).peligroso);
      }
      return !!(fila.id_tipo && buscarPorId("tipos", fila.id_tipo).peligroso);
    };

    function pintarMateriales() {
      $("#filasMateriales").innerHTML = materiales.map(htmlFilaMaterial).join("");
      actualizarResumen();
    }

    // ---- Documentos ----
    function htmlFilaDocumento(fila) {
      const error = errores[`d${fila.uid}`] || fila.error;
      return `<div class="fila-dinamica" data-documento="${fila.uid}">
        <div class="fila-documento">
          <div>
            <label class="form-label">Tipo de documento *</label>
            <select class="form-select ${errores[`d${fila.uid}.tipo`] ? "is-invalid" : ""}" data-campo="id_tipo_documento">${opciones(activos("documentos").sort(porNombre), fila.id_tipo_documento)}</select>
            <div class="invalid-feedback">${escapar(errores[`d${fila.uid}.tipo`] ?? "")}</div>
          </div>
          <div>
            <label class="form-label">Archivo PDF *</label>
            <button type="button" class="selector-pdf ${fila.archivo ? "cargado" : ""} ${error ? "is-invalid" : ""}" data-elegir-pdf>
              ${ICONO.pdf}
              <span class="nombre-pdf">${fila.archivo ? escapar(fila.archivo.name) : "Seleccionar PDF"}</span>
              ${fila.archivo ? `<span class="detalle-pdf">${tamanoArchivo(fila.archivo.size)} · Cambiar</span>` : ""}
            </button>
            <input type="file" accept="application/pdf,.pdf" hidden data-archivo>
            <div class="invalid-feedback ${error ? "d-block" : ""}">${escapar(error ?? "")}</div>
          </div>
          <button type="button" class="boton-accion mb-1" data-quitar-documento="${fila.uid}" title="Quitar documento" aria-label="Quitar documento">${ICONO.cerrar}</button>
        </div></div>`;
    }
    function pintarDocumentos() {
      $("#filasDocumentos").innerHTML = documentos.length
        ? documentos.map(htmlFilaDocumento).join("")
        : '<p class="nota mb-3">No hay documentos agregados.</p>';
      actualizarResumen();
    }

    // ---- Resumen y documentos exigidos ----
    let exigidosActuales = [];
    function actualizarResumen() {
      const peligroso = materiales.some(esPeligrosa);
      $$("[data-material]").forEach((nodo) => {
        const fila = materiales.find((m) => m.uid === Number(nodo.dataset.material));
        $("[data-insignia]", nodo).innerHTML = fila && esPeligrosa(fila) ? insigniaPeligroso(true) : "";
      });
      $("#resMateriales").textContent = materiales.length;
      $("#resPeligroso").textContent = peligroso ? "Sí" : "No";
      $("#resPeligroso").classList.toggle("si", peligroso);
      $("#resDocumentos").textContent = documentos.filter((d) => d.archivo).length;

      const idProcedencia = formulario.id_procedencia.value;
      exigidosActuales = idProcedencia ? exigidos(idProcedencia, peligroso) : [];
      $("#resExigidos").innerHTML = !idProcedencia
        ? '<p class="nota mb-0">Elija la procedencia para ver los documentos exigidos.</p>'
        : exigidosActuales.length
          ? exigidosActuales.map((d) => {
              const listo = documentos.some((f) => f.archivo && f.id_tipo_documento === String(d.id));
              return `<div class="requisito ${listo ? "cumplido" : ""}">
                <span>${escapar(d.nombre)}${d.solo_peligrosos ? "<small>Por material peligroso</small>" : ""}</span>
                <span class="estado-requisito">${listo ? "Adjuntado" : "Pendiente"}</span></div>`;
            }).join("")
          : '<p class="nota mb-0">Esta procedencia no exige documentos.</p>';
    }

    /** Agrega una fila por cada documento exigido que todavía no esté en la lista. */
    function agregarExigidos() {
      actualizarResumen();
      let agregados = false;
      for (const d of exigidosActuales) {
        if (!documentos.some((f) => f.id_tipo_documento === String(d.id))) {
          const vacia = documentos.find((f) => !f.id_tipo_documento && !f.archivo);
          if (vacia) vacia.id_tipo_documento = String(d.id);
          else nuevaFilaDocumento(d.id);
          agregados = true;
        }
      }
      if (agregados) pintarDocumentos();
    }

    // ---- Eventos ----
    formulario.addEventListener("change", async (evento) => {
      const objetivo = evento.target;
      if (objetivo.name === "id_procedencia") {
        limpiarError(objetivo);
        agregarExigidos();
        return;
      }
      const nodoMaterial = objetivo.closest("[data-material]");
      if (nodoMaterial) {
        const fila = materiales.find((m) => m.uid === Number(nodoMaterial.dataset.material));
        const campo = objetivo.dataset.campo;
        fila[campo] = objetivo.value;
        if (campo === "id_categoria") Object.assign(fila, { id_subcategoria: "", id_tipo: "" });
        if (campo === "id_subcategoria") fila.id_tipo = "";
        if (["id_categoria", "id_subcategoria", "id_tipo", "id_registro", "id_unidad"].includes(campo)) {
          delete errores[`m${fila.uid}.${campo === "id_categoria" || campo === "id_subcategoria" ? "id_tipo" : campo}`];
          pintarMateriales();
          agregarExigidos();
          const siguiente = { id_categoria: "id_subcategoria", id_subcategoria: "id_tipo", id_tipo: "cantidad" }[campo];
          if (siguiente) $(`[data-material="${fila.uid}"] [data-campo="${siguiente}"]`)?.focus();
        }
        return;
      }
      const nodoDocumento = objetivo.closest("[data-documento]");
      if (nodoDocumento) {
        const fila = documentos.find((d) => d.uid === Number(nodoDocumento.dataset.documento));
        if (objetivo.dataset.campo === "id_tipo_documento") {
          fila.id_tipo_documento = objetivo.value;
          delete errores[`d${fila.uid}.tipo`];
          pintarDocumentos();
        }
        if (objetivo.matches("[data-archivo]") && objetivo.files[0]) {
          const archivo = objetivo.files[0];
          fila.error = await validarPdf(archivo);
          fila.archivo = fila.error ? null : archivo;
          delete errores[`d${fila.uid}`];
          pintarDocumentos();
        }
      }
    });

    formulario.addEventListener("input", (evento) => {
      const objetivo = evento.target;
      limpiarError(objetivo);
      const nodoMaterial = objetivo.closest("[data-material]");
      if (nodoMaterial && objetivo.dataset.campo) {
        const fila = materiales.find((m) => m.uid === Number(nodoMaterial.dataset.material));
        fila[objetivo.dataset.campo] = objetivo.value;
        delete errores[`m${fila.uid}.${objetivo.dataset.campo}`];
      }
    });

    formulario.addEventListener("click", (evento) => {
      const objetivo = evento.target.closest("button");
      if (!objetivo) return;
      if (objetivo.dataset.agregarMaterial) {
        if (objetivo.dataset.agregarMaterial === "sumar" && !activos("materiales").length) {
          notificar("No hay materiales en el inventario para sumar.", "error");
          return;
        }
        nuevaFilaMaterial(objetivo.dataset.agregarMaterial);
        pintarMateriales();
        $(`[data-material="${uid}"] select`)?.focus();
      } else if (objetivo.dataset.quitarMaterial) {
        materiales.splice(materiales.findIndex((m) => m.uid === Number(objetivo.dataset.quitarMaterial)), 1);
        pintarMateriales();
        agregarExigidos();
      } else if (objetivo.hasAttribute("data-agregar-documento")) {
        nuevaFilaDocumento();
        pintarDocumentos();
      } else if (objetivo.dataset.quitarDocumento) {
        documentos.splice(documentos.findIndex((d) => d.uid === Number(objetivo.dataset.quitarDocumento)), 1);
        pintarDocumentos();
      } else if (objetivo.hasAttribute("data-elegir-pdf")) {
        $("[data-archivo]", objetivo.closest("[data-documento]")).click();
      }
    });

    function limpiarError(campo) {
      campo.classList.remove("is-invalid");
    }
    function marcar(nombre, mensaje) {
      const campo = formulario.elements[nombre];
      campo.classList.add("is-invalid");
      campo.parentElement.querySelector(".invalid-feedback").textContent = mensaje;
    }

    /** Extensión, tamaño y firma %PDF- (lo mismo que revisa el servidor). */
    async function validarPdf(archivo) {
      if (!/\.pdf$/i.test(archivo.name)) return "Solo se aceptan archivos PDF.";
      if (archivo.size === 0) return "El archivo está vacío.";
      if (archivo.size > TAMANO_MAXIMO_PDF) return "El archivo supera los 5 MB.";
      const firma = new TextDecoder().decode(await archivo.slice(0, 5).arrayBuffer());
      if (firma !== "%PDF-") return "El archivo no es un PDF válido.";
      return "";
    }

    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      errores = {};
      const lista = [];
      const f = formulario;
      ["id_procedencia", "entregante_nombre", "entregante_identificacion", "entregante_telefono"].forEach((n) => limpiarError(f.elements[n]));

      if (!f.id_procedencia.value) { marcar("id_procedencia", "Seleccione la procedencia."); lista.push("Seleccione la procedencia."); }
      if (!f.entregante_nombre.value.trim()) { marcar("entregante_nombre", "Indique quién entrega el material."); lista.push("Indique quién entrega el material."); }
      const identificacion = f.entregante_identificacion.value.trim();
      if (!identificacion) { marcar("entregante_identificacion", "El campo es obligatorio."); lista.push("Ingrese la cédula o RUC."); }
      else if (!identificacionValida(identificacion)) { marcar("entregante_identificacion", "Use 10 dígitos (cédula) o 13 (RUC)."); lista.push("La cédula o RUC no es válida."); }
      const telefono = f.entregante_telefono.value.trim();
      if (telefono && !/^0\d{8,9}$/.test(telefono)) { marcar("entregante_telefono", "Use 9 o 10 dígitos, empezando con 0."); lista.push("El teléfono no es válido."); }

      materiales.forEach((m, i) => {
        if (m.modo === "sumar" && !m.id_registro) errores[`m${m.uid}.id_registro`] = "Seleccione el material.";
        if (m.modo === "nuevo" && !m.id_tipo) errores[`m${m.uid}.id_tipo`] = "Complete la clasificación hasta el tipo de material.";
        if (m.modo === "nuevo" && !m.id_unidad) errores[`m${m.uid}.id_unidad`] = "Seleccione la unidad.";
        const valor = leerCantidad(m.cantidad);
        if (!String(m.cantidad).trim()) errores[`m${m.uid}.cantidad`] = "El campo es obligatorio.";
        else if (valor === null) errores[`m${m.uid}.cantidad`] = "Número con hasta dos decimales.";
        else if (valor <= 0) errores[`m${m.uid}.cantidad`] = "Debe ser mayor que cero.";
        if (Object.keys(errores).some((k) => k.startsWith(`m${m.uid}.`))) lista.push(`Revise el material ${i + 1}.`);
      });

      documentos.forEach((d) => {
        if (!d.id_tipo_documento) errores[`d${d.uid}.tipo`] = "Seleccione el tipo de documento.";
        if (!d.archivo) errores[`d${d.uid}`] = d.error || "Adjunte el archivo PDF.";
      });
      if (documentos.some((d) => errores[`d${d.uid}`] || errores[`d${d.uid}.tipo`])) lista.push("Complete los documentos de respaldo o quite las filas vacías.");

      actualizarResumen();
      const faltan = exigidosActuales.filter((x) => !documentos.some((d) => d.archivo && d.id_tipo_documento === String(x.id)));
      if (f.id_procedencia.value && faltan.length) lista.push(`Falta adjuntar: ${faltan.map((x) => x.nombre).join(", ")}.`);

      pintarMateriales();
      pintarDocumentos();
      const alerta = $("#alertaErrores");
      if (lista.length) {
        alerta.innerHTML = `<strong>No se pudo registrar la recepción.</strong><ul>${[...new Set(lista)].map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`;
        alerta.hidden = false;
        alerta.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      alerta.hidden = true;

      const boton = $("#btnRegistrar");
      boton.disabled = true;
      boton.textContent = "Registrando…";
      try {
        const adjuntos = [];
        for (const d of documentos) {
          adjuntos.push({
            id_tipo_documento: Number(d.id_tipo_documento), nombre_original: d.archivo.name,
            tamano: d.archivo.size, hash: await huellaSha256(d.archivo), archivo: d.archivo,
          });
        }
        const recepcion = registrarRecepcion({
          id_procedencia: Number(f.id_procedencia.value),
          entregante_nombre: f.entregante_nombre.value, entregante_identificacion: identificacion, entregante_telefono: telefono,
          origen: f.origen.value, condiciones: f.condiciones.value,
          items: materiales.map((m) => ({ ...m, cantidad: leerCantidad(m.cantidad) })),
          documentos: adjuntos,
        }, usuario);
        location.hash = `#/comprobante/${recepcion.id}?nueva=1`;
      } catch (error) {
        alerta.innerHTML = `<strong>No se pudo registrar la recepción.</strong> ${escapar(error.message)}`;
        alerta.hidden = false;
        boton.disabled = false;
        boton.textContent = "Registrar recepción";
      }
    });

    pintarMateriales();
    pintarDocumentos();
  }

  // ===================================================================
  // Vista: comprobante
  // ===================================================================

  function vistaComprobante(usuario, id, parametros) {
    const r = buscarPorId("recepciones", id);
    if (!r) {
      vista().innerHTML = `<div class="restringido"><h1 class="h4">Recepción no encontrada</h1><a class="btn btn-eco" href="#/recepciones">Ver recepciones</a></div>`;
      return;
    }
    const procedencia = buscarPorId("procedencias", r.id_procedencia);
    const receptor = buscarPorId("usuarios", r.id_usuario);
    document.title = `${r.codigo} · Comprobante · Eco-engine`;
    vista().innerHTML = `
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 no-imprimir">
        <a class="enlace-volver mb-0" href="#/recepciones">${ICONO.volver}Recepciones</a>
        <div class="d-flex gap-2">
          <a class="btn btn-eco-secundario" href="#/recepciones/nueva">Nueva recepción</a>
          <button type="button" class="btn btn-eco" data-imprimir>${ICONO.imprimir}Imprimir o guardar PDF</button>
        </div>
      </div>
      ${parametros.get("nueva") ? `<div class="alert alert-exito no-imprimir">Se registró la recepción <strong>${r.codigo}</strong>. Puede imprimir el comprobante o guardarlo como PDF.</div>` : ""}

      <article class="comprobante">
        <header class="comprobante-cabecera">
          <div class="comprobante-marca">
            <span class="marca-icono">${ICONO.hoja}</span>
            <div><strong>Eco-engine</strong><span>Módulo de Registro de Inventario de Materiales Reciclados</span></div>
          </div>
          <div class="comprobante-codigo">
            <small>Comprobante de recepción</small>
            <span class="codigo">${r.codigo}</span>
            <span>${fechaHora(r.fecha)}</span>
          </div>
        </header>

        <div class="comprobante-partes">
          <div class="parte"><small>Entregado por</small><strong>${escapar(r.entregante_nombre)}</strong>
            <dl><dt>Cédula / RUC</dt><dd>${r.entregante_identificacion}</dd>${r.entregante_telefono ? `<dt>Teléfono</dt><dd>${escapar(r.entregante_telefono)}</dd>` : ""}</dl></div>
          <div class="parte"><small>Recibido por</small><strong>${escapar(receptor.nombre)}</strong>
            <dl><dt>Centro de acopio</dt><dd>Eco-engine</dd></dl><span class="celda-secundaria mt-1">${receptor.rol}</span></div>
          <div class="parte"><small>Procedencia</small><strong>${escapar(procedencia.nombre)}</strong>
            <dl><dt>Origen</dt><dd>${escapar(r.origen || "—")}</dd></dl></div>
        </div>

        ${r.condiciones ? `<h3>Condiciones de recepción</h3><p>${escapar(r.condiciones)}</p>` : ""}

        <h3>Materiales recibidos <span class="insignia insignia-neutra">${r.items.length}</span></h3>
        <div class="table-responsive">
          <table class="table tabla-eco">
            <thead><tr><th>#</th><th>Material y clasificación</th><th class="text-end">Cantidad</th><th>Estado</th><th>Observación</th></tr></thead>
            <tbody>${r.items.map((item, i) => {
              const m = detalleMaterial(buscarPorId("materiales", item.id_registro));
              return `<tr><td>${i + 1}</td>
                <td><span class="celda-principal">${escapar(m.tipo.nombre)}</span>${insigniaPeligroso(m.tipo.peligroso)}<span class="celda-secundaria">${escapar(m.categoria.nombre)} › ${escapar(m.subcategoria.nombre)}</span></td>
                <td class="text-end cantidad">${cantidad(item.cantidad, m.unidad.abreviatura)}</td>
                <td>${insigniaEstado(item.estado ?? m.estado)}</td>
                <td>${escapar(item.observacion || "—")}</td></tr>`;
            }).join("")}</tbody>
          </table>
        </div>

        <h3>Documentos de respaldo <span class="insignia insignia-neutra">${r.documentos.length}</span></h3>
        <div class="table-responsive">
          <table class="table tabla-eco">
            <thead><tr><th>Tipo</th><th>Archivo</th><th>Huella SHA-256</th><th class="no-imprimir"></th></tr></thead>
            <tbody>${r.documentos.map((d) => `<tr>
              <td>${escapar(buscarPorId("documentos", d.id_tipo_documento).nombre)}</td>
              <td><span class="celda-principal">${escapar(d.nombre_original)}</span><span class="celda-secundaria">${tamanoArchivo(d.tamano)} · cargado el ${fechaHora(d.fecha)}</span></td>
              <td><span class="huella">${d.hash}</span></td>
              <td class="text-end no-imprimir">${pdfEnMemoria.has(d.id)
                ? `<a class="btn btn-eco-secundario btn-sm" href="${pdfEnMemoria.get(d.id)}" target="_blank" rel="noopener">Ver PDF</a>`
                : `<button type="button" class="btn btn-eco-secundario btn-sm" data-pdf-demo>Ver PDF</button>`}</td>
            </tr>`).join("")}</tbody>
          </table>
        </div>
        <p class="nota mt-2">La huella SHA-256 permite comprobar que cada documento no se modificó después de su carga.</p>

        <div class="firmas">
          <div class="firma"><strong>${escapar(r.entregante_nombre)}</strong><span>Entregado por · ${r.entregante_identificacion}</span></div>
          <div class="firma"><strong>${escapar(receptor.nombre)}</strong><span>Recibido por · Eco-engine</span></div>
        </div>
        <p class="comprobante-pie mb-0">Documento generado por el Módulo de Registro de Inventario de Materiales Reciclados de Eco-engine. La recepción y sus documentos no pueden modificarse una vez registrados.</p>
      </article>`;

    $("[data-imprimir]").addEventListener("click", () => window.print());
    $$("[data-pdf-demo]").forEach((b) => b.addEventListener("click", () =>
      notificar("En la demo los PDF solo se pueden abrir en la misma sesión en que se cargaron. Los de ejemplo no tienen archivo.", "info")));
    window.addEventListener("hashchange", () => (document.title = "Eco-engine · Demo del módulo"), { once: true });
  }

  // ===================================================================
  // Vista: inventario
  // ===================================================================

  const filtrosInventario = { buscar: "", id_categoria: "", id_subcategoria: "", id_tipo: "", estado: "", desde: "", hasta: "", eliminados: false, pagina: 1 };

  function vistaInventario(usuario, parametros) {
    if (parametros.has("estado")) Object.assign(filtrosInventario, { estado: parametros.get("estado"), pagina: 1 });
    const f = filtrosInventario;
    if (!usuario.esAdministrador) f.eliminados = false;

    vista().innerHTML = `
      <div class="encabezado-pagina">
        <div>
          <p class="encabezado-fecha">Inventario de RAEE</p>
          <h1 class="encabezado-titulo">Inventario de materiales</h1>
          <p class="encabezado-texto">Consulta del stock, su clasificación y su procedencia. Los materiales ingresan con una recepción.</p>
        </div>
        <a class="btn btn-eco" href="#/recepciones/nueva">${ICONO.mas}Nueva recepción</a>
      </div>

      <section class="tarjeta-app">
        <form class="filtros" id="filtros" role="search" novalidate>
          <div class="filtro-ancho">
            <label class="form-label" for="iBuscar">Buscar</label>
            <input class="form-control" id="iBuscar" name="buscar" type="search" placeholder="Tipo, categoría, subcategoría u origen" value="${escapar(f.buscar)}">
          </div>
          <div><label class="form-label" for="iCategoria">Categoría</label><select class="form-select" id="iCategoria" name="id_categoria"></select></div>
          <div><label class="form-label" for="iSubcategoria">Subcategoría</label><select class="form-select" id="iSubcategoria" name="id_subcategoria"></select></div>
          <div><label class="form-label" for="iTipo">Tipo de material</label><select class="form-select" id="iTipo" name="id_tipo"></select></div>
          <div><label class="form-label" for="iEstado">Estado</label>
            <select class="form-select" id="iEstado" name="estado"><option value="">Todos</option>${Object.entries(ESTADOS).map(([v, t]) => `<option value="${v}" ${f.estado === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div><label class="form-label" for="iDesde">Ingreso desde</label><input class="form-control" id="iDesde" name="desde" type="date" value="${f.desde}"></div>
          <div><label class="form-label" for="iHasta">Ingreso hasta</label><input class="form-control" id="iHasta" name="hasta" type="date" value="${f.hasta}"></div>
          <div class="filtros-botones al-final">
            <button class="btn btn-eco" type="submit">Filtrar</button>
            <button class="btn btn-eco-secundario" type="button" data-limpiar>Limpiar</button>
          </div>
          ${usuario.esAdministrador ? `<div class="form-check filtro-check">
            <input class="form-check-input" type="checkbox" id="iEliminados" name="eliminados" ${f.eliminados ? "checked" : ""}>
            <label class="form-check-label" for="iEliminados">Mostrar también los materiales eliminados</label></div>` : ""}
        </form>
        <div class="table-responsive">
          <table class="table tabla-eco">
            <thead><tr><th>#</th><th>Material y clasificación</th><th class="text-end">Stock</th><th>Estado</th><th>Ingreso</th><th>Origen</th><th></th></tr></thead>
            <tbody id="tabla"></tbody>
          </table>
        </div>
        <div id="pie"></div>
      </section>`;

    const formulario = $("#filtros");

    function pintarSelectores() {
      formulario.id_categoria.innerHTML = opciones([...bd.categorias].sort(porNombre), f.id_categoria, "Todas");
      const subcategorias = f.id_categoria ? bd.subcategorias.filter((s) => s.id_categoria === Number(f.id_categoria)).sort(porNombre) : [];
      formulario.id_subcategoria.innerHTML = opciones(subcategorias, f.id_subcategoria, "Todas");
      formulario.id_subcategoria.disabled = !f.id_categoria;
      const tipos = f.id_subcategoria ? bd.tipos.filter((t) => t.id_subcategoria === Number(f.id_subcategoria)).sort(porNombre) : [];
      formulario.id_tipo.innerHTML = opciones(tipos, f.id_tipo, "Todos");
      formulario.id_tipo.disabled = !f.id_subcategoria;
    }

    function pintar() {
      const texto = normalizar(f.buscar);
      const lista = bd.materiales
        .filter((m) => m.activo || f.eliminados)
        .map(detalleMaterial)
        .filter((m) => !f.id_categoria || m.categoria.id === Number(f.id_categoria))
        .filter((m) => !f.id_subcategoria || m.subcategoria.id === Number(f.id_subcategoria))
        .filter((m) => !f.id_tipo || m.tipo.id === Number(f.id_tipo))
        .filter((m) => !f.estado || m.estado === f.estado)
        .filter((m) => !f.desde || m.fecha_ingreso >= f.desde)
        .filter((m) => !f.hasta || m.fecha_ingreso <= f.hasta)
        .filter((m) => !texto || normalizar(`${m.tipo.nombre} ${m.categoria.nombre} ${m.subcategoria.nombre} ${m.origen}`).includes(texto))
        .sort((a, b) => b.id - a.id);
      const { visibles, pie, actual } = paginar(lista, f.pagina);
      f.pagina = actual;
      $("#tabla").innerHTML = visibles.length
        ? visibles.map((m) => `<tr class="${m.activo ? "" : "fila-inactiva"}">
            <td class="numero-registro">${m.id}</td>
            <td><button type="button" class="btn-enlace text-decoration-none text-reset" data-accion="ver" data-id="${m.id}"><span class="celda-principal">${escapar(m.tipo.nombre)}</span></button>${insigniaPeligroso(m.tipo.peligroso)}${m.activo ? "" : ' <span class="insignia insignia-inactivo">Eliminado</span>'}
              <span class="celda-secundaria">${escapar(m.categoria.nombre)} › ${escapar(m.subcategoria.nombre)}</span></td>
            <td class="text-end cantidad">${cantidad(m.cantidad, m.unidad.abreviatura)}</td>
            <td>${insigniaEstado(m.estado)}</td>
            <td class="text-nowrap">${fechaCorta(m.fecha_ingreso)}</td>
            <td class="celda-origen">${escapar(m.origen || "—")}</td>
            <td class="acciones-fila">
              ${botonAccion("ver", m.id, ICONO.ver, "Ver detalle")}
              ${m.activo
                ? botonAccion("editar", m.id, ICONO.editar, "Editar") + botonAccion("eliminar", m.id, ICONO.eliminar, "Eliminar", true)
                : usuario.esAdministrador ? botonAccion("reactivar", m.id, ICONO.reactivar, "Reactivar") : ""}
            </td></tr>`).join("")
        : estadoVacio(7, "No hay materiales que coincidan con los filtros.");
      $("#pie").innerHTML = pie;
    }

    formulario.addEventListener("change", (evento) => {
      const nombre = evento.target.name;
      if (nombre === "id_categoria") Object.assign(f, { id_categoria: evento.target.value, id_subcategoria: "", id_tipo: "" });
      if (nombre === "id_subcategoria") Object.assign(f, { id_subcategoria: evento.target.value, id_tipo: "" });
      if (nombre === "id_categoria" || nombre === "id_subcategoria") pintarSelectores();
      if (nombre === "eliminados") { f.eliminados = evento.target.checked; f.pagina = 1; pintar(); }
    });
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      if (formulario.desde.value && formulario.hasta.value && formulario.desde.value > formulario.hasta.value) {
        notificar("La fecha «Desde» no puede ser posterior a «Hasta».", "error");
        return;
      }
      Object.assign(f, {
        buscar: formulario.buscar.value.trim(), id_tipo: formulario.id_tipo.value, estado: formulario.estado.value,
        desde: formulario.desde.value, hasta: formulario.hasta.value, pagina: 1,
      });
      pintar();
    });
    $("[data-limpiar]", formulario).addEventListener("click", () => {
      Object.assign(f, { buscar: "", id_categoria: "", id_subcategoria: "", id_tipo: "", estado: "", desde: "", hasta: "", eliminados: false, pagina: 1 });
      if (location.hash.includes("?")) history.replaceState(null, "", "#/inventario");
      render();
    });

    vista().addEventListener("click", async (evento) => {
      const paginaBoton = evento.target.closest("[data-pagina]");
      if (paginaBoton) { f.pagina = Number(paginaBoton.dataset.pagina); pintar(); return; }
      const boton = evento.target.closest("[data-accion]");
      if (!boton) return;
      const registro = buscarPorId("materiales", boton.dataset.id);
      const accion = boton.dataset.accion;
      if (accion === "ver") abrirDetalle(registro);
      if (accion === "editar") abrirEdicion(registro, pintar);
      if (accion === "eliminar") {
        const m = detalleMaterial(registro);
        const ok = await confirmar({
          titulo: "Eliminar material",
          mensaje: `¿Eliminar <strong>#${m.id} · ${escapar(m.tipo.nombre)}</strong> del inventario? La eliminación es lógica: el registro y su historial se conservan para la trazabilidad${usuario.esAdministrador ? " y puede reactivarlo después" : ", y solo un administrador puede reactivarlo"}.`,
          textoAceptar: "Eliminar", peligro: true,
        });
        if (!ok) return;
        registro.activo = 0;
        guardar();
        notificar("Material eliminado del inventario.");
        pintar();
      }
      if (accion === "reactivar") {
        if (!clasificacionDe(registro.id_tipo).activa) {
          notificar("Primero reactive la clasificación de este material en Catálogos.", "error");
          return;
        }
        registro.activo = 1;
        guardar();
        notificar("Material reactivado.");
        pintar();
      }
    });

    pintarSelectores();
    pintar();
    if (parametros.has("id")) {
      const registro = buscarPorId("materiales", parametros.get("id"));
      if (registro) abrirDetalle(registro);
      history.replaceState(null, "", "#/inventario");
    }
  }

  function abrirDetalle(registro) {
    const m = detalleMaterial(registro);
    const entradas = bd.movimientos.filter((mv) => mv.id_registro === m.id && mv.id_recepcion);
    const historial = bd.movimientos.filter((mv) => mv.id_registro === m.id).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
    const contenido = abrirModal({
      titulo: `Material #${m.id} · ${escapar(m.tipo.nombre)}`,
      tamano: "modal-xl",
      cuerpo: `
        <dl class="detalle-datos">
          <div><dt>Tipo de material</dt><dd>${escapar(m.tipo.nombre)}${insigniaPeligroso(m.tipo.peligroso)}</dd></div>
          <div><dt>Clasificación</dt><dd>${escapar(m.categoria.nombre)} › ${escapar(m.subcategoria.nombre)}</dd></div>
          <div><dt>Stock actual</dt><dd class="cantidad">${cantidad(m.cantidad, m.unidad.abreviatura)}</dd></div>
          <div><dt>Estado</dt><dd>${insigniaEstado(m.estado)}${m.activo ? "" : ' <span class="insignia insignia-inactivo">Eliminado</span>'}</dd></div>
          <div><dt>Fecha de ingreso</dt><dd>${fechaCorta(m.fecha_ingreso)}</dd></div>
          <div><dt>Origen</dt><dd>${escapar(m.origen || "—")}</dd></div>
          <div><dt>Unidad de medida</dt><dd>${escapar(m.unidad.nombre)} (${m.unidad.abreviatura})</dd></div>
          <div><dt>Registrado por</dt><dd>${escapar(m.usuario.nombre)}</dd></div>
        </dl>
        <h3 class="detalle-subtitulo">Recepciones de origen <span class="insignia insignia-neutra">${entradas.length}</span></h3>
        <div class="tabla-detalle table-responsive"><table class="table tabla-eco">
          <thead><tr><th>Código</th><th>Fecha</th><th>Procedencia</th><th>Entregado por</th><th class="text-end">Cantidad</th></tr></thead>
          <tbody>${entradas.map((mv) => {
            const r = buscarPorId("recepciones", mv.id_recepcion);
            return `<tr><td><a class="codigo" href="#/comprobante/${r.id}">${r.codigo}</a></td><td>${fechaHora(r.fecha)}</td>
              <td>${escapar(buscarPorId("procedencias", r.id_procedencia).nombre)}</td><td>${escapar(r.entregante_nombre)}</td>
              <td class="text-end cantidad cantidad-entrada">+${cantidad(mv.cantidad, m.unidad.abreviatura)}</td></tr>`;
          }).join("") || estadoVacio(5, "Sin recepciones.")}</tbody></table></div>
        <h3 class="detalle-subtitulo">Historial de movimientos <span class="insignia insignia-neutra">${historial.length}</span></h3>
        <div class="tabla-detalle table-responsive"><table class="table tabla-eco">${cabeceraMovimientos}
          <tbody>${historial.map(filaMovimiento).join("")}</tbody></table></div>`,
      pie: `${m.activo && m.cantidad > 0 ? `<a class="btn btn-eco" href="#/movimientos?id_registro=${m.id}">Registrar salida</a>` : ""}
            <button type="button" class="btn btn-eco-secundario" data-bs-dismiss="modal">Cerrar</button>`,
    });
    // Los enlaces dentro de la ventana la cierran antes de cambiar de página
    $$("a[href^='#/']", contenido).forEach((a) => a.addEventListener("click", cerrarModal));
  }

  function abrirEdicion(registro, alGuardar) {
    const m = detalleMaterial(registro);
    const contenido = abrirModal({
      titulo: `Editar material #${m.id}`,
      formulario: true,
      cuerpo: `
        <dl class="datos-fijos">
          <div><dt>Tipo de material</dt><dd>${escapar(m.tipo.nombre)}</dd></div>
          <div><dt>Stock</dt><dd>${cantidad(m.cantidad, m.unidad.abreviatura)}</dd></div>
        </dl>
        <p class="nota">La clasificación y el stock no se editan: el stock cambia solo con recepciones y salidas, para no romper la trazabilidad.</p>
        <div class="mb-3"><label class="form-label" for="eEstado">Estado *</label>
          <select class="form-select" id="eEstado" name="estado">${Object.entries(ESTADOS).map(([v, t]) => `<option value="${v}" ${m.estado === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        <div><label class="form-label" for="eOrigen">Origen <span class="opcional">(opcional)</span></label>
          <input class="form-control" id="eOrigen" name="origen" maxlength="150" value="${escapar(m.origen)}"></div>`,
      pie: `<button type="button" class="btn btn-eco-secundario" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-eco">Guardar</button>`,
    });
    contenido.addEventListener("submit", (evento) => {
      evento.preventDefault();
      registro.estado = contenido.estado.value;
      registro.origen = contenido.origen.value.trim();
      guardar();
      cerrarModal();
      notificar("Material actualizado.");
      alGuardar();
    });
  }

  // ===================================================================
  // Vista: movimientos
  // ===================================================================

  const filtrosMovimientos = { buscar: "", tipo: "", desde: "", hasta: "", pagina: 1 };

  function vistaMovimientos(usuario, parametros) {
    const f = filtrosMovimientos;
    vista().innerHTML = `
      <div class="encabezado-pagina">
        <div>
          <p class="encabezado-fecha">Control de stock</p>
          <h1 class="encabezado-titulo">Movimientos</h1>
          <p class="encabezado-texto">Salidas de material y el historial completo de entradas y salidas.</p>
        </div>
      </div>
      <div class="movimientos-grid">
        <aside class="movimientos-formulario">
          <form class="resumen-tarjeta" id="formSalida" novalidate>
            <h2 class="resumen-titulo">Registrar salida</h2>
            <div class="mb-3">
              <label class="form-label" for="sMaterial">Material *</label>
              <select class="form-select" id="sMaterial" name="id_registro"></select>
              <div class="invalid-feedback"></div>
            </div>
            <div class="indicador-stock" id="indicadorStock" hidden>
              <span>Stock actual <strong id="stockActual"></strong></span>
              <span>Quedará en <strong id="stockFinal"></strong></span>
            </div>
            <div class="mb-3">
              <label class="form-label" for="sCantidad">Cantidad *</label>
              <div class="input-group has-validation">
                <input class="form-control" id="sCantidad" name="cantidad" inputmode="decimal" maxlength="12" placeholder="0,00">
                <span class="input-group-text" id="sUnidad">—</span>
                <div class="invalid-feedback"></div>
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label" for="sDestino">Destino *</label>
              <input class="form-control" id="sDestino" name="destino" maxlength="150" list="destinos" placeholder="¿A dónde se envía el material?" autocomplete="off">
              <datalist id="destinos"><option value="Gestor ambiental autorizado"><option value="Planta de reciclaje"><option value="Venta de material recuperado"><option value="Reutilización interna"></datalist>
              <div class="invalid-feedback"></div>
            </div>
            <div class="mb-3">
              <label class="form-label" for="sObservacion">Observación <span class="opcional">(opcional)</span></label>
              <textarea class="form-control" id="sObservacion" name="observacion" rows="2" maxlength="255" placeholder="Ej. Guía de despacho n.º 0012"></textarea>
            </div>
            <button type="submit" class="btn btn-eco w-100">Registrar salida</button>
            <p class="resumen-nota">Las entradas se registran con una <a href="#/recepciones/nueva">recepción</a>, junto con su documento de respaldo.</p>
          </form>
        </aside>

        <section class="tarjeta-app">
          <div class="tarjeta-encabezado"><h2 class="tarjeta-titulo">Historial</h2></div>
          <form class="filtros filtros-3" id="filtros" role="search" novalidate>
            <div class="filtro-ancho"><label class="form-label" for="mBuscar">Buscar</label>
              <input class="form-control" id="mBuscar" name="buscar" type="search" placeholder="Material, destino, observación o código REC" value="${escapar(f.buscar)}"></div>
            <div><label class="form-label" for="mTipo">Tipo</label>
              <select class="form-select" id="mTipo" name="tipo"><option value="">Todos</option><option value="ENTRADA" ${f.tipo === "ENTRADA" ? "selected" : ""}>Entradas</option><option value="SALIDA" ${f.tipo === "SALIDA" ? "selected" : ""}>Salidas</option></select></div>
            <div><label class="form-label" for="mDesde">Desde</label><input class="form-control" id="mDesde" name="desde" type="date" value="${f.desde}"></div>
            <div><label class="form-label" for="mHasta">Hasta</label><input class="form-control" id="mHasta" name="hasta" type="date" value="${f.hasta}"></div>
            <div class="filtros-botones"><button class="btn btn-eco" type="submit">Filtrar</button><button class="btn btn-eco-secundario" type="button" data-limpiar>Limpiar</button></div>
          </form>
          <div class="table-responsive"><table class="table tabla-eco">${cabeceraMovimientos}<tbody id="tabla"></tbody></table></div>
          <div id="pie"></div>
        </section>
      </div>`;

    const formSalida = $("#formSalida");
    const selector = formSalida.id_registro;

    function cargarMateriales(seleccionar = "") {
      const conStock = activos("materiales").filter((m) => m.cantidad > 0).map(detalleMaterial)
        .sort((a, b) => a.tipo.nombre.localeCompare(b.tipo.nombre, "es") || a.id - b.id);
      selector.innerHTML = conStock.length
        ? opciones(conStock, seleccionar, "Seleccione…", (m) => `#${m.id} · ${m.tipo.nombre} — ${m.subcategoria.nombre} (${cantidad(m.cantidad, m.unidad.abreviatura)})`)
        : '<option value="">No hay materiales con stock</option>';
      selector.disabled = !conStock.length;
      actualizarStock();
    }

    function actualizarStock() {
      const registro = selector.value ? detalleMaterial(buscarPorId("materiales", selector.value)) : null;
      $("#sUnidad").textContent = registro?.unidad.abreviatura ?? "—";
      const indicador = $("#indicadorStock");
      if (!registro) { indicador.hidden = true; return; }
      const final = registro.cantidad - (leerCantidad(formSalida.cantidad.value) ?? 0);
      $("#stockActual").textContent = cantidad(registro.cantidad, registro.unidad.abreviatura);
      $("#stockFinal").textContent = final < 0 ? "Stock insuficiente" : cantidad(final, registro.unidad.abreviatura);
      indicador.classList.toggle("insuficiente", final < 0);
      indicador.hidden = false;
    }

    const contenedorDe = (campo) => campo.closest(".input-group") ?? campo.parentElement;
    function marcar(campo, mensaje) {
      campo.classList.add("is-invalid");
      $(".invalid-feedback", contenedorDe(campo)).textContent = mensaje;
    }
    const limpiar = (campo) => campo.classList.remove("is-invalid");

    formSalida.addEventListener("input", (evento) => { limpiar(evento.target); actualizarStock(); });
    formSalida.addEventListener("change", (evento) => { limpiar(evento.target); actualizarStock(); });
    formSalida.addEventListener("submit", (evento) => {
      evento.preventDefault();
      [selector, formSalida.cantidad, formSalida.destino].forEach(limpiar);
      const valor = leerCantidad(formSalida.cantidad.value);
      let valido = true;
      if (!selector.value) { marcar(selector, "Seleccione el material."); valido = false; }
      if (!formSalida.cantidad.value.trim()) { marcar(formSalida.cantidad, "El campo es obligatorio."); valido = false; }
      else if (valor === null) { marcar(formSalida.cantidad, "Debe ser un número con hasta dos decimales."); valido = false; }
      else if (valor <= 0) { marcar(formSalida.cantidad, "Debe ser mayor que cero."); valido = false; }
      if (!formSalida.destino.value.trim()) { marcar(formSalida.destino, "Indique a dónde se envía el material."); valido = false; }
      if (!valido) { $(".is-invalid", formSalida)?.focus(); return; }

      try {
        const { registro } = registrarSalida({
          id_registro: Number(selector.value), cantidad: valor,
          destino: formSalida.destino.value, observacion: formSalida.observacion.value,
        }, usuario);
        const m = detalleMaterial(registro);
        notificar(`Salida registrada. ${m.tipo.nombre}: quedan ${cantidad(m.cantidad, m.unidad.abreviatura)}.`);
        formSalida.reset();
        cargarMateriales(registro.cantidad > 0 ? registro.id : "");
        f.pagina = 1;
        pintarHistorial();
      } catch (error) {
        if (error.errores?.cantidad) marcar(formSalida.cantidad, error.errores.cantidad);
        else notificar(error.message, "error");
      }
    });

    const formFiltros = $("#filtros");
    function pintarHistorial() {
      const texto = normalizar(f.buscar);
      const lista = movimientosOrdenados()
        .filter((m) => !f.tipo || m.tipo === f.tipo)
        .filter((m) => !f.desde || fechaISO(new Date(m.fecha)) >= f.desde)
        .filter((m) => !f.hasta || fechaISO(new Date(m.fecha)) <= f.hasta)
        .filter((m) => {
          if (!texto) return true;
          const material = detalleMaterial(buscarPorId("materiales", m.id_registro));
          const codigo = m.id_recepcion ? buscarPorId("recepciones", m.id_recepcion).codigo : "";
          return normalizar(`${material.tipo.nombre} ${m.destino ?? ""} ${m.observacion} ${codigo}`).includes(texto);
        });
      const { visibles, pie, actual } = paginar(lista, f.pagina);
      f.pagina = actual;
      $("#tabla").innerHTML = visibles.length ? visibles.map(filaMovimiento).join("") : estadoVacio(6, "No hay movimientos que coincidan con los filtros.");
      $("#pie").innerHTML = pie;
    }
    formFiltros.addEventListener("submit", (evento) => {
      evento.preventDefault();
      if (formFiltros.desde.value && formFiltros.hasta.value && formFiltros.desde.value > formFiltros.hasta.value) {
        notificar("La fecha «Desde» no puede ser posterior a «Hasta».", "error");
        return;
      }
      Object.assign(f, { buscar: formFiltros.buscar.value.trim(), tipo: formFiltros.tipo.value, desde: formFiltros.desde.value, hasta: formFiltros.hasta.value, pagina: 1 });
      pintarHistorial();
    });
    $("[data-limpiar]", formFiltros).addEventListener("click", () => {
      Object.assign(f, { buscar: "", tipo: "", desde: "", hasta: "", pagina: 1 });
      $$("input", formFiltros).forEach((i) => (i.value = ""));
      formFiltros.tipo.value = "";
      pintarHistorial();
    });
    $("#pie").addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-pagina]");
      if (boton) { f.pagina = Number(boton.dataset.pagina); pintarHistorial(); }
    });

    cargarMateriales(parametros.get("id_registro") ?? "");
    pintarHistorial();
    if (parametros.has("id_registro")) formSalida.cantidad.focus();
  }

  // ===================================================================
  // Vista: catálogos (solo Administrador)
  // ===================================================================

  const CATALOGOS = {
    categorias: { tabla: "categorias", titulo: "Categorías", singular: "categoría", articulo: "una", nuevo: "Nueva categoría", grupo: "Clasificación",
      descripcion: "Primer nivel de clasificación de los RAEE." },
    subcategorias: { tabla: "subcategorias", titulo: "Subcategorías", singular: "subcategoría", articulo: "una", nuevo: "Nueva subcategoría", grupo: "Clasificación",
      descripcion: "Segundo nivel: agrupa los tipos de material dentro de una categoría.", padre: "categorias", campoPadre: "id_categoria", etiquetaPadre: "Categoría" },
    tipos: { tabla: "tipos", titulo: "Tipos de material", singular: "tipo de material", articulo: "un", nuevo: "Nuevo tipo de material", grupo: "Clasificación",
      descripcion: "Tercer nivel. Un tipo peligroso hace que se exijan los documentos de las reglas «Solo con material peligroso».", padre: "subcategorias", campoPadre: "id_subcategoria", etiquetaPadre: "Subcategoría" },
    unidades: { tabla: "unidades", titulo: "Unidades de medida", singular: "unidad", articulo: "una", nuevo: "Nueva unidad", grupo: "Clasificación",
      descripcion: "Unidades con las que se registran las cantidades." },
    procedencias: { tabla: "procedencias", titulo: "Procedencias", singular: "procedencia", articulo: "una", nuevo: "Nueva procedencia", grupo: "Trazabilidad",
      descripcion: "De dónde proviene el material. Define qué documentos se exigen." },
    documentos: { tabla: "documentos", titulo: "Tipos de documento", singular: "tipo de documento", articulo: "un", nuevo: "Nuevo tipo de documento", grupo: "Trazabilidad",
      descripcion: "Documentos PDF que respaldan una recepción." },
    reglas: { tabla: "reglas", titulo: "Reglas de documentos", singular: "regla", articulo: "una", nuevo: "Nueva regla", grupo: "Trazabilidad",
      descripcion: "Qué documento se exige según la procedencia. Las reglas no se editan: se desactivan y se crea otra." },
  };
  const filtrosCatalogo = { buscar: "", estado: "activos", padre: "" };

  function nombrePadre(clave, registro) {
    if (clave === "subcategorias") return buscarPorId("categorias", registro.id_categoria);
    if (clave === "tipos") return buscarPorId("subcategorias", registro.id_subcategoria);
    return null;
  }
  function etiquetaClasificacion(clave, registro) {
    if (clave === "subcategorias") return escapar(buscarPorId("categorias", registro.id_categoria).nombre);
    if (clave === "tipos") {
      const s = buscarPorId("subcategorias", registro.id_subcategoria);
      return `${escapar(buscarPorId("categorias", s.id_categoria).nombre)} › ${escapar(s.nombre)}`;
    }
    return "";
  }

  function vistaCatalogos(usuario, pestana) {
    const clave = CATALOGOS[pestana] ? pestana : "categorias";
    const config = CATALOGOS[clave];
    if (filtrosCatalogo.clave !== clave) Object.assign(filtrosCatalogo, { clave, buscar: "", estado: "activos", padre: "" });
    const f = filtrosCatalogo;

    const pestanas = (grupo) => Object.entries(CATALOGOS).filter(([, c]) => c.grupo === grupo)
      .map(([k, c]) => `<a class="pestana ${k === clave ? "activa" : ""}" href="#/catalogos/${k}" ${k === clave ? 'aria-current="page"' : ""}>${c.titulo}</a>`).join("");

    const selectorPadre = clave === "reglas"
      ? `<div><label class="form-label" for="cPadre">Procedencia</label><select class="form-select" id="cPadre" name="padre">${opciones([...bd.procedencias].sort(porNombre), f.padre, "Todas")}</select></div>`
      : config.padre
        ? `<div><label class="form-label" for="cPadre">${config.etiquetaPadre}</label><select class="form-select" id="cPadre" name="padre">${opciones([...bd[config.padre]].sort(porNombre), f.padre, "Todas")}</select></div>`
        : "";

    vista().innerHTML = `
      <div class="encabezado-pagina">
        <div>
          <p class="encabezado-fecha">Administración</p>
          <h1 class="encabezado-titulo">Catálogos</h1>
          <p class="encabezado-texto">Clasificación de los RAEE, unidades, procedencias y documentos exigidos en cada recepción.</p>
        </div>
      </div>
      <nav class="pestanas" aria-label="Catálogos">
        <div class="pestanas-grupo"><span class="pestanas-etiqueta">Clasificación</span><div class="pestanas-lista">${pestanas("Clasificación")}</div></div>
        <div class="pestanas-grupo"><span class="pestanas-etiqueta">Trazabilidad</span><div class="pestanas-lista">${pestanas("Trazabilidad")}</div></div>
      </nav>
      <section class="tarjeta-app">
        <div class="tarjeta-encabezado">
          <div><h2 class="tarjeta-titulo">${config.titulo}</h2><p class="tarjeta-subtitulo">${config.descripcion}</p></div>
          <button type="button" class="btn btn-eco" data-nuevo>${ICONO.mas}${config.nuevo}</button>
        </div>
        <form class="filtros filtros-auto" id="filtros" role="search" novalidate>
          ${clave === "reglas" ? "" : `<div class="filtro-ancho"><label class="form-label" for="cBuscar">Buscar</label><input class="form-control" id="cBuscar" name="buscar" type="search" placeholder="Nombre o descripción" value="${escapar(f.buscar)}"></div>`}
          ${selectorPadre}
          <div><label class="form-label" for="cEstado">Estado</label>
            <select class="form-select" id="cEstado" name="estado">
              <option value="activos" ${f.estado === "activos" ? "selected" : ""}>Activos</option>
              <option value="inactivos" ${f.estado === "inactivos" ? "selected" : ""}>Inactivos</option>
              <option value="todos" ${f.estado === "todos" ? "selected" : ""}>Todos</option>
            </select></div>
        </form>
        <div class="table-responsive"><table class="table tabla-eco"><thead id="cabecera"></thead><tbody id="tabla"></tbody></table></div>
        <div class="paginacion" id="pie"></div>
      </section>`;

    function pintar() {
      const texto = normalizar(f.buscar);
      let lista = bd[config.tabla]
        .filter((r) => f.estado === "todos" || (f.estado === "activos" ? r.activo : !r.activo));
      if (clave === "reglas") {
        lista = lista.filter((r) => !f.padre || r.id_procedencia === Number(f.padre))
          .sort((a, b) => buscarPorId("procedencias", a.id_procedencia).nombre.localeCompare(buscarPorId("procedencias", b.id_procedencia).nombre, "es") || a.solo_peligrosos - b.solo_peligrosos);
        $("#cabecera").innerHTML = "<tr><th>Procedencia</th><th>Documento exigido</th><th>Cuándo se exige</th><th>Estado</th><th></th></tr>";
        $("#tabla").innerHTML = lista.length ? lista.map((r) => {
          const p = buscarPorId("procedencias", r.id_procedencia);
          const d = buscarPorId("documentos", r.id_tipo_documento);
          return `<tr class="${r.activo ? "" : "fila-inactiva"}">
            <td class="celda-principal">${escapar(p.nombre)}${p.activo ? "" : '<span class="celda-secundaria">Procedencia inactiva</span>'}</td>
            <td>${escapar(d.nombre)}${d.activo ? "" : '<span class="celda-secundaria">Documento inactivo</span>'}</td>
            <td>${r.solo_peligrosos ? '<span class="condicion condicion-peligro">Solo con material peligroso</span>' : '<span class="condicion">Siempre</span>'}</td>
            <td>${insigniaActivo(r.activo)}</td>
            <td class="acciones-fila">${r.activo ? botonAccion("desactivar", r.id, ICONO.desactivar, "Desactivar", true) : botonAccion("reactivar", r.id, ICONO.reactivar, "Reactivar")}</td></tr>`;
        }).join("") : estadoVacio(5, "No hay reglas que coincidan con los filtros.");
      } else {
        lista = lista
          .filter((r) => !f.padre || r[config.campoPadre] === Number(f.padre))
          .filter((r) => !texto || normalizar(`${r.nombre} ${r.descripcion} ${r.abreviatura ?? ""}`).includes(texto))
          .sort(porNombre);
        const extra = { categorias: "Subcategorías activas", subcategorias: "Tipos activos", tipos: "Peligroso", unidades: "Abreviatura", procedencias: "Reglas activas", documentos: "Reglas activas" }[clave];
        $("#cabecera").innerHTML = `<tr><th>Nombre</th>${config.padre ? "<th>Clasificación</th>" : ""}<th>${extra}</th><th>Estado</th><th></th></tr>`;
        $("#tabla").innerHTML = lista.length ? lista.map((r) => {
          const padre = nombrePadre(clave, r);
          const valorExtra = {
            categorias: () => activos("subcategorias").filter((s) => s.id_categoria === r.id).length,
            subcategorias: () => activos("tipos").filter((t) => t.id_subcategoria === r.id).length,
            tipos: () => (r.peligroso ? '<span class="insignia insignia-peligroso ms-0">Peligroso</span>' : "No"),
            unidades: () => `<span class="abreviatura">${escapar(r.abreviatura)}</span>`,
            procedencias: () => activos("reglas").filter((g) => g.id_procedencia === r.id).length,
            documentos: () => activos("reglas").filter((g) => g.id_tipo_documento === r.id).length,
          }[clave]();
          return `<tr class="${r.activo ? "" : "fila-inactiva"}">
            <td><span class="celda-principal">${escapar(r.nombre)}</span>${r.descripcion ? `<span class="celda-secundaria">${escapar(r.descripcion)}</span>` : ""}</td>
            ${config.padre ? `<td>${etiquetaClasificacion(clave, r)}${padre && !padre.activo ? '<span class="celda-secundaria">Depende de un registro inactivo</span>' : ""}</td>` : ""}
            <td>${valorExtra}</td>
            <td>${insigniaActivo(r.activo)}</td>
            <td class="acciones-fila">${botonAccion("editar", r.id, ICONO.editar, "Editar")}${r.activo ? botonAccion("desactivar", r.id, ICONO.desactivar, "Desactivar", true) : botonAccion("reactivar", r.id, ICONO.reactivar, "Reactivar")}</td></tr>`;
        }).join("") : estadoVacio(5, "No hay registros que coincidan con los filtros.");
      }
      $("#pie").textContent = `${lista.length} registro(s)`;
    }

    const formulario = $("#filtros");
    let espera;
    formulario.addEventListener("input", (evento) => {
      if (evento.target.name !== "buscar") return;
      clearTimeout(espera);
      espera = setTimeout(() => { f.buscar = evento.target.value.trim(); pintar(); }, 250);
    });
    formulario.addEventListener("change", (evento) => {
      if (evento.target.name === "estado") f.estado = evento.target.value;
      if (evento.target.name === "padre") f.padre = evento.target.value;
      pintar();
    });
    formulario.addEventListener("submit", (evento) => evento.preventDefault());

    $("[data-nuevo]").addEventListener("click", () => (clave === "reglas" ? formularioRegla(pintar) : formularioCatalogo(clave, null, pintar)));
    $("#tabla").addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-accion]");
      if (!boton) return;
      const registro = buscarPorId(config.tabla, boton.dataset.id);
      if (boton.dataset.accion === "editar") formularioCatalogo(clave, registro, pintar);
      else cambiarEstado(clave, registro, boton.dataset.accion === "reactivar", pintar);
    });
    pintar();
  }

  function formularioCatalogo(clave, registro, alGuardar) {
    const config = CATALOGOS[clave];
    const editando = !!registro;
    let campoPadre = "";
    if (config.padre) {
      if (editando) {
        campoPadre = `<div class="mb-3"><span class="form-label d-block">${config.etiquetaPadre}</span>
          <p class="dato-fijo">${clave === "tipos" ? etiquetaClasificacion("tipos", registro) : escapar(nombrePadre(clave, registro).nombre)}</p>
          <div class="form-text">No se puede cambiar, para no reclasificar los materiales ya registrados.</div></div>`;
      } else if (clave === "tipos") {
        const grupos = activos("categorias").sort(porNombre).map((c) => {
          const subs = activos("subcategorias").filter((s) => s.id_categoria === c.id).sort(porNombre);
          return subs.length ? `<optgroup label="${escapar(c.nombre)}">${subs.map((s) => `<option value="${s.id}">${escapar(s.nombre)}</option>`).join("")}</optgroup>` : "";
        }).join("");
        campoPadre = `<div class="mb-3"><label class="form-label" for="kPadre">Subcategoría *</label><select class="form-select" id="kPadre" name="padre"><option value="">Seleccione…</option>${grupos}</select><div class="invalid-feedback"></div></div>`;
      } else {
        campoPadre = `<div class="mb-3"><label class="form-label" for="kPadre">${config.etiquetaPadre} *</label><select class="form-select" id="kPadre" name="padre">${opciones(activos(config.padre).sort(porNombre), "")}</select><div class="invalid-feedback"></div></div>`;
      }
    }
    const contenido = abrirModal({
      titulo: editando ? `Editar ${config.singular}` : config.nuevo,
      formulario: true,
      cuerpo: `${campoPadre}
        <div class="mb-3"><label class="form-label" for="kNombre">Nombre *</label>
          <input class="form-control" id="kNombre" name="nombre" maxlength="100" value="${escapar(registro?.nombre ?? "")}"><div class="invalid-feedback"></div></div>
        ${clave === "unidades" ? `<div class="mb-3"><label class="form-label" for="kAbreviatura">Abreviatura *</label>
          <input class="form-control" id="kAbreviatura" name="abreviatura" maxlength="10" value="${escapar(registro?.abreviatura ?? "")}"><div class="invalid-feedback"></div></div>` : ""}
        <div class="mb-3"><label class="form-label" for="kDescripcion">Descripción <span class="opcional">(opcional)</span></label>
          <textarea class="form-control" id="kDescripcion" name="descripcion" rows="2" maxlength="255">${escapar(registro?.descripcion ?? "")}</textarea></div>
        ${clave === "tipos" ? `<div class="form-check form-switch interruptor">
          <input class="form-check-input" type="checkbox" role="switch" id="kPeligroso" name="peligroso" ${registro?.peligroso ? "checked" : ""}>
          <label class="form-check-label" for="kPeligroso"><strong>Material peligroso</strong>
          <span class="opcion-ayuda">Las recepciones que lo incluyan exigirán los documentos de las reglas «Solo con material peligroso».</span></label></div>` : ""}`,
      pie: `<button type="button" class="btn btn-eco-secundario" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-eco">Guardar</button>`,
    });

    const marcar = (campo, mensaje) => {
      campo.classList.add("is-invalid");
      campo.parentElement.querySelector(".invalid-feedback").textContent = mensaje;
    };
    contenido.addEventListener("input", (e) => e.target.classList.remove("is-invalid"));
    contenido.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const nombre = contenido.nombre.value.trim();
      let valido = true;
      if (!editando && config.padre && !contenido.padre.value) { marcar(contenido.padre, "Seleccione una opción."); valido = false; }
      if (!nombre) { marcar(contenido.nombre, "El campo es obligatorio."); valido = false; }
      if (clave === "unidades" && !contenido.abreviatura.value.trim()) { marcar(contenido.abreviatura, "El campo es obligatorio."); valido = false; }
      if (!valido) return;

      const duplicado = bd[config.tabla].some((r) => r.id !== registro?.id && normalizar(r.nombre) === normalizar(nombre));
      if (duplicado) {
        marcar(contenido.nombre, `Ya existe ${config.articulo} ${config.singular} con ese nombre.`);
        return;
      }
      const datos = { nombre, descripcion: contenido.descripcion.value.trim() };
      if (clave === "unidades") datos.abreviatura = contenido.abreviatura.value.trim();
      if (clave === "tipos") datos.peligroso = contenido.peligroso.checked ? 1 : 0;
      if (editando) {
        Object.assign(registro, datos);
      } else {
        if (config.padre) datos[config.campoPadre] = Number(contenido.padre.value);
        if (clave === "tipos" && datos.peligroso === undefined) datos.peligroso = 0;
        bd[config.tabla].push({ id: siguienteId(config.tabla), activo: 1, ...datos });
      }
      guardar();
      cerrarModal();
      notificar(editando ? "Cambios guardados." : "Registro creado correctamente.");
      alGuardar();
    });
    contenido.nombre.focus();
  }

  function formularioRegla(alGuardar) {
    const contenido = abrirModal({
      titulo: "Nueva regla",
      formulario: true,
      cuerpo: `
        <div class="mb-3"><label class="form-label" for="gProcedencia">Procedencia *</label>
          <select class="form-select" id="gProcedencia" name="id_procedencia">${opciones(activos("procedencias").sort(porNombre), "")}</select><div class="invalid-feedback"></div></div>
        <div class="mb-3"><label class="form-label" for="gDocumento">Documento exigido *</label>
          <select class="form-select" id="gDocumento" name="id_tipo_documento">${opciones(activos("documentos").sort(porNombre), "")}</select><div class="invalid-feedback"></div></div>
        <fieldset><legend class="form-label fs-6">Cuándo se exige *</legend>
          <label class="opcion-condicion"><input class="form-check-input" type="radio" name="solo_peligrosos" value="0" checked>
            <span><strong>Siempre</strong><span class="opcion-ayuda">En toda recepción de esta procedencia.</span></span></label>
          <label class="opcion-condicion"><input class="form-check-input" type="radio" name="solo_peligrosos" value="1">
            <span><strong>Solo con material peligroso</strong><span class="opcion-ayuda">Cuando la recepción incluye al menos un tipo de material peligroso.</span></span></label>
        </fieldset>
        <div class="alert alert-danger py-2 mb-0 mt-2" data-error hidden></div>`,
      pie: `<button type="button" class="btn btn-eco-secundario" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-eco">Guardar</button>`,
    });
    contenido.addEventListener("change", (e) => { e.target.classList.remove("is-invalid"); $("[data-error]", contenido).hidden = true; });
    contenido.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const idProcedencia = Number(contenido.id_procedencia.value);
      const idDocumento = Number(contenido.id_tipo_documento.value);
      const solo = Number(contenido.solo_peligrosos.value);
      let valido = true;
      for (const [campo, valor] of [[contenido.id_procedencia, idProcedencia], [contenido.id_tipo_documento, idDocumento]]) {
        if (!valor) { campo.classList.add("is-invalid"); campo.parentElement.querySelector(".invalid-feedback").textContent = "Seleccione una opción."; valido = false; }
      }
      if (!valido) return;
      const error = conflictoRegla(idProcedencia, idDocumento, solo);
      if (error) {
        $("[data-error]", contenido).textContent = error;
        $("[data-error]", contenido).hidden = false;
        return;
      }
      bd.reglas.push({ id: siguienteId("reglas"), id_procedencia: idProcedencia, id_tipo_documento: idDocumento, solo_peligrosos: solo, activo: 1 });
      guardar();
      cerrarModal();
      notificar("Regla creada. Se aplicará en las próximas recepciones.");
      alGuardar();
    });
  }

  /** Evita reglas duplicadas o redundantes, como la API real (409). */
  function conflictoRegla(idProcedencia, idDocumento, solo, ignorar = null) {
    const existente = bd.reglas.find((r) => r.activo && r.id !== ignorar && r.id_procedencia === idProcedencia && r.id_tipo_documento === idDocumento);
    if (!existente) return "";
    if (existente.solo_peligrosos === solo) return "Ya existe una regla activa igual.";
    return `Ya existe una regla activa para ese documento y procedencia («${existente.solo_peligrosos ? "Solo con material peligroso" : "Siempre"}»). Desactívela antes de crear otra.`;
  }

  async function cambiarEstado(clave, registro, activar, alTerminar) {
    const config = CATALOGOS[clave];
    if (activar) {
      // No se reactiva un registro cuyo padre está inactivo
      const dependencias = clave === "reglas"
        ? [buscarPorId("procedencias", registro.id_procedencia), buscarPorId("documentos", registro.id_tipo_documento)]
        : [nombrePadre(clave, registro)];
      const inactivo = dependencias.find((d) => d && !d.activo);
      if (inactivo) {
        notificar(`Primero reactive «${inactivo.nombre}», del que depende este registro.`, "error");
        return;
      }
      if (clave === "reglas") {
        const error = conflictoRegla(registro.id_procedencia, registro.id_tipo_documento, registro.solo_peligrosos, registro.id);
        if (error) { notificar(error, "error"); return; }
      }
      registro.activo = 1;
      guardar();
      notificar("Registro reactivado.");
      alTerminar();
      return;
    }

    if (clave === "documentos") {
      const usadas = activos("reglas").filter((r) => r.id_tipo_documento === registro.id).length;
      if (usadas) {
        notificar(`No se puede desactivar: lo exigen ${usadas} regla(s) activa(s). Desactive primero esas reglas.`, "error");
        return;
      }
    }
    const nombre = clave === "reglas"
      ? `la regla «${buscarPorId("procedencias", registro.id_procedencia).nombre} → ${buscarPorId("documentos", registro.id_tipo_documento).nombre}»`
      : `«${registro.nombre}»`;
    const ok = await confirmar({
      titulo: `Desactivar ${config.singular}`,
      mensaje: `¿Desactivar ${escapar(nombre)}? No se elimina: deja de ofrecerse en los formularios y puede reactivarse después. Los registros que ya lo usan se conservan.`,
      textoAceptar: "Desactivar", peligro: true,
    });
    if (!ok) return;
    registro.activo = 0;
    guardar();
    notificar("Registro desactivado.");
    alTerminar();
  }

  // ===================================================================
  // Arranque
  // ===================================================================

  cargarDatos();
  window.addEventListener("hashchange", () => {
    if (elementoModal().classList.contains("show")) cerrarModal();
    render();
  });
  render();
})();
