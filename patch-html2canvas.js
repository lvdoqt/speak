import fs from 'fs';
import path from 'path';

const filesToPatch = [
  'node_modules/html2canvas/dist/html2canvas.js',
  'node_modules/html2canvas/dist/html2canvas.esm.js',
];

for (const relPath of filesToPatch) {
  const filePath = path.resolve(process.cwd(), relPath);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    const targetError = 'throw new Error("Attempting to parse an unsupported color function \\"" + value.name + "\\"");';
    const replacement = 'return 0x00000000;'; // Safely fallback to transparent/default instead of crashing
    if (content.includes(targetError)) {
      content = content.replace(targetError, replacement);
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Successfully patched ${relPath}`);
    } else {
      console.log(`Already patched or target not found in ${relPath}`);
    }
  }
}
