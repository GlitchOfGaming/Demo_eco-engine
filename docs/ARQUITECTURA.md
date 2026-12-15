# Arquitectura · Eco-engine

**Módulo de Registro de Inventario de Materiales Reciclados (RAEE)**

---

## 1. Resumen

> Actualizado el 14/12/2026: incluye las correcciones de la auditoría de seguridad (H1 a H8), la migración 014 y el instalador `instalar.bat`.

Eco-engine sigue una arquitectura **Frontend + API**. El frontend son páginas HTML con JavaScript que se ejecutan en el navegador y piden los datos a una **API REST en PHP**, que siempre responde en JSON. La API está organizada en capas al estilo **MVC**: rutas, controladores, validadores, servicios y modelos. Debajo hay una base **MariaDB**. Todo corre en un solo servidor Apache (XAMPP), así que el frontend y la API comparten el mismo origen y no hace falta configurar CORS.

---

## 2. Diagrama

```mermaid
flowchart TB
    %% Eco-engine · Arquitectura: frontend + API REST en un mismo servidor Apache (XAMPP)

    U(["👤 Administrador / Operador-Almacenero"])

    subgraph NAV["🖥️ Navegador web · frontend/"]
        FE["pages/ + assets/css<br/>pantallas HTML y estilos"]
        JS["assets/js + components/<br/>lógica de cada pantalla · texto escapado"]
        SV["services/api.js<br/>fetch → JSON"]
    end

    CDN[("☁️ CDN jsDelivr<br/>Bootstrap 5.3.9 con SRI")]

    subgraph API["⚙️ Servidor XAMPP · backend/ · API REST en PHP 8.5 (MVC propio)"]
        AP["Apache 2.4 + .htaccess<br/>solo backend/public es accesible<br/>docs, scripts, database y .git bloqueados"]
        IDX["public/index.php → core/App<br/>origen permitido · cuerpo ≤ 1 MB"]
        RT["core/Router + routes/api.php"]
        MW["middlewares/<br/>auth (sesión revalidada) · rol"]
        CT["controllers/"]
        VL["validators/"]
        SE["services/<br/>reglas del negocio · transacciones<br/>límite de intentos"]
        MO["models/<br/>SQL con PDO preparado"]
    end

    ENV[/"🔒 backend/.env<br/>modo producción · fuera de Git"/]

    subgraph DATOS["💾 Almacenamiento"]
        DB[("MariaDB 10.11<br/>eco_engine · 13 tablas + 1 vista<br/>eco_user: SELECT, INSERT, UPDATE, SHOW VIEW")]
        PDF[("storage/documentos<br/>PDF · nombre aleatorio + SHA-256")]
        LOG[("storage/logs<br/>registro de eventos")]
        INT[("storage/intentos<br/>intentos fallidos de inicio de sesión")]
    end

    subgraph SCR["🧰 Instalación y soporte"]
        INS["instalar.bat<br/>requisitos · librerías · .env · base de datos"]
        IN["scripts/instalar_bd.bat<br/>migraciones 001–014 · datos iniciales<br/>contraseñas propias · eco_user"]
        PY["scripts/python · Faker · openpyxl<br/>datos de prueba y reporte Excel"]
        BK["scripts/respaldar_bd.bat<br/>mysqldump + copia de PDF"]
    end

    GH[("☁️ GitHub<br/>código fuente")]

    U --> FE --> JS --> SV
    FE -. "descarga CSS y JS" .-> CDN
    SV -- "HTTP · JSON · cookie HttpOnly" --> AP
    PY -- "HTTP · JSON · misma API" --> AP

    AP --> IDX --> RT --> MW --> CT
    CT --> VL
    CT --> SE --> MO
    ENV -. "configuración" .-> IDX

    MO -- "PDO · usuario eco_user" --> DB
    SE -- "guarda y verifica" --> PDF
    SE -- "auditoría" --> LOG
    SE -- "cuenta y bloquea" --> INT

    INS --> IN --> DB
    INS -. "crea" .-> ENV
    BK --> DB
    BK --> PDF

    API -. "git push · sin .env, PDF, logs ni respaldos" .-> GH
```

