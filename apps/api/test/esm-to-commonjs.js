/* eslint-disable @typescript-eslint/no-require-imports -- Jest loads transformers as CommonJS. */
const { transpileModule, ModuleKind, ScriptTarget } = require('typescript');

/** Jest transformer that rewrites the ES modules of a dependency to CommonJS. */
module.exports = {
  process(source, fileName) {
    const compilerOptions = {
      module: ModuleKind.CommonJS,
      target: ScriptTarget.ES2022,
      esModuleInterop: true,
    };
    return { code: transpileModule(source, { fileName, compilerOptions }).outputText };
  },
};
