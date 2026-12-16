// electron-builder afterPack: paketlenen programın exe dosyasına simgeyi yazar.
// (signAndEditExecutable kapalı olduğu için electron-builder simgeyi kendisi yazmaz.)
const path = require('path');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'win32') return;
  const { rcedit } = await import('rcedit');
  const exe = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  await rcedit(exe, {
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    'version-string': { FileDescription: 'Medula İlaç Listesi', ProductName: 'Medula İlaç Listesi' }
  });
  console.log('Simge yazıldı:', exe);
};