**Así viaja una petición**, por ejemplo al registrar una salida:
1. La pantalla Movimientos envía `POST /api/movimientos/salidas` con `fetch`.
2. Apache dirige la petición a `public/index.php`. `core/App` rechaza con **403** un cambio que viene de otro sitio (cabecera `Origin` distinta) y `Request` rechaza con **413** un cuerpo JSON de más de 1 MB.
3. El `Router` busca la ruta y el middleware `auth` revalida la sesión: el usuario debe seguir activo, su contraseña no debe haber cambiado, la sesión no debe pasar de 8 horas ni de 30 minutos sin actividad.
4. El controlador pasa los datos al validador y luego al servicio.
5. El servicio abre una transacción, descuenta el stock y guarda el movimiento con el modelo.
6. La API responde `{ ok, mensaje, data }` y la pantalla muestra el resultado, siempre como texto escapado.

---

## 3. Capas

| Capa | Tecnología | Dónde está | Responsabilidad |
|---|---|---|---|
| **Presentación** | HTML5, CSS3, Bootstrap 5.3.9 | `frontend/public/index.html` (login), `frontend/pages/`, `frontend/assets/css/` | Mostrar las pantallas: login, inicio, recepciones, comprobante, inventario, movimientos y catálogos. |
| **Lógica de pantalla** | JavaScript (módulos ES, sin frameworks) | `frontend/assets/js/`, `frontend/components/` | Validar los formularios antes de enviarlos, pintar tablas y paginación, y mostrar los avisos. Todo dato del usuario pasa por `escaparHtml` antes de mostrarse. `layout.js` traduce el motivo del cierre de sesión en el aviso del login. |
| **Cliente de la API** | JavaScript (`fetch`) | `frontend/services/` | Un archivo por recurso (`materialService.js`…). Solo `api.js` sabe hacer peticiones y cómo manejar los errores. |
| **Entrada y rutas** | PHP 8.5, Apache `.htaccess` | `.htaccess` de la raíz, `backend/public/index.php`, `backend/core/`, `backend/routes/api.php` | Recibir cada petición, aplicar las cabeceras de seguridad, rechazar los cambios de otro origen y los cuerpos de más de 1 MB, y llevarla a su controlador. |
| **Seguridad de acceso** | PHP | `backend/middlewares/`, `backend/helpers/Session.php`, `backend/helpers/LimiteIntentos.php` | Exigir sesión (`auth`) y rol (`rol:Administrador`), con cookie HttpOnly. La sesión se revalida en cada petición (usuario activo, huella de la contraseña, 8 horas como máximo, 30 minutos de inactividad). El inicio de sesión se bloquea 15 minutos tras 5 fallos por correo e IP, o 20 por IP. |
| **Controladores** | PHP | `backend/controllers/` | Leer la petición, llamar al validador y al servicio, y responder en JSON. No contienen reglas del negocio. |
| **Validación** | PHP | `backend/validators/` | Revisar los datos recibidos: obligatorios, formatos, longitudes y cédula o RUC. |
| **Lógica del negocio** | PHP | `backend/services/` | Las reglas del módulo: documentos exigidos, stock que no queda negativo, código `REC-AAAA-NNNNNN` y transacciones. |
| **Acceso a datos** | PHP + PDO | `backend/models/`, `backend/core/Database.php` | Todo el SQL del módulo, siempre con consultas preparadas. |
| **Datos** | MariaDB 10.11 (InnoDB) | `database/migrations/`, `database/seeds/` | Guardar la información con claves foráneas y restricciones `CHECK` que la protegen aunque se intente saltar la API. |
| **Archivos** | Sistema de archivos | `backend/storage/documentos/`, `backend/storage/logs/`, `backend/storage/intentos/` | Los PDF de respaldo, el registro de eventos y los intentos fallidos de inicio de sesión, bloqueados para el navegador. |
| **Instalación** | Batch, PowerShell y PHP (Windows) | `instalar.bat`, `scripts/instalar_bd.bat`, `scripts/powershell/`, `scripts/php/` | Revisar los requisitos, instalar las librerías de Python, crear `backend/.env`, crear la base con contraseñas propias y el usuario `eco_user` con permisos mínimos. |
| **Soporte** | Python 3, Batch (Windows) | `scripts/` | Respaldar la base, generar datos de prueba y el reporte en Excel (con los textos guardados como texto, sin fórmulas). |

---

## 4. Estructura de carpetas

