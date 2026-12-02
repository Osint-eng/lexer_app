import type { SupportedLanguage, Token } from "./lexer.js";

export interface SourceLocation {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  tokenStart: number;
  tokenEnd: number;
}

export interface AstNodeBase {
  type: string;
  loc: SourceLocation;
}

export interface ProgramNode extends AstNodeBase {
  type: "Program";
  language: SupportedLanguage;
  body: StatementNode[];
}

export interface ParamNode extends AstNodeBase {
  type: "Param";
  name: string;
  defaultValue: ExpressionNode | null;
}

export interface FunctionDefNode extends AstNodeBase {
  type: "FunctionDef";
  name: string;
  params: ParamNode[];
  body: StatementNode[];
}

export interface IfNode extends AstNodeBase {
  type: "If";
  test: ExpressionNode;
  body: StatementNode[];
  orelse: StatementNode[];
}

export interface WhileNode extends AstNodeBase {
  type: "While";
  test: ExpressionNode;
  body: StatementNode[];
}

export interface ForNode extends AstNodeBase {
  type: "For";
  target: IdentifierNode;
  iter: ExpressionNode;
  body: StatementNode[];
}

export interface AssignNode extends AstNodeBase {
  type: "Assign";
  target: ExpressionNode;
  value: ExpressionNode;
}

export interface AugAssignNode extends AstNodeBase {
  type: "AugAssign";
  operator: string;
  target: ExpressionNode;
  value: ExpressionNode;
}

export interface ReturnNode extends AstNodeBase {
  type: "Return";
  value: ExpressionNode | null;
}

export interface ExprStmtNode extends AstNodeBase {
  type: "ExprStmt";
  expression: ExpressionNode;
}

export interface PassNode extends AstNodeBase {
  type: "Pass";
}

export interface BreakNode extends AstNodeBase {
  type: "Break";
}

export interface ContinueNode extends AstNodeBase {
  type: "Continue";
}

export interface BinOpNode extends AstNodeBase {
  type: "BinOp";
  operator: string;
  left: ExpressionNode;
  right: ExpressionNode;
}

export interface UnaryOpNode extends AstNodeBase {
  type: "UnaryOp";
  operator: string;
  operand: ExpressionNode;
}

export interface CallNode extends AstNodeBase {
  type: "Call";
  callee: ExpressionNode;
  args: ExpressionNode[];
}

export interface AttributeNode extends AstNodeBase {
  type: "Attribute";
  object: ExpressionNode;
  property: string;
}

export interface SubscriptNode extends AstNodeBase {
  type: "Subscript";
  object: ExpressionNode;
  index: ExpressionNode;
}

export interface ListNode extends AstNodeBase {
  type: "List";
  elements: ExpressionNode[];
}

export interface IdentifierNode extends AstNodeBase {
  type: "Identifier";
  name: string;
}

export interface LiteralNode extends AstNodeBase {
  type: "Literal";
  value: string | number | boolean | null;
  raw: string;
  kind: "number" | "string" | "boolean" | "none";
}

export type StatementNode =
  | FunctionDefNode
  | IfNode
  | WhileNode
  | ForNode
  | AssignNode
  | AugAssignNode
  | ReturnNode
  | ExprStmtNode
  | PassNode
  | BreakNode
  | ContinueNode;

export type ExpressionNode =
  | BinOpNode
  | UnaryOpNode
  | CallNode
  | AttributeNode
  | SubscriptNode
  | ListNode
  | IdentifierNode
  | LiteralNode;

export type AstNode = ProgramNode | ParamNode | StatementNode | ExpressionNode;

export interface ParseResult {
  supported: boolean;
  language: SupportedLanguage;
  ast: ProgramNode | null;
  error: string | null;
}

interface IndexedToken {
  token: Token;
  index: number;
}

const AUG_ASSIGN_OPS = new Set([
  "+=",
  "-=",
  "*=",
  "/=",
  "//=",
  "%=",
  "**=",
  "&=",
  "|=",
  "^=",
  "<<=",
  ">>=",
]);

const COMPARISON_OPS = new Set(["==", "!=", "<", "<=", ">", ">="]);

export class ParseError extends Error {
  line: number;
  column: number;

  constructor(message: string, token?: Token) {
    const location = token ? ` at line ${token.line}, column ${token.column}` : "";
    super(`${message}${location}`);
    this.name = "ParseError";
    this.line = token?.line ?? 1;
    this.column = token?.column ?? 1;
  }
}

