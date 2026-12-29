// gen-langs-map.cjs
// 将 CodeMirror 的 languages 配置（含动态 import/legacy/sql 包装）
// 生成一个静态打包用的映射：扩展名、语言名称和别名 -> 对应加载函数
// 运行：node gen-langs-map.cjs input.js > langs.generated.ts

const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;

const inputPath = process.argv[2];
if (!inputPath) {
  console.error('Usage: node gen-langs-map.cjs <input.js>');
  process.exit(1);
}
const src = fs.readFileSync(inputPath, 'utf8');

const ast = parser.parse(src, {
  sourceType: 'unambiguous',
  plugins: ['dynamicImport']
});

function getProp(node, name) {
  if (!node || node.type !== 'ObjectExpression') return null;
  for (const p of node.properties) {
    if ((p.key?.name || p.key?.value) === name) return p;
  }
  return null;
}

function litStr(node) {
  return node && node.type === 'StringLiteral' ? node.value : null;
}

function arrStrs(propNode) {
  if (!propNode) return [];
  const val = propNode.value || propNode; // ObjectProperty vs direct
  const arr = val.type === 'ArrayExpression' ? val : val.value;
  if (!arr || arr.type !== 'ArrayExpression') return [];
  return arr.elements
    .map(e => (e && e.type === 'StringLiteral' ? e.value : null))
    .filter(Boolean);
}

function findReturnArg(fn) {
  // ObjectMethod / ObjectProperty(FunctionExpression/ArrowFunctionExpression)
  if (!fn) return null;
  if (fn.type === 'ObjectMethod') {
    const ret = (fn.body.body || []).find(s => s.type === 'ReturnStatement');
    return ret?.argument || null;
  }
  if (fn.type === 'ObjectProperty') {
    const v = fn.value;
    if (v.type === 'ArrowFunctionExpression' || v.type === 'FunctionExpression') {
      if (v.body.type === 'BlockStatement') {
        const ret = (v.body.body || []).find(s => s.type === 'ReturnStatement');
        return ret?.argument || null;
      }
      return v.body; // concise arrow body
    }
  }
  return null;
}

// 记录导入：按模块聚合命名导入；以及通配(* as)导入
const namedImports = new Map(); // module -> Set(symbol)
const starImports = new Map();  // module -> alias
const usedSymbols = new Set();  // 记录实际被使用的符号
let needsStreamLanguage = false;

function addNamed(module, sym) {
  if (!namedImports.has(module)) namedImports.set(module, new Set());
  namedImports.get(module).add(sym);
}
function addStar(module, alias) {
  starImports.set(module, alias);
}

function codeFrom(node) {
  return generate(node, { concise: true }).code;
}

function parseLoadSpec(loadNode) {
  // 可能是： import('pkg').then(m => m.xxx(...))
  //       或  import('pkg').then(m => legacy(m.xxx(...)))
  //       或  sql("Dialect")
  //       或  直接 return legacy(m.xyz)（几乎不会，但兼容）
  if (!loadNode) return null;

  // sql("DialectName")
  if (loadNode.type === 'CallExpression' && loadNode.callee?.name === 'sql') {
    const dialect = litStr(loadNode.arguments[0]);
    if (!dialect) return null;
    addStar('@codemirror/lang-sql', 'SQL');
    return { kind: 'sql', dialect };
  }

  // import('pkg').then(arrow)
  if (
    loadNode.type === 'CallExpression' &&
    loadNode.callee?.type === 'MemberExpression' &&
    loadNode.callee.property?.name === 'then'
  ) {
    const importCall = loadNode.callee.object;
    if (
      importCall?.type === 'CallExpression' &&
      importCall.callee?.type === 'Import'
    ) {
      const modArg = importCall.arguments[0];
      const modulePath = litStr(modArg);
      const thenArg = loadNode.arguments[0];
      // then(m => <expr>)
      let body = thenArg?.type === 'ArrowFunctionExpression' ? thenArg.body : null;
      if (!body) return null;

      // legacy(m.xxx(...)) or legacy(m.xxx)
      if (body.type === 'CallExpression' && body.callee?.name === 'legacy') {
        needsStreamLanguage = true;
        const inner = body.arguments[0];
        if (inner?.type === 'MemberExpression') {
          const symbol = inner.property.name || inner.property.value;
          addNamed(modulePath, symbol);
          usedSymbols.add(symbol);
          return { kind: 'legacy', modulePath, symbol, call: false, args: [] };
        }
        if (inner?.type === 'CallExpression' && inner.callee.type === 'MemberExpression') {
          const symbol = inner.callee.property.name || inner.callee.property.value;
          const args = inner.arguments.map(a => codeFrom(a));
          addNamed(modulePath, symbol);
          usedSymbols.add(symbol);
          return { kind: 'legacy', modulePath, symbol, call: true, args };
        }
        return null;
      }

      // m.xxx(...) 或 m.xxx
      if (body.type === 'CallExpression' && body.callee?.type === 'MemberExpression') {
        const symbol = body.callee.property.name || body.callee.property.value;
        const args = body.arguments.map(a => codeFrom(a));
        addNamed(modulePath, symbol);
        usedSymbols.add(symbol);
        return { kind: 'modern', modulePath, symbol, args };
      }
      if (body.type === 'MemberExpression') {
        const symbol = body.property.name || body.property.value;
        addNamed(modulePath, symbol);
        usedSymbols.add(symbol);
        return { kind: 'modern', modulePath, symbol, args: [] };
      }
    }
  }

  // 兜底：可能直接 legacy(m.xxx)
  if (loadNode.type === 'CallExpression' && loadNode.callee?.name === 'legacy') {
    needsStreamLanguage = true;
    const inner = loadNode.arguments[0];
    if (inner?.type === 'MemberExpression') {
      const symbol = inner.property.name || inner.property.value;
      // 模块不详，无法导入
      return { kind: 'legacy', modulePath: null, symbol, call: false, args: [] };
    }
  }

  return null;
}

