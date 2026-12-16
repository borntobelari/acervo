// Gera os ícones PNG do PWA a partir do desenho de src/app/icon.svg (arco + ✦ em tinta sobre papel).
import path from "node:path";
import sharp from "sharp";
// Uso: node scripts/gerar-icones.mjs (na raiz do projeto)
const raiz = process.cwd();
const PAPER = "#ECEEF1", INK = "#14141A";
const desenho = `<path d="M14 54V30a18 18 0 0 1 36 0v24" fill="none" stroke="${INK}" stroke-width="2.5"/><path d="M32 6l2.4 6.6L41 15l-6.6 2.4L32 24l-2.4-6.6L23 15l6.6-2.4z" fill="${INK}"/>`;
// escala: 1 = como no favicon; menor = mais folga (zona segura do maskable é o círculo de 80%)
const svg = (escala, raio) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${raio}" fill="${PAPER}"/><g transform="translate(32 32) scale(${escala}) translate(-32 -32)">${desenho}</g></svg>`;
// Selo dos avisos (barra de status do Android): o Android usa só a transparência, então é o
// mesmo desenho, sem fundo e com traço mais grosso para ler em 24dp.
const selo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="translate(32 32) scale(1.05) translate(-32 -32)">${desenho.replace('stroke-width="2.5"', 'stroke-width="4.5"').replaceAll(INK, "#FFFFFF")}</g></svg>`;
const saidas = [
  ["public/icones/icone-192.png", 192, svg(0.82, 0)],
  ["public/icones/icone-512.png", 512, svg(0.82, 0)],
  ["public/icones/icone-maskable-512.png", 512, svg(0.62, 0)],
  ["src/app/apple-icon.png", 180, svg(0.74, 0)],
  ["public/icones/badge-96.png", 96, selo],
];
for (const [arq, tam, s] of saidas) {
  await sharp(Buffer.from(s), { density: (72 * tam) / 64 }).resize(tam, tam).png({ compressionLevel: 9 }).toFile(path.join(raiz, arq));
  console.log("ok", arq);
}
