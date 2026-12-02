<?php
// 1) Iniciar la sesión
session_start();
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Comprobar Sesión</title>
</head>
<body>
    <?php 
    // 2) Comprobar si existe el nombre de la usuaria
    if (isset($_SESSION['nom'])) {
        // 3) Si existe, mostrar sus datos
        echo "<h1>Datos del usuario identificado:</h1>";
        echo "<p><strong>Nom:</strong> " . $_SESSION['nom'] . "</p>";
        echo "<p><strong>Edat:</strong> " . $_SESSION['edat'] . "</p>";
        echo "<p><strong>Cicle:</strong> " . $_SESSION['cicle'] . "</p>";
        echo "<p><strong>Rol:</strong> " . $_SESSION['rol'] . "</p>";
    } else {
        // 4) Si no existe, mostrar el mensaje requerido
        echo "No hi ha cap usuari identificat.";
    }
    ?>
</body>
</html>