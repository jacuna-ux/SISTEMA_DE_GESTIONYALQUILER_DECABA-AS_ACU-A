# Sistema de Gestión y Alquiler de Cabañas — Cabañas Anda Collo (Pehuen Co)

Sistema web para administrar el alquiler de las seis cabañas del complejo Cabañas Anda Collo, en Pehuen Co. La encargada gestiona cabañas, clientes, reservas y pagos. Los clientes pueden crear su cuenta, ver la disponibilidad, reservar y seguir sus pagos.

## Tecnologías

| Parte | Tecnología |
| --- | --- |
| Base de datos | MySQL (6 tablas, claves primarias y foráneas) |
| Backend (API) | PHP con `mysqli`, respuestas en JSON |
| Frontend | HTML, CSS y JavaScript (`fetch` para llamar a la API) |
| Servidor local | XAMPP (Apache + MySQL) |

## Estructura del proyecto

```
proyecto_cabanas/
├── frontend/
│   ├── index.html          Pantallas del sistema
│   ├── style.css           Estilos
│   ├── js/
│   │   ├── api.js          Llamadas a la API con fetch
│   │   └── app.js          Lógica de las pantallas
│   └── img/                Una foto por cabaña (cabana1.jpg ... cabana6.jpg)
└── backend/
    ├── api/                Archivos PHP (uno por recurso)
    ├── comprobantes/       Archivos de los comprobantes de pago
    └── sql/
        └── base_de_datos_completa.sql   Crea la base, las tablas y los datos de prueba
```

## Funcionalidades

### Visitante
- Ve la portada, el catálogo de cabañas con sus fotos y los pasos para reservar.
- Inicia sesión o crea su cuenta de cliente desde el mismo inicio (pestañas "Ingresar" y "Crear cuenta"). Al registrarse entra directo al sistema.

### Cliente
- Consulta la disponibilidad de las cabañas entre dos fechas.
- Reserva una cabaña (la reserva queda **Pendiente** hasta que se paga la seña).
- Ve sus reservas, puede cancelarlas y ve cuánto le falta pagar.
- Ve sus pagos y abre el comprobante de cada uno.

### Encargada
- **ABM de cabañas** y **ABM de clientes** (alta, modificación y baja).
- Asigna o quita el rol de encargada/o a otra persona, confirmando con su contraseña.
- Crea, modifica (cambio de fechas), cancela y finaliza reservas. Filtra reservas por estado, cabaña y fechas.
- Registra pagos. Cada pago genera su comprobante.
- Control general de pagos, con filtro por fechas y método de pago.
- Reportes de ocupación e ingresos por cabaña, con filtro por rango de fechas.

## Reglas del sistema

- No se puede reservar una cabaña en fechas que se superponen con otra reserva vigente.
- La reserva guarda el precio por noche y el monto total al momento de reservar. Si después cambia el precio de la cabaña, las reservas ya hechas no cambian.
- Estados de una reserva: Pendiente, Confirmada, Finalizada y Cancelada.
- El primer pago confirma la reserva. Un pago no puede superar el saldo pendiente.
- Una reserva se finaliza solo si está confirmada, totalmente pagada y ya pasó su fecha de egreso.
- No se puede borrar una cabaña ni un cliente que tenga reservas.
- Las contraseñas se guardan con `password_hash` y se comprueban con `password_verify`. La sesión se maneja con sesiones de PHP.
- Cada pago genera siempre un comprobante: se crea el registro en la tabla `comprobante` y el archivo en `backend/comprobantes/`. El archivo es una página que se puede imprimir o guardar como PDF desde el navegador.

## Modelo de datos

| Tabla | Qué guarda | Claves |
| --- | --- | --- |
| `rol` | Tipos de usuario (1 Encargada, 2 Cliente) | PK `id_rol` |
| `usuario` | Encargada y clientes | PK `id_usuario`, FK `id_rol`, únicos `dni` y `nombre_usuario` |
| `cabana` | Cabañas, capacidad, equipamiento y precio por noche | PK `id_cabana`, único `nombre_identificador` |
| `reserva` | Reservas con fechas, estado, precio y monto total | PK `id_reserva`, FK `id_usuario`, FK `id_cabana` |
| `pago` | Pagos de cada reserva | PK `id_pago`, FK `id_reserva` |
| `comprobante` | Comprobante de cada pago | PK `id_comprobante`, FK `id_pago` (único) |

