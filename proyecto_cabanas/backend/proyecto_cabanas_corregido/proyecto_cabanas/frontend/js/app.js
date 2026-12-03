// app.js: lógica de la pantalla (cliente y encargada).
// Usa las funciones de api.js para hablar con el servidor y modifica el HTML con getElementById.

// Número de rol de la encargada (en la tabla rol, id 1). El cliente es el 2.
const ROL_ENCARGADA = 1;

// Clase de CSS (color) que le corresponde a cada estado de la reserva.
const CLASE_ESTADO = {
  Pendiente: 'insignia_amarilla',
  Confirmada: 'insignia_verde',
  Finalizada: 'insignia_gris',
  Cancelada: 'insignia_roja'
};

// Variables globales: guardan datos mientras se usa la página.
// usuario = persona que inició sesión, cabanas = lista de cabañas, el resto son listas guardadas para no pedirlas de nuevo.
let usuario = null;
let esEncargada = false;
let cabanas = [];
let cabanaModal = null;
let reservasCache = [];
let encargadosCache = [];
let clientesCache = [];
let accionModalForm = null;
let temporizadorAviso = null;

// ---- Funciones de ayuda ----
// Atajo para document.getElementById.
function el(id) {
  return document.getElementById(id);
}

// Cambia los caracteres especiales (< > & comillas) para poder mostrar texto del usuario dentro del HTML sin problemas.
function esc(texto) {
  if (texto === null || texto === undefined) {
    texto = '';
  }
  texto = String(texto);
  texto = texto.replace(/&/g, '&amp;');
  texto = texto.replace(/</g, '&lt;');
  texto = texto.replace(/>/g, '&gt;');
  texto = texto.replace(/"/g, '&quot;');
  texto = texto.replace(/'/g, '&#39;');
  return texto;
}

// Da formato de pesos a un número. Ejemplo: 25000 queda "$ 25.000".
function pesos(n) {
  return '$ ' + Number(n).toLocaleString('es-AR');
}

// Agrega ceros adelante a un número. Ejemplo: 5 con largo 2 queda "05".
function pad(n, largo) {
  let texto = String(n);
  while (texto.length < largo) {
    texto = '0' + texto;
  }
  return texto;
}

// Arma la celda del comprobante: el número y un enlace para abrir el archivo. Si no hubiera comprobante, muestra un guion.
function celdaComprobante(p) {
  if (!p.id_comprobante) {
    return '-';
  }
  return '#COMP-' + pad(p.id_comprobante, 4) + ' <a class="boton_enlace_chico" href="' + api.urlComprobante(p.id_comprobante) + '" target="_blank">Ver</a>';
}

// Pasa una fecha de AAAA-MM-DD a DD/MM/AAAA, que es como la leemos acá.
function fechaAR(f) {
  if (!f) {
    return '';
  }
  let partes = f.slice(0, 10).split('-');
  return partes[2] + '/' + partes[1] + '/' + partes[0];
}

// Pasa un objeto Date al formato AAAA-MM-DD que usa la base de datos.
function aIso(fecha) {
  return fecha.getFullYear() + '-' + pad(fecha.getMonth() + 1, 2) + '-' + pad(fecha.getDate(), 2);
}

// Devuelve la fecha de hoy en formato AAAA-MM-DD.
function hoyIso() {
  return aIso(new Date());
}

// Revisa dos fechas antes de enviarlas: devuelve el mensaje de error, o '' si están bien.
function revisarFechas(ingreso, egreso) {
  if (!ingreso || !egreso) {
    return 'Elegí la fecha de ingreso y la de egreso.';
  }
  if (egreso <= ingreso) {
    return 'El egreso tiene que ser posterior al ingreso.';
  }
  if (cantNoches(ingreso, egreso) > 30) {
    return 'La estadía no puede superar las 30 noches.';
  }
  return '';
}

// Suma (o resta) días a una fecha AAAA-MM-DD y devuelve la nueva fecha.
function sumarDias(iso, dias) {
  let fecha = new Date(iso + 'T00:00:00');
  fecha.setDate(fecha.getDate() + dias);
  return aIso(fecha);
}

// Calcula cuántas noches hay entre el ingreso y el egreso.
function cantNoches(ingreso, egreso) {
  let diferencia = new Date(egreso + 'T00:00:00') - new Date(ingreso + 'T00:00:00');
  return Math.round(diferencia / 86400000);
}

// Busca en una lista el elemento cuyo campo vale lo que le pasamos.
function buscar(lista, campo, valor) {
  for (let i = 0; i < lista.length; i++) {
    if (lista[i][campo] === valor) {
      return lista[i];
    }
  }
  return null;
}

// Suma los valores de un campo de todos los elementos de una lista.
function sumar(lista, campo) {
  let total = 0;
  for (let i = 0; i < lista.length; i++) {
    total = total + lista[i][campo];
  }
  return total;
}

// Devuelve el HTML de la etiqueta de color con el estado de la reserva.
function insignia(estado) {
  return '<span class="insignia ' + (CLASE_ESTADO[estado] || '') + '">' + esc(estado) + '</span>';
}

// Devuelve una fila de tabla con un texto (por ejemplo "No hay reservas") cuando no hay datos.
function filaVacia(columnas, texto) {
  return '<tr><td colspan="' + columnas + '" class="celda_vacia">' + esc(texto) + '</td></tr>';
}

// Muestra un mensaje de error rojo dentro del elemento con ese id.
function mostrarError(id, mensaje) {
  el(id).textContent = mensaje;
  el(id).classList.remove('oculto');
}

// Borra el mensaje de error de ese elemento.
function limpiarError(id) {
  el(id).classList.add('oculto');
}

// Muestra un aviso breve arriba de la pantalla y lo oculta solo a los pocos segundos.
function avisar(texto) {
  el('aviso').textContent = texto;
  el('aviso').classList.remove('oculto');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(function () {
    el('aviso').classList.add('oculto');
  }, 4000);
}

// Qué hacer cuando falla una llamada: si la sesión venció vuelve al ingreso, si no muestra un aviso.
function manejarError(e) {
  if (/iniciar sesión/i.test(e.message)) {
    pantallaDeIngreso();
    return;
  }
  avisar(e.message);
}

// Muestra el error de una llamada en un lugar puntual de la pantalla (por ejemplo dentro de un formulario).
function errorEn(id, e) {
  if (/iniciar sesión/i.test(e.message)) {
    pantallaDeIngreso();
    return;
  }
  mostrarError(id, e.message);
}

// Devuelve el HTML del botón "Ver" de una cabaña, con sus datos para abrir la ventana.
function botonVer(id, ingreso, egreso, texto) {
  return '<button class="boton_ver" onclick="abrirModal(' + id + ', \'' + ingreso + '\', \'' + egreso + '\')">' + texto + '</button>';
}

// Devuelve un texto corto que resume lo que se está mostrando (usado en los filtros).
function resumen(texto) {
  texto = texto || '';
  if (texto.length > 110) {
    return texto.slice(0, 110).trim() + '…';
  }
  return texto;
}

// ---- Inicio y catálogo de cabañas ----
// Arma la etiqueta <img> de una cabaña. El link de la foto se toma de fotos_cabanas, que está definido en index.html.
// Si la foto no se puede cargar, onerror oculta la imagen y queda el texto "Foto de la cabaña".
function imagenCabana(id) {
  let direccion = fotos_cabanas[id];
  if (direccion === undefined) {
    return '';
  }
  return '<img class="foto_cabana" src="' + direccion + '" alt="Foto de la cabaña" onerror="this.style.display=\'none\'">';
}

// Arma el HTML de la tarjeta de una cabaña.
function tarjetaCabana(c, extra) {
  return '<div class="tarjeta_cabana">' +
    '<div class="imagen_ejemplo">Foto de la cabaña' + imagenCabana(c.id_cabana) + '</div>' +
    '<div class="cuerpo_tarjeta">' +
    '<h3 class="titulo_cabana">' + esc(c.nombre_identificador) + '</h3>' +
    '<p class="datos_cabana">Hasta ' + esc(c.capacidad_maxima) + ' personas · ' + pesos(c.precio_por_noche) + ' por noche</p>' +
    '<p class="texto_ejemplo">' + esc(resumen(c.descripcion_equipamiento)) + '</p>' +
    extra +
    '</div></div>';
}

// Arma las tarjetas de todas las cabañas, cada una con su botón "Ver".
function tarjetasConBotonVer() {
  let html = '';
  for (let i = 0; i < cabanas.length; i++) {
    html = html + tarjetaCabana(cabanas[i], botonVer(cabanas[i].id_cabana, '', '', 'Ver'));
  }
  return html;
}

// Pide las cabañas al servidor y las guarda en la variable cabanas.
function traerCabanas() {
  return api.cabanas().then(function (lista) {
    cabanas = lista;
    return lista;
  });
}

// Muestra el catálogo de cabañas en la pantalla de inicio (antes de iniciar sesión).
function mostrarCatalogoInicio() {
  el('inicio_grilla_cabanas').innerHTML = tarjetasConBotonVer();
}

// ---- Navegación e inicio de sesión ----
// Lleva al formulario de ingreso (o al de registro si registro es true) que está en el inicio.
function irALogin(registro) {
  alternarRegistro(registro);
  window.scrollTo(0, 0);
  if (registro) {
    el('reg_nombre').focus();
  } else {
    el('login_usuario').focus();
  }
}

// Se desplaza hasta la parte indicada del inicio (portada, cabañas o pasos).
function irAInicio(idDestino) {
  if (idDestino === 'pantalla_inicio') {
    window.scrollTo(0, 0);
  } else {
    el(idDestino).scrollIntoView();
  }
}

// Deja la página en el estado "sin sesión": se ve el inicio y el menú público.
function pantallaDeIngreso() {
  usuario = null;
  alternarRegistro(false);
  document.body.classList.add('sin_sesion');
  el('navegacion_cliente').classList.add('oculto');
  el('navegacion_encargado').classList.add('oculto');
  let secciones = document.getElementsByClassName('seccion_contenido');
  for (let i = 0; i < secciones.length; i++) {
    secciones[i].classList.add('oculto');
  }
}

// Se ejecuta cuando hay sesión iniciada: guarda el usuario y muestra el menú y las secciones según su rol.
function entrar(u) {
  usuario = u;
  esEncargada = Number(u.id_rol) === ROL_ENCARGADA;
  document.body.classList.remove('sin_sesion');
  el('texto_usuario').textContent = u.nombre + ' ' + u.apellido + ' · ' + u.nombre_rol;
  if (esEncargada) {
    el('navegacion_cliente').classList.add('oculto');
    el('navegacion_encargado').classList.remove('oculto');
    mostrarSeccion('encargado_seccion_inicio', el('enc_menu_inicio'), 'navegacion_encargado');
  } else {
    el('navegacion_encargado').classList.add('oculto');
    el('navegacion_cliente').classList.remove('oculto');
    mostrarSeccion('cliente_seccion_inicio', el('cli_menu_inicio'), 'navegacion_cliente');
  }
}

// Toma el usuario y la contraseña del formulario y los manda al servidor para iniciar sesión.
function enviarLogin(evento) {
  evento.preventDefault();
  limpiarError('login_error');
  api.login(el('login_usuario').value.trim(), el('login_clave').value).then(function (u) {
    entrar(u);
    el('login_clave').value = '';
  }).catch(function (e) {
    mostrarError('login_error', e.message);
  });
}

// Cambia entre el formulario de ingreso y el de registro (pestañas de la caja de acceso).
function alternarRegistro(mostrar) {
  if (mostrar) {
    el('form_login').classList.add('oculto');
    el('form_registro').classList.remove('oculto');
    el('pestana_ingresar').classList.remove('activa');
    el('pestana_registro').classList.add('activa');
  } else {
    el('form_login').classList.remove('oculto');
    el('form_registro').classList.add('oculto');
    el('pestana_ingresar').classList.add('activa');
    el('pestana_registro').classList.remove('activa');
  }
  limpiarError('login_error');
  limpiarError('registro_error');
}

// Toma los datos del formulario de registro y crea la cuenta del cliente.
function enviarRegistro(evento) {
  evento.preventDefault();
  limpiarError('registro_error');
  let datos = {
    nombre: el('reg_nombre').value.trim(),
    apellido: el('reg_apellido').value.trim(),
    dni: el('reg_dni').value.trim(),
    telefono: el('reg_telefono').value.trim(),
    email: el('reg_email').value.trim(),
    nombre_usuario: el('reg_usuario').value.trim(),
    contrasena: el('reg_clave').value
  };
  api.registro(datos).then(function (u) {
    el('form_registro').reset();
    alternarRegistro(false);
    entrar(u);
  }).catch(function (e) {
    mostrarError('registro_error', e.message);
  });
}

// Cierra la sesión en el servidor y vuelve a la pantalla de ingreso.
function cerrarSesion() {
  api.logout().then(pantallaDeIngreso).catch(pantallaDeIngreso);
}

// Muestra solo la sección elegida del menú y carga sus datos.
function mostrarSeccion(idSeccion, botonPresionado, idMenu) {
  let secciones = document.getElementsByClassName('seccion_contenido');
  for (let i = 0; i < secciones.length; i++) {
    secciones[i].classList.add('oculto');
    secciones[i].classList.remove('activo');
  }
  el(idSeccion).classList.remove('oculto');
  el(idSeccion).classList.add('activo');

  let botones = el(idMenu).getElementsByClassName('boton_menu');
  for (let i = 0; i < botones.length; i++) {
    botones[i].classList.remove('activo');
  }
  botonPresionado.classList.add('activo');

  CARGADORES[idSeccion]();
}

// ---- Pantallas del cliente ----
// Carga la pantalla de inicio del cliente.
function cargarClienteInicio() {
  // Al abrir la página: se piden las cabañas y se revisa si ya hay una sesión iniciada.
  traerCabanas().then(function () {
    el('cliente_grilla_cabanas').innerHTML = tarjetasConBotonVer();
  }).catch(manejarError);
}

// Carga la lista de cabañas del cliente.
function cargarClienteCabanas() {
  el('disp_ingreso').min = hoyIso();
  el('disp_egreso').min = hoyIso();
  if (!el('disp_ingreso').value) {
    el('disp_ingreso').value = hoyIso();
    el('disp_egreso').value = sumarDias(hoyIso(), 3);
  }
  consultarDisponibilidad();
}

// Pregunta al servidor qué cabañas están libres entre dos fechas y las muestra.
function consultarDisponibilidad() {
  limpiarError('disp_error');
  let ingreso = el('disp_ingreso').value;
  let egreso = el('disp_egreso').value;
  let problema = revisarFechas(ingreso, egreso);
  if (problema) {
    mostrarError('disp_error', problema);
    return;
  }
  traerCabanas().then(function () {
    return api.disponibilidad(ingreso, egreso);
  }).then(function (r) {
    let html = '';
    for (let i = 0; i < cabanas.length; i++) {
      let c = cabanas[i];
      let ocupada = buscar(r.ocupadas, 'id_cabana', c.id_cabana);
      if (ocupada) {
        let rangos = '';
        for (let j = 0; j < ocupada.reservas.length; j++) {
          if (j > 0) {
            rangos = rangos + ', ';
          }
          rangos = rangos + fechaAR(ocupada.reservas[j].fecha_ingreso) + ' al ' + fechaAR(ocupada.reservas[j].fecha_egreso);
        }
        html = html + tarjetaCabana(c, '<p class="aviso_ocupada"><span class="insignia insignia_roja">Ocupada</span> Reservada: ' + esc(rangos) + '</p>' +
          botonVer(c.id_cabana, '', '', 'Ver'));
      } else {
        html = html + tarjetaCabana(c, '<p class="aviso_ocupada"><span class="insignia insignia_verde">Disponible</span> ' + r.noches + ' noches: ' + pesos(r.noches * c.precio_por_noche) + '</p>' +
          botonVer(c.id_cabana, ingreso, egreso, 'Ver y reservar'));
      }
    }
    el('cliente_disponibilidad').innerHTML = html;
  }).catch(function (e) {
    errorEn('disp_error', e);
  });
}

// Devuelve el texto de la celda "Saldo" de una reserva (lo que falta pagar).
function celdaSaldo(r) {
  if (r.estado === 'Cancelada') {
    return '-';
  }
  if (r.saldo > 0) {
    return '<strong>' + pesos(r.saldo) + '</strong>';
  }
  return '<span class="insignia insignia_verde">Saldada</span>';
}

// Dice si la reserva está vigente (Pendiente o Confirmada).
function esVigente(r) {
  return r.estado === 'Pendiente' || r.estado === 'Confirmada';
}

// Carga y muestra en una tabla las reservas del cliente.
function cargarMisReservas() {
  api.reservas({}).then(function (filas) {
    let html = '';
    for (let i = 0; i < filas.length; i++) {
      let r = filas[i];
      let boton = '';
      if (esVigente(r)) {
        boton = '<button class="boton_secundario boton_chico" onclick="cancelarReserva(' + r.id_reserva + ')">Cancelar</button>';
      }
      html = html + '<tr>' +
        '<td>#' + esc(r.id_reserva) + '</td>' +
        '<td>' + esc(r.cabana) + '</td>' +
        '<td>' + fechaAR(r.fecha_ingreso) + '</td>' +
        '<td>' + fechaAR(r.fecha_egreso) + '</td>' +
        '<td>' + pesos(r.total) + '</td>' +
        '<td>' + (r.estado === 'Cancelada' ? '-' : pesos(r.pagado)) + '</td>' +
        '<td>' + celdaSaldo(r) + '</td>' +
        '<td>' + insignia(r.estado) + '</td>' +
        '<td>' + boton + '</td>' +
        '</tr>';
    }
    if (filas.length === 0) {
      html = filaVacia(9, 'Todavía no tenés reservas. Elegí una cabaña en Inicio.');
    }
    el('cliente_tabla_reservas').innerHTML = html;
  }).catch(manejarError);
}

// Carga y muestra los pagos del cliente con su total pagado y saldo.
function cargarMisPagos() {
  api.pagos({}).then(function (pagos) {
    api.reservas({}).then(function (reservas) {
      let debe = 0;
      for (let i = 0; i < reservas.length; i++) {
        if (esVigente(reservas[i])) {
          debe = debe + reservas[i].saldo;
        }
      }
      el('cliente_pagos_resumen').innerHTML =
        '<div class="tarjeta_metrica"><h4>Total pagado</h4><p class="valor_metrica">' + pesos(sumar(pagos, 'monto')) + '</p></div>' +
        '<div class="tarjeta_metrica"><h4>Te falta pagar</h4><p class="valor_metrica">' + pesos(debe) + '</p>' +
        '<p class="texto_ejemplo">Suma de lo que falta en tus reservas pendientes y confirmadas.</p></div>';

      let html = '';
      for (let i = 0; i < pagos.length; i++) {
        let p = pagos[i];
        let r = buscar(reservas, 'id_reserva', p.id_reserva);
        html = html + '<tr>' +
          '<td>' + celdaComprobante(p) + '</td>' +
          '<td>Pago de la reserva #' + esc(p.id_reserva) + ' · ' + esc(p.cabana) + '</td>' +
          '<td>' + pesos(p.monto) + '</td>' +
          '<td>' + fechaAR(p.fecha_hora_pago) + '</td>' +
          '<td>' + (r ? celdaSaldo(r) : '-') + '</td>' +
          '</tr>';
      }
      if (pagos.length === 0) {
        html = filaVacia(5, 'Todavía no hay pagos registrados a tu nombre.');
      }
      el('cliente_tabla_pagos').innerHTML = html;
    }).catch(manejarError);
  }).catch(manejarError);
}

// Pide confirmación y cancela una reserva.
function cancelarReserva(id) {
  if (!confirm('¿Cancelar la reserva #' + id + '?')) {
    return;
  }
  api.cancelarReserva(id).then(function () {
    avisar('Reserva #' + id + ' cancelada.');
    if (esEncargada) {
      cargarEncargadaReservas();
    } else {
      cargarMisReservas();
    }
  }).catch(manejarError);
}

// Abre la ventana de la cabaña para elegir fechas y reservar.
function abrirModal(id, ingreso, egreso) {
  cabanaModal = buscar(cabanas, 'id_cabana', id);
  if (!cabanaModal) {
    return;
  }
  el('modal_titulo').textContent = cabanaModal.nombre_identificador;
  // Mostramos la foto de la cabaña en la ventana
  el('modal_imagen').innerHTML = 'Foto de la cabaña' + imagenCabana(cabanaModal.id_cabana);
  el('modal_datos').textContent = 'Hasta ' + cabanaModal.capacidad_maxima + ' personas · ' + pesos(cabanaModal.precio_por_noche) + ' por noche';
  el('modal_descripcion').textContent = cabanaModal.descripcion_equipamiento || '';
  el('modal_ingreso').min = hoyIso();
  el('modal_egreso').min = hoyIso();
  el('modal_ingreso').value = ingreso || '';
  el('modal_egreso').value = egreso || '';
  limpiarError('modal_error');
  if (usuario) {
    el('modal_reservar').textContent = 'Reservar';
  } else {
    el('modal_reservar').textContent = 'Ingresar para reservar';
  }
  actualizarTotalModal();
  el('modal_ejemplo').classList.remove('oculto');
}

// Cierra la ventana de la cabaña.
function cerrarModal() {
  el('modal_ejemplo').classList.add('oculto');
}

// Recalcula las noches y el total cuando se cambian las fechas en la ventana.
function actualizarTotalModal() {
  let ingreso = el('modal_ingreso').value;
  let egreso = el('modal_egreso').value;
  let n = 0;
  if (ingreso && egreso) {
    n = cantNoches(ingreso, egreso);
  }
  if (n > 0) {
    el('modal_total').textContent = n + ' noche' + (n > 1 ? 's' : '') + ' · total estimado ' + pesos(n * cabanaModal.precio_por_noche);
  } else {
    el('modal_total').textContent = 'Elegí las fechas para ver el total.';
  }
}

// Crea la reserva con las fechas elegidas en la ventana.
function reservarDesdeModal() {
  limpiarError('modal_error');
  if (!usuario) {
    cerrarModal();
    irALogin(false);
    avisar('Ingresá o creá tu cuenta para poder reservar.');
    return;
  }
  let datos = {
    id_cabana: cabanaModal.id_cabana,
    fecha_ingreso: el('modal_ingreso').value,
    fecha_egreso: el('modal_egreso').value
  };
  let problema = revisarFechas(datos.fecha_ingreso, datos.fecha_egreso);
  if (problema) {
    mostrarError('modal_error', problema);
    return;
  }
  api.crearReserva(datos).then(function (r) {
    cerrarModal();
    avisar('Reserva #' + r.id_reserva + ' creada. Queda pendiente hasta que se pague la seña.');
    mostrarSeccion('cliente_seccion_mis_reservas', el('cli_menu_reservas'), 'navegacion_cliente');
  }).catch(function (e) {
    mostrarError('modal_error', e.message);
  });
}

// ---- Pantallas de la encargada ----
// Carga el panel de inicio de la encargada con los números del día.
function cargarEncargadaInicio() {
  let hoy = hoyIso();
  api.disponibilidad(hoy, sumarDias(hoy, 1)).then(function (disp) {
    return api.reservas({}).then(function (reservas) {
      return api.pagos({}).then(function (pagos) {
        let pendientes = 0;
        for (let i = 0; i < reservas.length; i++) {
          if (reservas[i].estado === 'Pendiente') {
            pendientes = pendientes + 1;
          }
        }
        el('metrica_ocupadas').textContent = disp.ocupadas.length + ' / ' + (disp.ocupadas.length + disp.libres.length);
        el('metrica_reservas').textContent = reservas.length;
        el('metrica_pendientes').textContent = pendientes;
        el('metrica_pagos').textContent = pesos(sumar(pagos, 'monto'));
      });
    });
  }).catch(manejarError);
}

// Devuelve los botones que corresponden a una reserva según su estado (pagar, cambiar fechas, cancelar, finalizar).
function botonesReserva(r) {
  if (!esVigente(r)) {
    return '';
  }
  let cobro = '<span class="insignia insignia_verde">Saldada</span>';
  if (r.puede_cobrar) {
    cobro = '<button class="boton_secundario boton_chico" onclick="abrirPago(' + r.id_reserva + ')">Cobrar</button>';
  }
  let finalizar = '';
  if (r.puede_finalizar) {
    finalizar = '<button class="boton_secundario boton_chico" onclick="finalizarReserva(' + r.id_reserva + ')">Finalizar</button>';
  }
  return cobro +
    '<button class="boton_secundario boton_chico" onclick="abrirCambioFechas(' + r.id_reserva + ')">Fechas</button>' +
    finalizar +
    '<button class="boton_peligro boton_chico" onclick="cancelarReserva(' + r.id_reserva + ')">Cancelar</button>';
}

// Lee los filtros de la pantalla de reservas y arma los parámetros para pedir al servidor.
function filtrosReservas() {
  let filtros = {};
  if (el('fr_estado').value) {
    filtros.estado = el('fr_estado').value;
  }
  if (el('fr_cabana').value) {
    filtros.id_cabana = el('fr_cabana').value;
  }
  if (el('fr_desde').value) {
    filtros.desde = el('fr_desde').value;
  }
  if (el('fr_hasta').value) {
    filtros.hasta = el('fr_hasta').value;
  }
  return filtros;
}

// Borra los filtros de reservas y vuelve a cargar todo.
function limpiarFiltroReservas() {
  el('form_filtro_reservas').reset();
  cargarEncargadaReservas();
}

// Carga la tabla de todas las reservas (con filtros) y el formulario para crear una.
function cargarEncargadaReservas() {
  api.reservas(filtrosReservas()).then(function (reservas) {
    return api.clientes().then(function (clientes) {
      return traerCabanas().then(function (cab) {
        let seleccionFiltro = el('fr_cabana').value;
        let opcionesFiltro = '<option value="">Todas</option>';
        let opcionesCabana = '';
        for (let i = 0; i < cab.length; i++) {
          let opcion = '<option value="' + cab[i].id_cabana + '">' + esc(cab[i].nombre_identificador) + '</option>';
          opcionesFiltro = opcionesFiltro + opcion;
          opcionesCabana = opcionesCabana + opcion;
        }
        el('fr_cabana').innerHTML = opcionesFiltro;
        el('fr_cabana').value = seleccionFiltro;

        let totalActivas = 0;
        for (let i = 0; i < reservas.length; i++) {
          if (reservas[i].estado !== 'Cancelada') {
            totalActivas = totalActivas + reservas[i].total;
          }
        }
        el('fr_resumen').textContent = reservas.length + ' reserva' + (reservas.length === 1 ? '' : 's') + ' · total de las no canceladas: ' + pesos(totalActivas);
        reservasCache = reservas;

        let seleccionCliente = el('nr_cliente').value;
        let seleccionCabana = el('nr_cabana').value;
        let opcionesCliente = '';
        for (let i = 0; i < clientes.length; i++) {
          opcionesCliente = opcionesCliente + '<option value="' + clientes[i].id_cliente + '">' + esc(clientes[i].apellido) + ', ' + esc(clientes[i].nombre) + '</option>';
        }
        if (clientes.length === 0) {
          opcionesCliente = '<option value="">No hay clientes: cargalos en la sección Clientes</option>';
        }
        el('nr_cliente').innerHTML = opcionesCliente;
        el('nr_cabana').innerHTML = opcionesCabana;
        if (seleccionCliente) {
          el('nr_cliente').value = seleccionCliente;
        }
        if (seleccionCabana) {
          el('nr_cabana').value = seleccionCabana;
        }
        el('nr_ingreso').min = hoyIso();
        el('nr_egreso').min = hoyIso();

        let html = '';
        for (let i = 0; i < reservas.length; i++) {
          let r = reservas[i];
          html = html + '<tr>' +
            '<td>#RES-' + pad(r.id_reserva, 2) + '</td>' +
            '<td>' + esc(r.cliente_apellido) + ', ' + esc(r.cliente_nombre) + '</td>' +
            '<td>' + esc(r.cabana) + '</td>' +
            '<td>' + fechaAR(r.fecha_ingreso) + '</td>' +
            '<td>' + fechaAR(r.fecha_egreso) + '</td>' +
            '<td>' + pesos(r.total) + '</td>' +
            '<td>' + (r.estado === 'Cancelada' ? '-' : pesos(r.pagado)) + '</td>' +
            '<td>' + celdaSaldo(r) + '</td>' +
            '<td>' + insignia(r.estado) + '</td>' +
            '<td class="celda_acciones">' + botonesReserva(r) + '</td>' +
            '</tr>';
        }
        if (reservas.length === 0) {
          html = filaVacia(10, 'No hay reservas registradas.');
        }
        el('encargado_tabla_reservas').innerHTML = html;
      });
    });
  }).catch(manejarError);
}

// Crea una reserva a nombre de un cliente desde la pantalla de la encargada.
function crearReservaEncargada(evento) {
  evento.preventDefault();
  limpiarError('nr_error');
  let datos = {
    id_cliente: Number(el('nr_cliente').value),
    id_cabana: Number(el('nr_cabana').value),
    fecha_ingreso: el('nr_ingreso').value,
    fecha_egreso: el('nr_egreso').value
  };
  let problema = revisarFechas(datos.fecha_ingreso, datos.fecha_egreso);
  if (problema) {
    mostrarError('nr_error', problema);
    return;
  }
  api.crearReserva(datos).then(function (r) {
    avisar('Reserva #' + r.id_reserva + ' creada (' + pesos(r.total) + ').');
    cargarEncargadaReservas();
  }).catch(function (e) {
    errorEn('nr_error', e);
  });
}

// Marca una reserva como Finalizada (el servidor valida que esté pagada y que ya pasó el egreso).
function finalizarReserva(id) {
  api.finalizarReserva(id).then(function () {
    avisar('Reserva #' + id + ' finalizada.');
    cargarEncargadaReservas();
  }).catch(manejarError);
}

// Abre una ventana genérica con un formulario; alConfirmar es lo que se ejecuta al apretar el botón.
function abrirModalForm(titulo, cuerpoHtml, alConfirmar, textoBoton) {
  el('mf_titulo').textContent = titulo;
  el('mf_confirmar').textContent = textoBoton || 'Confirmar';
  el('mf_cuerpo').innerHTML = cuerpoHtml;
  limpiarError('mf_error');
  accionModalForm = alConfirmar;
  el('modal_form').classList.remove('oculto');
}

// Cierra la ventana genérica.
function cerrarModalForm() {
  el('modal_form').classList.add('oculto');
}

// Ejecuta la acción guardada de la ventana genérica.
function confirmarModalForm() {
  accionModalForm().then(function () {
    cerrarModalForm();
  }).catch(function (e) {
    mostrarError('mf_error', e.message);
  });
}

// Abre la ventana para registrar un pago de una reserva.
function abrirPago(id) {
  let r = buscar(reservasCache, 'id_reserva', id);
  if (!r || !r.puede_cobrar) {
    avisar('Esa reserva ya está saldada.');
    return;
  }
  abrirModalForm('Cobrar reserva #' + id,
    '<p class="modal_datos">' + esc(r.cliente_apellido) + ', ' + esc(r.cliente_nombre) + ' · ' + esc(r.cabana) + '<br>' +
    'Total ' + pesos(r.total) + ' · Pagado ' + pesos(r.pagado) + ' · <strong>Saldo ' + pesos(r.saldo) + '</strong></p>' +
    '<div class="fila_campos">' +
    '<div class="campo_grupo"><label for="pg_monto">Monto ($)</label><input id="pg_monto" type="number" min="1" max="' + r.saldo + '" value="' + r.saldo + '" class="campo_entrada"></div>' +
    '<div class="campo_grupo"><label for="pg_metodo">Método</label>' +
    '<select id="pg_metodo" class="campo_entrada"><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option></select></div>' +
    '</div>',
    function () {
      return api.registrarPago(id, Number(el('pg_monto').value), el('pg_metodo').value).then(function (p) {
        avisar('Pago registrado. Comprobante #COMP-' + pad(p.id_comprobante, 4) + '. Reserva ' + p.estado_reserva + '.');
        cargarEncargadaReservas();
      });
    }, 'Confirmar');
}

// Abre la ventana para modificar las fechas de una reserva.
function abrirCambioFechas(id) {
  let r = buscar(reservasCache, 'id_reserva', id);
  let ingresoMin = '';
  if (r.fecha_ingreso >= hoyIso()) {
    ingresoMin = 'min="' + hoyIso() + '"';
  }
  abrirModalForm('Cambiar fechas de la reserva #' + id,
    '<p class="modal_datos">' + esc(r.cabana) + ' · ' + esc(r.cliente_apellido) + ', ' + esc(r.cliente_nombre) + '<br>' +
    'Total ' + pesos(r.total) + ' (' + pesos(r.precio_por_noche) + ' por noche) · Ya pagado ' + pesos(r.pagado) + '</p>' +
    '<div class="fila_campos">' +
    '<div class="campo_grupo"><label for="cf_ingreso">Ingreso</label><input id="cf_ingreso" type="date" ' + ingresoMin + ' value="' + r.fecha_ingreso + '" class="campo_entrada"></div>' +
    '<div class="campo_grupo"><label for="cf_egreso">Egreso</label><input id="cf_egreso" type="date" min="' + hoyIso() + '" value="' + r.fecha_egreso + '" class="campo_entrada"></div>' +
    '</div>' +
    '<p id="cf_total" class="nota_pantalla"></p>',
    function () {
      let datos = { fecha_ingreso: el('cf_ingreso').value, fecha_egreso: el('cf_egreso').value };
      let problema = revisarFechas(datos.fecha_ingreso, datos.fecha_egreso);
      if (problema) {
        return Promise.reject(new Error(problema));
      }
      return api.modificarReserva(id, datos).then(function () {
        avisar('Fechas de la reserva #' + id + ' actualizadas.');
        cargarEncargadaReservas();
      });
    }, 'Confirmar');

  function recalcular() {
    let n = cantNoches(el('cf_ingreso').value, el('cf_egreso').value);
    if (n > 0) {
      let nuevo = n * r.precio_por_noche;
      let texto = 'Nuevo total: ' + pesos(nuevo) + ' (' + n + ' noche' + (n > 1 ? 's' : '') + ' al precio con que se reservó). ';
      if (nuevo < r.pagado) {
        texto = texto + 'Es menor a lo ya pagado: el sistema no lo va a permitir.';
      }
      el('cf_total').textContent = texto;
    } else {
      el('cf_total').textContent = '';
    }
  }
  el('cf_ingreso').addEventListener('change', recalcular);
  el('cf_egreso').addEventListener('change', recalcular);
  recalcular();
}

// Carga la tabla de clientes de la encargada.
function cargarEncargadaClientes() {
  api.clientes().then(function (clientes) {
    return api.reservas({}).then(function (reservas) {
      clientesCache = clientes;
      let cuenta = {};
      for (let i = 0; i < reservas.length; i++) {
        let idCliente = reservas[i].id_cliente;
        cuenta[idCliente] = (cuenta[idCliente] || 0) + 1;
      }
      let html = '';
      for (let i = 0; i < clientes.length; i++) {
        let c = clientes[i];
        html = html + '<tr>' +
          '<td>' + esc(c.apellido) + ', ' + esc(c.nombre) + '</td>' +
          '<td>' + esc(c.dni) + '</td>' +
          '<td>' + esc(c.telefono || '-') + '</td>' +
          '<td>' + esc(c.email || '-') + '</td>' +
          '<td>' + (cuenta[c.id_cliente] || 0) + '</td>' +
          '<td class="celda_acciones">' +
          '<button class="boton_secundario boton_chico" onclick="editarCliente(' + c.id_cliente + ')">Editar</button>' +
          '<button class="boton_secundario boton_chico" onclick="restablecerClave(' + c.id_cliente + ')">Nueva clave</button>' +
          '<button class="boton_secundario boton_chico" onclick="cambiarRol(' + c.id_cliente + ', \'asignar\')">Hacer encargada/o</button>' +
          '<button class="boton_peligro boton_chico" onclick="eliminarCliente(' + c.id_cliente + ')">Eliminar</button>' +
          '</td></tr>';
      }
      if (clientes.length === 0) {
        html = filaVacia(6, 'No hay clientes registrados.');
      }
      el('encargado_tabla_clientes').innerHTML = html;
      cargarEncargados();
    });
  }).catch(manejarError);
}

// Carga la tabla de personas con rol de encargada.
function cargarEncargados() {
  api.encargados().then(function (lista) {
    encargadosCache = lista;
    let html = '';
    for (let i = 0; i < lista.length; i++) {
      let e = lista[i];
      html = html + '<tr>' +
        '<td>' + esc(e.apellido) + ', ' + esc(e.nombre) + '</td>' +
        '<td>' + esc(e.dni) + '</td>' +
        '<td>' + esc(e.nombre_usuario) + '</td>' +
        '<td class="celda_acciones"><button class="boton_peligro boton_chico" onclick="cambiarRol(' + e.id_usuario + ', \'quitar\')">Quitar rol</button></td></tr>';
    }
    el('encargado_tabla_encargados').innerHTML = html;
  }).catch(manejarError);
}

// Asigna o quita el rol de encargada. Pide la contraseña de quien hace el cambio.
function cambiarRol(id, accion) {
  let persona;
  if (accion === 'asignar') {
    persona = buscar(clientesCache, 'id_cliente', id);
  } else {
    persona = buscar(encargadosCache, 'id_usuario', id);
  }
  let texto = 'darle el rol de encargada/o a ';
  let boton = 'Asignar rol';
  if (accion === 'quitar') {
    texto = 'quitarle el rol de encargada/o a ';
    boton = 'Quitar rol';
  }
  abrirModalForm('Confirmar con tu contraseña',
    '<p class="modal_datos">Vas a ' + texto + '<strong>' + esc(persona.apellido) + ', ' + esc(persona.nombre) + '</strong>.</p>' +
    '<div class="campo_grupo"><label for="mf_clave_encargada">Tu contraseña</label>' +
    '<input id="mf_clave_encargada" type="password" class="campo_entrada" autocomplete="current-password"></div>',
    function () {
      return api.cambiarRol(id, accion, el('mf_clave_encargada').value).then(function (r) {
        avisar(r.mensaje);
        cargarEncargadaClientes();
      });
    }, boton);
}

// Vacía el formulario de clientes (queda listo para cargar uno nuevo).
function limpiarFormCliente() {
  el('form_cliente').reset();
  el('cli_id').value = '';
  el('cli_form_titulo').textContent = 'Nuevo cliente';
  el('cli_cancelar').classList.add('oculto');
  limpiarError('cli_error');
}

// Carga los datos de un cliente en el formulario para modificarlo.
function editarCliente(id) {
  let c = buscar(clientesCache, 'id_cliente', id);
  el('cli_id').value = id;
  el('cli_nombre').value = c.nombre;
  el('cli_apellido').value = c.apellido;
  el('cli_dni').value = c.dni;
  el('cli_telefono').value = c.telefono || '';
  el('cli_email').value = c.email || '';
  el('cli_clave').value = '';
  el('cli_form_titulo').textContent = 'Modificar cliente #' + id;
  el('cli_cancelar').classList.remove('oculto');
  el('form_cliente').scrollIntoView();
}

// Guarda un cliente: lo crea si es nuevo o lo modifica si se estaba editando.
function guardarCliente(evento) {
  evento.preventDefault();
  limpiarError('cli_error');
  let datos = {
    nombre: el('cli_nombre').value.trim(),
    apellido: el('cli_apellido').value.trim(),
    dni: el('cli_dni').value.trim(),
    telefono: el('cli_telefono').value.trim(),
    email: el('cli_email').value.trim()
  };
  if (el('cli_clave').value) {
    datos.contrasena = el('cli_clave').value;
  }
  let id = el('cli_id').value;
  let pedido;
  if (id) {
    pedido = api.modificarCliente(id, datos);
  } else {
    pedido = api.crearCliente(datos);
  }
  pedido.then(function (nuevo) {
    if (id) {
      avisar('Cliente modificado.');
    } else {
      avisar('Cliente registrado.');
    }
    limpiarFormCliente();
    cargarEncargadaClientes();
    if (!id && nuevo.contrasena_generada) {
      mostrarCredenciales('Cliente registrado', nuevo.nombre_usuario, nuevo.contrasena_generada);
    }
  }).catch(function (e) {
    errorEn('cli_error', e);
  });
}

// Muestra en una ventana el usuario y la clave generados para que la encargada se los pase al cliente.
function mostrarCredenciales(titulo, nombreUsuario, clave) {
  let usuarioHtml = '';
  if (nombreUsuario) {
    usuarioHtml = '<p>Usuario: <strong>' + esc(nombreUsuario) + '</strong></p>';
  }
  abrirModalForm(titulo,
    '<p class="modal_datos">Pasale estos datos al cliente. <strong>La contraseña no se vuelve a mostrar</strong>: si se pierde, se genera una nueva desde "Nueva clave".</p>' +
    '<div class="credenciales">' + usuarioHtml +
    '<p>Contraseña: <strong class="clave_generada">' + esc(clave) + '</strong></p></div>',
    function () {
      return Promise.resolve();
    }, 'Ya la anoté');
}

// Genera una clave nueva para un cliente.
function restablecerClave(id) {
  let c = buscar(clientesCache, 'id_cliente', id);
  if (!confirm('¿Generar una contraseña nueva para ' + c.apellido + ', ' + c.nombre + '? La anterior deja de servir.')) {
    return;
  }
  api.restablecerClave(id).then(function (r) {
    mostrarCredenciales('Nueva contraseña de ' + c.apellido + ', ' + c.nombre, null, r.contrasena_generada);
  }).catch(manejarError);
}

// Elimina un cliente (el servidor no deja si tiene reservas).
function eliminarCliente(id) {
  if (!confirm('¿Eliminar este cliente?')) {
    return;
  }
  api.eliminarCliente(id).then(function () {
    avisar('Cliente eliminado.');
    cargarEncargadaClientes();
  }).catch(manejarError);
}

// Carga la tabla de cabañas de la encargada.
function cargarEncargadaCabanas() {
  let hoy = hoyIso();
  traerCabanas().then(function (lista) {
    return api.disponibilidad(hoy, sumarDias(hoy, 1)).then(function (disp) {
      let html = '';
      for (let i = 0; i < lista.length; i++) {
        let c = lista[i];
        let estado = '<span class="insignia insignia_verde">Disponible</span>';
        if (buscar(disp.ocupadas, 'id_cabana', c.id_cabana)) {
          estado = '<span class="insignia insignia_roja">Ocupada</span>';
        }
        html = html + '<tr>' +
          '<td>' + esc(c.nombre_identificador) + '</td>' +
          '<td>' + esc(c.capacidad_maxima) + ' personas</td>' +
          '<td>' + pesos(c.precio_por_noche) + '</td>' +
          '<td>' + estado + '</td>' +
          '<td class="celda_acciones">' +
          '<button class="boton_secundario boton_chico" onclick="editarCabana(' + c.id_cabana + ')">Editar</button>' +
          '<button class="boton_peligro boton_chico" onclick="eliminarCabana(' + c.id_cabana + ')">Eliminar</button>' +
          '</td></tr>';
      }
      if (lista.length === 0) {
        html = filaVacia(5, 'No hay cabañas cargadas.');
      }
      el('encargado_tabla_cabanas').innerHTML = html;
    });
  }).catch(manejarError);
}

// Vacía el formulario de cabañas.
function limpiarFormCabana() {
  el('form_cabana').reset();
  el('cab_id').value = '';
  el('cab_form_titulo').textContent = 'Nueva cabaña';
  el('cab_cancelar').classList.add('oculto');
  limpiarError('cab_error');
}

// Carga los datos de una cabaña en el formulario para modificarla.
function editarCabana(id) {
  let c = buscar(cabanas, 'id_cabana', id);
  el('cab_id').value = id;
  el('cab_nombre').value = c.nombre_identificador;
  el('cab_capacidad').value = c.capacidad_maxima;
  el('cab_precio').value = c.precio_por_noche;
  el('cab_descripcion').value = c.descripcion_equipamiento || '';
  el('cab_form_titulo').textContent = 'Modificar cabaña #' + id;
  el('cab_cancelar').classList.remove('oculto');
  el('form_cabana').scrollIntoView();
}

// Guarda una cabaña: la crea si es nueva o la modifica si se estaba editando.
function guardarCabana(evento) {
  evento.preventDefault();
  limpiarError('cab_error');
  let datos = {
    nombre_identificador: el('cab_nombre').value.trim(),
    capacidad_maxima: Number(el('cab_capacidad').value),
    precio_por_noche: Number(el('cab_precio').value),
    descripcion_equipamiento: el('cab_descripcion').value.trim()
  };
  let id = el('cab_id').value;
  let pedido;
  if (id) {
    pedido = api.modificarCabana(id, datos);
  } else {
    pedido = api.crearCabana(datos);
  }
  pedido.then(function () {
    if (id) {
      avisar('Cabaña modificada.');
    } else {
      avisar('Cabaña creada.');
    }
    limpiarFormCabana();
    cargarEncargadaCabanas();
  }).catch(function (e) {
    errorEn('cab_error', e);
  });
}

// Elimina una cabaña (el servidor no deja si tiene reservas).
function eliminarCabana(id) {
  if (!confirm('¿Eliminar esta cabaña?')) {
    return;
  }
  api.eliminarCabana(id).then(function () {
    avisar('Cabaña eliminada.');
    cargarEncargadaCabanas();
  }).catch(manejarError);
}

// Borra los filtros de pagos y vuelve a cargar.
function limpiarFiltroPagos() {
  el('form_filtro_pagos').reset();
  cargarEncargadaPagos();
}

// Carga la tabla de pagos con sus comprobantes y los totales.
function cargarEncargadaPagos() {
  limpiarError('fp_error');
  let filtros = {};
  if (el('fp_desde').value) {
    filtros.desde = el('fp_desde').value;
  }
  if (el('fp_hasta').value) {
    filtros.hasta = el('fp_hasta').value;
  }
  if (el('fp_metodo').value) {
    filtros.metodo_pago = el('fp_metodo').value;
  }
  api.pagos(filtros).then(function (pagos) {
    let porMetodo = { Efectivo: 0, Transferencia: 0, Tarjeta: 0 };
    for (let i = 0; i < pagos.length; i++) {
      porMetodo[pagos[i].metodo_pago] = (porMetodo[pagos[i].metodo_pago] || 0) + pagos[i].monto;
    }
    let tarjetas = '';
    for (let metodo in porMetodo) {
      tarjetas = tarjetas + '<div class="tarjeta_metrica"><h4>' + esc(metodo) + '</h4><p class="valor_metrica">' + pesos(porMetodo[metodo]) + '</p></div>';
    }
    el('pagos_resumen').innerHTML =
      '<div class="tarjeta_metrica"><h4>Pagos en el filtro</h4><p class="valor_metrica">' + pagos.length + '</p></div>' +
      '<div class="tarjeta_metrica"><h4>Total cobrado</h4><p class="valor_metrica">' + pesos(sumar(pagos, 'monto')) + '</p></div>' +
      tarjetas;

    let html = '';
    for (let i = 0; i < pagos.length; i++) {
      let p = pagos[i];
      html = html + '<tr>' +
        '<td>#PAG-' + pad(p.id_pago, 3) + '</td>' +
        '<td>#RES-' + pad(p.id_reserva, 2) + '</td>' +
        '<td>' + esc(p.cliente_apellido) + ', ' + esc(p.cliente_nombre) + '</td>' +
        '<td>' + pesos(p.monto) + '</td>' +
        '<td>' + esc(p.metodo_pago) + '</td>' +
        '<td>' + fechaAR(p.fecha_hora_pago) + '</td>' +
        '<td>' + celdaComprobante(p) + '</td>' +
        '</tr>';
    }
    if (pagos.length === 0) {
      html = filaVacia(7, 'No hay pagos registrados.');
    }
    el('encargado_tabla_pagos').innerHTML = html;
  }).catch(function (e) {
    errorEn('fp_error', e);
  });
}

// Prepara la pantalla de reportes con fechas por defecto.
function cargarEncargadaReportes() {
  if (!el('rep_desde').value) {
    let hoy = new Date();
    el('rep_desde').value = aIso(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
    el('rep_hasta').value = aIso(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));
  }
  armarReporte();
}

// Pide el reporte de ocupación e ingresos entre dos fechas y lo muestra.
function armarReporte() {
  limpiarError('rep_error');
  api.reporte(el('rep_desde').value, el('rep_hasta').value).then(function (r) {
    let filas = '';
    for (let i = 0; i < r.cabanas.length; i++) {
      let c = r.cabanas[i];
      filas = filas + '<tr><td>' + esc(c.cabana) + '</td><td>' + c.noches_ocupadas + ' de ' + r.dias_periodo + '</td><td>' + c.ocupacion_pct + '%</td><td>' + pesos(c.ingresos) + '</td></tr>';
    }
    el('reporte_resultado').innerHTML =
      '<div class="grilla_metricas separado_abajo">' +
      '<div class="tarjeta_metrica"><h4>Ocupación general</h4><p class="valor_metrica">' + r.ocupacion_general_pct + '%</p>' +
      '<p class="texto_ejemplo">Según las noches de estadía</p></div>' +
      '<div class="tarjeta_metrica"><h4>Noches ocupadas</h4><p class="valor_metrica">' + r.total_noches_ocupadas + '</p>' +
      '<p class="texto_ejemplo">Según las noches de estadía</p></div>' +
      '<div class="tarjeta_metrica"><h4>Ingresos cobrados</h4><p class="valor_metrica">' + pesos(r.total_ingresos) + '</p>' +
      '<p class="texto_ejemplo">Según la fecha de pago</p></div>' +
      '</div>' +
      '<div class="caja_tabla"><table class="tabla_ejemplo">' +
      '<thead><tr><th>Cabaña</th><th>Noches ocupadas<br><small>(por fechas de estadía)</small></th><th>Ocupación</th><th>Ingresos cobrados<br><small>(por fecha de pago)</small></th></tr></thead>' +
      '<tbody>' + filas + '</tbody></table></div>';
  }).catch(function (e) {
    errorEn('rep_error', e);
  });
}

// ---- Conexión de botones y formularios ----
// Cada sección tiene su función de carga; mostrarSeccion usa esta lista para saber cuál llamar.
const CARGADORES = {
  cliente_seccion_inicio: cargarClienteInicio,
  cliente_seccion_cabanas: cargarClienteCabanas,
  cliente_seccion_mis_reservas: cargarMisReservas,
  cliente_seccion_mis_pagos: cargarMisPagos,
  cliente_seccion_contacto: function () {},
  encargado_seccion_inicio: cargarEncargadaInicio,
  encargado_seccion_reservas: cargarEncargadaReservas,
  encargado_seccion_clientes: cargarEncargadaClientes,
  encargado_seccion_cabanas: cargarEncargadaCabanas,
  encargado_seccion_pagos: cargarEncargadaPagos,
  encargado_seccion_reportes: cargarEncargadaReportes
};

// Hace que al hacer clic en el botón con ese id se ejecute la función.
function conectarClick(idBoton, funcion) {
  el(idBoton).addEventListener('click', funcion);
}

// Hace que al enviar el formulario con ese id se ejecute la función.
function conectarEnvio(idFormulario, funcion) {
  el(idFormulario).addEventListener('submit', funcion);
}

// Conecta un botón del menú con la sección que debe mostrar.
function conectarMenu(idBoton, idSeccion, idMenu) {
  el(idBoton).addEventListener('click', function () {
    mostrarSeccion(idSeccion, el(idBoton), idMenu);
  });
}

// Conecta un botón del menú público con la parte del inicio a la que debe ir.
function conectarInicio(idBoton, idDestino) {
  el(idBoton).addEventListener('click', function () {
    irAInicio(idDestino);
  });
}

// Conecta un botón del menú con el formulario de ingreso o de registro.
function conectarLogin(idBoton, registro) {
  el(idBoton).addEventListener('click', function () {
    irALogin(registro);
  });
}

// ---- Arranque: se conectan todos los botones y formularios ----
conectarClick('cerrar_sesion', cerrarSesion);

conectarInicio('menu_inicio_portada', 'pantalla_inicio');
conectarInicio('menu_inicio_cabanas', 'inicio_cabanas');
conectarInicio('menu_inicio_pasos', 'inicio_pasos');
conectarLogin('menu_ingresar', false);
conectarLogin('menu_crear_cuenta', true);

conectarClick('pestana_ingresar', function () {
  alternarRegistro(false);
});
conectarClick('pestana_registro', function () {
  alternarRegistro(true);
});
conectarEnvio('form_login', enviarLogin);
conectarEnvio('form_registro', enviarRegistro);

// Menú del cliente
conectarMenu('cli_menu_inicio', 'cliente_seccion_inicio', 'navegacion_cliente');
conectarMenu('cli_menu_cabanas', 'cliente_seccion_cabanas', 'navegacion_cliente');
conectarMenu('cli_menu_reservas', 'cliente_seccion_mis_reservas', 'navegacion_cliente');
conectarMenu('cli_menu_pagos', 'cliente_seccion_mis_pagos', 'navegacion_cliente');
conectarMenu('cli_menu_contacto', 'cliente_seccion_contacto', 'navegacion_cliente');

// Menú de la encargada
conectarMenu('enc_menu_inicio', 'encargado_seccion_inicio', 'navegacion_encargado');
conectarMenu('enc_menu_reservas', 'encargado_seccion_reservas', 'navegacion_encargado');
conectarMenu('enc_menu_clientes', 'encargado_seccion_clientes', 'navegacion_encargado');
conectarMenu('enc_menu_cabanas', 'encargado_seccion_cabanas', 'navegacion_encargado');
conectarMenu('enc_menu_pagos', 'encargado_seccion_pagos', 'navegacion_encargado');
conectarMenu('enc_menu_reportes', 'encargado_seccion_reportes', 'navegacion_encargado');

// Formularios y botones de las pantallas
conectarEnvio('form_disponibilidad', function (evento) {
  evento.preventDefault();
  consultarDisponibilidad();
});
conectarClick('boton_contacto', function () {
  avisar('Gracias por tu consulta.');
});
conectarEnvio('form_nueva_reserva', crearReservaEncargada);
conectarEnvio('form_filtro_reservas', function (evento) {
  evento.preventDefault();
  cargarEncargadaReservas();
});
conectarClick('filtro_reservas_limpiar', limpiarFiltroReservas);
conectarEnvio('form_cliente', guardarCliente);
conectarClick('cli_cancelar', limpiarFormCliente);
conectarEnvio('form_cabana', guardarCabana);
conectarClick('cab_cancelar', limpiarFormCabana);
conectarEnvio('form_filtro_pagos', function (evento) {
  evento.preventDefault();
  cargarEncargadaPagos();
});
conectarClick('filtro_pagos_limpiar', limpiarFiltroPagos);
conectarEnvio('form_reporte', function (evento) {
  evento.preventDefault();
  armarReporte();
});

// Ventanas (modales)
conectarClick('modal_cerrar_boton', cerrarModal);
conectarClick('modal_reservar', reservarDesdeModal);
conectarClick('modal_form_cerrar', cerrarModalForm);
conectarClick('mf_confirmar', confirmarModalForm);
el('modal_ingreso').addEventListener('change', actualizarTotalModal);
el('modal_egreso').addEventListener('change', actualizarTotalModal);

traerCabanas().then(mostrarCatalogoInicio).catch(function () {});
api.sesion().then(entrar).catch(pantallaDeIngreso);