function tokenEndColumn(token: Token): number {
  const lines = token.value.split("\n");
  if (lines.length === 1) {
    return token.column + token.value.length - 1;
  }
  return Math.max(1, lines[lines.length - 1].length);
}

function tokenEndLine(token: Token): number {
  let line = token.line;
  for (let i = 0; i < token.value.length; i++) {
    if (token.value.charCodeAt(i) === 10) line++;
  }
  return line;
}

function makeLoc(start: IndexedToken, end: IndexedToken): SourceLocation {
  return {
    startLine: start.token.line,
    startColumn: start.token.column,
    endLine: tokenEndLine(end.token),
    endColumn: tokenEndColumn(end.token),
    tokenStart: start.index,
    tokenEnd: end.index,
  };
}

function mergeLoc(start: SourceLocation, end: SourceLocation): SourceLocation {
  return {
    startLine: start.startLine,
    startColumn: start.startColumn,
    endLine: end.endLine,
    endColumn: end.endColumn,
    tokenStart: start.tokenStart,
    tokenEnd: end.tokenEnd,
  };
}

function parsePythonNumberLiteral(raw: string): number | string {
  const clean = raw.replace(/_/g, "");
  const num = Number(clean);
  return Number.isFinite(num) ? num : raw;
}

function unquotePythonString(raw: string): string {
  let body = raw;
  while (body.length > 0 && /^[fFrRbBuU]/.test(body)) {
    body = body.slice(1);
  }
  if (
    (body.startsWith('"""') && body.endsWith('"""')) ||
    (body.startsWith("'''") && body.endsWith("'''"))
  ) {
    return body.slice(3, -3);
  }
  if (body.length >= 2) {
    return body.slice(1, -1);
  }
  return body;
}

class PythonParser {
  private readonly items: IndexedToken[];
  private pos = 0;
  private parenDepth = 0;

