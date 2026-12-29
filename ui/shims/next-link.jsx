// Faz o papel do next/link para o @haruhimemoe/ui: aqui um link comum basta.
const ONLY_NEXT = ['as', 'replace', 'scroll', 'shallow', 'passHref', 'prefetch', 'locale', 'legacyBehavior', 'onNavigate', 'transitionTypes'];

export default function Link({ href, ...props }) {
  for (const name of ONLY_NEXT) delete props[name];
  return <a href={typeof href === 'string' ? href : href?.pathname} {...props} />;
}
