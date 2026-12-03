"""Build data/champions.json from Data Dragon, the LoL wiki, Universe and op.gg, plus tools/traits.tsv.
Usage: python3 tools/build_data.py <champion.json> <wiki.json> <universe-search.json>

Positions come from op.gg's current-patch ranked stats (all tiers, all regions): a champion gets every
position that holds at least POSITION_MIN of its games, or its single most played position if none does.
Re-run after a patch to refresh them."""
import json, sys, re, pathlib, urllib.request
ROOT = pathlib.Path(__file__).resolve().parent.parent
dd = json.load(open(sys.argv[1]))['data']
wiki = json.load(open(sys.argv[2]))
uni = {re.sub(r"[’']", "'", c['name']): c.get('associated-faction-slug') for c in json.load(open(sys.argv[3]))['champions']}
REG = {'bandle-city':'Bandle City','bilgewater':'Bilgewater','demacia':'Demacia','freljord':'Freljord','ionia':'Ionia','ixtal':'Ixtal',
       'mount-targon':'Targon','noxus':'Noxus','piltover':'Piltover','shadow-isles':'Shadow Isles','shurima':'Shurima','unaffiliated':'Runeterra','void':'Void','zaun':'Zaun'}
RES = {'None':'Manaless','Health':'Health costs','Crimson Rush':'Health costs','Blood Well':'Blood Well'}
POSITION_MIN = 0.25
OPGG_URL = 'https://lol-api-champion.op.gg/api/global/champions/ranked?tier=all'
OPGG_POS = {'TOP':'Top','JUNGLE':'Jungle','MID':'Mid','ADC':'Bot','SUPPORT':'Support'}

def fetch_positions():
    req = urllib.request.Request(OPGG_URL, headers={'User-Agent': 'Mozilla/5.0'})
    d = json.load(urllib.request.urlopen(req, timeout=60))
    print('op.gg patch', d['meta']['version'], '-', d['meta']['match_count'], 'matches')
    res = {}
    for c in d['data']:
        rates = {OPGG_POS[p['name']]: p['stats']['role_rate'] for p in c['positions']}
        # most played position first
        picked = sorted((p for p in rates if rates[p] >= POSITION_MIN), key=rates.get, reverse=True) or [max(rates, key=rates.get)]
        res[str(c['id'])] = picked
    return res
positions = fetch_positions()
BOTH_RANGES = {'Jayce','Nidalee','Elise','Gnar','Kayle'}
traits = {}
for line in open(ROOT/'tools/traits.tsv'):
    if line.startswith('#') or not line.strip(): continue
    p = (line.rstrip('\n').split('\t') + ['']*4)[:4]
    traits[p[0]] = p
out = []
for v in dd.values():
    n = v['name']; w = wiki[n]; t = traits[n]
    regions = [r.strip() for r in t[3].split(',') if r.strip()] or [REG[uni[n]]]
    out.append(dict(
        id=v['id'], name=n,
        gender=t[1],
        positions=positions[v['key']],
        species=[s.strip() for s in t[2].split(',')],
        resource=RES.get(w['res'], w['res']),
        range=['Melee','Ranged'] if n in BOTH_RANGES else [w['range']],
        regions=regions,
        year=int(w['date'][:4]),
    ))
out.sort(key=lambda c: c['name'])
(ROOT/'data').mkdir(exist_ok=True)
def fmt(c):
    # one field per line, lists kept on a single line
    rows = [f'    "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in c.items()]
    return '  {\n' + ',\n'.join(rows) + '\n  }'
(ROOT/'data/champions.json').write_text('[\n' + ',\n'.join(fmt(c) for c in out) + '\n]\n', encoding='utf-8')
print(len(out), 'champions')
for k in ['gender','resource']: print(k, sorted({c[k] for c in out}))
for k in ['positions','species','range','regions']: print(k, sorted({x for c in out for x in c[k]}))
