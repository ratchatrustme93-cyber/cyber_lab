import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B4-L01'); return v.sessionId ?? v.id ?? v.sid }
test('B4-L01 solves end-to-end; stale/CDN/internal decoys rejected', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  assert.match(out('head -n 3 feed.csv'), /indicator/)
  const n = out(`awk -F, 'NR>1 && $4>=90 && $5>="2026-12-06"' feed.csv | wc -l`).trim(); assert.equal(n, '6')
  const list = out(`awk -F, 'NR>1 && $4>=90 && $5>="2026-12-06" {print $1}' feed.csv`)
  assert.doesNotMatch(list, /old-campaign/); assert.doesNotMatch(list, /198\.18\.77\.1/)
  const hits = out('grep "update-check|pay-secure|203.0.113.77|drop-files|198.51.100.140" proxy.log | grep ALLOW | awk -F"|" \'{print $2}\' | sort -u')
  assert.equal(hits.trim(), 'wipa')
  assert.match(out('grep wipa proxy.log | head -n 1'), /10\.0\.0\.29/)
  const first = out('grep wipa proxy.log | grep "cdn-update|drop-files" | head -n 1').slice(0, 8)
  assert.equal(first, '10:14:09')
  assert.equal(out(`grep wipa proxy.log | awk -F'|' '{print $6}' | sort -n | tail -n 1`).trim(), '41800000')
  assert.equal(out('grep -c cdn-update-check proxy.log').trim(), '70')
  for (const [q, a] of [['q1', '6'], ['q2', 'wipa'], ['q3', '10.0.0.29'], ['q4', '10:14:09'], ['q5', '41800000'], ['q6', '70'], ['q7', 'ไม่ใช่'], ['q8', 'ไม่ใช่'], ['q9', 'BLOCK']]) labs.answer(1, sid, q, a)
  out('echo "10.0.0.29 cdn-update-check.example drop-files-sync.example 203.0.113.77" > ioc-hits.txt')
  out('echo "old-campaign-host expired" >> false-positives.txt'); out('echo "research-sinkhole internal red team" >> false-positives.txt'); out('echo "198.18.77.1 shared CDN" >> false-positives.txt')
  assert.deepEqual(labs.peek(1, sid).goals.filter((x) => !x.done).map((x) => x.id), [])
})
test('B4-L01 naming a decoy user fails q2', () => {
  const sid = open(); labs.answer(1, sid, 'q2', 'user05')
  assert.equal(labs.peek(1, sid).goals.find((x) => x.id === 'q2').done, false)
})
