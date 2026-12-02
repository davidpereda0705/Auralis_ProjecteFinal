<?php
ini_set('display_errors', '1'); error_reporting(E_ALL);   // ver errores al practicar
function mostrarResumCompra (string $nom, string $producte, float $total) : void {
    echo "<p>Gracies $nom, has comprat $producte per un total de $total €</p>";
}
mostrarResumCompra("Unai", "patata", 1.25);
?>
<!DOCTYPE html>
<html lang="ca">
<head><meta charset="UTF-8"><title>Prova</title></head>
<body>
  <section>
  </section>
</body>
</html>