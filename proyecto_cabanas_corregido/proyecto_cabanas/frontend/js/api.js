// api.js: funciones para comunicarse con el servidor (PHP) usando fetch.
// Las funciones de acá las usa app.js para pedir y enviar datos.

// Carpeta donde están los archivos PHP del servidor (en backend/api, un nivel arriba de frontend).
const API = '../backend/api/';

// Arma el texto de parámetros para la URL. Ejemplo: {id: 3} queda "?id=3".
function armarQuery(params) {
  let partes = [];
  for (let clave in params) {
    partes.push(encodeURIComponent(clave) + '=' + encodeURIComponent(params[clave]));
  }
  if (partes.length > 0) {
    return '?' + partes.join('&');
  }
  return '';
}

// Hace la llamada al servidor con fetch y devuelve los datos ya convertidos de JSON.
// Si el servidor responde con error, lanza un Error con el mensaje para que lo atrape .catch().
function llamar(archivo, metodo, cuerpo, params) {
  let opciones = {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  };
  if (cuerpo) {
    opciones.body = JSON.stringify(cuerpo);
  }
  return fetch(API + archivo + armarQuery(params), opciones).then(function (respuesta) {
    return respuesta.json().then(function (datos) {
      if (!respuesta.ok) {
        throw new Error(datos.error || 'Error en la API');
      }
      return datos;
    });
  });
}

// Objeto con una función por cada operación del sistema.
// Cada una llama al PHP correspondiente con el método HTTP que le toca (GET, POST, PUT, DELETE).
const api = {
  // Sesión de usuario
  login: function (nombre_usuario, contrasena) {
    return llamar('login.php', 'POST', { nombre_usuario: nombre_usuario, contrasena: contrasena }, null);
  },
  sesion: function () {
    return llamar('login.php', 'GET', null, null);
  },
  logout: function () {
    return llamar('login.php', 'DELETE', null, null);
  },
  registro: function (datos) {
    return llamar('registro.php', 'POST', datos, null);
  },

  // Cabañas
  cabanas: function () {
    return llamar('cabanas.php', 'GET', null, null);
  },
  crearCabana: function (datos) {
    return llamar('cabanas.php', 'POST', datos, null);
  },
  modificarCabana: function (id, datos) {
    return llamar('cabanas.php', 'PUT', datos, { id: id });
  },
  eliminarCabana: function (id) {
    return llamar('cabanas.php', 'DELETE', null, { id: id });
  },

  // Clientes
  clientes: function () {
    return llamar('clientes.php', 'GET', null, null);
  },
  crearCliente: function (datos) {
    return llamar('clientes.php', 'POST', datos, null);
  },
  modificarCliente: function (id, datos) {
    return llamar('clientes.php', 'PUT', datos, { id: id });
  },
  eliminarCliente: function (id) {
    return llamar('clientes.php', 'DELETE', null, { id: id });
  },
  restablecerClave: function (id) {
    return llamar('clientes.php', 'PUT', { accion: 'restablecer_clave' }, { id: id });
  },

  // Encargadas: lista y cambio de rol (pide la contraseña de la encargada)
  encargados: function () {
    return llamar('encargados.php', 'GET', null, null);
  },
  cambiarRol: function (id, accion, contrasena) {
    return llamar('encargados.php', 'PUT', { accion: accion, contrasena_encargada: contrasena }, { id: id });
  },

  // Reservas
  reservas: function (filtros) {
    return llamar('reservas.php', 'GET', null, filtros);
  },
  crearReserva: function (datos) {
    return llamar('reservas.php', 'POST', datos, null);
  },
  modificarReserva: function (id, datos) {
    return llamar('reservas.php', 'PUT', datos, { id: id });
  },
  cancelarReserva: function (id) {
    return llamar('reservas.php', 'PUT', { accion: 'cancelar' }, { id: id });
  },
  finalizarReserva: function (id) {
    return llamar('reservas.php', 'PUT', { accion: 'finalizar' }, { id: id });
  },

  // Disponibilidad por fechas
  disponibilidad: function (ingreso, egreso) {
    return llamar('disponibilidad.php', 'GET', null, { ingreso: ingreso, egreso: egreso });
  },

  // Pagos
  pagos: function (filtros) {
    return llamar('pagos.php', 'GET', null, filtros);
  },
  registrarPago: function (id_reserva, monto, metodo_pago) {
    return llamar('pagos.php', 'POST', { id_reserva: id_reserva, monto: monto, metodo_pago: metodo_pago }, null);
  },

  // Dirección para abrir el archivo del comprobante en otra pestaña (lo entrega comprobantes.php)
  urlComprobante: function (id) {
    return API + 'comprobantes.php?id=' + id + '&ver=1';
  },

  // Reportes de ocupación e ingresos
  reporte: function (desde, hasta) {
    return llamar('reportes.php', 'GET', null, { desde: desde, hasta: hasta });
  }
};