let languagesArray = null;

traverse(ast, {
  VariableDeclarator(path) {
    const id = path.node.id;
    if (id.type === 'Identifier' && id.name === 'languages') {
      if (path.node.init && path.node.init.type === 'ArrayExpression') {
        languagesArray = path.node.init;
      }
    }
  }
});

if (!languagesArray) {
  console.error('未找到变量 `languages` 的数组定义。');
  process.exit(1);
}

const entries = [];
const aliases = new Map();
for (const el of languagesArray.elements) {
  if (!el) continue;
  // 期望是 language.LanguageDescription.of({ ... })
  if (el.type !== 'CallExpression') continue;

  // 取对象参数
  const obj = el.arguments?.[0];
  if (!obj || obj.type !== 'ObjectExpression') continue;

  const exts = arrStrs(getProp(obj, 'extensions'));
  if (!exts.length) continue; // 只为现有扩展名支持的语言添加别名

  // load 方法
  const loadProp = getProp(obj, 'load');
  const retArg = findReturnArg(loadProp);
  const spec = parseLoadSpec(retArg);

  if (!spec) continue;

  let expr;
  if (spec.kind === 'sql') {
    // 例如： () => SQL.sql({ dialect: SQL.SQLite })
    expr = `() => SQL.sql({ dialect: SQL.${spec.dialect} })`;
  } else if (spec.kind === 'modern') {
    // 例如： () => javascript({ jsx: true })
    const callArgs = spec.args.length ? `(${spec.args.join(',')})` : '()';
    expr = `() => ${spec.symbol}${callArgs}`;
  } else if (spec.kind === 'legacy') {
    // 例如： () => StreamLanguage.define(perl) 或 define(asn1({}))
    const inner = spec.call
      ? `${spec.symbol}(${spec.args.join(',')})`
      : spec.symbol;
    expr = `() => StreamLanguage.define(${inner})`;
    if (spec.modulePath) {
      addNamed(spec.modulePath, spec.symbol);
      usedSymbols.add(spec.symbol);
    }
  } else {
    continue;
  }

  for (const ext of exts) entries.push([ext, expr]);
  const name = litStr(getProp(obj, 'name')?.value);
  for (const alias of [name, ...arrStrs(getProp(obj, 'alias'))]) {
    if (alias) aliases.set(alias.toLowerCase(), expr);
  }
}

entries.push(['solidity', `() => solidity`]);
entries.push(['nix', `() => nix()`]);
entries.push(['svelte', `() => svelte()`]);

// 组装 import 语句
const importLines = [];
if (needsStreamLanguage) {
  importLines.push(`import { StreamLanguage, LanguageSupport } from '@codemirror/language';`);
}

for (const [mod, set] of namedImports) {
  if (mod === '@codemirror/lang-sql') continue; // 由星号导入覆盖
  // 只导入实际被使用的符号
  const usedNames = Array.from(set).filter(name => usedSymbols.has(name)).sort();
  if (usedNames.length > 0) {
    importLines.push(`import { ${usedNames.join(', ')} } from '${mod}';`);
  }
}
for (const [mod, alias] of starImports) {
  importLines.push(`import * as ${alias} from '${mod}';`);
}

importLines.push(`import { nix } from '@replit/codemirror-lang-nix';`);
importLines.push(`import { svelte } from '@replit/codemirror-lang-svelte';`);
importLines.push(`import { solidity } from '@replit/codemirror-lang-solidity';`);

