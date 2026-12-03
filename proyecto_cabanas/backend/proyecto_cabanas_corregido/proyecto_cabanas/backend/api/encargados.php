<?php

// Asignar o quitar el rol de encargada/o.
// Solo lo puede hacer una encargada y tiene que confirmar con su propia contraseña.

// Funciones comunes; después se exige ser encargada
include __DIR__ . '/comun.php';
$actual = exigir_encargada();

// Según el verbo HTTP hacemos una cosa u otra
switch (metodo()) {
    // Lista de las personas que tienen el rol de encargada
    case 'GET':
        responder(todas('SELECT id_usuario, nombre, apellido, dni, nombre_usuario FROM usuario
                         WHERE id_rol = ' . ROL_ENCARGADA . ' ORDER BY apellido, nombre'));

    // Asignar el rol a un cliente o quitárselo a una encargada
    case 'PUT':
        $id = id_param();
        if (!$id) fallar('Falta el id del usuario.');
        $d = entrada();
        exigir_campos($d, ['accion', 'contrasena_encargada']);
        // Validación: la encargada que hace el cambio confirma con su contraseña
        confirmar_clave_encargada($d['contrasena_encargada']);

        $u = una_fila('SELECT id_usuario, id_rol FROM usuario WHERE id_usuario = ' . $id);
        if (!$u) {
            fallar('El usuario no existe.', 404);
        }
        if ($d['accion'] === 'asignar') {
            if ((int)$u['id_rol'] === ROL_ENCARGADA) {
                fallar('Esa persona ya es encargada.', 409);
            }
            consulta('UPDATE usuario SET id_rol = ' . ROL_ENCARGADA . ' WHERE id_usuario = ' . $id);
            responder(['mensaje' => 'Ahora tiene el rol de encargada.']);
        }
        if ($d['accion'] === 'quitar') {
            // Una encargada no se puede quitar el rol a sí misma: así siempre queda al menos una
            if ($id === (int)$actual['id_usuario']) {
                fallar('No podés quitarte tu propio rol de encargada.', 409);
            }
            if ((int)$u['id_rol'] !== ROL_ENCARGADA) {
                fallar('Esa persona no es encargada.', 409);
            }
            consulta('UPDATE usuario SET id_rol = ' . ROL_CLIENTE . ' WHERE id_usuario = ' . $id);
            responder(['mensaje' => 'Ya no tiene el rol de encargada.']);
        }
        fallar('La acción no es válida.');

    // Cualquier otro verbo no se permite
    default:
        metodo_no_permitido();
}
