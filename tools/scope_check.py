#!/usr/bin/env python3
"""ES module 미정의 변수(누락된 import/선언) 점검기.
esprima AST + 스코프 스택으로, 스코프 안에서 해석되지 않는 식별자 참조를 찾는다.
"""
import sys, os, json
import esprima

GLOBALS = set("""
globalThis window document console navigator location localStorage sessionStorage
setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame
fetch Promise Map Set WeakMap WeakSet Date Math JSON Object Array String Number Boolean
RegExp Error TypeError RangeError SyntaxError Function Symbol BigInt Infinity NaN undefined
parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent encodeURI decodeURI
Intl URL URLSearchParams Blob File FileReader FormData AbortController Response Headers Request
Audio AudioContext webkitAudioContext Image HTMLElement Element Node NodeList Event CustomEvent
MutationObserver ResizeObserver IntersectionObserver performance crypto structuredClone
alert confirm prompt matchMedia getComputedStyle requestIdleCallback queueMicrotask
indexedDB caches serviceWorker Notification TextEncoder TextDecoder Uint8Array ArrayBuffer
Float32Array setTimeout queueMicrotask
""".split())

class Scope:
    def __init__(self, parent=None, kind='block'):
        self.parent = parent
        self.kind = kind
        self.names = set()

    def has(self, name):
        sc = self
        while sc:
            if name in sc.names:
                return True
            sc = sc.parent
        return False

