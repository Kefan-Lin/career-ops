#!/usr/bin/env node
// Deterministic sample output mimicking a China scraper's stdout.
// Used by test-all.mjs to e2e the local-parser integration WITHOUT real
// credentials (which we do not have and must not fake).
process.stdout.write(JSON.stringify([
  { title: '算法工程师', url: '/job_detail/abc123.html', company: '示例科技', location: '北京' },
  { title: 'Senior Backend Engineer', url: 'https://www.zhipin.com/job_detail/def456.html', company: '', location: '上海' },
]));
