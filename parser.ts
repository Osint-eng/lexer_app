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
  dataType?: string;
  defaultValue: ExpressionNode | null;
}

export interface FunctionDefNode extends AstNodeBase {
  type: "FunctionDef";
  name: string;
  returnType?: string;
  modifiers?: string[];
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
  kind: "number" | "string" | "char" | "boolean" | "none";
}

export interface PreprocessorNode extends AstNodeBase {
  type: "Preprocessor";
  directive: string;
  value: string;
  raw: string;
}

export interface ImportNode extends AstNodeBase {
  type: "Import";
  kind: "import" | "package" | "using";
  path: string;
}

export interface ClassDefNode extends AstNodeBase {
  type: "ClassDef";
  kind: "class" | "struct" | "interface" | "namespace";
  name: string;
  modifiers: string[];
  body: StatementNode[];
}

export interface VarDeclNode extends AstNodeBase {
  type: "VarDecl";
  dataType: string;
  target: IdentifierNode;
  value: ExpressionNode | null;
}

export interface CForNode extends AstNodeBase {
  type: "CFor";
  init: StatementNode | ExpressionNode | null;
  test: ExpressionNode | null;
  update: ExpressionNode | null;
  body: StatementNode[];
}

export interface DoWhileNode extends AstNodeBase {
  type: "DoWhile";
  test: ExpressionNode;
  body: StatementNode[];
}

export interface BlockNode extends AstNodeBase {
  type: "Block";
  body: StatementNode[];
}

export interface ConditionalNode extends AstNodeBase {
  type: "Conditional";
  test: ExpressionNode;
  consequent: ExpressionNode;
  alternate: ExpressionNode;
}

export interface NewExprNode extends AstNodeBase {
  type: "NewExpr";
  className: string;
  args: ExpressionNode[];
}

export type StatementNode =
  | FunctionDefNode
  | ClassDefNode
  | VarDeclNode
  | PreprocessorNode
  | ImportNode
  | IfNode
  | WhileNode
  | DoWhileNode
  | ForNode
  | CForNode
  | BlockNode
  | AssignNode
  | AugAssignNode
  | ReturnNode
  | ExprStmtNode
  | PassNode
  | BreakNode
  | ContinueNode;

