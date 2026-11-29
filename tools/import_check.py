#!/usr/bin/env python3
"""import/export 교차 점검 — 존재하지 않는 export를 import하거나
네임스페이스(A./B. 등)의 없는 멤버를 호출하는 경우를 찾는다."""
import sys, os, re
import esprima

def exports_of(tree):
    names = set()
    star = []
    for st in tree.body:
        t = st.type
        if t == 'ExportNamedDeclaration':
            if st.declaration:
                d = st.declaration
                if d.type == 'FunctionDeclaration' and d.id:
                    names.add(d.id.name)
                elif d.type == 'ClassDeclaration' and d.id:
                    names.add(d.id.name)
                elif d.type == 'VariableDeclaration':
                    for de in d.declarations:
                        for n in pattern_names(de.id):
                            names.add(n)
            for sp in (st.specifiers or []):
                names.add(sp.exported.name if hasattr(sp.exported, 'name') else sp.exported.value)
            if st.source:
                star.append(st.source.value)
        elif t == 'ExportDefaultDeclaration':
            names.add('default')
        elif t == 'ExportAllDeclaration':
            star.append(st.source.value)
    return names, star

def pattern_names(pat):
    if pat is None:
        return []
    if pat.type == 'Identifier':
        return [pat.name]
    if pat.type == 'ObjectPattern':
        out = []
        for p in pat.properties:
            if p.type == 'Property':
                out += pattern_names(p.value)
            elif p.type == 'RestElement':
                out += pattern_names(p.argument)
        return out
    if pat.type == 'ArrayPattern':
        out = []
        for e in pat.elements:
            out += pattern_names(e)
        return out
    if pat.type == 'AssignmentPattern':
        return pattern_names(pat.left)
    if pat.type == 'RestElement':
        return pattern_names(pat.argument)
    return []

def resolve(base_dir, spec):
    spec = spec.split('?')[0]
    if not spec.startswith('.'):
        return None
    p = os.path.normpath(os.path.join(base_dir, spec))
    return p

def walk_nodes(node, fn):
    if isinstance(node, list):
        for n in node:
            walk_nodes(n, fn)
        return
    if not hasattr(node, 'type'):
        return
    fn(node)
    for k, v in node.__dict__.items():
        if k in ('loc', 'range', 'type'):
            continue
        if isinstance(v, list):
            walk_nodes(v, fn)
        elif hasattr(v, 'type'):
            walk_nodes(v, fn)

def main(root):
    exp_cache = {}
    files = []
    for dirpath, _, names in os.walk(root):
        for n in names:
            if n.endswith('.js'):
                files.append(os.path.join(dirpath, n))
    def get_exports(path):
        if path not in exp_cache:
            if not os.path.exists(path):
                exp_cache[path] = (None, None)
            else:
                tree = esprima.parseModule(open(path, encoding='utf-8').read(), {'loc': True})
                exp_cache[path] = exports_of(tree)
        return exp_cache[path]

    findings = 0
    for f in sorted(files):
        src = open(f, encoding='utf-8').read()
        tree = esprima.parseModule(src, {'loc': True})
        ns = {}   # local name -> module exports (or None)
        for st in tree.body:
            if st.type != 'ImportDeclaration':
                continue
            tgt = resolve(os.path.dirname(f), st.source.value)
            names, star = get_exports(tgt) if tgt else (None, None)
            if names is None:
                print(f'{f}:{st.loc.start.line}: import 대상 없음: {st.source.value}')
                findings += 1
                continue
            allnames = set(names)
            for s2 in star:
                t2 = resolve(os.path.dirname(tgt), s2)
                n2, _ = get_exports(t2) if t2 else (None, None)
                if n2:
                    allnames |= n2
            for sp in st.specifiers:
                if sp.type == 'ImportNamespaceSpecifier':
                    ns[sp.local.name] = allnames
                elif sp.type == 'ImportDefaultSpecifier':
                    if 'default' not in allnames:
                        print(f'{f}:{st.loc.start.line}: default export 없음: {st.source.value}')
                        findings += 1
                else:
                    nm = sp.imported.name if hasattr(sp.imported, 'name') else sp.imported.value
                    if nm not in allnames:
                        print(f'{f}:{st.loc.start.line}: export에 없음: {nm} ({st.source.value})')
                        findings += 1
        def visit(node):
            nonlocal findings
            if node.type == 'MemberExpression' and not node.computed:
                obj, prop = node.object, node.property
                if obj.type == 'Identifier' and obj.name in ns and prop.type == 'Identifier':
                    if prop.name not in ns[obj.name]:
                        print(f'{f}:{node.loc.start.line}: {obj.name}.{prop.name} 없음')
                        findings += 1
        walk_nodes(tree.body, visit)
    print(f'--- {len(files)} files, {findings} findings')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'isekai-village/js')
