// Genera juego/js/modelos.js con los .glb de esta carpeta incrustados en base64,
// para que el juego cargue los modelos 3D aunque se abra con doble clic (file://).
// Uso (desde la carpeta juego):  node assets/models/generar-modelos-js.js
const fs = require('fs'), path = require('path');
const dir = __dirname, out = path.join(dir, '..', '..', 'js', 'modelos.js');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort();
let js = '// Modelos 3D de los Auralis (exportados de Blender a GLB). Generado por assets/models/generar-modelos-js.js\nwindow.MODELOS={\n';
for (const f of files) js += `  ${path.basename(f, '.glb')}:'${fs.readFileSync(path.join(dir, f)).toString('base64')}',\n`;
fs.writeFileSync(out, js + '};\n');
console.log('Escrito', out, files.join(', '));
