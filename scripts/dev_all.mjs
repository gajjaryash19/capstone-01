import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend', 'web');
const VENV_DIR = path.join(ROOT_DIR, '.venv');
const isWin = process.platform === 'win32';
const NPM_CMD = isWin ? 'npm.cmd' : 'npm';

const mode = process.argv[2] === 'preview' ? 'preview' : 'dev';

function log(tag, message) {
  console.log(`[${tag}] ${message}`);
}

function runSync(cmd, args, cwd = ROOT_DIR) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin,
  });
  if (result.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(' ')}`);
  }
}

function ensureEnvFiles() {
  const rootEnv = path.join(ROOT_DIR, '.env');
  const rootEnvExample = path.join(ROOT_DIR, '.env.example');
  if (!fs.existsSync(rootEnv) && fs.existsSync(rootEnvExample)) {
    fs.copyFileSync(rootEnvExample, rootEnv);
    log('setup', 'Created .env from .env.example (please ensure DATABASE_URL is set).');
  }

  const feEnv = path.join(FRONTEND_DIR, '.env');
  const feEnvExample = path.join(FRONTEND_DIR, '.env.example');
  if (!fs.existsSync(feEnv) && fs.existsSync(feEnvExample)) {
    fs.copyFileSync(feEnvExample, feEnv);
    log('setup', 'Created frontend/web/.env from frontend/web/.env.example.');
  }
}

function ensureFrontendDeps() {
  const nodeModules = path.join(FRONTEND_DIR, 'node_modules');
  if (!fs.existsSync(nodeModules)) {
    log('setup', 'Installing frontend dependencies...');
    runSync(NPM_CMD, ['--prefix', 'frontend/web', 'install']);
  }
}

function getVenvPython() {
  return isWin
    ? path.join(VENV_DIR, 'Scripts', 'python.exe')
    : path.join(VENV_DIR, 'bin', 'python');
}

function ensureBackendDeps() {
  const venvPython = getVenvPython();
  if (!fs.existsSync(venvPython)) {
    log('setup', 'Creating Python virtual environment (.venv)...');
    runSync('python', ['-m', 'venv', '.venv']);
  }

  log('setup', 'Ensuring backend Python dependencies are installed...');
  runSync(venvPython, ['-m', 'pip', 'install', '-q', '-r', path.join('backend', 'requirements.txt')]);
  return venvPython;
}

function ensureDatabase(venvPython) {
  log('db', 'Running Alembic migrations (alembic upgrade head)...');
  runSync(venvPython, ['-m', 'alembic', 'upgrade', 'head']);
}

function spawnService(name, cmd, args, cwd = ROOT_DIR) {
  const child = spawn(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin,
  });

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      log(name, `Exited with code ${code}`);
    }
  });

  return child;
}

async function main() {
  try {
    ensureEnvFiles();
    ensureFrontendDeps();
    const venvPython = ensureBackendDeps();
    ensureDatabase(venvPython);

    log('api', 'Starting FastAPI backend on http://127.0.0.1:8000 ...');
    const backend = spawnService('api', venvPython, [
      '-m',
      'uvicorn',
      'backend.app.main:app',
      '--host',
      '127.0.0.1',
      '--port',
      '8000',
      '--reload',
    ]);

    log('frontend', `Starting frontend (${mode})...`);
    const frontend = spawnService('frontend', NPM_CMD, ['--prefix', 'frontend/web', 'run', mode]);

    const shutdown = () => {
      log('setup', 'Shutting down backend and frontend...');
      if (!backend.killed) backend.kill();
      if (!frontend.killed) frontend.kill();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error(`[error] ${err.message}`);
    process.exit(1);
  }
}

main();
