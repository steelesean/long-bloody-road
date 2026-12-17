var path = require('path');
var fs = require('fs');
var chromium = require('playwright').chromium;

var root = path.resolve(__dirname, '..');
function page(name) { return 'file://' + path.join(root, name); }
function fail(rule, why) { console.log('FAIL ' + rule + ': ' + why); process.exitCode = 1; }
function pass(rule) { console.log('ok ' + rule); }

(async function () {
  var browser = await chromium.launch();
  var tab = await browser.newPage();

  await tab.goto(page('index.html'));
  var text = await tab.innerText('body');
  ['iPhone and iPad', 'Company of Heroes', 'offline', '£1.99', '£3.99', 'No ads'].forEach(function (fact) {
    if (text.indexOf(fact) < 0) fail('J1', 'home page shows no "' + fact + '"'); else pass('J1 ' + fact);
  });
  var questions = await tab.$$eval('h3', function (hs) { return hs.map(function (h) { return h.textContent.trim(); }); });
  var faqAsked = questions.filter(function (q) { return /\?$/.test(q); });
  if (faqAsked.length < 5) fail('J2', 'home page asks ' + faqAsked.length + ' FAQ questions, wants 5 or more'); else pass('J2');
  var blocks = await tab.$$eval('script[type="application/ld+json"]', function (ss) { return ss.map(function (s) { return s.textContent; }); });
  var data = [];
  blocks.forEach(function (b) { try { var d = JSON.parse(b); data = data.concat(d['@graph'] || [d]); } catch (e) { fail('J3', 'JSON-LD does not parse'); } });
  var types = data.map(function (d) { return [].concat(d['@type']).join(','); }).join(' ');
  if (!/VideoGame|MobileApplication/.test(types)) fail('J3', 'no VideoGame or MobileApplication in JSON-LD'); else pass('J3');
  var game = data.filter(function (d) { return /VideoGame|MobileApplication/.test([].concat(d['@type']).join(',')); })[0] || {};
  if (!game.offers) fail('J3', 'game has no offers'); else pass('J3 offers');
  var faq = data.filter(function (d) { return [].concat(d['@type']).indexOf('FAQPage') >= 0; })[0];
  if (!faq) fail('J4', 'no FAQPage');
  else faq.mainEntity.forEach(function (q) {
    if (faqAsked.indexOf(q.name) < 0) fail('J4', 'FAQPage asks "' + q.name + '" which the page does not show');
    else if (text.indexOf(q.acceptedAnswer.text) < 0) fail('J4', 'FAQPage answer to "' + q.name + '" differs from the page');
    else pass('J4 ' + q.name);
  });
  if (/Coming December/.test(text)) fail('J5', 'home page still says Coming December'); else pass('J5');

  await tab.goto(page('africas-dust.html'));
  if (/Coming December/.test(await tab.innerText('body'))) fail('J5', "Africa's Dust still says Coming December"); else pass('J5 campaign');

  await tab.goto(page('index.html'));
  var pressLink = await tab.$('footer a[href^="press"]');
  if (!pressLink) fail('J6', 'no press link in the home footer');
  else {
    await pressLink.click();
    await tab.waitForLoadState();
    var hrefs = await tab.$$eval('a', function (as) { return as.map(function (a) { return a.href; }).join(' '); });
    ['youtu.be/8mZAdOdQCL4', 'mailto:hello@longbloodyroad.com', 'apps.apple.com/app/id6830581386'].forEach(function (f) {
      if (hrefs.indexOf(f) < 0) fail('J6', 'press page has no link to ' + f); else pass('J6 ' + f);
    });
    if ((await tab.$$('img')).length < 3) fail('J6', 'press page shows fewer than 3 pictures'); else pass('J6 art');
  }

  var robots = fs.existsSync(path.join(root, 'robots.txt')) ? fs.readFileSync(path.join(root, 'robots.txt'), 'utf8') : '';
  ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Sitemap: https://longbloodyroad.com/sitemap.xml'].forEach(function (f) {
    if (robots.indexOf(f) < 0) fail('J7', 'robots.txt lacks ' + f); else pass('J7 ' + f);
  });
  if (/Disallow:\s*\/\s*$/m.test(robots)) fail('J7', 'robots.txt disallows the whole site'); else pass('J7 allow');
  var sitemap = fs.existsSync(path.join(root, 'sitemap.xml')) ? fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8') : '';
  ['https://longbloodyroad.com/', 'https://longbloodyroad.com/press', 'https://longbloodyroad.com/africas-dust'].forEach(function (u) {
    if (sitemap.indexOf('<loc>' + u + '</loc>') < 0) fail('J8', 'sitemap lacks ' + u); else pass('J8 ' + u);
  });
  var llms = fs.existsSync(path.join(root, 'llms.txt')) ? fs.readFileSync(path.join(root, 'llms.txt'), 'utf8') : '';
  if (!/^# Long Bloody Road/m.test(llms) || llms.indexOf('apps.apple.com/app/id6830581386') < 0) fail('J9', 'llms.txt missing or lacks title and App Store link'); else pass('J9');

  await browser.close();
  console.log(process.exitCode ? 'failed' : 'passed');
})();
