#!/usr/bin/env python3
# PR review of pkp/pkp-lib#14039: one table of run.js's facts per side (.reports/pr-14039/<label>/facts.json):
# per step, what the stand-in received (a deposit sent or not), each work's DOI status and the agency's message.
# Usage: python3 -I digest.py <label>…
import json
import os
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../..'))
STATUS = {'1': 'Unregistered', '2': 'Submitted', '3': 'Registered', '4': 'Error', '5': 'Stale'}


def short(s, n=170):
    s = (s or '').replace('\n', ' | ')
    return s if len(s) <= n else s[:n] + '…'


for label in sys.argv[1:]:
    path = os.path.join(REPO, '.reports/pr-14039', label, 'facts.json')
    if not os.path.exists(path):
        print(f'== {label}: no facts')
        continue
    facts = json.load(open(path))
    print(f"== {label}: ojs {facts['git']['app']} · lib/pkp {facts['git']['lib/pkp']} · crossref {facts['git']['crossref']} · medra {facts['git']['medra']}")
    for step in facts['steps']:
        j = step['json'] or {}
        line = f"  {step['name']}: exit {step['exit']}"
        if step['stderr']:
            line += f" STDERR {short(' / '.join(step['stderr']), 300)}"
        print(line)
        if j.get('unparsed'):
            print(f"    unparsed: {short(j['unparsed'], 400)}")
        if isinstance(j.get('xmlErrors'), dict):
            # array_filter() kept libxml's keys: a JSON object
            j['xmlErrors'] = list(j['xmlErrors'].values())
        if 'xmlErrors' in j:
            print(f"    xmlErrors ({len(j['xmlErrors'])}), file {j.get('temporaryFileId')}:")
            for e in j['xmlErrors']:
                print(f"      - {short(e if isinstance(e, str) else e['message'])}")
        if j.get('apiError'):
            print(f"    API 400 error: {short(j['apiError'], 300)}")
        if step['name'].split()[1:2] in (['deposit'],) or 'deposit' in step['name']:
            print(f"    received: {step['received']}")
            agency = j.get('agency', '')
            for sid, dois in (j.get('dois') or {}).items():
                msgs = [x['setting_value'] for x in j['doiSettings'].get(sid, []) if x['setting_name'] == f'{agency}_failedMsg']
                for d in dois:
                    print(f"    work {sid} {d['doi']}: {STATUS.get(str(d['status']), d['status'])}; message: {short(msgs[0] if msgs else None)}")
            if j.get('handled'):
                bad = {k: v for k, v in j['handled'].items() if v is not True}
                if bad:
                    print(f"    job errors: {bad}")
