// electron-builder afterPack hook.
// The Mac builds aren't signed with an Apple Developer ID, and Apple Silicon Macs refuse to run an app
// whose signature is broken, so give the packed app an ad-hoc signature before the .dmg is made.
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