```text
eco-engine/
├── index.html                  Redirige al inicio de sesión
├── instalar.bat                Instalador: requisitos, librerías, .env y base de datos
├── .htaccess                   Bloquea .git, .sql, .md, .bat, .py, .log y listados de carpetas
├── backend/                    API REST en PHP
│   ├── public/                 Única carpeta visible desde el navegador (index.php)
│   ├── core/                   Arranque (App), Router, Request, Response, conexión PDO, lectura del .env
│   ├── routes/                 api.php: todas las rutas y sus middlewares
│   ├── middlewares/            Autenticación y control por rol
│   ├── controllers/            Un controlador por recurso: recepciones, materiales, catálogos…
│   ├── validators/             Reglas de validación de cada formulario
│   ├── services/               Reglas del negocio y transacciones
│   ├── models/                 Consultas SQL a cada tabla
│   ├── helpers/                Sesión segura, límite de intentos y registro de eventos (Logger)
│   ├── config/                 config.php: arma la configuración a partir del .env
│   ├── storage/                documentos/ (PDF), logs/ e intentos/ — fuera de Git
│   └── .env.example            Plantilla de configuración, sin valores reales
├── frontend/
│   ├── public/                 index.html: inicio de sesión
│   ├── pages/                  Las demás pantallas del módulo
│   ├── assets/css/             Estilos propios sobre Bootstrap
│   ├── assets/js/              Un script por pantalla
│   ├── components/             Piezas reutilizables: menú, avisos, paginación, confirmación, formatos
│   └── services/               Llamadas a la API, una por recurso
├── database/
│   ├── migrations/             001 a 013: creación de las tablas; 014: vista de conciliación, bajas con quién y cuándo, nombres únicos
│   └── seeds/                  datos_iniciales.sql: roles, usuarios, catálogos y reglas
├── scripts/                    Bloqueada para el navegador (.htaccess)
│   ├── php/                    hash_contrasena.php y crear_usuario_bd.php (los usa el instalador)
│   ├── powershell/             crear_env.ps1: crea backend/.env pidiendo la contraseña sin mostrarla
│   ├── python/                 Datos de prueba y reporte Excel (usan la API)
│   ├── reportes/               Excel generados — fuera de Git
│   ├── respaldos/              Copias de la base y de los PDF — fuera de Git
│   └── *.bat                   Instalar la base, respaldar y generar con doble clic
└── docs/                       Documentación y plantilla del acta de entrega-recepción. Bloqueada para el navegador
```

---

## 5. Servicios externos

| Servicio | Para qué | Credenciales |
|---|---|---|
| **CDN jsDelivr** | Descargar Bootstrap 5.3.9 (CSS y JS) en el navegador. Cada enlace tiene su huella `integrity` (SRI): si el archivo del CDN fuera alterado, el navegador no lo carga. | No usa. |
| **GitHub** | Guardar el código fuente y su historial de cambios. | Las del usuario de Git, en su equipo; no están en el proyecto. |
| **PyPI** (solo al instalar) | Descargar las librerías de Python Faker y openpyxl. | No usa. |

El módulo **no usa** servicios de correo, pagos, mapas, almacenamiento en la nube ni IA. La base de datos, los PDF y los registros quedan en el propio servidor.

**Dónde se configuran las credenciales:**

| Credencial | Dónde está | Protección |
|---|---|---|
| Usuario y contraseña de la base (`DB_USER`, `DB_PASS`) y demás configuración | `backend/.env` | La crea el instalador (`crear_env.ps1`) pidiendo la contraseña dos veces sin mostrarla: 12 a 64 caracteres, con mayúscula, minúscula, número y símbolo. Está en `.gitignore` y Apache bloquea su acceso. En el repositorio solo está `backend/.env.example`, sin valores y en modo producción. |
| Permisos del usuario de la base | MariaDB | El instalador (`crear_usuario_bd.php`) crea o actualiza `eco_user` con la contraseña del `.env` y solo `SELECT, INSERT, UPDATE, SHOW VIEW` sobre `eco_engine`. El módulo nunca borra filas: las bajas son lógicas. |
| Contraseña de `root` de MariaDB | En ningún archivo | `instalar_bd.bat` la pide sin mostrarla, la pasa por variable de entorno y la borra al terminar. |
| Correo y contraseña del usuario en los scripts de Python | En ningún archivo | Se piden al ejecutar el script, la contraseña sin mostrarla (`getpass`). |
| Contraseñas de los usuarios del módulo | Tabla `usuario`, solo como hash bcrypt | Cada instalación define las suyas en el instalador, con la política del módulo (8+, mayúscula, minúscula, número y símbolo). Nunca se guardan en texto ni salen en las respuestas de la API. |

---

## 6. Decisiones