Relaciones: un rol tiene muchos usuarios; un usuario hace muchas reservas; una cabaña tiene muchas reservas; una reserva tiene muchos pagos; un pago tiene un comprobante.

## Instalación y prueba (con XAMPP)

### Requisitos
- Windows con **XAMPP** (Apache, PHP y MySQL). Descarga: https://www.apachefriends.org
- Un navegador (Chrome, Edge o Firefox).

### Pasos
1. **Iniciar los servicios**: abrir el panel de control de XAMPP y apretar **Start** en **Apache** y en **MySQL**. Los dos tienen que quedar en verde.
2. **Copiar el proyecto**: descargar el repositorio (botón verde *Code* → *Download ZIP*), descomprimirlo y poner la carpeta `proyecto_cabanas` (con `frontend` y `backend` adentro) en `C:\xampp\htdocs\`. El nombre de la carpeta no debe tener espacios ni la letra ñ.
3. **Crear la base de datos**:
   1. Abrir `http://localhost/phpmyadmin`.
   2. Entrar a la pestaña **SQL**.
   3. Pegar todo el contenido de `backend/sql/base_de_datos_completa.sql` y apretar **Continuar**.

   El script borra la base `bd_proyecto_acuña` si ya existía (`DROP DATABASE IF EXISTS`), la crea de nuevo con sus 6 tablas y carga los datos de prueba. Sirve también para volver al estado inicial.
4. **Revisar la conexión** en `backend/api/config.php`. Con XAMPP por defecto no hay que cambiar nada:
   ```php
   const DB_HOST = 'localhost';
   const DB_USUARIO = 'root';
   const DB_CLAVE = '';
   const DB_NOMBRE = 'bd_proyecto_acuña';
   ```
5. **Probar que el backend responde**: abrir `http://localhost/proyecto_cabanas/backend/api/cabanas.php`. Tiene que mostrar las 6 cabañas en formato JSON.
6. **Abrir el sistema**: `http://localhost/proyecto_cabanas/frontend/index.html`. Hay que abrirlo con esa dirección y no con doble clic en el archivo, porque la página necesita pasar por Apache para llamar a la API.
7. **Iniciar sesión** con alguno de los usuarios de la tabla de abajo.

### Problemas frecuentes
| Problema | Solución |
| --- | --- |
| "Failed to fetch" o "Not Found" | Abrir la página con `http://localhost/...` y revisar que el nombre de la carpeta en `htdocs` sea el de la URL |
| Error de conexión a la base | Verificar que MySQL esté en verde en XAMPP y que el script SQL se haya ejecutado |
| Los datos quedaron cambiados | Volver a ejecutar el script SQL en phpMyAdmin |

## Roles y validación de la encargada

El sistema tiene dos roles (tabla `rol`): **Encargada** (id 1) y **Cliente** (id 2). Quien se registra por su cuenta siempre queda como Cliente.

La encargada puede darle el rol de encargada/o a un cliente (o quitárselo a otra encargada) desde **Clientes → botón "Hacer encargada/o"** (o "Quitar rol" en la tabla de encargadas). Para que el cambio sea válido el sistema aplica estas validaciones:
- Solo una encargada puede hacerlo; si no, responde 403.
- La encargada tiene que **confirmar con su propia contraseña**, que se compara con `password_verify`.
- Una encargada no puede quitarse su propio rol, así siempre queda al menos una.
- No se puede asignar el rol a quien ya lo tiene ni quitarlo a quien no lo tiene.
- El rol se vuelve a leer de la base en cada pedido, así que el cambio se nota enseguida, sin cerrar sesión.

## Validaciones

Se validan en el **frontend** (atributos `required`, `pattern`, `min`, `max`, `type="date"`) para avisar rápido, y otra vez en el **backend** (PHP), que es el que realmente decide.