// 去重 & 排序键
// 发生冲突时，原有扩展名和手动添加的语言优先。
const mapObj = new Map(aliases);
for (const [k, v] of entries) mapObj.set(k, v); // 后者覆盖前者
const sorted = Array.from(mapObj.entries()).sort((a, b) => a[0].localeCompare(b[0]));

// 格式化 key 的函数
function formatKey(key) {
  // 检查是否为有效的 JavaScript 标识符
  const isValidIdentifier = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key);
  
  if (isValidIdentifier) {
    return key; // 不用引号
  } else {
    return `'${key.replace(/'/g, "\\'")}'`; // 用单引号，转义内部的单引号
  }
}

// 输出文件内容
let out = '';
out += `// auto-generated by gen-langs-map.cjs – DO NOT EDIT\n`;
out += importLines.join('\n') + (importLines.length ? '\n\n' : '');
out += `export const langs = {\n`;
for (const [k, v] of sorted) {
  out += `  ${formatKey(k)}: ${v},\n`;
}
out += `} satisfies Record<string, () => LanguageSupport | StreamLanguage<unknown>>;\n\n`;

out += `export const langNames = Object.keys(langs) as LanguageName[];\n\n`;
out += `export type LanguageName = keyof typeof langs;\n`;
out += `export function loadLanguage<T extends LanguageName>(name: T): ReturnType<(typeof langs)[T]>;\n`;
out += `export function loadLanguage(name: LanguageName) {\n`;
out += `  return langs[name] ? langs[name]() : null;\n`;
out += `}\n`;

// 后处理：移除未使用的 objectiveC 导入
if (out.includes('objectiveC') && !out.includes('StreamLanguage.define(objectiveC)')) {
  // objectiveC 被导入但未使用，从 clike 导入中移除
  out = out.replace(
    /import { ([^}]*objectiveC[^}]*) } from '@codemirror\/legacy-modes\/mode\/clike';/,
    (match, imports) => {
      const cleanImports = imports
        .split(',')
        .map(s => s.trim())
        .filter(s => s !== 'objectiveC')
        .join(', ');
      return `import { ${cleanImports} } from '@codemirror/legacy-modes/mode/clike';`;
    }
  );
}

process.stdout.write(out);

// ── 自动同步 package.json 依赖 ──────────────────────────────────

function extractPkgName(modulePath) {
  // @scope/pkg/sub → @scope/pkg ;  pkg/sub → pkg
  if (modulePath.startsWith('@')) {
    const parts = modulePath.split('/');
    return parts.slice(0, 2).join('/');
  }
  return modulePath.split('/')[0];
}

function resolveVersionRange(pkgName) {
  // 先找本包 node_modules，再找 monorepo 根 node_modules
  const candidates = [
    path.resolve(__dirname, 'node_modules', pkgName, 'package.json'),
    path.resolve(__dirname, '../../node_modules', pkgName, 'package.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const { version } = JSON.parse(fs.readFileSync(p, 'utf8'));
      const [major, minor] = version.split('.');
      // 0.x 版本下 ^0.0.0 范围太窄（仅匹配 <0.1.0），需用 ^0.minor.0
      return major === '0' ? `^0.${minor}.0` : `^${major}.0.0`;
    }
  }
  return null;
}

// 1) 收集所有被导入的包名
const allModules = new Set();

if (needsStreamLanguage) {
  allModules.add('@codemirror/language');
}
for (const mod of namedImports.keys()) {
  allModules.add(extractPkgName(mod));
}
for (const mod of starImports.keys()) {
  allModules.add(extractPkgName(mod));
}
// 硬编码的 @replit 包
allModules.add('@replit/codemirror-lang-nix');
allModules.add('@replit/codemirror-lang-svelte');
allModules.add('@replit/codemirror-lang-solidity');

// 2) 读取 package.json 并合并依赖
const pkgJsonPath = path.resolve(__dirname, 'package.json');
const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
const deps = pkgJson.dependencies || {};

const added = [];
for (const mod of allModules) {
  if (deps[mod]) continue; // 已有声明的保留原版本号不动
  const range = resolveVersionRange(mod);
  if (range) {
    deps[mod] = range;
    added.push(`  + ${mod}: ${range}`);
  } else {
    console.error(`[warn] 无法解析 ${mod} 的版本，跳过`);
  }
}

// 按字母序排列
const sortedDeps = {};
for (const key of Object.keys(deps).sort()) {
  sortedDeps[key] = deps[key];
}
pkgJson.dependencies = sortedDeps;

fs.writeFileSync(pkgJsonPath, JSON.stringify(pkgJson, null, 2) + '\n', 'utf8');

if (added.length) {
  console.error(`[gen-langs-map] 已向 package.json 新增 ${added.length} 个依赖：`);
  added.forEach(l => console.error(l));
} else {
  console.error('[gen-langs-map] package.json 依赖已是最新，无需更新。');
}