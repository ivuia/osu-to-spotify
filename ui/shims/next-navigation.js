// Faz o papel do next/navigation para o @haruhimemoe/ui. A ferramenta tem uma página só.
export const usePathname = () => window.location.pathname;
export const useRouter = () => ({ push: (url) => window.location.assign(url) });