**Datos personales**
- Nombre y apellido: de 2 a 50 caracteres, solo letras (admite espacios, puntos, apóstrofes y guiones).
- DNI: 7 u 8 números, sin puntos. No se puede repetir.
- Teléfono (opcional): de 6 a 20 caracteres, solo números, espacios y `+ - ( )`.
- Email (opcional): formato válido, hasta 100 caracteres.

**Usuario y contraseña**
- Usuario: de 4 a 30 caracteres (letras sin tildes, números, punto, guion o guion bajo), sin espacios. No se puede repetir.
- Contraseña: de 6 a 72 caracteres, con al menos una letra y un número. Se guarda con `password_hash`.
- Las contraseñas generadas por el sistema cumplen siempre esta regla.
- Si el usuario o la contraseña son incorrectos, el sistema no aclara cuál de los dos falló.

**Fechas y reservas**
- Las fechas tienen que tener formato `AAAA-MM-DD` y ser reales (no existe el 31 de febrero).
- El egreso tiene que ser posterior al ingreso.
- El ingreso no puede ser anterior a hoy.
- Una estadía no puede superar las 30 noches.
- No se puede reservar una cabaña que ya está reservada en esas fechas.
- Un pago no puede superar el saldo pendiente, y al cambiar fechas el nuevo total no puede ser menor a lo ya pagado.

## Usuarios de prueba

| Rol | Usuario | Contraseña |
| --- | --- | --- |
| Encargada | `encargada` | `encargada123123` |
| Cliente | `cliente1` a `cliente5` | `cliente2026` |

Datos de prueba cargados: 2 roles, 1 encargada, 5 clientes, 6 cabañas, 7 reservas (en los cuatro estados), 7 pagos y 7 comprobantes.

## Cómo probar el sistema

1. Entrar como `cliente1`, consultar la disponibilidad y hacer una reserva. Probar una reserva con fechas que se superponen: el sistema la rechaza.
2. Salir y entrar como `encargada`.
3. En **Cabañas** y **Clientes**: crear, modificar y borrar un registro. Probar borrar una cabaña con reservas: el sistema no lo permite.
4. En **Reservas (Sistema)**: cobrar la reserva nueva con el botón de cobro, ver cómo pasa a Confirmada y probar los filtros.
5. En **Pagos (General)**: ver el pago nuevo y abrir su comprobante con el enlace "Ver".
6. En **Reportes**: elegir un rango de fechas y generar el reporte de ocupación e ingresos.

## API

Todas las rutas están en `backend/api/` y devuelven JSON. Para usarlas hay que haber iniciado sesión, salvo el login, el registro y la lista de cabañas (`GET cabanas.php`), que ven también los visitantes.

| Archivo | Métodos | Qué hace |
| --- | --- | --- |
| `login.php` | POST, GET, DELETE | Iniciar sesión, ver el usuario actual y cerrar sesión |
| `registro.php` | POST | Crear una cuenta de cliente y entrar |
| `cabanas.php` | GET, POST, PUT, DELETE | Listar, crear, modificar y borrar cabañas (crear, modificar y borrar: encargada) |
| `clientes.php` | GET, POST, PUT, DELETE | ABM de clientes (encargada) |
| `encargados.php` | GET, PUT | Lista de encargadas y asignación o retiro del rol, confirmando con la contraseña (encargada) |
| `disponibilidad.php` | GET | Cabañas libres entre dos fechas |
| `reservas.php` | GET, POST, PUT | Listar con filtros, crear, cambiar fechas, cancelar y finalizar (el cliente solo ve y cancela las suyas) |
| `pagos.php` | GET, POST | Listar con filtros y registrar un pago (genera el comprobante) |
| `comprobantes.php` | GET | Datos de los comprobantes; con `?id=N&ver=1` abre el archivo del comprobante (el cliente solo ve los suyos) |
| `reportes.php` | GET | Ocupación e ingresos por cabaña entre dos fechas (encargada) |

## Fotos de las cabañas

Las fotos están en `frontend/img/` como `cabana1.jpg` a `cabana6.jpg`. Los links están definidos al final de `frontend/index.html`, en `fotos_cabanas`, donde cada número es el `id_cabana`. Para cambiar una foto alcanza con reemplazar el archivo o cambiar su link ahí.
