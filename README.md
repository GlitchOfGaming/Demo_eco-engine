# Eco-engine · Demo funcional del módulo

Demostración navegable del **Módulo de Registro de Inventario de Materiales Reciclados (RAEE)** de Eco-engine. Sirve para mostrar cómo se usa el módulo sin instalar XAMPP, PHP ni MariaDB: se abre con doble clic y funciona en el navegador.

> **Es una demo.** Reproduce las pantallas, los roles y las reglas del módulo real, pero no tiene servidor ni base de datos. Los datos se guardan solo en el navegador donde se abre.

---

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Página única que carga Bootstrap 5.3.9, los estilos y la aplicación |
| `styles.css` | Diseño del módulo: paleta sobria, tarjetas, tablas, formularios e impresión del comprobante |
| `app.js` | Toda la lógica de la demo: datos de ejemplo, reglas del módulo, pantallas y navegación |
| `README.md` | Este documento |
| `install.md` | Cómo abrir la demo, paso a paso |
| `MAPA.md` | Mapa del código para mantener la demo |
| `ARQUITECTURA.md` | Arquitectura del módulo real (frontend, API en PHP, MariaDB, seguridad e instalador), para el jurado |
| `.gitattributes` | Normaliza los fines de línea al subir la demo a Git |

## Cuentas de la demo

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@ecoengine.local` | `Demo-2026` |
| Operador/Almacenero | `operador@ecoengine.local` | `Demo-2026` |

En el inicio de sesión, elija el rol con el panel verde (en el teléfono, con el selector de arriba) y pulse **Rellenar** en el recuadro de cuentas de la demo.

Estas cuentas **solo existen en la demo**. La contraseña cumple la misma política del módulo real (mayúscula, minúscula, número y símbolo). En el módulo real, cada instalación define sus propias contraseñas.

## Novedades de esta versión (15/12/2026)

- **Inicio de sesión igual al módulo real**: un formulario por rol con la cortina verde que se desliza, botón para ver la contraseña y aviso de Bloq Mayús.
- **Seguridad que se puede probar**: límite de 5 intentos fallidos, avisos de sesión expirada, usuario desactivado y contraseña cambiada, y **Cambiar contraseña** con su política.
- **Trazabilidad de bajas**: cada material eliminado muestra quién lo eliminó y cuándo.
- **Página «Avances del proyecto»** para el jurado y el público, también visible sin iniciar sesión.

## Qué se puede probar

### Inicio de sesión y seguridad
- **Un formulario por rol**. Si una cuenta entra por el rol que no es suyo, se avisa: "Esta cuenta pertenece al rol…".
- **Límite de intentos**: con 5 contraseñas incorrectas, el correo queda bloqueado 15 minutos, aunque después se escriba bien. La demo muestra el contador y un botón **Desbloquear ahora**, que no existe en el módulo real.
- **La sesión se revalida** en cada pantalla y en cada clic. Se cierra con su aviso si el usuario fue desactivado, si su contraseña cambió o tras 30 minutos sin actividad (8 horas como máximo).
- **Cambiar contraseña** (menú del usuario): los requisitos se marcan al escribir. Si el mismo usuario tiene la demo abierta en otra pestaña, esa pestaña se cierra con «Su contraseña cambió».

### Avances del proyecto
- Cifras, etapas del proyecto, las **8 mejoras de la auditoría de seguridad** (antes y ahora) y los **4 pasos del instalador**.
- Botones **Probar** que llevan a la parte de la demo donde se ve cada mejora, o simulan un caso, por ejemplo "el Administrador desactiva a este usuario".
- Se abre desde el menú **Avances** o, sin iniciar sesión, desde **Ver los avances del proyecto**.

### Inicio
- Indicadores del inventario: materiales activos, disponibles, clasificados y procesados.
- Últimos movimientos y accesos rápidos a **Nueva recepción** y **Registrar salida**.

### Recepciones (entradas con trazabilidad)
- Datos de la entrega: procedencia, quién entrega (nombre, cédula o RUC, teléfono), origen y condiciones. Quien recibe se toma de la sesión.
- Varios materiales por recepción, con clasificación encadenada **categoría › subcategoría › tipo de material**. También se puede **sumar** la entrega a un material que ya está en el inventario.
- **Documentos exigidos por reglas**: al elegir la procedencia, o al agregar un material peligroso, se añaden solos los documentos que exige. El resumen lateral marca cada uno como *Pendiente* o *Adjuntado*.
- Validación de los PDF igual que en el servidor: extensión `.pdf`, firma `%PDF-` y tamaño de hasta 5 MB. Se calcula la **huella SHA-256** de cada archivo.
- **Comprobante** con código único `REC-AAAA-NNNNNN`, listo para imprimir o guardar como PDF en una sola hoja A4.

### Inventario
- Filtros por texto, clasificación, estado y fecha de ingreso.
- Detalle de cada material con sus **recepciones de origen** y su **historial de movimientos**.
- Edición de estado y origen. La clasificación y el stock no se editan, para no romper la trazabilidad.
- Eliminación lógica **con quién y cuándo**: el detalle dice "Este material fue eliminado por … el …". El Administrador puede ver los materiales eliminados y reactivarlos. Los datos de ejemplo traen una baja.

### Movimientos
- Registro de **salidas** con control de stock: muestra cuánto quedará y no permite dejar el stock en negativo.
- Historial de entradas y salidas con filtros y paginación.

### Catálogos (solo Administrador)
- Categorías, subcategorías, tipos de material (con la marca de **peligroso**), unidades, procedencias y tipos de documento: crear, editar, desactivar y reactivar.
- **Reglas de documentos**: qué documento exige cada procedencia, *siempre* o *solo con material peligroso*. La demo trae las 10 reglas del módulo, incluida *Persona natural → Manifiesto de residuos peligrosos* para material peligroso.
- Las mismas validaciones del módulo real: nombres duplicados, reglas repetidas o redundantes, un documento que exigen reglas activas, y un registro que depende de otro inactivo.

### Roles
- El **Operador/Almacenero** no ve el menú Catálogos. Si intenta abrirlo por la dirección, ve *Acceso restringido*: en el módulo real la API responde 403.

## Recorrido sugerido para una presentación (10 minutos)

1. **Avances del proyecto** sin iniciar sesión: presentar las etapas, las 8 mejoras de seguridad y el instalador.
2. **Inicio de sesión**: mostrar la cortina entre los roles. Escribir 5 veces una contraseña incorrecta para ver el bloqueo, y desbloquear.
3. Entrar como **Operador**. **Nueva recepción** con procedencia *Persona natural* y el material *Baterías de litio*: aparecen el Acta y el Manifiesto como exigidos.
4. Adjuntar los dos PDF, registrar y mostrar el **comprobante**.
5. **Inventario**: abrir el detalle del material y pulsar **Registrar salida**. Probar una cantidad mayor al stock para ver el aviso.
6. Cerrar sesión y entrar como **Administrador**. En **Inventario**, marcar *Mostrar también los materiales eliminados* para ver la baja con quién y cuándo.
7. En **Catálogos › Reglas de documentos**, crear o desactivar una regla y repetir una recepción para ver el cambio.
8. En **Avances**, pulsar *Simular: el Administrador desactiva a este usuario* para ver cómo se cierra la sesión.

Para volver a los datos de ejemplo: menú del usuario › **Restablecer datos de la demo**. También restablece las contraseñas a `Demo-2026` y quita los bloqueos.

## Diferencias con el módulo real

| Aspecto | Módulo real | Demo |
|---|---|---|
| Datos | MariaDB, con transacciones y restricciones | `localStorage` del navegador |
| Inicio de sesión | Sesión PHP y contraseñas cifradas con `password_hash` | Dos cuentas de demostración; la contraseña se guarda en el navegador sin cifrar |
| Límite de intentos | Por correo y por dirección IP, en el servidor | Por correo, en el navegador; se puede desbloquear con un botón |
| Sesión | Se revalida en el servidor en cada petición | Se revalida en el navegador en cada pantalla y clic; las simulaciones de Avances provocan cada caso |
| Protección de archivos, Excel, modo producción y CSRF (H1, H6, H7, H8) | Apache y PHP | No aplica: la página Avances las explica |
| PDF | Se guardan en `backend/storage/documentos` y se verifica su huella al descargarlos | Se guardan solo en memoria: se pueden abrir mientras la página siga abierta. Los documentos de ejemplo no tienen archivo |
| Cédula o RUC | Validada por la API | Se valida el formato: 10 dígitos, o 13 terminados en 001 |
| Varios usuarios a la vez | Sí | No: cada navegador tiene su propia copia de los datos |
| Reportes, respaldo y datos de prueba | Scripts de `scripts\` | No incluidos |

## Tecnologías

- HTML, CSS y JavaScript sin compilación ni dependencias locales.
- Bootstrap 5.3.9 desde el CDN oficial (jsDelivr), con verificación de integridad (SRI).
- Funciona en Chrome, Edge y Firefox actuales, en escritorio y en el teléfono.