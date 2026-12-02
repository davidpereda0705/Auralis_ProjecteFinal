<?php
ini_set('display_errors', '1'); error_reporting(E_ALL);   // ver errores al practicar
$missatge = match ($estatCodi){
    1 => "pendent de reparacio",
    2 => "enviada i en cami",
    3 => "lliurada",
    4 => "cancel·lada",
    default => "desconegut",
};
?>
<!DOCTYPE html>
<html lang="ca">
<head><meta charset="UTF-8"><title>Prova</title></head>
<body>
  <section>
   <p>Estat</p><?= $missatge ?>
  </section>
</body>
</html>