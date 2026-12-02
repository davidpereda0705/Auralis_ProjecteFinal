<?php
ini_set('display_errors', '1'); error_reporting(E_ALL);   // ver errores al practicar
echo "<ul>"; //el ul es para crear una lista
for ($codigosPromo = 10; $codigosPromo <= 50; $codigosPromo += 10){
echo "<li>PROMO-$$codigosPromo</li>";}
echo "</ul>";
?>
<!DOCTYPE html>
<html lang="ca">
<head><meta charset="UTF-8"><title>Prova</title></head>
<body>
  <section>
  </section>
</body>
</html>
