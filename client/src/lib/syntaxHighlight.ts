export type SyntaxTokenKind =
  'comment' | 'string' | 'keyword' | 'type' | 'number' | 'function' | 'operator' | 'plain';

export interface SyntaxToken {
  kind: SyntaxTokenKind;
  value: string;
}

const KEYWORDS = new Set([
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'default',
  'delete',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'from',
  'function',
  'if',
  'import',
  'in',
  'interface',
  'let',
  'model',
  'new',
  'null',
  'of',
  'private',
  'public',
  'readonly',
  'return',
  'static',
  'switch',
  'throw',
  'true',
  'try',
  'type',
  'typeof',
  'undefined',
  'var',
  'void',
  'while',
  // SQL / Python / Shell keywords
  'SELECT',
  'FROM',
  'WHERE',
  'JOIN',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'INDEX',
  'ORDER',
  'BY',
  'ASC',
  'DESC',
  'LIMIT',
  'AND',
  'OR',
  'NOT',
  'NULL',
  'def',
  'elif',
  'None',
  'True',
  'False',
  'with',
  'as',
  'yield',
]);

const TYPES = new Set([
  'Array',
  'Boolean',
  'Date',
  'Error',
  'Map',
  'Number',
  'Object',
  'Promise',
  'Record',
  'Set',
  'String',
  'boolean',
  'number',
  'string',
  'unknown',
  'never',
  'any',
  'UUID',
  'VARCHAR',
  'TEXT',
  'INTEGER',
  'BOOLEAN',
  'TIMESTAMP',
  'ReactNode',
]);

function pushToken(tokens: SyntaxToken[], kind: SyntaxTokenKind, value: string): void {
  if (!value) return;
  const last = tokens[tokens.length - 1];
  if (last && last.kind === kind) {
    last.value += value;
    return;
  }
  tokens.push({ kind, value });
}

/**
 * Single-pass tokenizer for technical blog code blocks.
 * Produces typed spans rendered strictly as React nodes (no HTML injection).
 */
export function tokenizeCodeBlock(code: string, language?: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const lang = (language ?? '').toLowerCase();
  const isSql = lang === 'sql';
  const isHashCommentLang =
    lang === 'bash' ||
    lang === 'sh' ||
    lang === 'python' ||
    lang === 'py' ||
    lang === 'yaml' ||
    lang === 'yml';

  let index = 0;
  const len = code.length;

  while (index < len) {
    const ch = code[index];
    const next = code[index + 1];

    // Line comments: //, -- (SQL), # (shell/python/yaml)
    if (
      (ch === '/' && next === '/') ||
      (isSql && ch === '-' && next === '-') ||
      (isHashCommentLang && ch === '#')
    ) {
      const end = code.indexOf('\n', index);
      const sliceEnd = end === -1 ? len : end;
      pushToken(tokens, 'comment', code.slice(index, sliceEnd));
      index = sliceEnd;
      continue;
    }

    // Block comments /* ... */
    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', index + 2);
      const sliceEnd = end === -1 ? len : end + 2;
      pushToken(tokens, 'comment', code.slice(index, sliceEnd));
      index = sliceEnd;
      continue;
    }

    // Strings: ', ", `
    if (ch === '"' || ch === "'" || ch === '`') {
      let end = index + 1;
      while (end < len) {
        if (code[end] === '\\') {
          end += 2;
          continue;
        }
        if (code[end] === ch) {
          end += 1;
          break;
        }
        if (ch !== '`' && code[end] === '\n') {
          break;
        }
        end += 1;
      }
      pushToken(tokens, 'string', code.slice(index, end));
      index = end;
      continue;
    }

    // Numbers
    if (/\d/.test(ch) && (index === 0 || !/[a-zA-Z0-9_$]/.test(code[index - 1]))) {
      let end = index + 1;
      while (end < len && /[0-9a-fA-FxXbBoO._]/.test(code[end])) {
        end += 1;
      }
      pushToken(tokens, 'number', code.slice(index, end));
      index = end;
      continue;
    }

    // Identifiers & Keywords
    if (/[a-zA-Z_$]/.test(ch)) {
      let end = index + 1;
      while (end < len && /[a-zA-Z0-9_$]/.test(code[end])) {
        end += 1;
      }
      const word = code.slice(index, end);
      if (KEYWORDS.has(word) || (isSql && KEYWORDS.has(word.toUpperCase()))) {
        pushToken(tokens, 'keyword', word);
      } else if (TYPES.has(word) || /^[A-Z][A-Za-z0-9]*$/.test(word)) {
        pushToken(tokens, 'type', word);
      } else if (code[end] === '(') {
        pushToken(tokens, 'function', word);
      } else {
        pushToken(tokens, 'plain', word);
      }
      index = end;
      continue;
    }

    // Operators / punctuation
    if ('=+-*/<>!&|?:'.includes(ch)) {
      pushToken(tokens, 'operator', ch);
      index += 1;
      continue;
    }

    pushToken(tokens, 'plain', ch);
    index += 1;
  }

  return tokens;
}

export const TOKEN_COLOR_CLASS: Record<SyntaxTokenKind, string> = {
  comment: 'text-slate-400 italic',
  string: 'text-emerald-300',
  keyword: 'text-sky-300 font-medium',
  type: 'text-amber-300',
  number: 'text-violet-300',
  function: 'text-blue-200',
  operator: 'text-cyan-300',
  plain: 'text-slate-100',
};