  constructor(tokens: Token[]) {
    this.items = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].category !== "comment") {
        this.items.push({ token: tokens[i], index: i });
      }
    }
  }

  parseProgram(): ProgramNode {
    if (this.items.length === 0) {
      return {
        type: "Program",
        language: "python",
        body: [],
        loc: {
          startLine: 1,
          startColumn: 1,
          endLine: 1,
          endColumn: 1,
          tokenStart: 0,
          tokenEnd: -1,
        },
      };
    }

    const first = this.items[0];
    const topIndent = first.token.column;
    const body: StatementNode[] = [];

    while (!this.isAtEnd()) {
      const next = this.peek()!;
      if (next.token.column !== topIndent) {
        throw new ParseError(
          `Unexpected indentation (expected column ${topIndent})`,
          next.token,
        );
      }
      body.push(this.parseStatement(topIndent));
    }

    const last = this.items[this.items.length - 1];
    return {
      type: "Program",
      language: "python",
      body,
      loc: makeLoc(first, last),
    };
  }

  private isAtEnd(): boolean {
    return this.pos >= this.items.length;
  }

  private peek(offset = 0): IndexedToken | undefined {
    return this.items[this.pos + offset];
  }

  private previous(): IndexedToken {
    return this.items[this.pos - 1];
  }

  private advance(): IndexedToken {
    return this.items[this.pos++];
  }

  private checkType(type: string, offset = 0): boolean {
    const item = this.peek(offset);
    return item !== undefined && item.token.type === type;
  }

  private checkOp(value: string, offset = 0): boolean {
    const item = this.peek(offset);
    return item !== undefined && item.token.type === "OP" && item.token.value === value;
  }

  private expectType(type: string, message: string): IndexedToken {
    const item = this.peek();
    if (!item || item.token.type !== type) {
      throw new ParseError(message, item?.token ?? this.previous()?.token);
    }
    return this.advance();
  }

  private canContinueSameLineOrWrapped(): boolean {
    const next = this.peek();
    if (!next) return false;
    if (this.parenDepth > 0) return true;
    const prev = this.previous();
    return prev !== undefined && next.token.line === tokenEndLine(prev.token);
  }

  private finishSimpleStatement(): void {
    const next = this.peek();
    if (!next) return;

    if (next.token.type === "SEMICOLON") {
      this.advance();
      return;
    }

    const prev = this.previous();
    if (prev && next.token.line === tokenEndLine(prev.token)) {
      throw new ParseError(
        `Unexpected token ${JSON.stringify(next.token.value)}`,
        next.token,
      );
    }
  }

  private parseSuite(parentIndent: number, headerLine: number): StatementNode[] {
    const first = this.peek();
    if (!first) {
      throw new ParseError("Expected an indented block", this.previous()?.token);
    }

    // Support single-line suites such as `if x: return x`
    if (first.token.line === headerLine) {
      return [this.parseSimpleStatement()];
    }

    if (first.token.column <= parentIndent) {
      throw new ParseError(
        `Expected an indented block (column > ${parentIndent})`,
        first.token,
      );
    }

    const blockIndent = first.token.column;
    const stmts: StatementNode[] = [];

    while (!this.isAtEnd()) {
      const next = this.peek()!;
      if (next.token.column < blockIndent) {
        break;
      }
      if (next.token.column > blockIndent) {
        throw new ParseError(
          `Unexpected indentation (expected column ${blockIndent})`,
          next.token,
        );
      }
      stmts.push(this.parseStatement(blockIndent));
    }

    return stmts;
  }

  private parseStatement(stmtIndent: number): StatementNode {
    const next = this.peek()!;
    switch (next.token.type) {
      case "DEF":
        return this.parseFunctionDef(stmtIndent);
      case "IF":
        return this.parseIf(stmtIndent, "IF");
      case "WHILE":
        return this.parseWhile(stmtIndent);
      case "FOR":
        return this.parseFor(stmtIndent);
      default:
        return this.parseSimpleStatement();
    }
  }

  private parseSimpleStatement(): StatementNode {
    const next = this.peek()!;
    switch (next.token.type) {
      case "RETURN":
        return this.parseReturn();
      case "PASS": {
        const tok = this.advance();
        this.finishSimpleStatement();
        return { type: "Pass", loc: makeLoc(tok, tok) };
      }
      case "BREAK": {
        const tok = this.advance();
        this.finishSimpleStatement();
        return { type: "Break", loc: makeLoc(tok, tok) };
      }
      case "CONTINUE": {
        const tok = this.advance();
        this.finishSimpleStatement();
        return { type: "Continue", loc: makeLoc(tok, tok) };
      }
      default:
        return this.parseAssignOrExprStmt();
    }
  }

  private parseFunctionDef(stmtIndent: number): FunctionDefNode {
    const defTok = this.advance();
    const nameTok = this.expectType("IDENT", "Expected function name after 'def'");
    this.expectType("LPAREN", "Expected '(' after function name");

    this.parenDepth++;
    const params: ParamNode[] = [];
    while (!this.isAtEnd() && !this.checkType("RPAREN")) {
      const paramTok = this.expectType("IDENT", "Expected parameter name");
      let defaultValue: ExpressionNode | null = null;
      let endLoc = makeLoc(paramTok, paramTok);

      if (this.checkOp("=")) {
        this.advance();
        defaultValue = this.parseExpression();
        endLoc = mergeLoc(endLoc, defaultValue.loc);
      }

      params.push({
        type: "Param",
        name: paramTok.token.value,
        defaultValue,
        loc: endLoc,
      });

      if (this.checkType("COMMA")) {
        this.advance();
      } else {
        break;
      }
    }
    this.parenDepth--;

    this.expectType("RPAREN", "Expected ')' after function parameters");
    const colonTok = this.expectType("COLON", "Expected ':' after function signature");
    const body = this.parseSuite(stmtIndent, tokenEndLine(colonTok.token));
    const endLoc = body.length > 0 ? body[body.length - 1].loc : makeLoc(defTok, colonTok);

    return {
      type: "FunctionDef",
      name: nameTok.token.value,
      params,
      body,
      loc: mergeLoc(makeLoc(defTok, defTok), endLoc),
    };
  }

  private parseIf(stmtIndent: number, keywordType: "IF" | "ELIF"): IfNode {
    const ifTok = this.advance();
    const test = this.parseExpression();
    const colonTok = this.expectType("COLON", `Expected ':' after ${keywordType.toLowerCase()} condition`);
    const body = this.parseSuite(stmtIndent, tokenEndLine(colonTok.token));

    let orelse: StatementNode[] = [];
    const next = this.peek();
    if (next && next.token.column === stmtIndent) {
      if (next.token.type === "ELIF") {
        orelse = [this.parseIf(stmtIndent, "ELIF")];
      } else if (next.token.type === "ELSE") {
        this.advance();
        const elseColon = this.expectType("COLON", "Expected ':' after 'else'");
        orelse = this.parseSuite(stmtIndent, tokenEndLine(elseColon.token));
      }
    }

    const lastNode =
      orelse.length > 0
        ? orelse[orelse.length - 1].loc
        : body.length > 0
          ? body[body.length - 1].loc
          : makeLoc(ifTok, colonTok);

    return {
      type: "If",
      test,
      body,
      orelse,
      loc: mergeLoc(makeLoc(ifTok, ifTok), lastNode),
    };
  }

  private parseWhile(stmtIndent: number): WhileNode {
    const whileTok = this.advance();
    const test = this.parseExpression();
    const colonTok = this.expectType("COLON", "Expected ':' after while condition");
    const body = this.parseSuite(stmtIndent, tokenEndLine(colonTok.token));
    const endLoc = body.length > 0 ? body[body.length - 1].loc : makeLoc(whileTok, colonTok);

    return {
      type: "While",
      test,
      body,
      loc: mergeLoc(makeLoc(whileTok, whileTok), endLoc),
    };
  }

  private parseFor(stmtIndent: number): ForNode {
    const forTok = this.advance();
    const targetTok = this.expectType("IDENT", "Expected loop variable after 'for'");
    const target: IdentifierNode = {
      type: "Identifier",
      name: targetTok.token.value,
      loc: makeLoc(targetTok, targetTok),
    };
    this.expectType("IN", "Expected 'in' after loop variable");
    const iter = this.parseExpression();
    const colonTok = this.expectType("COLON", "Expected ':' after for-loop iterable");
    const body = this.parseSuite(stmtIndent, tokenEndLine(colonTok.token));
    const endLoc = body.length > 0 ? body[body.length - 1].loc : makeLoc(forTok, colonTok);

    return {
      type: "For",
      target,
      iter,
      body,
      loc: mergeLoc(makeLoc(forTok, forTok), endLoc),
    };
  }

  private parseReturn(): ReturnNode {
    const retTok = this.advance();
    const next = this.peek();

    let value: ExpressionNode | null = null;
    if (
      next &&
      next.token.type !== "SEMICOLON" &&
      next.token.line === tokenEndLine(retTok.token)
    ) {
      value = this.parseExpression();
    }

    this.finishSimpleStatement();
    return {
      type: "Return",
      value,
      loc: value ? mergeLoc(makeLoc(retTok, retTok), value.loc) : makeLoc(retTok, retTok),
    };
  }

  private isAssignable(expr: ExpressionNode): boolean {
    return (
      expr.type === "Identifier" ||
      expr.type === "Attribute" ||
      expr.type === "Subscript"
    );
  }

  private parseAssignOrExprStmt(): StatementNode {
    const expr = this.parseExpression();
    const next = this.peek();
    const onSameLine = next !== undefined && next.token.line === expr.loc.endLine;

    if (onSameLine && next.token.type === "OP" && next.token.value === "=") {
      if (!this.isAssignable(expr)) {
        throw new ParseError("Invalid assignment target", next.token);
      }
      this.advance();
      const value = this.parseExpression();
      this.finishSimpleStatement();
      return {
        type: "Assign",
        target: expr,
        value,
        loc: mergeLoc(expr.loc, value.loc),
      };
    }

    if (onSameLine && next.token.type === "OP" && AUG_ASSIGN_OPS.has(next.token.value)) {
      if (!this.isAssignable(expr)) {
        throw new ParseError("Invalid augmented assignment target", next.token);
      }
      const opTok = this.advance();
      const value = this.parseExpression();
      this.finishSimpleStatement();
      return {
        type: "AugAssign",
        operator: opTok.token.value,
        target: expr,
        value,
        loc: mergeLoc(expr.loc, value.loc),
      };
    }

    this.finishSimpleStatement();
    return {
      type: "ExprStmt",
      expression: expr,
      loc: expr.loc,
    };
  }

  /* ---------- Expressions (Precedence Climbing) ---------- */

  private parseExpression(): ExpressionNode {
    return this.parseOr();
  }

  private parseOr(): ExpressionNode {
    let left = this.parseAnd();
    while (this.canContinueSameLineOrWrapped() && this.checkType("OR")) {
      this.advance();
      const right = this.parseAnd();
      left = {
        type: "BinOp",
        operator: "or",
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseAnd(): ExpressionNode {
    let left = this.parseNot();
    while (this.canContinueSameLineOrWrapped() && this.checkType("AND")) {
      this.advance();
      const right = this.parseNot();
      left = {
        type: "BinOp",
        operator: "and",
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseNot(): ExpressionNode {
    if (this.checkType("NOT")) {
      const opTok = this.advance();
      const operand = this.parseNot();
      return {
        type: "UnaryOp",
        operator: "not",
        operand,
        loc: mergeLoc(makeLoc(opTok, opTok), operand.loc),
      };
    }
    return this.parseComparison();
  }

  private parseComparison(): ExpressionNode {
    let left = this.parseBitOr();

    while (this.canContinueSameLineOrWrapped()) {
      const next = this.peek()!;
      if (next.token.type === "OP" && COMPARISON_OPS.has(next.token.value)) {
        const opTok = this.advance();
        const right = this.parseBitOr();
        left = {
          type: "BinOp",
          operator: opTok.token.value,
          left,
          right,
          loc: mergeLoc(left.loc, right.loc),
        };
      } else if (next.token.type === "IN" || next.token.type === "IS") {
        let operator = next.token.value;
        this.advance();
        if (operator === "is" && this.checkType("NOT")) {
          this.advance();
          operator = "is not";
        }
        const right = this.parseBitOr();
        left = {
          type: "BinOp",
          operator,
          left,
          right,
          loc: mergeLoc(left.loc, right.loc),
        };
      } else if (next.token.type === "NOT" && this.checkType("IN", 1)) {
        this.advance();
        this.advance();
        const right = this.parseBitOr();
        left = {
          type: "BinOp",
          operator: "not in",
          left,
          right,
          loc: mergeLoc(left.loc, right.loc),
        };
      } else {
        break;
      }
    }

    return left;
  }

  private parseBitOr(): ExpressionNode {
    let left = this.parseBitXor();
    while (this.canContinueSameLineOrWrapped() && this.checkOp("|")) {
      this.advance();
      const right = this.parseBitXor();
      left = {
        type: "BinOp",
        operator: "|",
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseBitXor(): ExpressionNode {
    let left = this.parseBitAnd();
    while (this.canContinueSameLineOrWrapped() && this.checkOp("^")) {
      this.advance();
      const right = this.parseBitAnd();
      left = {
        type: "BinOp",
        operator: "^",
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseBitAnd(): ExpressionNode {
    let left = this.parseShift();
    while (this.canContinueSameLineOrWrapped() && this.checkOp("&")) {
      this.advance();
      const right = this.parseShift();
      left = {
        type: "BinOp",
        operator: "&",
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseShift(): ExpressionNode {
    let left = this.parseAdditive();
    while (
      this.canContinueSameLineOrWrapped() &&
      (this.checkOp("<<") || this.checkOp(">>"))
    ) {
      const opTok = this.advance();
      const right = this.parseAdditive();
      left = {
        type: "BinOp",
        operator: opTok.token.value,
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseAdditive(): ExpressionNode {
    let left = this.parseMultiplicative();
    while (
      this.canContinueSameLineOrWrapped() &&
      (this.checkOp("+") || this.checkOp("-"))
    ) {
      const opTok = this.advance();
      const right = this.parseMultiplicative();
      left = {
        type: "BinOp",
        operator: opTok.token.value,
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseMultiplicative(): ExpressionNode {
    let left = this.parseUnary();
    while (
      this.canContinueSameLineOrWrapped() &&
      (this.checkOp("*") ||
        this.checkOp("/") ||
        this.checkOp("//") ||
        this.checkOp("%"))
    ) {
      const opTok = this.advance();
      const right = this.parseUnary();
      left = {
        type: "BinOp",
        operator: opTok.token.value,
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseUnary(): ExpressionNode {
    if (this.checkOp("-") || this.checkOp("+") || this.checkOp("~")) {
      const opTok = this.advance();
      const operand = this.parseUnary();
      return {
        type: "UnaryOp",
        operator: opTok.token.value,
        operand,
        loc: mergeLoc(makeLoc(opTok, opTok), operand.loc),
      };
    }
    return this.parsePower();
  }

  private parsePower(): ExpressionNode {
    const base = this.parsePostfix();
    if (this.canContinueSameLineOrWrapped() && this.checkOp("**")) {
      this.advance();
      const exp = this.parseUnary();
      return {
        type: "BinOp",
        operator: "**",
        left: base,
        right: exp,
        loc: mergeLoc(base.loc, exp.loc),
      };
    }
    return base;
  }

  private parsePostfix(): ExpressionNode {
    let expr = this.parsePrimary();

    while (this.canContinueSameLineOrWrapped()) {
      if (this.checkType("LPAREN")) {
        this.advance();
        this.parenDepth++;
        const args: ExpressionNode[] = [];
        while (!this.isAtEnd() && !this.checkType("RPAREN")) {
          args.push(this.parseExpression());
          if (this.checkType("COMMA")) {
            this.advance();
          } else {
            break;
          }
        }
        this.parenDepth--;
        const closeParen = this.expectType("RPAREN", "Expected ')' after call arguments");
        expr = {
          type: "Call",
          callee: expr,
          args,
          loc: mergeLoc(expr.loc, makeLoc(closeParen, closeParen)),
        };
      } else if (this.checkType("DOT")) {
        this.advance();
        const propTok = this.expectType("IDENT", "Expected attribute name after '.'");
        expr = {
          type: "Attribute",
          object: expr,
          property: propTok.token.value,
          loc: mergeLoc(expr.loc, makeLoc(propTok, propTok)),
        };
      } else if (this.checkType("LBRACKET")) {
        this.advance();
        this.parenDepth++;
        const index = this.parseExpression();
        this.parenDepth--;
        const closeBracket = this.expectType("RBRACKET", "Expected ']' after subscript index");
        expr = {
          type: "Subscript",
          object: expr,
          index,
          loc: mergeLoc(expr.loc, makeLoc(closeBracket, closeBracket)),
        };
      } else {
        break;
      }
    }

    return expr;
  }

  private parsePrimary(): ExpressionNode {
    const item = this.peek();
    if (!item) {
      throw new ParseError("Unexpected end of input in expression", this.previous()?.token);
    }

    const { token } = item;

    if (token.type === "NUMBER") {
      this.advance();
      return {
        type: "Literal",
        value: parsePythonNumberLiteral(token.value),
        raw: token.value,
        kind: "number",
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "STRING") {
      this.advance();
      return {
        type: "Literal",
        value: unquotePythonString(token.value),
        raw: token.value,
        kind: "string",
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "TRUE" || token.type === "FALSE") {
      this.advance();
      return {
        type: "Literal",
        value: token.type === "TRUE",
        raw: token.value,
        kind: "boolean",
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "NONE") {
      this.advance();
      return {
        type: "Literal",
        value: null,
        raw: token.value,
        kind: "none",
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "IDENT") {
      this.advance();
      return {
        type: "Identifier",
        name: token.value,
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "LPAREN") {
      const openTok = this.advance();
      this.parenDepth++;
      const inner = this.parseExpression();
      this.parenDepth--;
      const closeTok = this.expectType("RPAREN", "Expected closing ')'");
      return {
        ...inner,
        loc: mergeLoc(makeLoc(openTok, openTok), makeLoc(closeTok, closeTok)),
      };
    }

    if (token.type === "LBRACKET") {
      const openTok = this.advance();
      this.parenDepth++;
      const elements: ExpressionNode[] = [];
      while (!this.isAtEnd() && !this.checkType("RBRACKET")) {
        elements.push(this.parseExpression());
        if (this.checkType("COMMA")) {
          this.advance();
        } else {
          break;
        }
      }
      this.parenDepth--;
      const closeTok = this.expectType("RBRACKET", "Expected closing ']'");
      return {
        type: "List",
        elements,
        loc: mergeLoc(makeLoc(openTok, openTok), makeLoc(closeTok, closeTok)),
      };
    }

    throw new ParseError(
      `Unexpected token ${JSON.stringify(token.value)} (${token.type})`,
      token,
    );
  }
}

const LANGUAGE_PARSERS: Partial<
  Record<SupportedLanguage, (tokens: Token[]) => ProgramNode>
> = {
  python: (tokens) => new PythonParser(tokens).parseProgram(),
};

export function parse(
  tokens: Token[],
  language: SupportedLanguage = "python",
): ParseResult {
  const parserFn = LANGUAGE_PARSERS[language];
  if (!parserFn) {
    return {
      supported: false,
      language,
      ast: null,
      error: null,
    };
  }

  try {
    const ast = parserFn(tokens);
    return {
      supported: true,
      language,
      ast,
      error: null,
    };
  } catch (err) {
    return {
      supported: true,
      language,
      ast: null,
      error: err instanceof Error ? err.message : "Parser error",
    };
  }
}
