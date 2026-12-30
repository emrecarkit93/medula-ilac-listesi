// electron-builder "beforePack" adımı: taşınabilir .exe'nin başlatıcı şablonunu build/baslatici.nsi ile değiştirir.
// electron-builder bu şablon için ayar vermez, bu yüzden dosya her derlemede node_modules içine kopyalanır.
'use strict';
const fs = require('fs');
const path = require('path');
module.exports = async () => {
  const hedef = path.join(path.dirname(require.resolve('app-builder-lib/package.json')), 'templates', 'nsis', 'portable.nsi');
  // Şablonun yeri değişirse derleme durur (yoksa yavaş başlatıcı fark edilmeden yayımlanırdı)
  if (!fs.existsSync(hedef)) throw new Error('electron-builder şablonu bulunamadı: ' + hedef);
  fs.copyFileSync(path.join(__dirname, '..', 'build', 'baslatici.nsi'), hedef);
  console.log('  • taşınabilir başlatıcı kuruldu: build/baslatici.nsi');
};
