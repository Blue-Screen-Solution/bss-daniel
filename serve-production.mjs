#!/usr/bin/env node
/**
 * Starts react-router-serve with cwd fixed to this file's directory (the client root).
 * Ensures `build/client/assets/*` resolves even if PM2 or another supervisor uses the wrong cwd.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const clientRoot = path.dirname(fileURLToPath(import.meta.url));
const serveCli = path.join(clientRoot, 'node_modules', '@react-router', 'serve', 'bin.js');
const serverBuild = path.join(clientRoot, 'build', 'server', 'index.js');

const child = spawn(process.execPath, [serveCli, serverBuild], {
  cwd: clientRoot,
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: process.env.NODE_ENV ?? 'production' },
});

/** Forwards child exit to this process so PM2/systemd see the correct exit code (or signal). */
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
