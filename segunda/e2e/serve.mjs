import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const root = path.resolve(process.argv[2]);
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.ico': 'image/x-icon', '.json': 'application/json',
};

createServer((request, response) => {
  const file = path.join(root, decodeURIComponent(new URL(request.url, 'http://local').pathname));
  const found = file.startsWith(root + path.sep) && existsSync(file) && statSync(file).isFile();
  const target = found ? file : path.join(root, 'index.html');
  response.writeHead(200, { 'content-type': types[path.extname(target)] ?? 'application/octet-stream' });
  createReadStream(target).pipe(response);
}).listen(Number(process.argv[3]), '127.0.0.1');
