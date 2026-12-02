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

    1. **Instalar XAMPP** e iniciar **Apache** y **MySQL** desde su panel de control.
    2. **Copiar el proyecto**: poner la carpeta `proyecto_cabanas` (con `frontend` y `backend` adentro) en `C:\xampp\htdocs\`.
    3. **Crear la base de datos**: abrir `http://localhost/phpmyadmin`, entrar a la pestaña **SQL**, pegar todo el contenido de `backend/sql/base_de_datos_completa.sql` y ejecutarlo. El script borra la base `bd_proyecto_acuña` si ya existía, la crea de nuevo y carga los datos de prueba (también sirve para volver al estado inicial).
    4. **Revisar la conexión** en `backend/api/config.php`. Con XAMPP por defecto no hay que cambiar nada:
    ```php
    const DB_HOST = 'localhost';
    const DB_USUARIO = 'root';
    const DB_CLAVE = '';
    const DB_NOMBRE = 'bd_proyecto_acuña';
    ```
    5. **Probar que el backend responde**: abrir `http://localhost/proyecto_cabanas/backend/api/cabanas.php`. Tiene que mostrar las 6 cabañas en formato JSON.
    6. **Abrir el sistema**: `http://localhost/proyecto_cabanas/frontend/index.html`. Hay que abrirlo con esa dirección (no haciendo doble clic en el archivo), porque la página necesita pasar por Apache para llamar a la API.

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
    | `disponibilidad.php` | GET | Cabañas libres entre dos fechas |
    | `reservas.php` | GET, POST, PUT | Listar con filtros, crear, cambiar fechas, cancelar y finalizar (el cliente solo ve y cancela las suyas) |
    | `pagos.php` | GET, POST | Listar con filtros y registrar un pago (genera el comprobante) |
    | `comprobantes.php` | GET | Datos de los comprobantes; con `?id=N&ver=1` abre el archivo del comprobante (el cliente solo ve los suyos) |
    | `reportes.php` | GET | Ocupación e ingresos por cabaña entre dos fechas (encargada) |

    ## Fotos de las cabañas

    Las fotos están en `frontend/img/` como `cabana1.jpg` a `cabana6.jpg`. Los links están definidos al final de `frontend/index.html`, en `fotos_cabanas`, donde cada número es el `id_cabana`. Para cambiar una foto alcanza con reemplazar el archivo o cambiar su link ahí.
