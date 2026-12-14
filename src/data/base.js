const base = import.meta.env.BASE_URL.replace(/\/+$/, "");
export const at = (path) => base + path;
