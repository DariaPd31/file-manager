import { homedir } from 'os';
import readline from 'readline';
import fs from 'fs/promises';
import path from 'path';
import { createReadStream, createWriteStream } from 'fs';
import crypto from 'crypto';
import { createBrotliCompress, createBrotliDecompress } from 'zlib';

const args = process.argv.slice(2);
let username = 'User';

for (const arg of args) {
  if (arg.startsWith('--username=')) {
    username = arg.split('=')[1];
    break;
  }
}

console.log(`Welcome to the File Manager, ${username}!`);

let currentDirectory = homedir();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// up - переход вверх
async function upCommand() {
  const parentDir = path.dirname(currentDirectory);
  const rootDir = path.parse(currentDirectory).root;
  
  if (currentDirectory !== rootDir) {
    currentDirectory = parentDir;
  }
}

// cd - переход в папку
async function cdCommand(targetPath) {
  if (!targetPath) {
    console.log('Invalid input');
    return;
  }
  
  let newPath;
  if (path.isAbsolute(targetPath)) {
    newPath = targetPath;
  } else {
    newPath = path.join(currentDirectory, targetPath);
  }
  
  try {
    const stats = await fs.stat(newPath);
    if (stats.isDirectory()) {
      currentDirectory = newPath;
    } else {
      console.log('Operation failed');
    }
  } catch (error) {
    console.log('Operation failed');
  }
}

// ls - список файлов
async function lsCommand() {
  try {
    const files = await fs.readdir(currentDirectory);
    const items = [];
    
    for (const file of files) {
      const filePath = path.join(currentDirectory, file);
      const stats = await fs.stat(filePath);
      items.push({
        Name: file,
        Type: stats.isDirectory() ? 'directory' : 'file'
      });
    }
    
    items.sort((a, b) => {
      if (a.Type === b.Type) {
        return a.Name.localeCompare(b.Name);
      }
      return a.Type === 'directory' ? -1 : 1;
    });
    
    console.table(items);
  } catch (error) {
    console.log('Operation failed');
  }
}

// cat - чтение файла
async function catCommand(filePath) {
  if (!filePath) {
    console.log('Invalid input');
    return;
  }
  
  const fullPath = path.isAbsolute(filePath) 
    ? filePath 
    : path.join(currentDirectory, filePath);
  
  try {
    const content = await fs.readFile(fullPath, 'utf8');
    console.log(content);
  } catch (error) {
    console.log('Operation failed');
  }
}

