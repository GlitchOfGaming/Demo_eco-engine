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

## Cuentas de la demo

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@ecoengine.local` | `Demo2026` |
| Operador/Almacenero | `operador@ecoengine.local` | `Demo2026` |

En la pantalla de inicio de sesión basta con pulsar el rol y luego **Ingresar**.

Estas cuentas **solo existen en la demo**. No son las contraseñas del módulo real.

## Qué se puede probar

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
- Eliminación lógica. El Administrador puede ver los materiales eliminados y reactivarlos.

### Movimientos
- Registro de **salidas** con control de stock: muestra cuánto quedará y no permite dejar el stock en negativo.
- Historial de entradas y salidas con filtros y paginación.

### Catálogos (solo Administrador)
- Categorías, subcategorías, tipos de material (con la marca de **peligroso**), unidades, procedencias y tipos de documento: crear, editar, desactivar y reactivar.
- **Reglas de documentos**: qué documento exige cada procedencia, *siempre* o *solo con material peligroso*. La demo trae las 10 reglas del módulo, incluida *Persona natural → Manifiesto de residuos peligrosos* para material peligroso.
- Las mismas validaciones del módulo real: nombres duplicados, reglas repetidas o redundantes, un documento que exigen reglas activas, y un registro que depende de otro inactivo.

### Roles
- El **Operador/Almacenero** no ve el menú Catálogos. Si intenta abrirlo por la dirección, ve *Acceso restringido*: en el módulo real la API responde 403.

## Recorrido sugerido para una presentación

1. Entrar como **Operador**.
2. **Nueva recepción** con procedencia *Persona natural* y el material *Baterías de litio*: aparecen el Acta y el Manifiesto como exigidos.
3. Adjuntar los dos PDF, registrar y mostrar el **comprobante**.
4. Ir a **Inventario**, abrir el detalle del material y pulsar **Registrar salida**. Probar una cantidad mayor al stock para ver el aviso.
5. Cerrar sesión y entrar como **Administrador**. En **Catálogos › Reglas de documentos**, crear o desactivar una regla y repetir una recepción para ver el cambio.

Para volver a los datos de ejemplo: menú del usuario › **Restablecer datos de la demo**.

## Diferencias con el módulo real

| Aspecto | Módulo real | Demo |
|---|---|---|
| Datos | MariaDB, con transacciones y restricciones | `localStorage` del navegador |
| Inicio de sesión | Sesión PHP y contraseñas cifradas | Dos cuentas fijas de demostración |
| PDF | Se guardan en `backend/storage/documentos` y se verifica su huella al descargarlos | Se guardan solo en memoria: se pueden abrir mientras la página siga abierta. Los documentos de ejemplo no tienen archivo |
| Cédula o RUC | Validada por la API | Se valida el formato: 10 dígitos, o 13 terminados en 001 |
| Varios usuarios a la vez | Sí | No: cada navegador tiene su propia copia de los datos |
| Reportes, respaldo y datos de prueba | Scripts de `scripts\` | No incluidos |

## Tecnologías

- HTML, CSS y JavaScript sin compilación ni dependencias locales.
- Bootstrap 5.3.9 desde el CDN oficial (jsDelivr), con verificación de integridad (SRI).
- Funciona en Chrome, Edge y Firefox actuales, en escritorio y en el teléfono.
