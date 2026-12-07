#!/usr/bin/env python3
"""CVSS v3.1 base score calculator (educational). Usage: cvss31.py AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"""
import math, sys
W = {'AV': {'N': .85, 'A': .62, 'L': .55, 'P': .2}, 'AC': {'L': .77, 'H': .44},
     'UI': {'N': .85, 'R': .62}, 'CIA': {'H': .56, 'L': .22, 'N': 0}}
def roundup(x):
    i = round(x * 100000)
    return i / 100000.0 if i % 10000 == 0 else (math.floor(i / 10000) + 1) / 10.0
def score(v):
    m = dict(p.split(':') for p in v.replace('CVSS:3.1/', '').split('/'))
    ch = m['S'] == 'C'
    pr = {'N': .85, 'L': .68 if ch else .62, 'H': .5 if ch else .27}[m['PR']]
    iss = 1 - (1 - W['CIA'][m['C']]) * (1 - W['CIA'][m['I']]) * (1 - W['CIA'][m['A']])
    imp = 7.52 * (iss - .029) - 3.25 * (iss - .02) ** 15 if ch else 6.42 * iss
    ex = 8.22 * W['AV'][m['AV']] * W['AC'][m['AC']] * pr * W['UI'][m['UI']]
    if imp <= 0: return 0.0
    return roundup(min(1.08 * (imp + ex), 10)) if ch else roundup(min(imp + ex, 10))
def sev(s): return 'None' if s == 0 else 'Low' if s < 4 else 'Medium' if s < 7 else 'High' if s < 9 else 'Critical'
if __name__ == '__main__':
    for v in sys.argv[1:]:
        s = score(v); print(f'{s:.1f} {sev(s):9} {v}')