**1. API en PHP propio con capas MVC, sin framework.**
Elegí PHP porque XAMPP lo trae listo y es el entorno del centro de acopio, sin instalar nada más. No usé Laravel porque añade Composer, cientos de archivos de dependencias y mucha "magia" que tendría que defender sin conocer por dentro. Con un MVC propio puedo explicar cada paso de una petición, desde `index.php` hasta la consulta SQL. Lo que pierdo son herramientas ya hechas, como migraciones automáticas o un ORM, y por eso las migraciones son archivos SQL numerados.

**2. Frontend separado que consume la API, en lugar de páginas generadas con PHP.**
Al separar el frontend, la API es la única puerta a los datos y todas las reglas viven en un solo lugar. Eso me permitió que los scripts de Python (datos de prueba y reporte Excel) usen **la misma API** que las pantallas, en lugar de escribir directo en la base: los datos de prueba pasan por las mismas validaciones, transacciones y reglas de documentos que un registro real.

**3. JavaScript sin frameworks y Bootstrap, sin React ni Vue.**
Son siete pantallas de formularios y tablas. React o Vue exigen Node.js y compilar el proyecto antes de cada cambio. Con módulos ES el navegador ejecuta los archivos tal como están y basta copiar la carpeta en `htdocs`. Bootstrap me da un diseño adaptable a celular y tableta, y lo personalicé con una paleta sobria en `estilos.css`.

**4. MariaDB con claves foráneas, restricciones `CHECK` y transacciones.**
La trazabilidad no puede depender solo de que el código no tenga errores. Por eso la base también impide un stock negativo, una salida sin destino o una entrada sin recepción, aunque alguien escriba directamente en ella. Todas las claves foráneas usan `RESTRICT`: los registros se desactivan, nunca se borran, y el historial no se pierde.

**5. PDF en el disco con nombre aleatorio y huella SHA-256, y no dentro de la base.**
Guardar los PDF como `BLOB` haría la base muy pesada y lentos sus respaldos. En la base solo guardo los datos del archivo y su huella SHA-256. El archivo se guarda en `storage/documentos` con un nombre aleatorio y Apache bloquea su acceso directo. Solo se descarga a través de la API, con sesión, y si la huella no coincide la API no lo entrega, porque eso significa que fue alterado.

**6. Sesión con cookie HttpOnly en lugar de tokens JWT.**
El frontend y la API están en el mismo servidor, así que una sesión de PHP es más simple y más segura para este caso. La cookie no se puede leer desde JavaScript, el identificador cambia al iniciar sesión y la sesión se cierra tras 30 minutos sin actividad (valor configurable en el `.env`). Con JWT tendría que guardar el token en el navegador y resolver cómo invalidarlo al cerrar sesión.

Tras la auditoría, la sesión guarda además una **huella de la contraseña** y la hora de inicio. En cada petición se comprueba contra la base: si el Administrador desactiva al usuario o la contraseña cambia, la sesión se cierra en la siguiente acción, con un aviso claro en el login. La duración máxima es de 8 horas.

**7. Límite de intentos en archivos y no en una tabla.**
Los intentos fallidos se guardan en `backend/storage/intentos`, un archivo por correo e IP con su huella SHA-256 como nombre. No usé una tabla porque `eco_user` no tiene permiso `DELETE` (a propósito) y porque así el límite funciona aunque la base esté lenta. El bloqueo es de 15 minutos tras 5 fallos del mismo correo desde la misma IP, o 20 desde la misma IP.

**8. Un instalador `.bat` en lugar de instrucciones manuales.**
El programador que recibe el proyecto trabaja en Windows con XAMPP. `instalar.bat` hace los pasos en orden y se puede volver a ejecutar sin riesgo: no reemplaza un `.env` existente ni borra una base existente. Las contraseñas nunca pasan por la línea de comandos, para que no queden visibles en la lista de procesos.

---

## 7. Preguntas de jurado

> Revisión de la arquitectura realizada con apoyo de IA (Claude), actuando como jurado.

**1. Si el módulo es para un centro de acopio, ¿qué pasa si no hay Internet?**
La API, la base y los PDF funcionan sin Internet, porque todo corre en el servidor local. Lo único que depende de Internet es Bootstrap, que se descarga del CDN. Sin conexión, las pantallas siguen funcionando pero pierden el diseño, y las ventanas emergentes y los menús desplegables de Bootstrap dejan de responder. Lo dejé registrado como problema: la solución es tener una copia local de Bootstrap en `frontend/assets/vendor/` como respaldo.

