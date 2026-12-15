/**
 * Usage:  npm run admin:provision -w backend -- --email you@example.com --name "Your Name"
 * The password is read from a hidden prompt (TTY) or from stdin when piped. It is never accepted
 * as a command-line argument, so it cannot leak through shell history or the process list.
 */
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline';
import { createPrismaClient } from '../common/prisma.js';
import { provisionFirstAdmin } from '../modules/auth/provision-admin.js';

async function readPassword(): Promise<string> {
  if (!process.stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const c of process.stdin) chunks.push(c as Buffer);
    return Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
  }
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const writable = rl as unknown as { _writeToOutput: (s: string) => void };
    process.stdout.write('Password (min 12 chars): ');
    writable._writeToOutput = () => undefined; // suppress echo
    rl.question('', (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' } } });
  if (!values.email || !values.name) throw new Error('Both --email and --name are required');
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is required');

  const password = await readPassword();
  const prisma = createPrismaClient(url);
  try {
    const user = await provisionFirstAdmin(prisma, { email: values.email, name: values.name, password });
    console.log(`Admin created: ${user.email} (${user.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? `Error: ${err.message}` : 'Unknown error');
  process.exit(1);
});
