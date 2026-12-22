"""Round 6's fix, tried: the wrong names the English texts themselves carry (or an app's own copy of a pkp-lib text).
   python3 -I names.py <checkouts dir of the line> <main|3.5|3.4|3.3>     edits the three apps' .po files in place
Take the diff with git, then `git checkout -- locale plugins/importexport` in each app: nothing here is committed."""
import re, sys, glob, os
co, line = sys.argv[1:3]
new = line != '3.3'
EV = 'submission.event.publicationFormat'
RENAME = []  # app, files, msgids, old name, new name
if new:
    RENAME += [('omp', 'locale/*/submission.po', [EV + 'Created', EV + 'Removed'], 'formatName', 'publicationFormatName'),
               ('ops', 'locale/*/emails.po', ['emails.postedAck.body', 'emails.postedNewVersionAck.body'], 'signature', 'contextSignature')]
    RENAME += [(a, 'locale/*/locale.po', ['log.review.reviewDueDateSet'], 'dueDate', 'reviewDueDate') for a in ('ojs', 'omp')]
else:
    RENAME += [('omp', 'locale/*/emails.po', ['emails.reviewRequestOneclick.body', 'emails.reviewRequestAttached.body'], 'weekLaterDate', 'responseDueDate'),
               ('ojs', 'plugins/importexport/native/locale/*/locale.po', ['plugins.importexport.native.import.error.publishedDateMissing'], 'articleTitle', 'publicationTitle')]
RENAME += [('omp', 'locale/*/locale.po', ['notification.type.copyeditorRequest'], 'file', 'title')]
ENTRY = r'((?:^#[^\n]*\n)*^msgid "%s"\n)(msgstr (?:"[^\n]*"\n?)+)'
def edit(path, key, fn):
    text = open(path, encoding='utf-8', newline='').read()
    out = re.sub(ENTRY % re.escape(key), fn, text, flags=re.M)
    if out != text: open(path, 'w', encoding='utf-8', newline='').write(out); return 1
    return 0
count = {}
for app, files, keys, old, name in RENAME:
    for path in sorted(glob.glob(os.path.join(co, app, files))):
        for key in keys:
            n = edit(path, key, lambda m: m[1] + m[2].replace('{$%s}' % old, '{$%s}' % name))
            count[(app, key)] = count.get((app, key), 0) + n
if new:  # OMP's and OPS's copy of OJS's text, which was reworded when the code stopped passing the name
    KEY = 'plugins.importexport.native.error.unknownUser'
    own = {}
    for path in glob.glob(os.path.join(co, 'ojs/plugins/importexport/native/locale/*/locale.po')):
        m = re.search(ENTRY % re.escape(KEY), open(path, encoding='utf-8').read(), flags=re.M)
        if m and '{$' not in m[2] and re.sub(r'msgstr|["\s]', '', m[2]): own[path.split('/')[-2]] = m[2]
    for app, files in (('omp', 'locale/*/manager.po'), ('ops', 'plugins/importexport/native/locale/*/locale.po')):
        for path in sorted(glob.glob(os.path.join(co, app, files))):
            loc = path.split('/')[-2]
            n = edit(path, KEY, lambda m: m[1] + own.get(loc, own['en']) if '{$userName}' in m[2] else m[0])
            count[(app, KEY)] = count.get((app, KEY), 0) + n
            if n and loc not in own: print('  English put in for', app, loc)
for path in sorted(glob.glob(os.path.join(co, 'ops/locale/*/author.po'))):  # pkp-lib's own text takes over
    text = open(path, encoding='utf-8', newline='').read()
    out = re.sub(ENTRY % 'author\\.competingInterests' + r'\n?', '', text, flags=re.M)
    if out != text and 'competingInterestGuidelinesUrl' in text:
        open(path, 'w', encoding='utf-8', newline='').write(out); count[('ops', 'author.competingInterests')] = count.get(('ops', 'author.competingInterests'), 0) + 1
for (app, key), n in count.items(): print(line, app, key, n)