class Checker:
    def __init__(self, path, src):
        self.path = path
        self.src = src
        self.problems = []
        self.module_scope = Scope(None, 'module')

    def err(self, node, msg):
        line = node.loc.start.line if getattr(node, 'loc', None) else '?'
        self.problems.append((line, msg))

    # ---- collect declarations in a scope (hoisting: var/function to function scope)
    def declare_pattern(self, pat, scope):
        if pat is None:
            return
        t = pat.type
        if t == 'Identifier':
            scope.names.add(pat.name)
        elif t == 'ObjectPattern':
            for p in pat.properties:
                if p.type == 'Property':
                    self.declare_pattern(p.value, scope)
                elif p.type == 'RestElement':
                    self.declare_pattern(p.argument, scope)
        elif t == 'ArrayPattern':
            for e in pat.elements:
                self.declare_pattern(e, scope)
        elif t == 'AssignmentPattern':
            self.declare_pattern(pat.left, scope)
        elif t == 'RestElement':
            self.declare_pattern(pat.argument, scope)

    def run(self):
        tree = esprima.parseModule(self.src, {'loc': True, 'range': True})
        # module-level bindings pass (hoist all module declarations/imports first)
        self.module_scope.names.add('arguments')
        self.collect_module(tree)
        self.walk_statements(tree.body, self.module_scope)
        return self.problems

    def collect_module(self, tree):
        for st in tree.body:
            t = st.type
            if t == 'ImportDeclaration':
                for sp in st.specifiers:
                    self.module_scope.names.add(sp.local.name)
            elif t == 'FunctionDeclaration':
                self.module_scope.names.add(st.id.name)
            elif t == 'ClassDeclaration' and st.id:
                self.module_scope.names.add(st.id.name)
            elif t == 'VariableDeclaration':
                for d in st.declarations:
                    self.declare_pattern(d.id, self.module_scope)
            elif t == 'ExportNamedDeclaration' and st.declaration:
                self.collect_module(type('m', (), {'body': [st.declaration]})())
            elif t == 'ExportDefaultDeclaration' and st.declaration:
                d = st.declaration
                if d.type == 'FunctionDeclaration' and d.id:
                    self.module_scope.names.add(d.id.name)
                elif d.type == 'ClassDeclaration' and d.id:
                    self.module_scope.names.add(d.id.name)

    # Hoist declarations inside a function body into the function scope
    def hoist(self, node, fscope, bscope):
        if node is None or isinstance(node, list):
            return
        if isinstance(node, dict) or hasattr(node, 'type'):
            pass
        else:
            return
        if isinstance(node, list):
            for n in node:
                self.hoist(n, fscope, bscope)
            return
        t = node.type
        if t in ('FunctionDeclaration',):
            if node.id:
                fscope.names.add(node.id.name)
            return
        if t == 'VariableDeclaration':
            target = fscope if node.kind == 'var' else bscope
            for d in node.declarations:
                self.declare_pattern(d.id, target)
        if t in ('FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'):
            return
        for k, v in node.__dict__.items():
            if k in ('loc', 'range', 'type', 'name'):
                continue
            if isinstance(v, list):
                for n in v:
                    if hasattr(n, 'type'):
                        self.hoist(n, fscope, bscope)
            elif hasattr(v, 'type'):
                self.hoist(v, fscope, bscope)

    def walk_statements(self, body, scope):
        if body is None:
            return
        if not isinstance(body, list):
            body = [body]
        for n in body:
            if hasattr(n, 'type'):
                self.hoist(n, scope, scope)
        for n in body:
            if hasattr(n, 'type'):
                self.walk(n, scope)

    def walk(self, node, scope):
        if node is None or not hasattr(node, 'type'):
            return
        t = node.type
        if t in ('FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'):
            fscope = Scope(scope, 'function')
            if t == 'FunctionExpression' and node.id:
                fscope.names.add(node.id.name)
            for p in node.params:
                self.declare_pattern(p, fscope)
            fscope.names.add('arguments')
            body = node.body
            if body.type == 'BlockStatement':
                inner = Scope(fscope, 'block')
                self.walk_statements(body.body, inner)
            else:
                self.walk(body, fscope)
            return
        if t == 'BlockStatement':
            b = Scope(scope, 'block')
            self.walk_statements(node.body, b)
            return
        if t == 'ForStatement' or t == 'ForInStatement' or t == 'ForOfStatement':
            b = Scope(scope, 'block')
            for k in ('init', 'left', 'right', 'test', 'update', 'body'):
                v = getattr(node, k, None)
                if v is not None:
                    self.hoist(v, scope, b)
            for k in ('init', 'left', 'right', 'test', 'update', 'body'):
                v = getattr(node, k, None)
                if v is not None:
                    self.walk(v, b)
            return
        if t == 'SwitchStatement':
            self.walk(node.discriminant, scope)
            b = Scope(scope, 'block')
            for case in node.cases:
                self.hoist(case, scope, b)
            for case in node.cases:
                self.walk(case, b)
            return
        if t == 'CatchClause':
            b = Scope(scope, 'block')
            self.declare_pattern(node.param, b)
            self.walk(node.body, b)
            return
        if t == 'Identifier':
            name = node.name
            if not scope.has(name) and name not in GLOBALS:
                self.err(node, name)
            return
        if t == 'MemberExpression':
            self.walk(node.object, scope)
            if node.computed:
                self.walk(node.property, scope)
            return
        if t == 'Property':
            if node.computed:
                self.walk(node.key, scope)
            self.walk(node.value, scope)
            return
        if t == 'LabeledStatement':
            self.walk(node.body, scope)
            return
        if t == 'BreakStatement' or t == 'ContinueStatement':
            return
        if t == 'VariableDeclaration':
            for d in node.declarations:
                self.walk(d.init, scope)
            return
        if t == 'ClassDeclaration' or t == 'ClassExpression':
            if node.superClass:
                self.walk(node.superClass, scope)
            self.walk(node.body, scope)
            return
        # generic
        for k, v in node.__dict__.items():
            if k in ('loc', 'range', 'type'):
                continue
            if isinstance(v, list):
                for n in v:
                    self.walk(n, scope)
            elif hasattr(v, 'type'):
                self.walk(v, scope)


def main(root):
    files = []
    for dirpath, _, names in os.walk(root):
        for n in sorted(names):
            if n.endswith('.js'):
                files.append(os.path.join(dirpath, n))
    total = 0
    for f in sorted(files):
        src = open(f, encoding='utf-8').read()
        try:
            probs = Checker(f, src).run()
        except Exception as e:
            print(f'PARSE-FAIL {f}: {e}')
            total += 1
            continue
        # dedupe by (line, name)
        seen = set()
        for line, name in probs:
            if (line, name) in seen:
                continue
            seen.add((line, name))
            print(f'{f}:{line}: 미해석 식별자: {name}')
            total += 1
    print(f'--- {len(files)} files, {total} findings')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'isekai-village/js')
