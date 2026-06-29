import { execSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Ensure paths are always relative to the workspace root where the script resides
const rootDir = __dirname;
const destDir = join(rootDir, 'website', 'public');
const destFile = join(destDir, 'contextos.zip');

console.log('Packaging ContextOS Extension...');
console.log(`Workspace root: ${rootDir}`);
console.log(`Target destination: ${destFile}`);

if (!existsSync(destDir)) {
  mkdirSync(destDir, { recursive: true });
}

try {
  const isWindows = process.platform === 'win32';
  if (isWindows) {
    // Run PowerShell from the root directory
    console.log('Running PowerShell Compress-Archive...');
    const cmd = `powershell.exe -Command "Set-Location -Path '${rootDir}'; Compress-Archive -Path background, content, icons, popup, utils, manifest.json -DestinationPath '${destFile}' -Force"`;
    execSync(cmd, { stdio: 'inherit' });
    console.log(`Successfully packed extension to: ${destFile}`);
  } else {
    // Non-Windows fallback (zip) from root directory
    console.log('Running zip command fallback...');
    const cmd = `cd '${rootDir}' && zip -r '${destFile}' background content icons popup utils manifest.json`;
    execSync(cmd, { stdio: 'inherit' });
    console.log(`Successfully packed extension to: ${destFile}`);
  }
} catch (err) {
  console.warn('\n[WARNING] Dynamic extension packing failed:', err.message);
  console.warn('The build will continue using the existing contexts.zip asset inside website/public/.\n');
  process.exit(0); // Exit with 0 to prevent deployment pipeline failures
}
