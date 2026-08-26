// Rango Unicode de las marcas diacríticas combinantes (acentos, tildes,
// diéresis) que quedan sueltas después de normalizar a NFD -- U+0300 a
// U+036F. El char class de abajo contiene esos dos caracteres límite en
// forma literal (no como escape \uXXXX): son casi imposibles de
// diferenciar a simple vista, así que el rango se verificó
// programáticamente en vez de a ojo -- `Array.from(COMBINING_DIACRITICS
// .source).map(c => c.codePointAt(0).toString(16))` confirma
// ["5b","300","2d","36f","5d"] (== "[", U+0300, "-", U+036F, "]"), y
// slugify() se probó contra "Óptica"->"optica", "Ñandú"->"nandu",
// "Café Señal"->"cafe-senal" antes de dar esto por cerrado.
const COMBINING_DIACRITICS = /[̀-ͯ]/g;

/**
 * "Alpha NQ 2.0!" -> "alpha-nq-2-0" -- minúsculas, sin acentos, solo
 * [a-z0-9-], guiones simples, sin guion al principio/final. Usado por
 * features/admin/actions.ts para generar strategies.slug a partir de
 * strategies.name (Fase 6: "crear estrategia").
 */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(COMBINING_DIACRITICS, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
