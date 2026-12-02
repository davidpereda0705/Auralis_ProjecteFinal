<?php
$categories = ["Electrònica", "Roba", "Llar", "Esports"];

$producteDestacat = [
    "id" => 1,
    "nom" => "Auriculars",
    "preu" => 10.50,
    "estoc" => 12,
    "descompte" => 0.50
];

$inventari = [
    "P001" => ["nom" => "patata", "categoria" => "verdura", "preu" => 1.25, "unitats" => 25],
    "P002" => ["nom" => "poma",   "categoria" => "fruita",  "preu" => 0.75, "unitats" => 0],
    "P003" => ["nom" => "gelat",  "categoria" => "postres", "preu" => 2.00, "unitats" => 34]
];

// Fases 1 y 2
var_dump(in_array("Esports", $categories));
var_dump(array_key_exists("descompte", $producteDestacat));

// Fases 3 y 4
ksort($producteDestacat);
foreach ($producteDestacat as $clau => $valor) {
    echo "$clau: $valor<br>";
}

// Fase 5
foreach ($inventari as &$p) {
    $p["preuAmbIva"] = $p["preu"] * 1.21;
}
unset($p);

// Fase 6
$aux = [];
foreach ($inventari as $p) {
    $aux[$p["nom"]] = $p["preu"];
}
asort($aux);
foreach ($aux as $nom => $preu) {
    echo "$nom: " . number_format($preu, 2) . " €<br>";
}
?>

<!DOCTYPE html>
<html lang="ca">
<head><meta charset="UTF-8"><title>Arrays</title></head>
<body>
<!-- Fase 7 -->
<table border="1">
  <tr>
    <th>Codi</th><th>Nom</th><th>Categoria</th>
    <th>Preu base</th><th>Preu amb IVA</th><th>Unitats</th>
  </tr>
  <?php foreach ($inventari as $codi => $p): ?>
  <tr>
    <td><?= $codi ?></td>
    <td><?= $p["nom"] ?></td>
    <td><?= $p["categoria"] ?></td>
    <td><?= number_format($p["preu"], 2) ?> €</td>
    <td><?= number_format($p["preuAmbIva"], 2) ?> €</td>
    <td><?= $p["unitats"] ?></td>
  </tr>
  <?php endforeach; ?>
</table>
</body>
</html>