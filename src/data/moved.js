import { products } from "./products.js";

const OLD_CODES = { K1: "k3", K2: "k4", K3: "k5", K4: "k7", K5: "k8", K6: "k9", K7: "k10" };
export const moved = Object.fromEntries(products.map(({ code, slug }) => [`/${OLD_CODES[code]}${slug.slice(2)}`, `/${slug}/`]));
