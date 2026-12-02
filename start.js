const { spawn } = require('child_process');
const os = require('os');
const path = require('path');
const readline = require('readline');

const isWindows = process.platform === 'win32';

function getLanIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

function runProcess(name, color, cwd, args, extraEnv = {}) {
  const command = isWindows ? (process.env.ComSpec || 'cmd.exe') : 'npm';
  const commandArgs = isWindows ? ['/d', '/s', '/c', 'npm', ...args] : args;

  const proc = spawn(command, commandArgs, {
    cwd,
    detached: !isWindows,
    env: { ...process.env, FORCE_COLOR: '1', ...extraEnv },
  });

  const prefix = `${color}[${name}]\x1b[0m `;

  proc.stdout.on('data', (data) => {
    const lines = data.toString().split(/\r?\n/);
    lines.forEach((line, index) => {
      if (line || index < lines.length - 1) {
        process.stdout.write(`${prefix}${line}\n`);
      }
    });
  });

  proc.stderr.on('data', (data) => {
    const lines = data.toString().split(/\r?\n/);
    lines.forEach((line, index) => {
      if (line || index < lines.length - 1) {
        process.stderr.write(`${prefix}${line}\n`);
      }
    });
  });

  proc.on('error', (err) => {
    console.error(`${prefix}Error al iniciar el proceso: ${err.message}`);
  });

  proc.on('close', (code) => {
    console.log(`${prefix}Proceso terminado con código ${code}`);
  });

  return proc;
}

function stopProcess(proc) {
  if (!proc || proc.killed || !proc.pid) return;

  try {
    if (isWindows) {
      spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      // Mata todo el grupo de procesos en Linux/macOS para no dejar procesos huérfanos
      process.kill(-proc.pid, 'SIGTERM');
    }
  } catch (err) {
    if (err.code !== 'ESRCH') {
      try {
        proc.kill('SIGTERM');
      } catch (_) {}
    }
  }
}

function startServices(mode) {
  const isLan = mode === 'lan';
  const lanIp = getLanIp();

  const frontendArgs = isLan
    ? ['start', '--', '--host', '0.0.0.0']
    : ['start', '--', '--host', '127.0.0.1'];

  const sharedEnv = isLan
    ? {
        HOST: '0.0.0.0',
        FRONTEND_URL: `http://${lanIp}:4200`,
      }
    : {
        HOST: '127.0.0.1',
        FRONTEND_URL: 'http://localhost:4200',
      };

  console.log('');
  if (isLan) {
    console.log('\x1b[33mIniciando Vintod en modo LAN (red local)...\x1b[0m');
    console.log(`\x1b[32m  ➜ Local:    http://localhost:4200\x1b[0m`);
    console.log(`\x1b[32m  ➜ Red LAN:  http://${lanIp}:4200\x1b[0m`);
    console.log(`\x1b[36m  ➜ API LAN:  http://${lanIp}:3000/api\x1b[0m\n`);
  } else {
    console.log('\x1b[33mIniciando Vintod en modo Localhost...\x1b[0m');
    console.log('\x1b[32m  ➜ Frontend: http://localhost:4200\x1b[0m');
    console.log('\x1b[36m  ➜ API:      http://localhost:3000/api\x1b[0m\n');
  }

  const processes = [
    runProcess('BACKEND', '\x1b[36m', path.join(__dirname, 'backend'), ['run', 'dev'], sharedEnv),
    runProcess('BACKEND_IA', '\x1b[35m', path.join(__dirname, 'backendIA'), ['run', 'dev'], sharedEnv),
    runProcess('FRONTEND', '\x1b[32m', path.join(__dirname, 'frontend'), frontendArgs),
  ];

  let shuttingDown = false;
  function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log('\n\x1b[33mDeteniendo servicios...\x1b[0m');
    processes.forEach(stopProcess);
    process.exit(0);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

function resolveMode() {
  const args = process.argv.slice(2).map((a) => a.toLowerCase());
  if (args.includes('--lan') || args.includes('lan')) {
    return Promise.resolve('lan');
  }
  if (args.includes('--local') || args.includes('--localhost') || args.includes('local')) {
    return Promise.resolve('local');
  }

  if (!process.stdin.isTTY) {
    return Promise.resolve('local');
  }

  const lanIp = getLanIp();
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    console.log('\x1b[33mSelecciona el modo de inicio de Vintod:\x1b[0m');
    console.log('  [1] Localhost (http://localhost:4200) [por defecto]');
    console.log(`  [2] Red local / LAN (http://${lanIp}:4200)`);

    rl.question('\nOpción (1 o 2): ', (answer) => {
      rl.close();
      const trimmed = answer.trim().toLowerCase();
      if (trimmed === '2' || trimmed === 'lan') {
        resolve('lan');
      } else {
        resolve('local');
      }
    });
  });
}

resolveMode().then(startServices);
