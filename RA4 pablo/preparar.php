<?php
ini_set('display_errors', '1'); error_reporting(E_ALL);   // ver errores al practicar
$importCompra = 100.50;
$esSoci = true;
$estatCodi = 2;
$descompte = 15;
if ($importCompra >= 150 || $esSoci ){
    $descompte = 15;
}elseif($importCompra >= 50 && $importCompra < 149.99 && !$esSoci){
    $descompte = 5;
}else {$descompte = 0;}
$total = $importCompra * (1 - $descompte / 100);
?>
<!DOCTYPE html>
<html lang="ca">
<head><meta charset="UTF-8"><title>Prova</title></head>
<body>
  <section>
    <p> import original </p> <?=  number_format($importCompra, 2) ?>€
    <p>Descompte</p><?= $descompte ?> %
    <p>total final</p><?= number_format($total, 2) ?>
  </section>
</body>
</html>