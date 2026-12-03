// Copie de la grille de départ Digital pros (components/DigitalPro.jsx ne se charge pas sans navigateur) : vérifiée ci-dessous
import { readFileSync } from "fs";
const src = readFileSync(new URL("../src/components/DigitalPro.jsx", import.meta.url), "utf8");
const bloc = src.slice(src.indexOf("export const GRILLE_DEPART = "), src.indexOf("};", src.indexOf("export const GRILLE_DEPART = ")) + 1).replace("export const GRILLE_DEPART = ", "");
export const GRILLE_DEPART = Function(`return (${bloc});`)();
