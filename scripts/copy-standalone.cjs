const fs = require('fs');
const path = require('path');

exports.default = async function(context) {
  const src = path.join(context.packager.projectDir, '.next', 'standalone');
  const dest = path.join(context.appOutDir, 'resources', 'standalone');
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true });
  console.log('Copied complete standalone server + node_modules to:', dest);
};