export type ExpressionNode =
  | ConditionalNode
  | BinOpNode
  | UnaryOpNode
  | NewExprNode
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
      if (
        tokens[i].category !== "comment" &&
        tokens[i].category !== "error" &&
        tokens[i].type !== "ERROR" &&
        tokens[i].type !== "NEWLINE" &&
        tokens[i].type !== "INDENT" &&
        tokens[i].type !== "DEDENT"
      ) {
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

const C_FAMILY_MODIFIERS = new Set([
  "public",
  "private",
  "protected",
  "static",
  "final",
  "abstract",
  "virtual",
  "inline",
  "extern",
  "register",
  "volatile",
  "constexpr",
  "mutable",
  "explicit",
  "friend",
  "synchronized",
  "native",
  "transient",
  "strictfp",
  "const",
]);

const C_FAMILY_TYPE_KEYWORDS = new Set([
  "void",
  "int",
  "char",
  "float",
  "double",
  "long",
  "short",
  "signed",
  "unsigned",
  "bool",
  "boolean",
  "byte",
  "auto",
  "wchar_t",
]);

const C_FAMILY_AUG_ASSIGN_OPS = new Set([
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
  "<<=",
  ">>=",
  ">>>=",
]);

function parseCFamilyNumberLiteral(raw: string): number | string {
  const clean = raw.replace(/[_']/g, "").replace(/[fFdDlLuU]+$/, "");
  const num = Number(clean);
  return Number.isFinite(num) ? num : raw;
}

function unquoteCFamilyString(raw: string): string {
  return raw.length >= 2 ? raw.slice(1, -1) : raw;
}

class CFamilyParser {
  private readonly items: IndexedToken[];
  private readonly language: "c" | "cpp" | "java";
  private pos = 0;

  constructor(tokens: Token[], language: "c" | "cpp" | "java") {
    this.language = language;
    this.items = [];
    for (let i = 0; i < tokens.length; i++) {
      if (
        tokens[i].category !== "comment" &&
        tokens[i].category !== "error" &&
        tokens[i].type !== "ERROR"
      ) {
        this.items.push({ token: tokens[i], index: i });
      }
    }
  }

  parseProgram(): ProgramNode {
    if (this.items.length === 0) {
      return {
        type: "Program",
        language: this.language,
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
    const body: StatementNode[] = [];

    while (!this.isAtEnd()) {
      const parsed = this.parseStatementListItem(null);
      if (Array.isArray(parsed)) {
        body.push(...parsed);
      } else if (parsed) {
        body.push(parsed);
      }
    }

    const last = this.items[this.items.length - 1];
    return {
      type: "Program",
      language: this.language,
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

  private skipAnnotations(): IndexedToken | null {
    let firstAnnot: IndexedToken | null = null;
    while (this.checkType("ANNOTATION")) {
      const tok = this.advance();
      if (!firstAnnot) firstAnnot = tok;
      if (this.checkType("LPAREN")) {
        this.advance();
        let depth = 1;
        while (!this.isAtEnd() && depth > 0) {
          if (this.checkType("LPAREN")) depth++;
          else if (this.checkType("RPAREN")) depth--;
          this.advance();
        }
      }
    }
    return firstAnnot;
  }

  private parseStatementListItem(
    enclosingClassName: string | null,
  ): StatementNode | StatementNode[] | null {
    const annotStart = this.skipAnnotations();
    if (this.isAtEnd()) {
      return null;
    }

    const next = this.peek()!;

    // Stray empty semicolons
    if (next.token.type === "SEMICOLON") {
      this.advance();
      return null;
    }

    // C++ class member access labels: public:, private:, protected:
    if (
      enclosingClassName !== null &&
      (next.token.type === "PUBLIC" ||
        next.token.type === "PRIVATE" ||
        next.token.type === "PROTECTED") &&
      this.checkType("COLON", 1)
    ) {
      this.advance();
      this.advance();
      return null;
    }

    if (next.token.type === "PREPROC") {
      return this.parsePreprocessor();
    }

    if (next.token.type === "PACKAGE" || next.token.type === "IMPORT") {
      return this.parsePackageOrImport();
    }

    if (next.token.type === "USING") {
      return this.parseUsingDirective();
    }

    if (next.token.type === "NAMESPACE") {
      return this.parseNamespace();
    }

    if (next.token.type === "IF") {
      return this.parseIf();
    }

    if (next.token.type === "WHILE") {
      return this.parseWhile();
    }

    if (next.token.type === "DO") {
      return this.parseDoWhile();
    }

    if (next.token.type === "FOR") {
      return this.parseFor();
    }

    if (next.token.type === "RETURN") {
      return this.parseReturn();
    }

    if (next.token.type === "BREAK") {
      const tok = this.advance();
      const semi = this.expectType("SEMICOLON", "Expected ';' after 'break'");
      return { type: "Break", loc: makeLoc(tok, semi) };
    }

    if (next.token.type === "CONTINUE") {
      const tok = this.advance();
      const semi = this.expectType("SEMICOLON", "Expected ';' after 'continue'");
      return { type: "Continue", loc: makeLoc(tok, semi) };
    }

    if (next.token.type === "LBRACE") {
      return this.parseBlockNode();
    }

    // Try Class / Struct / Interface / Function / Variable declaration
    const decl = this.tryParseDeclaration(enclosingClassName, annotStart);
    if (decl !== null) {
      return decl;
    }

    return this.parseAssignOrExprStmt();
  }

  private parsePreprocessor(): PreprocessorNode {
    const tok = this.advance();
    const trimmed = tok.token.value.trim();
    const spaceIdx = trimmed.search(/\s/);
    const directive = spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
    const value = spaceIdx === -1 ? "" : trimmed.slice(spaceIdx).trim();
    return {
      type: "Preprocessor",
      directive,
      value,
      raw: tok.token.value,
      loc: makeLoc(tok, tok),
    };
  }

  private parsePackageOrImport(): ImportNode {
    const kwTok = this.advance();
    const kind = kwTok.token.type === "PACKAGE" ? "package" : "import";
    const parts: string[] = [];
    while (!this.isAtEnd() && !this.checkType("SEMICOLON")) {
      parts.push(this.advance().token.value);
    }
    const semi = this.expectType("SEMICOLON", `Expected ';' after ${kind}`);
    return {
      type: "Import",
      kind,
      path: parts.join(" ").replace(/\s*\.\s*/g, ".").replace(/\s*\*\s*/g, "*"),
      loc: makeLoc(kwTok, semi),
    };
  }

  private parseUsingDirective(): ImportNode {
    const kwTok = this.advance();
    const parts: string[] = [];
    while (!this.isAtEnd() && !this.checkType("SEMICOLON")) {
      parts.push(this.advance().token.value);
    }
    const semi = this.expectType("SEMICOLON", "Expected ';' after 'using'");
    return {
      type: "Import",
      kind: "using",
      path: parts.join(" ").replace(/\s*::\s*/g, "::"),
      loc: makeLoc(kwTok, semi),
    };
  }

  private parseNamespace(): ClassDefNode {
    const nsTok = this.advance();
    let name = "<anonymous>";
    if (this.checkType("IDENT")) {
      name = this.advance().token.value;
    }
    const { body, closeBrace } = this.parseBraceBlock(null);
    return {
      type: "ClassDef",
      kind: "namespace",
      name,
      modifiers: [],
      body,
      loc: makeLoc(nsTok, closeBrace),
    };
  }

  private tryParseDeclaration(
    enclosingClassName: string | null,
    annotStart: IndexedToken | null,
  ): StatementNode | StatementNode[] | null {
    const savedPos = this.pos;
    const firstTok = annotStart ?? this.peek()!;

    // Collect modifiers
    const modifiers: string[] = [];
    while (!this.isAtEnd()) {
      const tok = this.peek()!.token;
      if (C_FAMILY_MODIFIERS.has(tok.value)) {
        // Guard: `const` inside `const x = 1` vs modifier? Keep `const` as modifier/type part
        modifiers.push(this.advance().token.value);
      } else {
        break;
      }
    }

    // Class / Struct / Interface definition
    const cur = this.peek();
    if (
      cur &&
      (cur.token.type === "CLASS" ||
        cur.token.type === "STRUCT" ||
        cur.token.type === "INTERFACE")
    ) {
      const kindWord = cur.token.value as "class" | "struct" | "interface";
      const lookNext = this.peek(1);
      // Confirm it's a class/struct definition (not `struct Node* p;`)
      if (lookNext && lookNext.token.type === "IDENT") {
        const afterName = this.peek(2);
        if (
          afterName &&
          (afterName.token.type === "LBRACE" ||
            afterName.token.type === "EXTENDS" ||
            afterName.token.type === "IMPLEMENTS" ||
            afterName.token.type === "COLON")
        ) {
          this.advance(); // class / struct / interface
          const nameTok = this.advance();
          while (!this.isAtEnd() && !this.checkType("LBRACE")) {
            this.advance();
          }
          const { body, closeBrace } = this.parseBraceBlock(nameTok.token.value);
          let endTok = closeBrace;
          if (this.checkType("SEMICOLON")) {
            endTok = this.advance();
          }
          return {
            type: "ClassDef",
            kind: kindWord,
            name: nameTok.token.value,
            modifiers,
            body,
            loc: makeLoc(firstTok, endTok),
          };
        }
      }
    }

    // Constructor: `ClassName(...) { ... }`
    if (
      enclosingClassName !== null &&
      this.checkType("IDENT") &&
      this.peek()!.token.value === enclosingClassName &&
      this.checkType("LPAREN", 1)
    ) {
      const nameTok = this.advance();
      return this.parseFunctionRest(
        firstTok,
        modifiers,
        "constructor",
        nameTok.token.value,
      );
    }

    // Try type specification (note: `const` may have been consumed as modifier above)
    const typeSpec = this.tryParseTypeSpec(modifiers.length > 0);
    if (!typeSpec) {
      this.pos = savedPos;
      return null;
    }

    // Look for function/variable identifier
    const nameTok = this.peek();
    if (!nameTok || nameTok.token.type !== "IDENT") {
      this.pos = savedPos;
      return null;
    }

    // Disambiguate `a * b;` vs `Node* p = ...;`
    if (typeSpec.hasPointerOrRef && !typeSpec.hasKeyword && modifiers.length === 0) {
      const afterName = this.peek(1);
      if (afterName && afterName.token.type !== "LPAREN" && !this.checkOp("=", 1)) {
        this.pos = savedPos;
        return null;
      }
    }

    this.advance(); // consume nameTok
    const fullType = [...modifiers, typeSpec.text].join(" ");

    // Function definition or prototype: `<type> <name> ( ... )`
    if (this.checkType("LPAREN")) {
      return this.parseFunctionRest(firstTok, modifiers, typeSpec.text, nameTok.token.value);
    }

    // Variable declaration: `<type> <name> (= expr | [size] | , name2 ...)? ;`
    if (
      this.checkOp("=") ||
      this.checkType("SEMICOLON") ||
      this.checkType("COMMA") ||
      this.checkType("LBRACKET")
    ) {
      return this.parseVarDeclRest(firstTok, fullType, nameTok);
    }

    this.pos = savedPos;
    return null;
  }

  private tryParseTypeSpec(
    hasPrecedingModifier: boolean,
  ): { text: string; hasKeyword: boolean; hasPointerOrRef: boolean } | null {
    const startPos = this.pos;
    const parts: string[] = [];
    let hasKeyword = hasPrecedingModifier;
    let hasBase = false;

    while (!this.isAtEnd()) {
      const tok = this.peek()!.token;
      if (
        tok.type === "CONST" ||
        tok.type === "VOLATILE" ||
        tok.type === "STRUCT" ||
        tok.type === "ENUM"
      ) {
        hasKeyword = true;
        parts.push(this.advance().token.value);
      } else {
        break;
      }
    }

    // Multi-word primitive modifiers like `unsigned long long int`
    while (!this.isAtEnd()) {
      const tok = this.peek()!.token;
      if (C_FAMILY_TYPE_KEYWORDS.has(tok.value)) {
        hasKeyword = true;
        hasBase = true;
        parts.push(this.advance().token.value);
      } else {
        break;
      }
    }

    if (!hasBase) {
      const next = this.peek();
      if (!next || next.token.type !== "IDENT") {
        this.pos = startPos;
        return null;
      }
      parts.push(this.advance().token.value);
      hasBase = true;

      while (this.checkOp("::") && this.checkType("IDENT", 1)) {
        this.advance();
        parts[parts.length - 1] += "::" + this.advance().token.value;
      }
    }

    // Optional generic / template arguments: `<...>`
    if (this.checkOp("<")) {
      const beforeAngle = this.pos;
      let depth = 0;
      let validTemplate = false;
      const tmplParts: string[] = [];
      while (!this.isAtEnd()) {
        const t = this.peek()!.token;
        if (t.type === "OP" && t.value === "<") {
          depth++;
          tmplParts.push(this.advance().token.value);
        } else if (t.type === "OP" && t.value === ">") {
          depth--;
          tmplParts.push(this.advance().token.value);
          if (depth === 0) {
            const after = this.peek();
            if (
              after &&
              (after.token.type === "IDENT" ||
                after.token.type === "LBRACKET" ||
                (after.token.type === "OP" && (after.token.value === "*" || after.token.value === "&")))
            ) {
              validTemplate = true;
            }
            break;
          }
        } else if (t.type === "OP" && t.value === ">>" && depth >= 2) {
          depth -= 2;
          tmplParts.push(this.advance().token.value);
          if (depth === 0) {
            validTemplate = true;
            break;
          }
        } else if (
          t.type === "SEMICOLON" ||
          t.type === "LBRACE" ||
          t.type === "RBRACE" ||
          t.type === "RPAREN"
        ) {
          break;
        } else {
          tmplParts.push(this.advance().token.value);
        }
      }

      if (validTemplate) {
        parts[parts.length - 1] += tmplParts.join("");
      } else {
        this.pos = beforeAngle;
      }
    }

    // Pointers / references / array type suffix (`int*`, `const int&`, `String[]`)
    let hasPointerOrRef = false;
    while (!this.isAtEnd()) {
      if (this.checkOp("*") || this.checkOp("&") || this.checkOp("&&")) {
        hasPointerOrRef = true;
        parts[parts.length - 1] += this.advance().token.value;
      } else if (this.checkType("LBRACKET") && this.checkType("RBRACKET", 1)) {
        this.advance();
        this.advance();
        parts[parts.length - 1] += "[]";
      } else {
        break;
      }
    }

    return {
      text: parts.join(" "),
      hasKeyword,
      hasPointerOrRef,
    };
  }

  private parseFunctionRest(
    firstTok: IndexedToken,
    modifiers: string[],
    returnType: string,
    name: string,
  ): FunctionDefNode {
    this.expectType("LPAREN", "Expected '(' in function signature");
    const params: ParamNode[] = [];

    // Handle C `(void)` parameter list
    if (this.checkType("VOID") && this.checkType("RPAREN", 1)) {
      this.advance();
    } else {
      while (!this.isAtEnd() && !this.checkType("RPAREN")) {
        const paramStart = this.peek()!;
        const paramModifiers: string[] = [];
        while (
          !this.isAtEnd() &&
          (this.checkType("CONST") || this.checkType("FINAL"))
        ) {
          paramModifiers.push(this.advance().token.value);
        }

        const paramType = this.tryParseTypeSpec(paramModifiers.length > 0);
        if (!paramType) {
          throw new ParseError("Expected parameter type", this.peek()?.token);
        }

        const paramNameTok = this.expectType("IDENT", "Expected parameter name");
        let typeText = [...paramModifiers, paramType.text].join(" ");
        let lastTok = paramNameTok;

        // C/Java trailing array brackets: `int arr[]`
        while (this.checkType("LBRACKET")) {
          this.advance();
          let inner = "";
          while (!this.isAtEnd() && !this.checkType("RBRACKET")) {
            inner += this.advance().token.value;
          }
          lastTok = this.expectType("RBRACKET", "Expected ']' in array parameter");
          typeText += `[${inner}]`;
        }

        let defaultValue: ExpressionNode | null = null;
        let loc = makeLoc(paramStart, lastTok);
        if (this.checkOp("=")) {
          this.advance();
          defaultValue = this.parseExpression();
          loc = mergeLoc(loc, defaultValue.loc);
        }

        params.push({
          type: "Param",
          name: paramNameTok.token.value,
          dataType: typeText,
          defaultValue,
          loc,
        });

        if (this.checkType("COMMA")) {
          this.advance();
        } else {
          break;
        }
      }
    }

    const closeParen = this.expectType("RPAREN", "Expected ')' after parameters");

    // Skip optional trailing qualifiers (`const`, `override`, `final`, `throws ...`, C++ `: member(val)`)
    while (
      !this.isAtEnd() &&
      !this.checkType("LBRACE") &&
      !this.checkType("SEMICOLON")
    ) {
      if (this.checkType("THROWS") || this.checkType("COLON") || this.checkType("CONST") || this.checkType("IDENT")) {
        this.advance();
      } else if (this.checkType("LPAREN")) {
        this.advance();
        let depth = 1;
        while (!this.isAtEnd() && depth > 0) {
          if (this.checkType("LPAREN")) depth++;
          else if (this.checkType("RPAREN")) depth--;
          this.advance();
        }
      } else if (this.checkType("COMMA")) {
        this.advance();
      } else {
        break;
      }
    }

    if (this.checkType("SEMICOLON")) {
      const semi = this.advance();
      return {
        type: "FunctionDef",
        name,
        returnType,
        modifiers: modifiers.length > 0 ? modifiers : undefined,
        params,
        body: [],
        loc: makeLoc(firstTok, semi),
      };
    }

    if (!this.checkType("LBRACE")) {
      throw new ParseError(
        `Expected '{' or ';' after function signature`,
        this.peek()?.token ?? closeParen.token,
      );
    }

    const { body, closeBrace } = this.parseBraceBlock(null);
    return {
      type: "FunctionDef",
      name,
      returnType,
      modifiers: modifiers.length > 0 ? modifiers : undefined,
      params,
      body,
      loc: makeLoc(firstTok, closeBrace),
    };
  }

  private parseVarDeclRest(
    firstTok: IndexedToken,
    dataType: string,
    firstNameTok: IndexedToken,
    consumeSemicolon = true,
  ): VarDeclNode[] {
    const decls: VarDeclNode[] = [];
    let currentName = firstNameTok;
    let isFirst = true;

    while (true) {
      let declType = dataType;
      let endTok = currentName;

      // Trailing array dimensions: `int arr[10]`
      while (this.checkType("LBRACKET")) {
        this.advance();
        const dimParts: string[] = [];
        while (!this.isAtEnd() && !this.checkType("RBRACKET")) {
          dimParts.push(this.advance().token.value);
        }
        endTok = this.expectType("RBRACKET", "Expected ']' in array declaration");
        declType += `[${dimParts.join(" ")}]`;
      }

      const target: IdentifierNode = {
        type: "Identifier",
        name: currentName.token.value,
        loc: makeLoc(currentName, currentName),
      };

      let value: ExpressionNode | null = null;
      if (this.checkOp("=")) {
        this.advance();
        value = this.parseExpression();
      }

      const startLoc = isFirst ? makeLoc(firstTok, firstTok) : makeLoc(currentName, currentName);
      const endLoc = value ? value.loc : makeLoc(endTok, endTok);

      decls.push({
        type: "VarDecl",
        dataType: declType,
        target,
        value,
        loc: mergeLoc(startLoc, endLoc),
      });

      if (this.checkType("COMMA")) {
        this.advance();
        while (this.checkOp("*") || this.checkOp("&")) {
          this.advance();
        }
        currentName = this.expectType("IDENT", "Expected variable name after ','");
        isFirst = false;
      } else {
        break;
      }
    }

    if (consumeSemicolon) {
      const semi = this.expectType("SEMICOLON", "Expected ';' after variable declaration");
      const last = decls[decls.length - 1];
      last.loc = mergeLoc(last.loc, makeLoc(semi, semi));
    }

    return decls;
  }

  private parseBraceBlock(enclosingClassName: string | null): {
    body: StatementNode[];
    closeBrace: IndexedToken;
  } {
    this.expectType("LBRACE", "Expected '{'");
    const body: StatementNode[] = [];
    while (!this.isAtEnd() && !this.checkType("RBRACE")) {
      const item = this.parseStatementListItem(enclosingClassName);
      if (Array.isArray(item)) {
        body.push(...item);
      } else if (item) {
        body.push(item);
      }
    }
    const closeBrace = this.expectType("RBRACE", "Expected '}'");
    return { body, closeBrace };
  }

  private parseBlockNode(): BlockNode {
    const openBrace = this.peek()!;
    const { body, closeBrace } = this.parseBraceBlock(null);
    return {
      type: "Block",
      body,
      loc: makeLoc(openBrace, closeBrace),
    };
  }

  private parseBlockOrStatement(): { body: StatementNode[]; endLoc: SourceLocation } {
    if (this.checkType("LBRACE")) {
      const { body, closeBrace } = this.parseBraceBlock(null);
      return {
        body,
        endLoc: makeLoc(closeBrace, closeBrace),
      };
    }

    const single = this.parseStatementListItem(null);
    if (!single) {
      const prev = this.previous();
      return { body: [], endLoc: makeLoc(prev, prev) };
    }
    if (Array.isArray(single)) {
      return {
        body: single,
        endLoc: single[single.length - 1].loc,
      };
    }
    return { body: [single], endLoc: single.loc };
  }

  private parseIf(): IfNode {
    const ifTok = this.advance();
    this.expectType("LPAREN", "Expected '(' after 'if'");
    const test = this.parseExpression();
    this.expectType("RPAREN", "Expected ')' after if condition");
    const thenBranch = this.parseBlockOrStatement();

    let orelse: StatementNode[] = [];
    let endLoc = thenBranch.endLoc;

    if (this.checkType("ELSE")) {
      this.advance();
      if (this.checkType("IF")) {
        const elseIfNode = this.parseIf();
        orelse = [elseIfNode];
        endLoc = elseIfNode.loc;
      } else {
        const elseBranch = this.parseBlockOrStatement();
        orelse = elseBranch.body;
        endLoc = elseBranch.endLoc;
      }
    }

    return {
      type: "If",
      test,
      body: thenBranch.body,
      orelse,
      loc: mergeLoc(makeLoc(ifTok, ifTok), endLoc),
    };
  }

  private parseWhile(): WhileNode {
    const whileTok = this.advance();
    this.expectType("LPAREN", "Expected '(' after 'while'");
    const test = this.parseExpression();
    this.expectType("RPAREN", "Expected ')' after while condition");
    const branch = this.parseBlockOrStatement();
    return {
      type: "While",
      test,
      body: branch.body,
      loc: mergeLoc(makeLoc(whileTok, whileTok), branch.endLoc),
    };
  }

  private parseDoWhile(): DoWhileNode {
    const doTok = this.advance();
    const branch = this.parseBlockOrStatement();
    this.expectType("WHILE", "Expected 'while' after 'do' body");
    this.expectType("LPAREN", "Expected '(' after 'while'");
    const test = this.parseExpression();
    this.expectType("RPAREN", "Expected ')' after do-while condition");
    const semi = this.expectType("SEMICOLON", "Expected ';' after do-while statement");
    return {
      type: "DoWhile",
      test,
      body: branch.body,
      loc: makeLoc(doTok, semi),
    };
  }

  private isRangeBasedFor(): boolean {
    let offset = 0;
    let depth = 0;
    while (true) {
      const item = this.peek(offset);
      if (!item) return false;
      const t = item.token.type;
      if (t === "LPAREN") depth++;
      else if (t === "RPAREN") {
        if (depth === 0) return false;
        depth--;
      } else if (depth === 0) {
        if (t === "COLON") return true;
        if (t === "SEMICOLON") return false;
      }
      offset++;
    }
  }

  private parseFor(): ForNode | CForNode {
    const forTok = this.advance();
    this.expectType("LPAREN", "Expected '(' after 'for'");

    // Range-based for: `for (int x : arr)` or `for (auto item : items)`
    if (this.isRangeBasedFor()) {
      const saved = this.pos;
      let targetTok: IndexedToken | undefined;
      while (
        !this.isAtEnd() &&
        (this.checkType("CONST") || this.checkType("FINAL"))
      ) {
        this.advance();
      }
      const typeSpec = this.tryParseTypeSpec(false);
      if (typeSpec && this.checkType("IDENT") && this.checkType("COLON", 1)) {
        targetTok = this.advance();
      } else {
        this.pos = saved;
        targetTok = this.expectType("IDENT", "Expected loop variable in range-for");
      }

      const target: IdentifierNode = {
        type: "Identifier",
        name: targetTok.token.value,
        loc: makeLoc(targetTok, targetTok),
      };
      this.expectType("COLON", "Expected ':' in range-based for loop");
      const iter = this.parseExpression();
      this.expectType("RPAREN", "Expected ')' after range-for header");
      const branch = this.parseBlockOrStatement();
      return {
        type: "For",
        target,
        iter,
        body: branch.body,
        loc: mergeLoc(makeLoc(forTok, forTok), branch.endLoc),
      };
    }

    // Standard 3-clause C-style for: `for (init; test; update)`
    let init: StatementNode | ExpressionNode | null = null;
    if (this.checkType("SEMICOLON")) {
      this.advance();
    } else {
      const savedInit = this.pos;
      const firstInit = this.peek()!;
      const typeSpec = this.tryParseTypeSpec(false);
      if (
        typeSpec &&
        this.checkType("IDENT") &&
        (this.checkOp("=", 1) || this.checkType("SEMICOLON", 1) || this.checkType("COMMA", 1))
      ) {
        const nameTok = this.advance();
        const decls = this.parseVarDeclRest(firstInit, typeSpec.text, nameTok, true);
        init =
          decls.length === 1
            ? decls[0]
            : {
                type: "Block",
                body: decls,
                loc: mergeLoc(decls[0].loc, decls[decls.length - 1].loc),
              };
      } else {
        this.pos = savedInit;
        init = this.parseExpressionOrAssignment();
        this.expectType("SEMICOLON", "Expected ';' after for-loop initializer");
      }
    }

    let test: ExpressionNode | null = null;
    if (!this.checkType("SEMICOLON")) {
      test = this.parseExpression();
    }
    this.expectType("SEMICOLON", "Expected ';' after for-loop condition");

    let update: ExpressionNode | null = null;
    if (!this.checkType("RPAREN")) {
      update = this.parseExpressionOrAssignment();
    }
    this.expectType("RPAREN", "Expected ')' after for-loop clauses");

    const branch = this.parseBlockOrStatement();
    return {
      type: "CFor",
      init,
      test,
      update,
      body: branch.body,
      loc: mergeLoc(makeLoc(forTok, forTok), branch.endLoc),
    };
  }

  private parseReturn(): ReturnNode {
    const retTok = this.advance();
    let value: ExpressionNode | null = null;
    if (!this.checkType("SEMICOLON")) {
      value = this.parseExpression();
    }
    const semi = this.expectType("SEMICOLON", "Expected ';' after return statement");
    return {
      type: "Return",
      value,
      loc: makeLoc(retTok, semi),
    };
  }

  private parseAssignOrExprStmt(): StatementNode {
    const expr = this.parseExpression();
    const next = this.peek();

    if (next && next.token.type === "OP" && next.token.value === "=") {
      this.advance();
      const value = this.parseExpression();
      const semi = this.expectType("SEMICOLON", "Expected ';' after assignment");
      return {
        type: "Assign",
        target: expr,
        value,
        loc: mergeLoc(expr.loc, makeLoc(semi, semi)),
      };
    }

    if (next && next.token.type === "OP" && C_FAMILY_AUG_ASSIGN_OPS.has(next.token.value)) {
      const opTok = this.advance();
      const value = this.parseExpression();
      const semi = this.expectType("SEMICOLON", "Expected ';' after assignment");
      return {
        type: "AugAssign",
        operator: opTok.token.value,
        target: expr,
        value,
        loc: mergeLoc(expr.loc, makeLoc(semi, semi)),
      };
    }

    const semi = this.expectType("SEMICOLON", "Expected ';' after expression");
    return {
      type: "ExprStmt",
      expression: expr,
      loc: mergeLoc(expr.loc, makeLoc(semi, semi)),
    };
  }

  private parseExpressionOrAssignment(): ExpressionNode {
    const expr = this.parseExpression();
    const next = this.peek();
    if (next && next.token.type === "OP" && next.token.value === "=") {
      this.advance();
      const value = this.parseExpressionOrAssignment();
      return {
        type: "BinOp",
        operator: "=",
        left: expr,
        right: value,
        loc: mergeLoc(expr.loc, value.loc),
      };
    }
    if (next && next.token.type === "OP" && C_FAMILY_AUG_ASSIGN_OPS.has(next.token.value)) {
      const opTok = this.advance();
      const value = this.parseExpressionOrAssignment();
      return {
        type: "BinOp",
        operator: opTok.token.value,
        left: expr,
        right: value,
        loc: mergeLoc(expr.loc, value.loc),
      };
    }
    return expr;
  }

  /* ---------- Expressions ---------- */

  private parseExpression(): ExpressionNode {
    return this.parseConditional();
  }

  private parseConditional(): ExpressionNode {
    const expr = this.parseLogicalOr();
    if (this.checkOp("?")) {
      this.advance();
      const consequent = this.parseExpression();
      this.expectType("COLON", "Expected ':' in ternary conditional expression");
      const alternate = this.parseConditional();
      return {
        type: "Conditional",
        test: expr,
        consequent,
        alternate,
        loc: mergeLoc(expr.loc, alternate.loc),
      };
    }
    return expr;
  }

  private parseLogicalOr(): ExpressionNode {
    let left = this.parseLogicalAnd();
    while (this.checkOp("||")) {
      this.advance();
      const right = this.parseLogicalAnd();
      left = {
        type: "BinOp",
        operator: "||",
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseLogicalAnd(): ExpressionNode {
    let left = this.parseBitOr();
    while (this.checkOp("&&")) {
      this.advance();
      const right = this.parseBitOr();
      left = {
        type: "BinOp",
        operator: "&&",
        left,
        right,
        loc: mergeLoc(left.loc, right.loc),
      };
    }
    return left;
  }

  private parseBitOr(): ExpressionNode {
    let left = this.parseBitXor();
    while (this.checkOp("|")) {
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
    while (this.checkOp("^")) {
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
    let left = this.parseEquality();
    while (this.checkOp("&")) {
      this.advance();
      const right = this.parseEquality();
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

  private parseEquality(): ExpressionNode {
    let left = this.parseRelational();
    while (this.checkOp("==") || this.checkOp("!=")) {
      const opTok = this.advance();
      const right = this.parseRelational();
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

  private parseRelational(): ExpressionNode {
    let left = this.parseShift();
    while (
      this.checkOp("<") ||
      this.checkOp("<=") ||
      this.checkOp(">") ||
      this.checkOp(">=") ||
      this.checkType("INSTANCEOF")
    ) {
      const opTok = this.advance();
      const right = this.parseShift();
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

  private parseShift(): ExpressionNode {
    let left = this.parseAdditive();
    while (this.checkOp("<<") || this.checkOp(">>") || this.checkOp(">>>")) {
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
    while (this.checkOp("+") || this.checkOp("-")) {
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
    while (this.checkOp("*") || this.checkOp("/") || this.checkOp("%")) {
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
    if (
      this.checkOp("-") ||
      this.checkOp("+") ||
      this.checkOp("!") ||
      this.checkOp("~") ||
      this.checkOp("++") ||
      this.checkOp("--") ||
      this.checkOp("*") ||
      this.checkOp("&")
    ) {
      const opTok = this.advance();
      const operand = this.parseUnary();
      return {
        type: "UnaryOp",
        operator: opTok.token.value,
        operand,
        loc: mergeLoc(makeLoc(opTok, opTok), operand.loc),
      };
    }

    if (this.checkType("SIZEOF")) {
      const opTok = this.advance();
      if (this.checkType("LPAREN")) {
        const saved = this.pos;
        this.advance();
        const typeSpec = this.tryParseTypeSpec(false);
        if (typeSpec && this.checkType("RPAREN")) {
          const closeTok = this.advance();
          return {
            type: "UnaryOp",
            operator: "sizeof",
            operand: {
              type: "Identifier",
              name: typeSpec.text,
              loc: makeLoc(opTok, closeTok),
            },
            loc: makeLoc(opTok, closeTok),
          };
        }
        this.pos = saved;
      }
      const operand = this.parseUnary();
      return {
        type: "UnaryOp",
        operator: "sizeof",
        operand,
        loc: mergeLoc(makeLoc(opTok, opTok), operand.loc),
      };
    }

    if (this.checkType("NEW")) {
      return this.parseNewExpr();
    }

    // C-style cast: `(type) expr`
    if (this.checkType("LPAREN")) {
      const saved = this.pos;
      const openTok = this.advance();
      const typeSpec = this.tryParseTypeSpec(false);
      if (typeSpec && this.checkType("RPAREN")) {
        const closeTok = this.advance();
        const nextAfterCast = this.peek();
        const canFollowCast =
          nextAfterCast !== undefined &&
          (nextAfterCast.token.type === "IDENT" ||
            nextAfterCast.token.type === "NUMBER" ||
            nextAfterCast.token.type === "STRING" ||
            nextAfterCast.token.type === "CHAR" ||
            nextAfterCast.token.type === "TRUE" ||
            nextAfterCast.token.type === "FALSE" ||
            nextAfterCast.token.type === "NULL" ||
            nextAfterCast.token.type === "NULLPTR" ||
            nextAfterCast.token.type === "THIS" ||
            nextAfterCast.token.type === "LPAREN" ||
            nextAfterCast.token.type === "NEW" ||
            (nextAfterCast.token.type === "OP" &&
              (nextAfterCast.token.value === "!" || nextAfterCast.token.value === "~")));

        const safeKeywordCast =
          typeSpec.hasKeyword &&
          nextAfterCast !== undefined &&
          nextAfterCast.token.type !== "SEMICOLON" &&
          nextAfterCast.token.type !== "RPAREN" &&
          nextAfterCast.token.type !== "COMMA";

        if (safeKeywordCast || canFollowCast) {
          const operand = this.parseUnary();
          return {
            type: "UnaryOp",
            operator: `(${typeSpec.text})`,
            operand,
            loc: mergeLoc(makeLoc(openTok, closeTok), operand.loc),
          };
        }
      }
      this.pos = saved;
    }

    return this.parsePostfix();
  }

  private parseNewExpr(): NewExprNode {
    const newTok = this.advance();
    const typeSpec = this.tryParseTypeSpec(false);
    const className = typeSpec ? typeSpec.text : this.expectType("IDENT", "Expected type after 'new'").token.value;
    const args: ExpressionNode[] = [];
    let endTok: IndexedToken = this.previous();

    if (this.checkType("LPAREN")) {
      this.advance();
      while (!this.isAtEnd() && !this.checkType("RPAREN")) {
        args.push(this.parseExpression());
        if (this.checkType("COMMA")) {
          this.advance();
        } else {
          break;
        }
      }
      endTok = this.expectType("RPAREN", "Expected ')' after constructor arguments");
    } else if (this.checkType("LBRACKET")) {
      while (this.checkType("LBRACKET")) {
        this.advance();
        if (!this.checkType("RBRACKET")) {
          args.push(this.parseExpression());
        }
        endTok = this.expectType("RBRACKET", "Expected ']' in array allocation");
      }
    }

    return {
      type: "NewExpr",
      className,
      args,
      loc: makeLoc(newTok, endTok),
    };
  }

  private parsePostfix(): ExpressionNode {
    let expr = this.parsePrimary();

    while (!this.isAtEnd()) {
      if (this.checkType("LPAREN")) {
        this.advance();
        const args: ExpressionNode[] = [];
        while (!this.isAtEnd() && !this.checkType("RPAREN")) {
          args.push(this.parseExpression());
          if (this.checkType("COMMA")) {
            this.advance();
          } else {
            break;
          }
        }
        const closeParen = this.expectType("RPAREN", "Expected ')' after call arguments");
        expr = {
          type: "Call",
          callee: expr,
          args,
          loc: mergeLoc(expr.loc, makeLoc(closeParen, closeParen)),
        };
      } else if (this.checkType("DOT") || this.checkOp("->") || this.checkOp("::")) {
        this.advance();
        const propTok = this.expectType("IDENT", "Expected member name");
        expr = {
          type: "Attribute",
          object: expr,
          property: propTok.token.value,
          loc: mergeLoc(expr.loc, makeLoc(propTok, propTok)),
        };
      } else if (this.checkType("LBRACKET")) {
        this.advance();
        const index = this.parseExpression();
        const closeBracket = this.expectType("RBRACKET", "Expected ']' after subscript index");
        expr = {
          type: "Subscript",
          object: expr,
          index,
          loc: mergeLoc(expr.loc, makeLoc(closeBracket, closeBracket)),
        };
      } else if (this.checkOp("++") || this.checkOp("--")) {
        const opTok = this.advance();
        expr = {
          type: "UnaryOp",
          operator: `${opTok.token.value} (post)`,
          operand: expr,
          loc: mergeLoc(expr.loc, makeLoc(opTok, opTok)),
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
        value: parseCFamilyNumberLiteral(token.value),
        raw: token.value,
        kind: "number",
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "STRING") {
      this.advance();
      return {
        type: "Literal",
        value: unquoteCFamilyString(token.value),
        raw: token.value,
        kind: "string",
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "CHAR") {
      this.advance();
      return {
        type: "Literal",
        value: unquoteCFamilyString(token.value),
        raw: token.value,
        kind: "char",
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

    if (token.type === "NULL" || token.type === "NULLPTR") {
      this.advance();
      return {
        type: "Literal",
        value: null,
        raw: token.value,
        kind: "none",
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "IDENT" || token.type === "THIS" || token.type === "SUPER") {
      this.advance();
      return {
        type: "Identifier",
        name: token.value,
        loc: makeLoc(item, item),
      };
    }

    if (token.type === "LPAREN") {
      const openTok = this.advance();
      const inner = this.parseExpression();
      const closeTok = this.expectType("RPAREN", "Expected closing ')'");
      return {
        ...inner,
        loc: mergeLoc(makeLoc(openTok, openTok), makeLoc(closeTok, closeTok)),
      };
    }

    if (token.type === "LBRACE") {
      const openTok = this.advance();
      const elements: ExpressionNode[] = [];
      while (!this.isAtEnd() && !this.checkType("RBRACE")) {
        elements.push(this.parseExpression());
        if (this.checkType("COMMA")) {
          this.advance();
        } else {
          break;
        }
      }
      const closeTok = this.expectType("RBRACE", "Expected closing '}'");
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

const LANGUAGE_PARSERS: Record<SupportedLanguage, (tokens: Token[]) => ProgramNode> = {
  python: (tokens) => new PythonParser(tokens).parseProgram(),
  c: (tokens) => new CFamilyParser(tokens, "c").parseProgram(),
  cpp: (tokens) => new CFamilyParser(tokens, "cpp").parseProgram(),
  java: (tokens) => new CFamilyParser(tokens, "java").parseProgram(),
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