**2. ¿Por qué validar los datos dos veces, en el navegador y en la API? ¿No es lógica repetida?**
Es repetida a propósito, y cada validación tiene un fin distinto. La del navegador es **para el usuario**: le marca el error antes de enviar el formulario. La de la API es **la que protege los datos**: cualquiera podría saltarse el navegador y enviar peticiones directas. Hay una tercera barrera, las restricciones `CHECK` de la base. El riesgo real es que las tres capas dejen de coincidir si se cambia una regla, como el límite de 5 MB o el formato de la cédula, en un solo lugar. Lo anoté como problema.

**3. ¿Cómo impide que alguien abra un PDF o el archivo `.env` escribiendo la ruta en el navegador?**
El `.htaccess` de `backend/` responde **403 Prohibido** a cualquier ruta que no empiece por `public/`. Así el código, el `.env`, los registros y los PDF nunca se sirven directamente. Además, si `mod_rewrite` no estuviera activo, una segunda regla bloquea por extensión los `.env`, `.log`, `.sql` y `.pdf`. Los PDF tienen nombres aleatorios y solo se descargan con `GET /api/documentos/{id}`, que exige sesión y verifica la huella SHA-256. Tras la auditoría, el `.htaccess` de la raíz y los de `database/`, `scripts/` y `docs/` también bloquean los scripts SQL, la carpeta `.git` y la documentación interna.

### Problemas encontrados

| # | Problema | Tipo | Detalle |
|---|---|---|---|
| 1 | **Bootstrap depende de Internet** | Dependencia externa | Sin conexión, las pantallas pierden el diseño y los componentes interactivos. |
| 2 | **Reglas repetidas en tres capas** | Lógica repetida | El límite de 5 MB, el formato de cédula o RUC y los estados del material están en el JavaScript, en los validadores PHP y en las restricciones `CHECK`. Un cambio en un solo lugar las desincroniza. |
| 3 | **SQL fuera de la capa de modelos** | Responsabilidades mezcladas | `SaludController.php` ejecuta `SELECT 1` directamente para comprobar la conexión. Es el único caso, y no recibe datos del usuario, pero rompe la regla de que todo el SQL vive en `models/`. |
| 4 | ~~Usuarios iniciales con contraseña predeterminada~~ | Credenciales | **Resuelto (H3).** El instalador obliga a definir una contraseña propia para cada usuario inicial, con la política del módulo. |

No se encontraron credenciales escritas en el código: la configuración sensible se lee siempre de `backend/.env`.

### Issues registrados (etiqueta `arquitectura`)

- [ ] Copia local de Bootstrap como respaldo cuando no hay Internet
- [ ] Centralizar o documentar las reglas que se validan en tres capas
- [ ] Mover la consulta de `SaludController` a un modelo
- [x] Contraseñas iniciales propias: las define el instalador (resuelto de otra forma, sin cambio obligatorio en el primer ingreso)

---

## 8. Seguridad: auditoría de diciembre de 2026

Se revisó el código completo y se encontraron 8 problemas. Cada uno se confirmó primero con una prueba en el módulo, se corrigió y se volvió a probar.

| # | Problema | Dónde se corrigió |
|---|---|---|
| H1 | Archivos internos descargables desde el navegador (`.sql`, `.git`, `docs`) | `.htaccess` de la raíz y de `database/`, `scripts/` y `docs/` |
| H2 | La sesión no se revalidaba: un usuario desactivado o con la contraseña cambiada seguía trabajando | `AuthMiddleware.php`, `Session.php`, `AuthService.php`; avisos en `layout.js` y `login.js` |
| H3 | Contraseñas iniciales iguales en todas las instalaciones | `instalar_bd.bat` + `scripts/php/hash_contrasena.php` |
| H4 | Intentos de inicio de sesión sin límite | `helpers/LimiteIntentos.php`, configurado en `config.php` (`acceso`) |
| H5 | Nombres de catálogos con código HTML que alteraban los botones (XSS) | `catalogos.js`, `inventario.js`, `utilidades.js` (`escaparHtml`) |
| H6 | Datos que empezaban con `=` se volvían fórmulas en el Excel | `scripts/python/generar_reporte.py` (`celda_dato`) |
| H7 | La plantilla `.env.example` venía en modo desarrollo | `backend/.env.example` (`APP_ENV=production`, `APP_DEBUG=false`) |
| H8 | Cambios aceptados desde otra página (CSRF) y cuerpos de cualquier tamaño | `core/App.php` (comprobación de `Origin`) y `core/Request.php` (límite de 1 MB) |