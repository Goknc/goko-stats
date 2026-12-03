// Paylaşım görselleri (opengraph-image) için Anton yazı tipi: latin + latin-ext (Türkçe harfler). Satori woff okur.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const dir = join(process.cwd(), "node_modules/@fontsource/anton/files");

export async function ogFonts() {
  const [latin, ext] = await Promise.all([
    readFile(join(dir, "anton-latin-400-normal.woff")),
    readFile(join(dir, "anton-latin-ext-400-normal.woff")),
  ]);
  return [
    { name: "Anton", data: latin, style: "normal" as const, weight: 400 as const },
    // Aynı adla verilen ikinci dosya yok sayılıyor; Türkçe harfler ayrı adla, yedek aile olarak
    { name: "Anton Ext", data: ext, style: "normal" as const, weight: 400 as const },
  ];
}

export const OG_FONT_FAMILY = "Anton, 'Anton Ext'";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_COLORS = { ink: "#0e0a17", bg: "#efe6ff", blue: "#3d7bff", pink: "#ff4fa3", yellow: "#ffe14d", purple: "#7c3aed" };
