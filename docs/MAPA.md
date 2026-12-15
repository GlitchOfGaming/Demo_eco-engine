# MAPA del código · Demo de Eco-engine

Ruta de mantenimiento de la demo. Explica **qué hace cada archivo, cada objeto, cada función y cada clase de estilos**, y **dónde tocar** cuando haya que cambiar algo.

> **Cómo usar este mapa**
> 1. Busque lo que quiere cambiar en [Guía rápida de mantenimiento](#9-guía-rápida-de-mantenimiento-si-quiero-toco).
> 2. Abra el archivo indicado y busque el nombre con **Ctrl + F**. Los números de línea son de referencia (versión del 15/12/2026) y se mueven cuando se edita el código; el nombre de la función no.
> 3. Después de cambiar, recorra la [lista de pruebas](#10-lista-de-pruebas-después-de-un-cambio).

---

## Índice

- [MAPA del código · Demo de Eco-engine](#mapa-del-código--demo-de-eco-engine)
  - [Índice](#índice)
  - [1. Archivos de la demo](#1-archivos-de-la-demo)
  - [2. Cómo funciona, de principio a fin](#2-cómo-funciona-de-principio-a-fin)
  - [3. index.html](#3-indexhtml)
  - [4. app.js, sección por sección](#4-appjs-sección-por-sección)
    - [4.1 Constantes (línea ~24)](#41-constantes-línea-24)
    - [4.2 Iconos (línea ~66)](#42-iconos-línea-66)
    - [4.3 Utilidades (línea ~96)](#43-utilidades-línea-96)
    - [4.4 Almacenamiento en el navegador (línea ~154)](#44-almacenamiento-en-el-navegador-línea-154)
    - [4.5 Datos (línea ~171)](#45-datos-línea-171)
    - [4.6 Consultas (línea ~323)](#46-consultas-línea-323)
    - [4.7 Operaciones del módulo (línea ~355)](#47-operaciones-del-módulo-línea-355)
    - [4.8 Sesión (línea ~489)](#48-sesión-línea-489)
    - [4.9 Avisos, ventanas y confirmaciones (línea ~590)](#49-avisos-ventanas-y-confirmaciones-línea-590)
    - [4.10 Fragmentos reutilizables (línea ~642)](#410-fragmentos-reutilizables-línea-642)
    - [4.11 Enrutador (línea ~698)](#411-enrutador-línea-698)
    - [4.12 Pantallas (vistas)](#412-pantallas-vistas)
    - [4.13 Cambiar contraseña y Avances (línea ~2443)](#413-cambiar-contraseña-y-avances-línea-2443)
    - [4.14 Arranque (línea ~2718)](#414-arranque-línea-2718)
  - [5. Modelo de datos (bd)](#5-modelo-de-datos-bd)
  - [6. Rutas de la aplicación](#6-rutas-de-la-aplicación)
  - [7. Atributos data-\* (los "ganchos" de los eventos)](#7-atributos-data--los-ganchos-de-los-eventos)
  - [8. styles.css, sección por sección](#8-stylescss-sección-por-sección)
    - [8.1 Paleta (`:root`)](#81-paleta-root)
    - [8.2 Clases por sección](#82-clases-por-sección)
    - [8.3 Puntos de quiebre (teléfono y tableta)](#83-puntos-de-quiebre-teléfono-y-tableta)
  - [9. Guía rápida de mantenimiento ("si quiero…, toco…")](#9-guía-rápida-de-mantenimiento-si-quiero-toco)
  - [10. Lista de pruebas después de un cambio](#10-lista-de-pruebas-después-de-un-cambio)
  - [11. Equivalencia con el módulo real](#11-equivalencia-con-el-módulo-real)

---

## 1. Archivos de la demo

| Archivo | Qué contiene | Cuándo se toca |
|---|---|---|
| `index.html` | El "esqueleto": carga Bootstrap, `styles.css` y `app.js`, y deja los contenedores vacíos donde se dibuja todo | Casi nunca: solo para cambiar la versión de Bootstrap o el título de la pestaña |
| `app.js` | **Toda la lógica**: datos de ejemplo, reglas del módulo, pantallas, formularios y navegación | Para cambiar datos, reglas, textos o pantallas |
| `styles.css` | **Todo el aspecto**: colores, tarjetas, tablas, formularios, versión para teléfono e impresión | Para cambiar colores, tamaños o distribución |
| `README.md` | Qué es la demo y qué se puede probar | Cuando se agrega o quita una función |
| `install.md` | Cómo abrir la demo y problemas frecuentes | Cuando cambia la forma de abrirla |
| `MAPA.md` | Este documento | **Cada vez que se agrega, renombra o elimina una función o clase** |

**Regla de oro:** `app.js` decide *qué* se muestra y *qué* se permite; `styles.css` decide *cómo se ve*. Si un cambio es solo visual, no toque `app.js`.

---

## 2. Cómo funciona, de principio a fin

```mermaid
flowchart TD
    A[Se abre index.html] --> B[Carga Bootstrap 5.3.9]
    B --> C[Carga app.js]
    C --> D[cargarDatos]
    D -->|Hay datos guardados| E[Usa localStorage]
    D -->|Primera vez o datos viejos| F[crearDatosIniciales]
    E --> G[render]
    F --> G
    G --> R{revisarSesion}
    R -->|Sesión inválida: expirada, revocada o contraseña cambiada| S[cerrarSesionPor → aviso]
    S --> H
    R -->|Sin sesión| H[vistaAcceso]
    R -->|Sin sesión y #/avances| T[vistaAvancesPublica]
    R -->|Sesión válida| I[pintarEstructura: barra + menú]
    I --> J{Ruta #/...}
    J --> K[vistaInicio]
    J --> L[vistaRecepciones / vistaNuevaRecepcion]
    J --> M[vistaComprobante]
    J --> N[vistaInventario]
    J --> O[vistaMovimientos]
    J -->|Solo Administrador| P[vistaCatalogos]
    J -->|Operador en catálogos| Q[vistaRestringida]
    J --> U[vistaAvances]
```

**Idea clave:** es una *aplicación de una sola página*. No hay varias páginas HTML: cada vez que cambia la dirección (`#/inventario`, `#/movimientos`…), la función `render()` borra el contenido y dibuja la pantalla que corresponde.

**Flujo de un dato** (por ejemplo, una salida):

```
Formulario (vistaMovimientos) → valida en pantalla → registrarSalida() → modifica bd → guardar() → localStorage
                                                                     └→ pinta de nuevo el historial
```

---

## 3. index.html

| Elemento | Para qué sirve |
|---|---|
| `<link … bootstrap.min.css>` | Estilos base de Bootstrap 5.3.9 desde el CDN oficial, con verificación de integridad (`integrity`) |
| `<link href="styles.css">` | Estilos propios. Va **después** de Bootstrap para poder sobrescribirlo |
| `.franja-demo` | Franja superior fija que avisa que es una demostración |
| `#raiz` | Contenedor vacío donde `app.js` dibuja **todo**: inicio de sesión, barra de menú y pantallas |
| `#modal` / `#modalDialogo` | **Una sola ventana emergente** que se reutiliza para detalles, formularios y confirmaciones (`abrirModal`) |
| `#avisos` | Esquina inferior derecha donde aparecen los avisos breves (`notificar`) |
| `<noscript>` | Mensaje si el navegador tiene JavaScript desactivado |
| `<script … bootstrap.bundle.min.js>` | Funciones de Bootstrap: ventanas, menús desplegables, avisos |
| `<script src="app.js">` | La aplicación. Va al final para que el HTML ya exista cuando se ejecute |

---

## 4. app.js, sección por sección

Todo el archivo está dentro de una función que se ejecuta sola: `(() => { … })();`. Así ninguna variable "se escapa" al resto de la página. Las secciones están separadas por comentarios `// ======`.

### 4.1 Constantes (línea ~24)

| Nombre | Tipo | Qué es | Si lo cambia… |
|---|---|---|---|
| `CLAVE_DATOS` | texto | Nombre con el que se guardan los datos en `localStorage` (`eco-engine-demo:datos:v2`) | Todos los navegadores empiezan de cero con datos de ejemplo |
| `VERSION_DATOS` | número | Versión del formato de `bd` (ahora `2`) | Súbala si cambia la forma de los datos |
| `CLAVE_SESION` | texto | Nombre con el que se guarda la sesión en `sessionStorage` (una por pestaña) | Se cierran las sesiones abiertas |
| `CLAVE_INTENTOS` | texto | Intentos fallidos y bloqueos por correo, en `localStorage` | Se desbloquean todos los correos |
| `CLAVE_ROL` | texto | Último rol elegido en el inicio de sesión | — |
| `INACTIVIDAD_MAXIMA`, `DURACION_MAXIMA_SESION` | número (ms) | 30 minutos sin actividad y 8 horas como máximo, igual que el módulo real | Actualice los textos de la página Avances |
| `MAX_FALLOS`, `VENTANA_FALLOS`, `BLOQUEO` | número | 5 fallos en 15 minutos bloquean el correo 15 minutos (`LimiteIntentos.php`) | Actualice los textos de Avances y del inicio de sesión |
| `CLAVE_DEMO` | texto | Contraseña inicial de las dos cuentas: `Demo-2026` | Actualice `README.md` e `install.md` |
| `REQUISITOS_CLAVE` | lista | Política de contraseñas: 8+, mayúscula, minúscula, número y símbolo | Debe coincidir con `AuthValidator.php` del módulo real |
| `ADMIN`, `OPERADOR` | texto | Nombres de los dos roles | Debe coincidir con `CUENTAS_DEMO` |
| `ESTADOS` | objeto | Estados de un material: `disponible`, `clasificado`, `procesado` y su texto visible | Agregue también su color en `styles.css` (`.insignia-<estado>`) |
| `TAMANO_MAXIMO_PDF` | número | Límite de los PDF: 5 MB | Actualice también el texto "hasta 5 MB" de la nueva recepción |
| `POR_PAGINA` | número | Registros por página en los listados (10) | — |
| `CUENTAS_DEMO` | lista | Las dos cuentas: id, nombre, correo y rol (la contraseña es `CLAVE_DEMO`) | Actualice `README.md` e `install.md` |
| `pdfEnMemoria` | `Map` | PDF cargados en esta sesión: id del documento → dirección temporal del archivo | — (se borra al recargar la página) |

### 4.2 Iconos (línea ~66)

| Nombre | Qué hace |
|---|---|
| `svg(d, extra)` | Arma un icono SVG con el trazo `d`. Todos los iconos usan el mismo grosor y color del texto |
| `ICONO` | Catálogo de iconos: `hoja` (logo), `inicio`, `recepcion`, `inventario`, `movimientos`, `catalogos`, `mas`, `ver`, `editar`, `eliminar`, `reactivar`, `desactivar`, `pdf`, `imprimir`, `cerrar`, `volver`, `candado`, `escudo` (Administrador), `almacen` (Operador), `sobre` (correo), `avances` |

Para agregar un icono: añada una entrada en `ICONO` con su trazo SVG (24×24) y úselo como `${ICONO.nombre}`.

### 4.3 Utilidades (línea ~96)

Funciones pequeñas que usa todo el archivo.

| Función | Qué hace | Ejemplo |
|---|---|---|
| `$(selector, raiz)` | Busca **un** elemento (atajo de `querySelector`) | `$("#vista")` |
| `$$(selector, raiz)` | Busca **todos** los elementos y devuelve una lista | `$$(".acceso-lado")` |
| `escapar(texto)` | Convierte `< > & " '` en texto seguro. **Úsela siempre** que muestre un dato escrito por el usuario, para evitar inyección de HTML | `escapar(r.entregante_nombre)` |
| `cantidad(valor, abreviatura)` | Formato ecuatoriano con 2 decimales | `1250.5, "kg"` → `1.250,50 kg` |
| `redondear(valor)` | Redondea a 2 decimales (evita errores como 0,1 + 0,2) | — |
| `dos(n)` | Rellena con cero a la izquierda | `3` → `03` |
| `fechaISO(fecha)` | Fecha local en formato `AAAA-MM-DD` (para comparar y guardar) | — |
| `fechaCorta(valor)` | `2026-12-03` → `03/12/2026`, sin desfase de zona horaria | — |
| `fechaHora(valor)` | Fecha y hora `03/12/2026 18:58` | — |
| `fechaLarga()` | Fecha de hoy en palabras para el saludo del inicio | `jueves, 3 de diciembre de 2026` |
| `tamanoArchivo(bytes)` | Tamaño legible | `46900` → `45,8 KB` |
| `normalizar(texto)` | Minúsculas y sin tildes, para buscar sin importar acentos | `"Batería"` → `"bateria"` |
| `leerCantidad(texto)` | Lee lo que escribe el usuario (acepta coma). Devuelve `null` si no es un número con hasta 2 decimales | `"12,5"` → `12.5` |
| `identificacionValida(valor)` | Cédula de 10 dígitos o RUC de 13 terminado en `001` | — |
| `huellaSha256(archivo)` | Calcula la huella SHA-256 real de un PDF, como el servidor | — |
| `huellaDemo(texto)` | Huella **ficticia** para los documentos de ejemplo | — |

### 4.4 Almacenamiento en el navegador (línea ~154)

Todas las lecturas y escrituras están protegidas con `try/catch`: si el navegador bloquea el almacenamiento (ventana privada, permisos), la demo sigue funcionando en memoria.

| Función | Qué hace |
|---|---|
| `almacen(tipo)` | Devuelve `localStorage` (datos) o `sessionStorage` (sesión) |
| `leer(clave, tipo)` | Lee y convierte de JSON. Devuelve `null` si no hay nada o si falla |
| `escribir(clave, valor, tipo)` | Guarda en JSON |
| `borrar(clave, tipo)` | Elimina una clave |

### 4.5 Datos (línea ~171)

| Nombre | Qué hace |
|---|---|
| `bd` | **La "base de datos" de la demo**: un objeto con todas las tablas (ver [sección 5](#5-modelo-de-datos-bd)) |
| `sesionMemoria` | Respaldo de la sesión cuando `sessionStorage` está bloqueado |
| `guardar()` | Escribe `bd` completo en `localStorage`. **Llámela después de cada cambio** |
| `siguienteId(tabla)` | Devuelve el siguiente id de una tabla (como `AUTO_INCREMENT`) |
| `buscarPorId(tabla, id)` | Busca un registro por id. Ejemplo: `buscarPorId("tipos", 3)` |
| `cargarDatos()` | Al abrir: usa los datos guardados si existen y son de la versión `VERSION_DATOS`; si no, llama a `crearDatosIniciales()` |
| `crearDatosIniciales()` | Crea los usuarios (con `clave` y `clave_version`), los catálogos, las 10 reglas y el historial de ejemplo (4 recepciones, 3 salidas y 1 baja). Equivale a `datos_iniciales.sql` + datos de prueba |

Dentro de `crearDatosIniciales()`:

| Parte interna | Qué define |
|---|---|
| `agregar(tabla, datos)` | Inserta un registro con id, `descripcion` vacía y `activo: 1` |
| `clasificacion` | Las 4 categorías, sus subcategorías y tipos. El `1` marca un tipo **peligroso** |
| procedencias, documentos | Los 5 tipos de procedencia y los 4 tipos de documento |
| `regla(procedencia, documento, solo_peligrosos)` | Las 10 reglas de documentos exigidos |
| `ejemplos` | Las 4 recepciones de ejemplo. Se registran con `registrarRecepcion()`, así cumplen las mismas reglas que una recepción real |
| `hace(dias, hora)` | Fecha de hace N días, para que el historial siempre parezca reciente |

### 4.6 Consultas (línea ~323)

| Función | Qué devuelve |
|---|---|
| `clasificacionDe(idTipo)` | `{ tipo, subcategoria, categoria, activa }`. `activa` es verdadero solo si **los tres niveles** están activos |
| `detalleMaterial(registro)` | El material con sus objetos relacionados: tipo, subcategoría, categoría, unidad, usuario y `usuarioBaja` (quién lo eliminó) |
| `exigidos(idProcedencia, peligroso)` | **Documentos obligatorios** según las reglas activas. Es el corazón de la trazabilidad |
| `movimientosOrdenados()` | Movimientos del más reciente al más antiguo |
| `activos(tabla)` | Solo los registros con `activo = 1` |
| `porNombre(a, b)` | Orden alfabético en español (para `.sort`) |

### 4.7 Operaciones del módulo (línea ~355)

Aquí están **las reglas de negocio**. Las pantallas validan para mostrar mensajes claros, pero estas funciones validan otra vez, igual que la API real.

| Nombre | Qué hace |
|---|---|
| `ErrorValidacion` (clase) | Error con mensaje y lista de errores por campo. Equivale a la respuesta 422 de la API |
| `registrarRecepcion(datos, usuario, fecha)` | Valida la procedencia, el entregante, la cédula o RUC, los materiales y los **documentos exigidos**. Genera el código `REC-AAAA-NNNNNN`. Crea cada material nuevo, o suma al existente, con una **ENTRADA** por material, y guarda los documentos |
| `registrarSalida(datos, usuario, fecha)` | Valida el material, la cantidad y el destino. **Impide el stock negativo** ("Stock insuficiente"). Descuenta y registra la **SALIDA** |
| `darDeBaja(registro, usuario, fecha)` | Baja lógica: `activo = 0`, `fecha_baja` e `id_usuario_baja` (migración 014) |
| `reactivarMaterial(registro)` | Reactiva y borra `fecha_baja` e `id_usuario_baja` |

### 4.8 Sesión (línea ~489)

| Función | Qué hace |
|---|---|
La sesión es `{ id, version, inicio, actividad }`: el usuario, la versión de su contraseña y las horas de inicio y de última actividad. Se revalida en cada pantalla y en cada clic, como `AuthMiddleware.php` (hallazgo H2).

| Función | Qué hace |
|---|---|
| `leerSesion()`, `guardarSesion(sesion)` | Leen y guardan la sesión (`null` la borra) |
| `revisarSesion()` | Devuelve `{ usuario }` si la sesión sigue válida, o `{ motivo }`: `revocada` (usuario inactivo), `credencial` (cambió `clave_version`) o `expirada` (30 min sin actividad u 8 h). Actualiza la hora de actividad |
| `usuarioActual()` | El usuario de una sesión válida, o `null` |
| `iniciarSesion(usuario)` | Crea la sesión con la versión actual de la contraseña |
| `cerrarSesionPor(motivo)` | Cierra la sesión y abre `#/?sesion=motivo`, que muestra el aviso. Tras una simulación de Avances reactiva al usuario y agrega `&demo=1` |
| `cerrarSesion()` | Cierre normal: `cerrarSesionPor("cerrada")` |
| `leerIntentos()`, `tiempoBloqueado(correo)` | Intentos guardados y tiempo que le queda al bloqueo de un correo |
| `registrarFallo(correo)` | Suma un fallo; al quinto dentro de 15 minutos bloquea el correo 15 minutos (hallazgo H4) |
| `mostrarBloqueo(formulario, correo, restante)` | Dentro de `vistaAcceso`: muestra «Demasiados intentos fallidos…» con el botón **Desbloquear ahora (solo en la demo)**, desde el quinto fallo |
| `limpiarIntentos(correo)` | Borra los fallos de un correo (o de todos si no se indica) |
| `mensajeBloqueo(ms)` | "Demasiados intentos fallidos. Espere N minutos e intente de nuevo." |

### 4.9 Avisos, ventanas y confirmaciones (línea ~590)

| Función | Qué hace |
|---|---|
| `notificar(mensaje, tipo)` | Muestra un aviso breve. Tipos: `exito` (verde), `error` (rojo teja), `info` (grafito) |
| `elementoModal()`, `modal()` | Acceso a la ventana `#modal` y a su control de Bootstrap |
| `abrirModal({ titulo, cuerpo, pie, tamano, formulario })` | Abre la ventana con el contenido indicado. Con `formulario: true` el contenido es un `<form>`. `tamano` acepta `modal-xl`, `modal-lg`… |
| `cerrarModal()` | Cierra la ventana |
| `confirmar({ titulo, mensaje, textoAceptar, peligro })` | Pregunta "¿Seguro?". Devuelve una promesa: `true` si acepta y `false` si cancela. Con `peligro: true` el botón sale en rojo |

### 4.10 Fragmentos reutilizables (línea ~642)

Funciones que devuelven **trozos de HTML** que se repiten en varias pantallas.

| Función | Devuelve |
|---|---|
| `insigniaEstado(estado)` | Etiqueta Disponible / Clasificado / Procesado |
| `insigniaActivo(activo)` | Etiqueta Activo / Inactivo |
| `insigniaPeligroso(peligroso)` | Etiqueta roja "Peligroso" (o nada) |
| `insigniaMovimiento(tipo)` | Etiqueta Entrada / Salida |
| `botonAccion(accion, id, icono, titulo, peligro)` | Botón de icono de las tablas (ver, editar, eliminar…) con `data-accion` y `data-id` |
| `estadoVacio(columnas, texto)` | Fila "No hay registros…" |
| `filaMovimiento(m)` | Fila completa de la tabla de movimientos (se usa en Inicio, Movimientos y el detalle del material) |
| `cabeceraMovimientos` | Encabezado de esa tabla |
| `paginar(registros, pagina)` | Corta la lista en páginas de `POR_PAGINA` y arma los botones Anterior / Siguiente |
| `opciones(lista, seleccionado, vacio, texto)` | Las `<option>` de un `<select>` |

### 4.11 Enrutador (línea ~698)

| Función | Qué hace |
|---|---|
| `rutaActual()` | Lee la dirección: `#/inventario?estado=disponible` → partes `["inventario"]` y parámetros `estado=disponible` |
| `render()` | **El director**: revalida la sesión (`revisarSesion`), elige la pantalla según la ruta y la dibuja. Sin sesión muestra el inicio de sesión, salvo `#/avances`. Se ejecuta al abrir y cada vez que cambia la dirección |
| `pintarEstructura(usuario, activo)` | Dibuja la barra superior, el menú (Catálogos solo para el Administrador; Avances para ambos), el menú del usuario y el contenedor `#vista`. También maneja **Cambiar contraseña**, **Restablecer datos de la demo** y **Cerrar sesión** |
| `vista()` | Devuelve `#vista`, donde cada pantalla dibuja su contenido |

### 4.12 Pantallas (vistas)

Cada pantalla es una función `vistaXxx()` que **escribe su HTML** en `#vista` y luego **conecta sus eventos**.

| Función | Ruta | Qué muestra | Funciones internas |
|---|---|---|---|
| `vistaAcceso(parametros)` | `#/` (sin sesión) | Inicio de sesión igual al real: un formulario por rol y la cortina deslizante. Muestra los avisos `?sesion=` | `formularioRol(clave)`, `cambiarRol(clave)`, `mostrarAlerta`, `marcar`; orden de la validación: bloqueo → contraseña → usuario activo → rol |
| `vistaRestringida()` | `#/catalogos` como Operador | "Acceso restringido" (equivale al 403) | — |
| `vistaInicio(usuario)` | `#/inicio` | Saludo, 4 indicadores y los últimos 6 movimientos | `contar(estado)` |
| `vistaRecepciones()` | `#/recepciones` | Listado con filtros y paginación | `pintar()` |
| `vistaNuevaRecepcion(usuario)` | `#/recepciones/nueva` | Formulario de 3 secciones + resumen lateral | Ver tabla siguiente |
| `vistaComprobante(usuario, id, parametros)` | `#/comprobante/5` | Comprobante imprimible. Con `?nueva=1` muestra "Se registró…" | — |
| `vistaInventario(usuario, parametros)` | `#/inventario` | Filtros, tabla y acciones ver / editar / eliminar / reactivar. Los eliminados muestran "Eliminado por … el …" | `pintarSelectores()`, `pintar()` |
| `abrirDetalle(registro)` | (ventana) | Datos del material, aviso de baja con quién y cuándo, recepciones de origen e historial | — |
| `abrirEdicion(registro, alGuardar)` | (ventana) | Edición de **estado y origen** únicamente | — |
| `vistaMovimientos(usuario, parametros)` | `#/movimientos` | Formulario de salida + historial | `cargarMateriales()`, `actualizarStock()`, `pintarHistorial()` |
| `vistaCatalogos(usuario, pestana)` | `#/catalogos/tipos` | Pestañas, filtros y tabla de cada catálogo | `pintar()` |
| `formularioCatalogo(clave, registro, alGuardar)` | (ventana) | Crear o editar un registro de catálogo | Revisa nombres duplicados |
| `formularioRegla(alGuardar)` | (ventana) | Crear una regla de documentos | — |
| `conflictoRegla(...)` | — | Detecta reglas **repetidas o redundantes** (como el 409 de la API) | — |
| `cambiarEstado(clave, registro, activar, alTerminar)` | — | Desactiva o reactiva. Bloquea desactivar un documento que exigen reglas activas, y reactivar algo cuyo "padre" está inactivo | — |
| `vistaAvances(usuario)` | `#/avances` | Página para el jurado: cifras, etapas, 8 mejoras de seguridad e instalador | `pintarAvances`, `contenidoAvances`, `probarMejora` |
| `vistaAvancesPublica()` | `#/avances` (sin sesión) | La misma página con una barra sencilla y el botón **Iniciar sesión** | — |

**Funciones internas de `vistaNuevaRecepcion`** (la pantalla más compleja):

| Nombre | Qué hace |
|---|---|
| `materiales`, `documentos` | Listas con el **estado de cada fila** del formulario. La pantalla se dibuja a partir de ellas |
| `errores` | Errores por campo (`m3.cantidad`, `d5.tipo`…), donde `m` = material y `d` = documento |
| `nuevaFilaMaterial(modo)` | Agrega una fila: `"nuevo"` (clasificar) o `"sumar"` (a un material existente) |
| `nuevaFilaDocumento(idTipo)` | Agrega una fila de documento |
| `tiposActivos()` | Tipos cuya clasificación completa está activa |
| `materialesInventario()` | Materiales activos para el modo "sumar" |
| `htmlFilaMaterial(fila, indice)` | HTML de una fila de material, con los selectores encadenados categoría › subcategoría › tipo |
| `esPeligrosa(fila)` | Si esa fila lleva un tipo peligroso |
| `pintarMateriales()`, `pintarDocumentos()` | Redibujan las filas |
| `htmlFilaDocumento(fila)` | HTML de una fila de documento con su selector de PDF |
| `actualizarResumen()` | Recalcula el panel lateral: materiales, peligroso Sí/No, adjuntos y documentos exigidos (Pendiente / Adjuntado) |
| `agregarExigidos()` | **Agrega sola una fila** por cada documento exigido que falte |
| `validarPdf(archivo)` | Extensión `.pdf`, no vacío, ≤ 5 MB y firma `%PDF-` |
| `limpiarError(campo)`, `marcar(nombre, mensaje)` | Quitan o ponen el borde rojo y el mensaje de un campo |
| evento `submit` | Valida todo, calcula las huellas SHA-256, llama a `registrarRecepcion()` y abre el comprobante |

**Objetos de configuración de las pantallas:**

| Nombre | Qué guarda |
|---|---|
| `filtrosRecepciones`, `filtrosInventario`, `filtrosMovimientos`, `filtrosCatalogo` | Los filtros y la página actual de cada listado. Se recuerdan al ir y volver entre pantallas |
| `CATALOGOS` | **Configuración de las 7 pestañas de Catálogos**: tabla, títulos, singular, artículo (un/una), grupo, descripción y, si tiene "padre", su tabla y su campo (`id_categoria`, `id_subcategoria`) |
| `nombrePadre(clave, registro)` | El registro del que depende (la categoría de una subcategoría, la subcategoría de un tipo) |
| `MENSAJES_SESION`, `NOTAS_SIMULACION` | Textos de los avisos del inicio de sesión (`expirada`, `revocada`, `credencial`, `cerrada`, `intentos`) y la nota extra de las simulaciones |
| `ETAPAS`, `MEJORAS`, `PASOS_INSTALADOR` | **Contenido de la página Avances.** Para agregar una etapa o cambiar un texto, edite solo estas listas |
| `etiquetaClasificacion(clave, registro)` | Texto "Categoría › Subcategoría" |

### 4.13 Cambiar contraseña y Avances (línea ~2443)

| Función | Qué hace |
|---|---|
| `abrirCambioClave(usuario)` | Ventana **Cambiar contraseña** (igual a `layout.js`): requisitos que se marcan al escribir, contraseña actual correcta, nueva distinta de la actual y confirmación igual. Al guardar sube `clave_version`: las otras pestañas de ese usuario se cierran con «Su contraseña cambió», y esta sigue abierta |
| `contenidoAvances(usuario)` | HTML de la página a partir de `ETAPAS`, `MEJORAS` y `PASOS_INSTALADOR`. Sin sesión, los botones que la necesitan dicen "Inicie sesión para probarlo" |
| `probarMejora(accion, usuario)` | Botones **Probar** de las mejoras: `revocada`, `credencial` y `expirada` (simulan el H2), `intentos` (H4), `clave` (H3) y `xss` (H5) |
| `pintarAvances(contenedor, usuario)` | Dibuja la página y conecta los botones `data-probar` y los saltos `data-saltar` |

### 4.14 Arranque (línea ~2718)

Al final del archivo: `cargarDatos()` → revalida la sesión con cada clic y cuando otra pestaña cambia los datos (evento `storage`) → escucha los cambios de dirección (`hashchange`, que además cierra una ventana abierta) → `render()`.

> **Importante:** el arranque va **al final** a propósito. Si se mueve arriba, las funciones y constantes declaradas después todavía no existirían. Es el mismo error que tuvo `recepciones.js` ("Cannot access 'catalogos' before initialization").

---

## 5. Modelo de datos (bd)

Equivalencia con las tablas reales de MariaDB:

| Tabla en la demo | Tabla real | Campos principales |
|---|---|---|
| `usuarios` | `usuario` + `rol` | id, nombre, correo, rol, activo, **clave** (en la demo, texto; en el real, `password_hash`), **clave_version** (en el real, la huella de la sesión) |
| `categorias` | `categoria` | id, nombre, descripcion, activo |
| `subcategorias` | `subcategoria` | id, **id_categoria**, nombre, descripcion, activo |
| `tipos` | `tipo_material` | id, **id_subcategoria**, nombre, descripcion, **peligroso** (0/1), activo |
| `unidades` | `unidad_medida` | id, nombre, abreviatura, activo |
| `procedencias` | `tipo_procedencia` | id, nombre, descripcion, activo |
| `documentos` | `tipo_documento` | id, nombre, descripcion, activo |
| `reglas` | `regla_documento` | id, id_procedencia, id_tipo_documento, **solo_peligrosos** (0/1), activo |
| `recepciones` | `recepcion` + `recepcion_documento` | id, **codigo**, fecha, id_procedencia, entregante_nombre, entregante_identificacion, entregante_telefono, origen, condiciones, id_usuario, `items[]`, `documentos[]` |
| `materiales` | `registro_inventario` | id, id_tipo, id_unidad, **cantidad** (stock), fecha_ingreso, origen, estado, activo, id_usuario, **fecha_baja**, **id_usuario_baja** |
| `movimientos` | `movimiento` | id, **tipo** (ENTRADA/SALIDA), cantidad, fecha, destino, observacion, id_registro, id_recepcion, id_usuario |
| `secuencias` | `AUTO_INCREMENT` | Último id usado por tabla |
| `version` | — | Versión del formato de datos (ahora `2`) |
| `reactivarTrasSimulacion`, `simulacionCredencial` | — | Marcas temporales de las simulaciones de Avances (se borran al mostrar el aviso) |

Reglas que se respetan igual que en la base real:
- **Eliminación lógica**: nada se borra, se marca `activo: 0` con `fecha_baja` e `id_usuario_baja`.
- Una **ENTRADA** siempre tiene `id_recepcion`; una **SALIDA** siempre tiene `destino`.
- El stock **nunca** queda negativo.
- El código `REC-AAAA-NNNNNN` es correlativo por año.

> Si cambia la forma de `bd` (agrega o renombra un campo), suba `VERSION_DATOS` (y la `vN` de `CLAVE_DATOS`). Así los navegadores con datos viejos se reinician solos y no fallan.

---

## 6. Rutas de la aplicación

| Dirección | Pantalla | Rol |
|---|---|---|
| `#/` | Inicio de sesión (`?sesion=expirada`, `revocada`, `credencial`, `cerrada` o `intentos` muestra el aviso; `&demo=1` agrega la nota de simulación) | Sin sesión |
| `#/inicio` | Inicio | Ambos |
| `#/recepciones` | Listado de recepciones | Ambos |
| `#/recepciones/nueva` | Nueva recepción | Ambos |
| `#/comprobante/{id}` | Comprobante (`?nueva=1` muestra el aviso de éxito) | Ambos |
| `#/inventario` | Inventario (`?estado=disponible` filtra, `?id=5` abre el detalle, `?eliminados=1` muestra también los eliminados) | Ambos |
| `#/movimientos` | Movimientos (`?id_registro=5` preselecciona el material) | Ambos |
| `#/catalogos/{pestaña}` | Catálogos: `categorias`, `subcategorias`, `tipos`, `unidades`, `procedencias`, `documentos`, `reglas` | Solo Administrador |
| `#/avances` | Avances del proyecto | Ambos, y también sin sesión |

Las rutas se registran en el objeto `vistas` dentro de `render()`.

---

## 7. Atributos data-* (los "ganchos" de los eventos)

La demo no pone `onclick` en el HTML. Cada botón lleva un atributo `data-…` y la pantalla escucha los clics en un contenedor (*delegación de eventos*). Si cambia uno de estos nombres, cámbielo **en el HTML y en el evento**.

| Atributo | Dónde | Qué dispara |
|---|---|---|
| `data-accion` + `data-id` | Botones de las tablas | `ver`, `editar`, `eliminar`, `reactivar`, `desactivar` sobre el registro `id` |
| `data-pagina` | Paginación | Ir a esa página |
| `data-limpiar` | Filtros | Borrar los filtros |
| `data-menu` | Menú del usuario | `clave`, `restablecer` o `salir` |
| `data-cambiar-rol` | Inicio de sesión | Mover la cortina al formulario `admin` u `operador` |
| `data-rellenar` | Inicio de sesión | Rellenar la cuenta de la demo del rol visible |
| `data-desbloquear` | Inicio de sesión | Quitar el bloqueo por intentos (solo en la demo) |
| `data-ver` | Cambiar contraseña | Mostrar u ocultar ese campo |
| `data-requisito` | Cambiar contraseña | Requisito que se marca al escribir |
| `data-probar` | Avances | Simulación o prueba de una mejora de seguridad |
| `data-saltar` | Avances | Bajar a una sección de la misma página |
| `data-nuevo` | Catálogos | Abrir el formulario de nuevo registro |
| `data-material` / `data-documento` | Nueva recepción | Identifican la fila (su `uid`) |
| `data-campo` | Nueva recepción | Nombre del campo de la fila (`id_tipo`, `cantidad`…) |
| `data-agregar-material` | Nueva recepción | Agregar una fila (`nuevo` o `sumar`) |
| `data-quitar-material`, `data-quitar-documento` | Nueva recepción | Quitar esa fila |
| `data-agregar-documento` | Nueva recepción | Agregar una fila de documento |
| `data-elegir-pdf`, `data-archivo` | Nueva recepción | Botón visible y `<input type="file">` oculto |
| `data-insignia` | Nueva recepción | Lugar de la etiqueta "Peligroso" de la fila |
| `data-imprimir` | Comprobante | Abre el diálogo de impresión |
| `data-pdf-demo` | Comprobante | Aviso de que el PDF de ejemplo no tiene archivo |
| `data-aceptar` | Confirmación | Botón Aceptar |
| `data-error` | Formulario de regla | Mensaje de regla repetida |

---

## 8. styles.css, sección por sección

### 8.1 Paleta (`:root`)

**Para cambiar un color en todo el módulo, cámbielo solo aquí.**

| Variable | Color | Uso |
|---|---|---|
| `--eco-pino` | `#2f5148` | Verde principal: botones, pestaña activa, encabezados |
| `--eco-pino-oscuro` | `#233d36` | Verde al pasar el cursor, franja de demo |
| `--eco-salvia` | `#8aa79a` | Bordes de foco |
| `--eco-salvia-claro` | `#dfe8e3` | Fondo de etiquetas y avisos suaves |
| `--eco-cobre` | `#a9744f` | Acento: fecha del encabezado |
| `--eco-niebla` | `#eef1ef` | Fondo general |
| `--eco-grafito` | `#23302c` | Texto principal |
| `--eco-piedra` | `#66736d` | Texto secundario |
| `--eco-borde` | `#d6ddd9` | Bordes |
| `--eco-teja` / `--eco-teja-claro` | `#8a3a2f` / `#f6e9e6` | Peligro: eliminar, peligroso, salidas |
| `--eco-radio`, `--eco-sombra` | — | Esquinas y sombra de las tarjetas |

### 8.2 Clases por sección

| Sección del CSS | Clases | Para qué |
|---|---|---|
| **Botones y formularios** | `btn-eco`, `btn-eco-secundario`, `btn-eco-peligro`, `btn-enlace`, `opcional` | Botón principal verde, secundario blanco, peligro rojo, botón con aspecto de enlace, texto "(opcional)" |
| **Aviso y barra superior** | `franja-demo`, `barra-eco`, `marca`, `marca-icono`, `usuario-boton`, `avatar`, `usuario-nombre`, `usuario-rol` | Franja DEMO, barra de menú, logo, menú del usuario con iniciales |
| **Página y tarjetas** | `contenido-app`, `encabezado-pagina`, `encabezado-fecha`, `encabezado-titulo`, `encabezado-texto`, `encabezado-acciones`, `enlace-volver`, `tarjeta-app`, `tarjeta-encabezado`, `tarjeta-titulo`, `tarjeta-subtitulo`, `tarjeta-cuerpo` | Encabezado de cada pantalla y tarjetas blancas |
| **Indicadores** | `indicadores`, `indicador`, `indicador-etiqueta`, `indicador-valor`, `indicador-nota` | Las 4 tarjetas del inicio |
| **Tablas** | `tabla-eco`, `celda-principal`, `celda-secundaria`, `cantidad`, `cantidad-entrada`, `cantidad-salida`, `codigo`, `enlace-material`, `numero-registro`, `estado-vacio`, `fila-inactiva`, `celda-origen`, `acciones-fila`, `boton-accion` (`.peligro`), `paginacion` | Todas las tablas, cantidades en verde o rojo, códigos REC, botones de icono |
| **Insignias** | `insignia` + `insignia-disponible`, `-clasificado`, `-procesado`, `-activo`, `-inactivo`, `-entrada`, `-salida`, `-peligroso`, `-neutra` | Etiquetas de estado redondeadas |
| **Filtros** | `filtros`, `filtros-3`, `filtros-auto`, `filtro-ancho`, `filtros-botones`, `al-final`, `filtro-check` | Barra de filtros en cuadrícula, adaptable al teléfono |
| **Inicio de sesión** | `acceso`, `acceso-tarjeta` (`data-rol`), `acceso-lado`, `acceso-formulario`, `acceso-rol-icono`, `acceso-titulo`, `acceso-subtitulo`, `acceso-alerta`, `campo-icono`, `boton-ver`, `aviso-mayusculas`, `contador-intentos`, `acceso-ayuda`, `acceso-cortina`, `cortina-pistas`, `cortina-marca`, `cortina-logo`, `cortina-vista`, `cortina-titulo`, `cortina-texto`, `btn-cortina`, `cortina-pie`, `acceso-selector`, `selector-opcion`, `acceso-demo`, `acceso-pie` | Igual que `login.css` del módulo real: tarjeta con cortina verde que se desliza entre los roles; en el teléfono, un selector arriba |
| **Cambiar contraseña** | `campo-clave`, `requisitos` (`li.cumple`), `nota-demo` | Campos con el ojo, lista de requisitos y nota de la demo |
| **Avances** | `barra-publica`, `avances-cifras`, `cifra`, `avances-seccion`, `avances-titulo`, `avances-texto`, `linea-tiempo`, `etapa` (`.etapa-reciente`), `etapa-numero`, `etapa-cuerpo`, `etapa-enlaces`, `etiqueta-reciente`, `seguridad-grid`, `mejora`, `mejora-cabecera`, `mejora-numero`, `mejora-antes`, `mejora-ahora`, `mejora-pie`, `solo-real`, `pasos-instalador`, `paso-instalador` | Página de avances: cifras, línea de tiempo, tarjetas Antes/Ahora e instalador |
| **Nueva recepción** | `recepcion-grid`, `recepcion-resumen`, `seccion-formulario`, `seccion-titulo`, `seccion-numero`, `seccion-ayuda`, `nota-sesion`, `fila-dinamica`, `fila-cabecera`, `fila-modo`, `boton-quitar`, `fila-documento`, `selector-pdf` (`.cargado`), `resumen-tarjeta`, `resumen-titulo`, `resumen-fila`, `resumen-subtitulo`, `requisito` (`.cumplido`), `resumen-nota` | Formulario de 3 secciones, filas de material y documento, panel de resumen |
| **Comprobante** | `comprobante`, `comprobante-cabecera`, `comprobante-marca`, `comprobante-codigo`, `comprobante-partes`, `parte`, `huella`, `firmas`, `firma`, `comprobante-pie` | Documento imprimible |
| **Inventario** | `detalle-datos`, `detalle-subtitulo`, `tabla-detalle`, `datos-fijos`, `nota` | Ventanas de detalle y edición |
| **Movimientos** | `movimientos-grid`, `movimientos-formulario`, `indicador-stock` (`.insuficiente`) | Formulario a la izquierda e historial a la derecha; aviso de stock |
| **Catálogos** | `pestanas`, `pestanas-grupo`, `pestanas-etiqueta`, `pestanas-lista`, `pestana` (`.activa`), `abreviatura`, `condicion`, `condicion-peligro`, `dato-fijo`, `opcion-condicion`, `opcion-ayuda`, `interruptor` | Pestañas agrupadas, condiciones de las reglas, interruptor "peligroso" |
| **Ventanas y avisos** | `modal-content`, `toast` (`.exito`, `.error`, `.info`), `alert-exito`, `alerta-errores`, `restringido` | Ventanas, avisos y "Acceso restringido" |
| **Impresión** | `@media print`, `no-imprimir` | Comprobante en una hoja A4 sin barra ni botones |

### 8.3 Puntos de quiebre (teléfono y tableta)

| Ancho | Qué cambia |
|---|---|
| < 1280 px | Barra superior compacta: solo el avatar del usuario |
| < 1200 px | Filtros en 3 columnas |
| < 992 px | Menú plegable; resumen de la recepción y formulario de salida debajo; indicadores 2 × 2; mejoras de seguridad en una columna |
| < 768 px | Inicio de sesión sin cortina, con selector de rol; filtros en 2 columnas; comprobante en una columna |
| < 576 px | Indicadores en una columna; pestañas a todo el ancho |
| < 480 px | Filtros en una columna |

---

## 9. Guía rápida de mantenimiento ("si quiero…, toco…")

| Si quiero… | Archivo | Dónde (buscar con Ctrl + F) |
|---|---|---|
| Cambiar un color del módulo | `styles.css` | `:root` |
| Cambiar el texto de la franja DEMO | `index.html` | `franja-demo` |
| Cambiar las cuentas de la demo | `app.js` | `CUENTAS_DEMO` (y actualizar `README.md` e `install.md`) |
| Cambiar la contraseña inicial | `app.js` | `CLAVE_DEMO` (debe cumplir `REQUISITOS_CLAVE`) |
| Cambiar el límite de intentos o los tiempos de sesión | `app.js` | `MAX_FALLOS`, `BLOQUEO`, `INACTIVIDAD_MAXIMA`, `DURACION_MAXIMA_SESION` |
| Cambiar un aviso del inicio de sesión | `app.js` | `MENSAJES_SESION` |
| Cambiar la política de contraseñas | `app.js` | `REQUISITOS_CLAVE` (igual que `AuthValidator.php`) |
| Agregar una etapa o mejora a la página Avances | `app.js` | `ETAPAS`, `MEJORAS` o `PASOS_INSTALADOR` |
| Agregar una categoría, subcategoría o tipo de ejemplo | `app.js` | `const clasificacion = [` |
| Marcar un tipo como peligroso | `app.js` | En `clasificacion`, cambiar el `0` por `1` del tipo |
| Agregar o cambiar una regla de documentos de ejemplo | `app.js` | `regla("Persona natural"` |
| Cambiar las recepciones o salidas de ejemplo | `app.js` | `const ejemplos = [` y `registrarSalida({` al final de `crearDatosIniciales` |
| Agregar un estado de material (p. ej. "En tránsito") | `app.js` + `styles.css` | `ESTADOS` y una clase `.insignia-en_transito` |
| Cambiar el límite de los PDF | `app.js` | `TAMANO_MAXIMO_PDF` y el texto "hasta 5 MB" |
| Cambiar cuántos registros por página | `app.js` | `POR_PAGINA` |
| Cambiar la regla de la cédula o RUC | `app.js` | `identificacionValida` |
| Cambiar el formato del código REC | `app.js` | `REC-${anio}` en `registrarRecepcion` |
| Cambiar qué documentos se exigen | `app.js` | `function exigidos` |
| Cambiar el mensaje de stock insuficiente | `app.js` | `Stock insuficiente` en `registrarSalida` |
| Agregar un campo a la recepción | `app.js` | HTML de `vistaNuevaRecepcion` → `submit` → `registrarRecepcion` → `vistaComprobante` |
| Agregar una pestaña a Catálogos | `app.js` | Entrada en `CATALOGOS`, tabla en `crearDatosIniciales` y columna extra en `pintar()` de `vistaCatalogos` |
| Agregar una pantalla nueva | `app.js` | Función `vistaNueva…`, ruta en `vistas` (`render`) y enlace en `enlaces` (`pintarEstructura`) |
| Ocultar algo al Operador | `app.js` | Condición `usuario.esAdministrador` |
| Cambiar el diseño del comprobante impreso | `styles.css` | `@media print` y sección Comprobante |
| Que el menú se pliegue antes o después | `index.html` / `app.js` | `navbar-expand-lg` en `pintarEstructura` |
| Actualizar Bootstrap | `index.html` | Las dos etiquetas del CDN **y su `integrity`** (copiar del sitio oficial) |
| Empezar de cero en un navegador | — | Menú del usuario › **Restablecer datos de la demo** |

---

## 10. Lista de pruebas después de un cambio

Abra la demo con **Ctrl + F5** y la consola abierta (**F12 › Console**): no debe aparecer ningún error en rojo.

- [ ] Inicio de sesión con los dos roles; la cortina se desliza; con una contraseña errónea aparece el error y el contador "n de 5".
- [ ] Al quinto fallo el correo se bloquea, aunque después se escriba bien la contraseña; **Desbloquear ahora** lo libera.
- [ ] Una cuenta de Operador en el formulario del Administrador muestra "Esta cuenta pertenece al rol…".
- [ ] **Avances**: las tres simulaciones del H2 cierran la sesión con su aviso y se puede volver a entrar.
- [ ] **Cambiar contraseña**: los requisitos se marcan; con la sesión abierta en otra pestaña, esa pestaña se cierra con «Su contraseña cambió».
- [ ] **Inventario** con eliminados: "Eliminado por … el …" en la tabla y en el detalle.
- [ ] `#/avances` sin sesión se ve con el botón **Iniciar sesión**.
- [ ] El Operador no ve **Catálogos**, y `#/catalogos` muestra *Acceso restringido*.
- [ ] **Nueva recepción** de *Persona natural* con *Laptops*: pide solo el Acta, y el resumen dice "Material peligroso: No".
- [ ] Cambiar a *Baterías de litio*: el resumen dice "Sí" y agrega el Manifiesto.
- [ ] Un archivo que no es PDF muestra "El archivo no es un PDF válido".
- [ ] Registrar: abre el comprobante con un código REC nuevo, y la impresión ocupa una sola hoja.
- [ ] **Inventario**: filtros, detalle, editar, eliminar; como Administrador, reactivar.
- [ ] **Movimientos**: una salida mayor al stock se bloquea; una válida descuenta el stock.
- [ ] **Catálogos**: un nombre duplicado muestra el error; una regla repetida muestra el error; desactivar un documento usado por reglas se bloquea.
- [ ] Vista de teléfono (**F12 › icono de teléfono**, 390 px): sin desplazamiento horizontal de la página.
- [ ] **Restablecer datos de la demo** vuelve a los datos de ejemplo.

---

## 11. Equivalencia con el módulo real

La demo concentra en un solo archivo lo que el módulo real reparte en varias capas. Sirve para ubicar en el proyecto real lo que se ve en la demo.

| En la demo | En el módulo real |
|---|---|
| `vistaAcceso`, `iniciarSesion`, `cerrarSesion` | `frontend/public/index.html`, `assets/js/login.js`, `assets/css/login.css`, `services/authService.js` → `POST /api/auth/login`, `/logout` |
| `revisarSesion`, `cerrarSesionPor` | `backend/middlewares/AuthMiddleware.php`, `backend/helpers/Session.php`; avisos en `layout.js` (`motivoDeCierre`) |
| `registrarFallo`, `tiempoBloqueado` | `backend/helpers/LimiteIntentos.php` (por correo e IP, en `backend/storage/intentos`) |
| `abrirCambioClave`, `REQUISITOS_CLAVE` | `frontend/components/layout.js` (ventana Cambiar contraseña) → `PUT /api/auth/password`, validado en `AuthValidator.php` |
| `darDeBaja`, `reactivarMaterial` | `backend/models/RegistroInventario.php` (`fecha_baja`, `id_usuario_baja`, migración 014) |
| `vistaAvances` | No existe en el módulo real: es solo para presentar el proyecto |
| `pintarEstructura`, `render` | `frontend/components/layout.js` (`iniciarPagina`, menú según el rol) |
| `notificar` | `frontend/components/notificaciones.js` |
| `confirmar` | `frontend/components/confirmar.js` |
| `paginar` | `frontend/components/paginacion.js` (`pintarPaginacion`) |
| `escapar`, `cantidad`, `fechaHora`, `insignia…` | `frontend/components/utilidades.js` |
| `vistaInicio` | `pages/inicio.html` + `assets/js/inicio.js` → `GET /api/resumen`, `/api/movimientos` |
| `vistaRecepciones`, `vistaNuevaRecepcion` | `pages/recepciones.html` + `assets/js/recepciones.js` + `services/recepcionService.js` → `GET/POST /api/recepciones` |
| `vistaComprobante` | `pages/comprobante.html` + `assets/js/comprobante.js` → `GET /api/recepciones/{id}`, `/api/documentos/{id}` |
| `vistaInventario`, `abrirDetalle`, `abrirEdicion` | `pages/inventario.html` + `assets/js/inventario.js` + `services/materialService.js` → `/api/materiales` |
| `vistaMovimientos` | `pages/movimientos.html` + `assets/js/movimientos.js` + `services/movimientoService.js` → `/api/movimientos`, `/api/movimientos/salidas` |
| `vistaCatalogos`, `formularioCatalogo`, `formularioRegla`, `cambiarEstado` | `pages/catalogos.html` + `assets/js/catalogos.js` + `services/catalogoService.js` → `/api/categorias`, `/api/subcategorias`, `/api/tipos-material`, `/api/unidades-medida`, `/api/procedencias`, `/api/tipos-documento`, `/api/reglas-documento` |
| `registrarRecepcion`, `registrarSalida`, `exigidos`, `conflictoRegla` | Backend PHP: Controlador → Validador → Servicio → Modelo, con transacciones en MariaDB |
| `ErrorValidacion` | Respuestas `422` (datos inválidos) y `409` (duplicados o conflictos) de la API |
| `bd` + `localStorage` | Base de datos MariaDB `eco_engine` |
| `crearDatosIniciales` | `database/migrations/*.sql` + `database/seeds/datos_iniciales.sql` + `scripts/python/generar_datos_prueba.py` |
| `pdfEnMemoria`, `huellaSha256` | `backend/storage/documentos/` con nombre aleatorio y huella SHA-256 verificada al descargar |
| `styles.css` | `assets/css/estilos.css`, `login.css`, `recepciones.css`, `gestion.css` |

---

*Mantenga este mapa al día: si agrega, renombra o elimina una función o una clase, actualice la fila que le corresponde.*