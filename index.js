#!/usr/bin/env node

import Parser from 'rss-parser';
import pc from 'picocolors';
import { parseArgs } from 'node:util';

// Suppress url.parse deprecation warnings from internal dependencies (like rss-parser)
process.on('warning', (warning) => {
  if (warning.name === 'DeprecationWarning' && warning.message.includes('url.parse')) {
    return;
  }
  console.warn(warning.stack || warning.message);
});


const options = {
  search: {
    type: 'string',
    short: 's',
  },
  topic: {
    type: 'string',
    short: 't',
  },
  limit: {
    type: 'string',
    short: 'l',
    default: '10',
  },
  hl: {
    type: 'string',
    default: 'en-US',
  },
  gl: {
    type: 'string',
    default: 'US',
  },
  help: {
    type: 'boolean',
    short: 'h',
  },
};

function showHelp() {
  console.log(`
${pc.bold(pc.cyan('Google News CLI'))} - Get the latest news from Google in your terminal.

${pc.bold('Usage:')}
  node index.js [options]

${pc.bold('Options:')}
  -s, --search <query>    Search for news articles matching the query.
  -t, --topic <topic>     Get news for a specific topic.
                          Available topics: WORLD, NATION, BUSINESS, TECHNOLOGY, 
                          ENTERTAINMENT, SPORTS, SCIENCE, HEALTH.
  -l, --limit <number>    Limit the number of headlines (default: 10).
  --hl <lang>             Language code (default: en-US).
  --gl <country>          Country code (default: US).
  -h, --help              Show this help message.

${pc.bold('Examples:')}
  node index.js
  node index.js -s "artificial intelligence" -l 5
  node index.js -t TECHNOLOGY --gl US
`);
}

async function main() {
  try {
    const { values } = parseArgs({ options, allowPositionals: true });

    if (values.help) {
      showHelp();
      return;
    }

    const limit = parseInt(values.limit, 10);
    if (isNaN(limit) || limit <= 0) {
      console.error(pc.red('Error: --limit must be a positive number.'));
      process.exit(1);
    }

    let url = 'https://news.google.com/rss';
    const hl = values.hl;
    const gl = values.gl;
    const ceid = `${gl}:${hl.split('-')[0]}`;

    if (values.search) {
      const query = encodeURIComponent(values.search);
      url = `https://news.google.com/rss/search?q=${query}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
    } else if (values.topic) {
      const topic = values.topic.toUpperCase();
      const validTopics = ['WORLD', 'NATION', 'BUSINESS', 'TECHNOLOGY', 'ENTERTAINMENT', 'SPORTS', 'SCIENCE', 'HEALTH'];
      if (!validTopics.includes(topic)) {
        console.error(pc.red(`Error: Invalid topic "${topic}".`));
        console.error(pc.dim(`Valid topics are: ${validTopics.join(', ')}`));
        process.exit(1);
      }
      url = `https://news.google.com/rss/headlines/section/topic/${topic}?hl=${hl}&gl=${gl}&ceid=${ceid}`;
    } else {
      url = `https://news.google.com/rss?hl=${hl}&gl=${gl}&ceid=${ceid}`;
    }

    console.log(pc.blue(`\nFetching news from Google...`));
    
    const parser = new Parser();
    const feed = await parser.parseURL(url);

    if (!feed.items || feed.items.length === 0) {
      console.log(pc.yellow('\nNo news found.'));
      return;
    }

    const title = feed.title || 'Google News';
    console.log(`\n${pc.bold(pc.green('=== ' + title + ' ==='))}`);

    const itemsToDisplay = feed.items.slice(0, limit);
    
    itemsToDisplay.forEach((item, index) => {
      const count = pc.cyan(`[${index + 1}]`);
      const dateStr = item.pubDate ? new Date(item.pubDate).toLocaleString() : 'Unknown Date';
      
      // Parse source out of title if possible. Google News feed titles are usually "Headline - Source"
      let articleTitle = item.title || '';
      let sourceName = '';
      
      const lastDashIndex = articleTitle.lastIndexOf(' - ');
      if (lastDashIndex !== -1) {
        sourceName = articleTitle.substring(lastDashIndex + 3).trim();
        articleTitle = articleTitle.substring(0, lastDashIndex).trim();
      }

      console.log(`\n${count} ${pc.bold(articleTitle)}`);
      if (sourceName) {
        console.log(`    ${pc.dim('Source:')} ${pc.magenta(sourceName)} | ${pc.dim('Published:')} ${pc.yellow(dateStr)}`);
      } else {
        console.log(`    ${pc.dim('Published:')} ${pc.yellow(dateStr)}`);
      }
      console.log(`    ${pc.dim('Link:')} ${pc.blue(item.link)}`);
    });
    
    console.log('\n');

  } catch (error) {
    console.error(pc.red(`\nError: Failed to fetch or parse news.`));
    console.error(pc.dim(error.message));
    process.exit(1);
  }
}

main();
