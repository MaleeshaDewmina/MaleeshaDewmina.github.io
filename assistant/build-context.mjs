import { readFileSync, writeFileSync } from 'node:fs';
const source = readFileSync(new URL('../projects-data.js', import.meta.url), 'utf8');
const match = source.match(/window\.PORTFOLIO_PROJECTS\s*=\s*(\[[\s\S]*\]);\s*$/);
if (!match) throw new Error('Cannot read portfolio projects');
const projects = JSON.parse(match[1]).map(({title, tags, desc, highlights, type, status}) =>
  ({ title, tags, desc, highlights, type, status }));
writeFileSync(new URL('./projects.generated.json', import.meta.url), JSON.stringify(projects));
