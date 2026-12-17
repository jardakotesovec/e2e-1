# Kept check of the PR review of pkp/pkp-lib#14052: reads run.sh's output for one <line>-<app> and prints, per file
# (its abstracts and statements) or title, whether the head differs from the base only in whitespace-only text (the indentation libxml adds), and
# whether the head still has indentation inside an element that holds text (title, subtitle, jats:p,
# competing_interest_statement, a face markup element), i.e. a line break and spaces the reader would take as text.
# Usage: python3 -I compare.py <.reports/pr14052> <line>-<app>
import glob, json, os, re, sys
import xml.dom.minidom as M
d, key = sys.argv[1], sys.argv[2]
TEXTY = {'title', 'subtitle', 'jats:p', 'competing_interest_statement', 'i', 'b', 'u', 'sup', 'sub', 'em', 'strong',
         'jats:italic', 'jats:bold', 'jats:underline', 'jats:sup', 'jats:sub', 'original_language_title'}

def strip(n):
    for c in list(n.childNodes):
        if c.nodeType == c.TEXT_NODE and not c.data.strip():
            n.removeChild(c)
        elif c.nodeType == c.ELEMENT_NODE:
            strip(c)
    return n

def indented(n, out):
    for c in n.childNodes:
        if c.nodeType == c.ELEMENT_NODE:
            # a jats:p that only wraps a list (no text of its own) is indented at base and head alike: whitespace around
            # the list, no text split; not what the PR changes
            wrapper = all(t.nodeType != t.TEXT_NODE or not t.data.strip() for t in c.childNodes) and \
                [e.tagName for e in c.childNodes if e.nodeType == e.ELEMENT_NODE] == ['jats:list']
            if c.tagName in TEXTY and not wrapper and any(t.nodeType == t.TEXT_NODE and '\n' in t.data for t in c.childNodes):
                out.append(c.toxml()[:120])
            indented(c, out)
    return out

def norm(x):
    return strip(M.parseString(x)).toxml()

bad = 0
for side_file in sorted(glob.glob(f'{d}/{key}-head-titles*.json')):
    H = json.load(open(side_file)); B = json.load(open(side_file.replace('-head-', '-base-')))
    for wid, w in H['works'].items():
        for t, bt in zip(w.get('titles', []), B['works'][wid].get('titles', [])):
            same = norm(t) == norm(bt); ind = indented(M.parseString(t), [])
            bad += (not same) or bool(ind)
            print(f'{key} title w{wid}: sameButWhitespace={same} headIndentedInText={ind or "none"} baseIndented={len(indented(M.parseString(bt), []))}')
        if w.get('exception') or w.get('errors') or not w.get('wellFormed'):
            bad += 1; print(f'{key} title w{wid}: !! {w.get("exception")} {w.get("errors")} wellFormed={w.get("wellFormed")}')
for kind in ('cases', 'sweep'):
    files = sorted(glob.glob(f'{d}/{key}-head-{kind}/*.xml'))
    n_same = n_ind_head = n_ind_base = 0
    for f in files:
        b = f.replace('-head-', '-base-')
        hx, bx = open(f).read(), open(b).read()
        # the text the case is about: abstracts and statements (the drive may pick another review on each run; titles: titles.php)
        part = lambda x: [norm(m.group(0)) for m in re.finditer(r'<(jats:abstract|competing_interest_statement)\b[^>]*>.*?</\1>', x, re.S)]
        same = part(hx) == part(bx); ind = indented(M.parseString(hx), []); bind = indented(M.parseString(bx), [])
        n_same += same; n_ind_head += bool(ind); n_ind_base += bool(bind)
        if not same or ind:
            bad += 1; print(f'{key} {kind} {os.path.basename(f)}: sameButWhitespace={same} headIndented={ind}')
    if files:
        print(f'{key} {kind}: {len(files)} files, {n_same} the same as the base but whitespace, head indented inside text in {n_ind_head}, base in {n_ind_base}')
print(f'{key}: {"OK" if not bad else f"{bad} problems"}')