// add - создание пустого файла
async function addCommand(fileName) {
  if (!fileName) {
    console.log('Invalid input');
    return;
  }
  
  const filePath = path.join(currentDirectory, fileName);
  
  try {
    await fs.writeFile(filePath, '');
    console.log(`File ${fileName} created`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// rn - переименование файла
async function rnCommand(oldPath, newName) {
  if (!oldPath || !newName) {
    console.log('Invalid input');
    return;
  }
  
  const oldFullPath = path.isAbsolute(oldPath) 
    ? oldPath 
    : path.join(currentDirectory, oldPath);
  const newFullPath = path.join(path.dirname(oldFullPath), newName);
  
  try {
    await fs.rename(oldFullPath, newFullPath);
    console.log(`Renamed to ${newName}`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// rm - удаление файла
async function rmCommand(filePath) {
  if (!filePath) {
    console.log('Invalid input');
    return;
  }
  
  const fullPath = path.isAbsolute(filePath) 
    ? filePath 
    : path.join(currentDirectory, filePath);
  
  try {
    await fs.unlink(fullPath);
    console.log(`File deleted`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// cp - копирование файла (с использованием streams)
async function cpCommand(sourcePath, destDir) {
  if (!sourcePath || !destDir) {
    console.log('Invalid input');
    return;
  }
  
  const srcFullPath = path.isAbsolute(sourcePath) 
    ? sourcePath 
    : path.join(currentDirectory, sourcePath);
  
  let destFullPath = path.isAbsolute(destDir) 
    ? destDir 
    : path.join(currentDirectory, destDir);
  
  try {
    const stats = await fs.stat(srcFullPath);
    if (!stats.isFile()) {
      console.log('Operation failed');
      return;
    }
    
    const destStats = await fs.stat(destFullPath).catch(() => null);
    if (destStats && destStats.isDirectory()) {
      const fileName = path.basename(srcFullPath);
      destFullPath = path.join(destFullPath, fileName);
    }
    
    const readStream = createReadStream(srcFullPath);
    const writeStream = createWriteStream(destFullPath);
    
    await new Promise((resolve, reject) => {
      readStream.pipe(writeStream);
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
      readStream.on('error', reject);
    });
    
    console.log(`Copied to ${destFullPath}`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// mv - перемещение файла (копирование + удаление исходного)
async function mvCommand(sourcePath, destDir) {
  if (!sourcePath || !destDir) {
    console.log('Invalid input');
    return;
  }
  
  const srcFullPath = path.isAbsolute(sourcePath) 
    ? sourcePath 
    : path.join(currentDirectory, sourcePath);
  
  let destFullPath = path.isAbsolute(destDir) 
    ? destDir 
    : path.join(currentDirectory, destDir);
  
  try {
    const stats = await fs.stat(srcFullPath);
    if (!stats.isFile()) {
      console.log('Operation failed');
      return;
    }
    
    const destStats = await fs.stat(destFullPath).catch(() => null);
    if (destStats && destStats.isDirectory()) {
      const fileName = path.basename(srcFullPath);
      destFullPath = path.join(destFullPath, fileName);
    }
    
    const readStream = createReadStream(srcFullPath);
    const writeStream = createWriteStream(destFullPath);
    
    await new Promise((resolve, reject) => {
      readStream.pipe(writeStream);
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
      readStream.on('error', reject);
    });
    
    await fs.unlink(srcFullPath);
    console.log(`Moved to ${destFullPath}`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// os - информация об операционной системе
async function osCommand(param) {
  const os = await import('os');
  
  switch(param) {
    case '--EOL':
      const eol = os.EOL;
      console.log(`Default system End-Of-Line: ${JSON.stringify(eol)}`);
      break;
      
    case '--cpus':
      const cpus = os.cpus();
      console.log(`Total CPUs: ${cpus.length}`);
      console.log('CPU details:');
      cpus.forEach((cpu, index) => {
        console.log(`  CPU ${index + 1}: ${cpu.model} - ${(cpu.speed / 1000).toFixed(2)} GHz`);
      });
      break;
      
    case '--homedir':
      console.log(`Home directory: ${os.homedir()}`);
      break;
      
    case '--username':
      console.log(`System username: ${os.userInfo().username}`);
      break;
      
    case '--architecture':
      console.log(`CPU Architecture: ${os.arch()}`);
      break;
      
    default:
      console.log('Invalid input');
  }
}

// hash - вычисление хэша файла
async function hashCommand(filePath) {
  if (!filePath) {
    console.log('Invalid input');
    return;
  }
  
  const fullPath = path.isAbsolute(filePath) 
    ? filePath 
    : path.join(currentDirectory, filePath);
  
  try {
    const hash = crypto.createHash('sha256');
    const stream = createReadStream(fullPath);
    
    await new Promise((resolve, reject) => {
      stream.on('data', chunk => hash.update(chunk));
      stream.on('end', () => resolve());
      stream.on('error', reject);
    });
    
    console.log(`SHA256 hash: ${hash.digest('hex')}`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// compress - сжатие файла (Brotli)
async function compressCommand(sourcePath, destPath) {
  if (!sourcePath || !destPath) {
    console.log('Invalid input');
    return;
  }
  
  const srcFullPath = path.isAbsolute(sourcePath) 
    ? sourcePath 
    : path.join(currentDirectory, sourcePath);
  
  let destFullPath = path.isAbsolute(destPath) 
    ? destPath 
    : path.join(currentDirectory, destPath);
  
  try {
    const stats = await fs.stat(srcFullPath);
    if (!stats.isFile()) {
      console.log('Operation failed');
      return;
    }
    
    const destStats = await fs.stat(destFullPath).catch(() => null);
    if (destStats && destStats.isDirectory()) {
      const fileName = path.basename(srcFullPath) + '.br';
      destFullPath = path.join(destFullPath, fileName);
    }
    
    const readStream = createReadStream(srcFullPath);
    const writeStream = createWriteStream(destFullPath);
    const brotliCompress = createBrotliCompress();
    
    await new Promise((resolve, reject) => {
      readStream.pipe(brotliCompress).pipe(writeStream);
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
      readStream.on('error', reject);
    });
    
    console.log(`Compressed: ${srcFullPath} -> ${destFullPath}`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// decompress - распаковка файла (Brotli)
async function decompressCommand(sourcePath, destPath) {
  if (!sourcePath || !destPath) {
    console.log('Invalid input');
    return;
  }
  
  const srcFullPath = path.isAbsolute(sourcePath) 
    ? sourcePath 
    : path.join(currentDirectory, sourcePath);
  
  let destFullPath = path.isAbsolute(destPath) 
    ? destPath 
    : path.join(currentDirectory, destPath);
  
  try {
    const stats = await fs.stat(srcFullPath);
    if (!stats.isFile()) {
      console.log('Operation failed');
      return;
    }
    
    const destStats = await fs.stat(destFullPath).catch(() => null);
    if (destStats && destStats.isDirectory()) {
      const fileName = path.basename(sourcePath, '.br');
      destFullPath = path.join(destFullPath, fileName);
    }
    
    const readStream = createReadStream(srcFullPath);
    const writeStream = createWriteStream(destFullPath);
    const brotliDecompress = createBrotliDecompress();
    
    await new Promise((resolve, reject) => {
      readStream.pipe(brotliDecompress).pipe(writeStream);
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
      readStream.on('error', reject);
    });
    
    console.log(`Decompressed: ${srcFullPath} -> ${destFullPath}`);
  } catch (error) {
    console.log('Operation failed');
  }
}

// Обработка команд
async function handleCommand(input) {
  const trimmed = input.trim();
  
  if (trimmed === '.exit') {
    console.log(`Thank you for using File Manager, ${username}, goodbye!`);
    rl.close();
    return false;
  }
  
  const parts = trimmed.split(' ');
  const command = parts[0];
  const commandArgs = parts.slice(1);
  
  switch(command) {
    case 'up':
      await upCommand();
      break;
    case 'cd':
      await cdCommand(commandArgs[0]);
      break;
    case 'ls':
      await lsCommand();
      break;
    case 'cat':
      await catCommand(commandArgs[0]);
      break;
    case 'add':
      await addCommand(commandArgs[0]);
      break;
    case 'rn':
      await rnCommand(commandArgs[0], commandArgs[1]);
      break;
    case 'rm':
      await rmCommand(commandArgs[0]);
      break;
    case 'cp':
      await cpCommand(commandArgs[0], commandArgs[1]);
      break;
    case 'mv':
      await mvCommand(commandArgs[0], commandArgs[1]);
      break;
    case 'os':
      await osCommand(commandArgs[0]);
      break;
    case 'hash':
      await hashCommand(commandArgs[0]);
      break;
    case 'compress':
      await compressCommand(commandArgs[0], commandArgs[1]);
      break;
    case 'decompress':
      await decompressCommand(commandArgs[0], commandArgs[1]);
      break;
    default:
      console.log('Invalid input');
  }
  
  return true;
}

function prompt() {
  rl.question(`You are currently in ${currentDirectory}\n> `, async (answer) => {
    const shouldContinue = await handleCommand(answer);
    if (shouldContinue) {
      prompt();
    }
  });
}

prompt();

process.on('SIGINT', () => {
  console.log(`\nThank you for using File Manager, ${username}, goodbye!`);
  process.exit(0);
});