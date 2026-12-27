import ts from 'typescript';
import {dirname, relative, resolve} from 'node:path';

function validate(spec, notes) {
  const required = [spec.package, spec.from, spec.to];
  const present = value => typeof value === 'string' && value.trim();
  if (!required.every(present) || spec.from === spec.to || !Array.isArray(spec.changes) || !spec.changes.length)
    throw Error('Supply package, distinct from/to versions and changes');
  for (const change of spec.changes) {
    if (![change.name, change.excerpt, change.verify].every(present) ||
        !['removed','review'].includes(change.kind) || !notes.includes(change.excerpt))
      throw Error('Each change needs a name, kind, exact note excerpt and verification step');
  }
}

export function scan(config, spec, notes) {
  validate(spec, notes);
  const base = dirname(resolve(config));
  const parsed = ts.getParsedCommandLineOfConfigFile(resolve(config), {}, {
    ...ts.sys, onUnRecoverableConfigFileDiagnostic(d) { throw Error(String(d.messageText)); }
  });
  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const checker = program.getTypeChecker();
  const files = program.getSourceFiles().filter(f => !f.isDeclarationFile && !program.isSourceFileFromExternalLibrary(f));
  const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
  const location = (file, pos) => {
    const point = file.getLineAndCharacterOfPosition(pos);
    return {file:relative(base, file.fileName).replaceAll('\\','/'), line:point.line+1, column:point.character+1};
  };
  const canonical = symbol => symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const modules = new Set();
  const targets = new Map();
  const uncertain = [];
  const results = spec.changes.map(change => ({...change, evidence:[]}));
  function warn(node, reason) {
    uncertain.push({...location(node.getSourceFile(), node.getStart()), reason});
  }
  function walk(node, visit) {
    visit(node);
    ts.forEachChild(node, child => walk(child, visit));
  }
  for (const file of files) walk(file, node => {
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
      const arg = node.arguments[0];
      if (!arg || !ts.isStringLiteralLike(arg) || arg.text === spec.package)
        warn(node, 'Dynamic import or require needs manual inspection');
    }
    if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) return;
    const source = node.moduleSpecifier;
    if (source?.text !== spec.package) return;
    const mod = checker.getSymbolAtLocation(source);
    if (!mod) return warn(source, 'Unresolved package');
    modules.add(mod);
    const exports = checker.getExportsOfModule(mod);
    for (const result of results) {
      const symbol = canonical(exports.find(item => item.name === result.name));
      if (!symbol?.declarations?.length) {
        warn(source, 'Cannot resolve export ' + result.name);
        continue;
      }
      if (!targets.has(symbol)) targets.set(symbol, new Set());
      targets.get(symbol).add(result);
      if (ts.isExportDeclaration(node) && !node.exportClause && result.name !== 'default')
        result.evidence.push({...location(file, source.getStart()), use:'star re-export'});
    }
  });
  for (const file of files) walk(file, node => {
    if (!ts.isIdentifier(node) && !ts.isStringLiteralLike(node)) return;
    const parent = node.parent;
    const symbol = canonical(checker.getSymbolAtLocation(node));
    if (ts.isIdentifier(node) && modules.has(symbol)) {
      if (ts.isElementAccessExpression(parent) && parent.expression === node && !ts.isStringLiteralLike(parent.argumentExpression))
        warn(node, 'Computed namespace key');
      else if (!ts.isNamespaceImport(parent) && !ts.isPropertyAccessExpression(parent) &&
               !ts.isElementAccessExpression(parent) && !ts.isImportSpecifier(parent) && !ts.isExportSpecifier(parent))
        warn(node, 'Namespace passed as a value');
    }
    const matches = targets.get(symbol);
    if (!matches) return;
    const evidence = {...location(file, node.getStart()), use: 'reference'};
    if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) {
      if (parent.propertyName === node) return;
      evidence.use = ts.isImportSpecifier(parent) ? 'import' : 're-export';
    } else {
      const expr = (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) ? parent : node;
      if (ts.isCallExpression(expr.parent) && expr.parent.expression === expr) {
        evidence.use = 'call';
        evidence.callee = expr.getText(file);
      }
    }
    for (const result of matches) result.evidence.push(evidence);
  });
  for (const result of results) {
    if (result.evidence.length) result.status = result.kind === 'removed' ? 'confirmed' : 'review';
    else result.status = uncertain.length || diagnostics.length ? 'uncertain' : 'no usage found';
  }
  return {package:spec.package, from:spec.from, to:spec.to, files:files.length, results, uncertain,
    diagnostics:diagnostics.map(d => ({...(d.file && location(d.file,d.start ?? 0)),
      code:d.code, message:ts.flattenDiagnosticMessageText(d.messageText,'\n')}))};
}

