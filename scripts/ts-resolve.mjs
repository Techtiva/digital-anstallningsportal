// Node-krok för enhetstester: relativa importer utan filändelse pekar på .ts-filer (som i Next/TypeScript)
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
      try {
        return nextResolve(`${specifier}.ts`, context);
      } catch {
        // faller igenom till vanlig upplösning
      }
    }
    return nextResolve(specifier, context);
  },
});
