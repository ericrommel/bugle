import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';

const archive = 'bugle-1.0.0.zip';
await rm(archive, { force: true });

await new Promise((resolve, reject) => {
  const child = spawn('zip', ['-r', `../${archive}`, '.', '-x', '*.map'], {
    cwd: 'dist',
    stdio: 'inherit',
  });
  child.on('exit', (code) => {
    if (code === 0) resolve();
    else reject(new Error(`zip exited with code ${code}`));
  });
});

console.log(`Created ${archive}`);
