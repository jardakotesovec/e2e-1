"""Helper of run35.sh: prints each reference paragraph of an OJS article page (the default theme's
`section.item.references`), its markup taken out except the links' targets, one per line."""
import html
import re
import sys

page = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'<section class="item references">(.*?)</section>', page, re.S)
if not m:
    print('(no references section)')
    sys.exit()
for p in re.findall(r'<p>(.*?)</p>', m.group(1), re.S):
    text = re.sub(r'<a href="([^"]*)">[^<]*</a>', r'[\1]', p)
    print('  ' + html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', text))).strip())
