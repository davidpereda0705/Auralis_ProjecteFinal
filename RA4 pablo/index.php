<?php
// Iniciar la sesión
session_start();

// Guardar los datos en la sesión
$_SESSION['nom'] = 'Laia';
$_SESSION['edat'] = 21;
$_SESSION['cicle'] = 'DAW';
$_SESSION['rol'] = 'alumna';
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Guardar Sesión</title>
</head>
<body>
    <h1>Datos de la sesión guardados correctamente</h1>
    <p><strong>Nom:</strong> <?php echo $_SESSION['nom']; ?></p>
    <p><strong>Edat:</strong> <?php echo $_SESSION['edat']; ?></p>
    <p><strong>Cicle:</strong> <?php echo $_SESSION['cicle']; ?></p>
    <p><strong>Rol:</strong> <?php echo $_SESSION['rol']; ?></p>
</body>
</html>