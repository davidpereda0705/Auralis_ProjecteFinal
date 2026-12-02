<?php
ini_set('display_errors', '1'); error_reporting(E_ALL);   // ver errores al practicar
$categories = ["Electronica", "roba", "llar", "esports"];
$categories [] = "joguines";
unset ($categories[1]);
count($categories);
$categories = array_values($categories);
print_r($categories);

?>
<!DOCTYPE html>
<html lang="ca">
<head><meta charset="UTF-8"><title>Prova</title></head>
<body>
  <section>
  </section>
</body>
</html>