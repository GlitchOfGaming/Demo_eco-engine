# Cómo abrir la demo de Eco-engine

La demo **no necesita instalación**: no usa XAMPP, PHP, MariaDB ni Python. Solo hace falta un navegador actualizado y conexión a internet, porque Bootstrap se carga desde su CDN.

---

## Requisitos

- Google Chrome, Microsoft Edge o Mozilla Firefox, en una versión reciente.
- Conexión a internet la primera vez que se abre (para Bootstrap 5.3.9).
- Los cinco archivos en **la misma carpeta**:

```
demo/
├── index.html
├── styles.css
├── app.js
├── README.md
└── install.md
```

## Opción 1: doble clic (la más rápida)

1. Guarde los archivos en una carpeta, por ejemplo `Documentos\eco-engine-demo`.
2. Haga doble clic en **`index.html`**. Se abre en su navegador predeterminado.
3. Pulse **Administrador** u **Operador** y luego **Ingresar**.

## Opción 2: con Live Server en VS Code (recomendada para presentar)

1. Abra la carpeta de la demo en VS Code: **File › Open Folder…**
2. Clic derecho sobre `index.html` › **Open with Live Server**. Si no tiene la extensión, búsquela como *Live Server* en Extensiones.
3. Se abre en una dirección como `http://127.0.0.1:5500/index.html`.

## Opción 3: dentro de XAMPP, junto al proyecto

Si quiere mostrarla desde el mismo servidor del proyecto:

1. Copie la carpeta a `C:\xampp\htdocs\eco-engine-demo\`.
2. Con Apache iniciado en XAMPP, abra `http://localhost:8088/eco-engine-demo/`.

Use el puerto que tenga configurado su Apache; en este proyecto es el **8088**.

> Si la copia dentro del repositorio `eco-engine`, póngala en una carpeta aparte, como `docs\demo\`, para que no se mezcle con el `frontend` real.

## Cuentas

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@ecoengine.local` | `Demo2026` |
| Operador/Almacenero | `operador@ecoengine.local` | `Demo2026` |

Son cuentas **solo de la demo**.

## Volver a empezar

Para borrar lo que registró y cargar de nuevo los datos de ejemplo, use el menú del usuario (arriba a la derecha) › **Restablecer datos de la demo**.

Otra forma es borrar los datos del sitio en el navegador: **F12 › Application (Aplicación) › Local storage**, y eliminar la clave `eco-engine-demo:datos:v1`.

## Problemas frecuentes

| Qué pasa | Causa | Solución |
|---|---|---|
| La página se ve sin estilos y los botones no responden | No cargó Bootstrap: sin internet o con el CDN bloqueado | Conéctese a internet y recargue con **Ctrl + F5** |
| Aparece en blanco | JavaScript desactivado o falta `app.js` en la carpeta | Active JavaScript y revise que estén los cinco archivos |
| Los cambios no se guardan al cerrar | Navegación privada o almacenamiento bloqueado | Use una ventana normal. En privado la demo funciona, pero se reinicia al cerrar |
| "Ver PDF" muestra un aviso en lugar del archivo | Es un documento de ejemplo, o se recargó la página | En la demo los PDF solo se abren en la misma sesión en que se cargaron |
| Datos distintos en otro equipo o navegador | Cada navegador guarda su propia copia | Es lo esperado en la demo. El módulo real usa una sola base de datos |

## Imprimir el comprobante

En el comprobante pulse **Imprimir o guardar PDF**. En el diálogo:

- **Destino:** *Guardar como PDF*, o su impresora.
- **Más opciones › Gráficos de fondo:** actívelo para conservar los colores.
- **Encabezados y pies de página:** desactívelo para una hoja más limpia.

El comprobante está diseñado para caber en **una hoja A4**.
