// 사용법: BASE=https://내도메인.com CNAME=내도메인.com node tools/build.js <원본 index.html> <출력 폴더>
// (CNAME 은 GitHub Pages 에 커스텀 도메인을 연결할 때만 넣어요)
// 원본 index.html 의 PLACES 데이터를 읽어 장소별 상세 페이지, 구별 목록, 전체 목록,
// 소개/개인정보/문의 페이지, sitemap.xml, robots.txt 를 만들어요.
const fs = require('fs'), path = require('path');
const SRC = process.argv[2], OUT = process.argv[3];
const BASE = (process.env.BASE || 'https://leunm77-maker.github.io/kids-where').replace(/\/$/, '');
const SITE = '아이랑 어디가지?';
const ISSUES = 'https://github.com/leunm77-maker/kids-where/issues';
const today = new Date().toISOString().slice(0, 10);

const html = fs.readFileSync(SRC, 'utf8');
const scripts = html.match(/<script>[\s\S]*?<\/script>/g);
const js = scripts[scripts.length - 1].replace(/^<script>|<\/script>$/g, '');
const i = js.indexOf('const REGIONS='), j = js.indexOf('DALLAK.forEach'), k = js.indexOf('\n});', j) + 4;
const { REGIONS, CATS, ENV_LABEL, PLACES } =
  new Function(js.slice(i, k) + ';return {REGIONS,CATS,ENV_LABEL,PLACES};')();

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const AGE = { baby: '0~2세', toddler: '3~5세', kid: '초등 저학년', big: '초등 고학년' };
const GU = { 강서구:'gangseo', 금정구:'geumjeong', 기장군:'gijang', 남구:'nam', 동구:'dong', 동래구:'dongnae',
  부산진구:'busanjin', 북구:'buk', 사상구:'sasang', 사하구:'saha', 서구:'seo', 수영구:'suyeong',
  연제구:'yeonje', 영도구:'yeongdo', 중구:'jung', 해운대구:'haeundae', 전역:'benefit' };
const regionName = id => (REGIONS.find(r => r.id === id) || {}).name || '';
const ageText = p => (!p.age || p.age.length >= 4) ? '전 연령' : p.age.map(a => AGE[a]).join(' · ');
const costText = p => p.cost === 0 ? '무료' : p.cost === 1 ? '유료' : '요금 확인 필요';
const envText = p => ENV_LABEL[p.env] || '해당 없음';
const guLabel = p => p.gu === '전역' ? regionName(p.region) + ' 어디서나' : p.gu;
const mapUrl = p => 'https://map.naver.com/p/search/' + encodeURIComponent(regionName(p.region) + ' ' + (p.q || p.name));
const short = (s, n) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/[ ,.]+\S*$/, '') + '…'; };
const catOrder = Object.keys(CATS).sort((a, b) => CATS[a].order - CATS[b].order);

function write(rel, content) {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
}

const CSS = `:root{--paper:#F4FAF7;--ink:#1F2A44;--muted:#5B6782;--line:#D5E3DC;--sun:#FFC93C;--leaf:#2FAE7C;--card:#fff;
--head:'Jua','Noto Sans KR',sans-serif;--body:'Noto Sans KR',system-ui,sans-serif}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:400 16px/1.7 var(--body)}
.wrap{max-width:720px;margin:0 auto;padding:20px 16px 60px}
a{color:#0B5FCC}.top{display:flex;justify-content:space-between;align-items:center;padding:8px 0 16px;font:400 1.2rem var(--head)}
.top a{color:var(--ink);text-decoration:none}.top span{background:var(--sun);padding:0 .3em;border-radius:.3em}
.crumb{font-size:.85rem;color:var(--muted);margin-bottom:8px}.crumb a{color:var(--muted)}
h1{font:400 clamp(1.7rem,6vw,2.3rem)/1.25 var(--head);margin:4px 0 12px}h2{font:400 1.3rem var(--head);margin:28px 0 8px}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px}.tag{font-size:.8rem;padding:2px 10px;border-radius:999px;background:#E6F1EC}
.tag.kid{background:#FFE3EA}.tag.pub{background:#D3F0E2}.tag.nat{background:#E2F3C8}.tag.ben{background:#E9DEFF}.tag.exp{background:#FFE6D1}
.tag.gu{background:#DCEBFF}.tag.free{background:#FFF0C2}
.box{background:var(--card);border:2px solid var(--line);border-radius:16px;padding:16px 18px}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line);font-size:.95rem;vertical-align:top}
th{width:7.5em;color:var(--muted);font-weight:500}
.btn{border:2px solid var(--ink);background:#fff;color:var(--ink);font:500 .9rem var(--body);padding:8px 14px;border-radius:12px;text-decoration:none;display:inline-flex;align-items:center;min-height:40px}
.btn.main{background:var(--leaf);color:#fff}.actions{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}
ul.plain{list-style:none;padding:0;margin:0;display:grid;gap:10px}ul.plain li{background:var(--card);border:2px solid var(--line);border-radius:14px;padding:12px 14px}
ul.plain a.t{font:400 1.1rem var(--head);color:var(--ink);text-decoration:none}ul.plain p{margin:2px 0 0;color:var(--muted);font-size:.9rem}
.note{font-size:.85rem;color:var(--muted);margin-top:24px}footer{margin-top:36px;font-size:.85rem;color:var(--muted);border-top:1px solid var(--line);padding-top:16px}
footer a{color:var(--muted);margin-right:12px}p{margin:0 0 12px}`;
write('style.css', CSS);

function layout({ rel, path: p, title, desc, body, ld }) {
  const url = BASE + '/' + p;
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}"><meta name="theme-color" content="#FFC93C">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE}"><meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🎒</text></svg>">
<link href="https://fonts.googleapis.com/css2?family=Jua&family=Noto+Sans+KR:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${rel}style.css">${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
</head><body><div class="wrap">
<div class="top"><a href="${rel}index.html">🎒 아이랑 <span>어디가지?</span></a></div>
${body}
<footer><a href="${rel}index.html">처음으로</a><a href="${rel}list.html">전체 장소</a><a href="${rel}about.html">소개</a><a href="${rel}privacy.html">개인정보처리방침</a><a href="${rel}contact.html">문의·정정 요청</a>
<p style="margin-top:12px">운영시간, 요금, 휴관일, 예약 여부는 자주 바뀌어요. 가기 전에 지도 앱이나 공식 누리집에서 꼭 확인하세요.</p></footer>
</div></body></html>`;
}

const urls = [{ loc: '', pri: '1.0' }];
const byGu = {};
PLACES.forEach(p => (byGu[p.gu] = byGu[p.gu] || []).push(p));

// ── 장소별 상세 페이지 ──
PLACES.forEach(p => {
  const c = CATS[p.cat];
  const related = (byGu[p.gu] || []).filter(x => x.id !== p.id).slice(0, 6);
  const rows = [
    ['지역', `${regionName(p.region)} ${p.gu === '전역' ? '(어디서나)' : p.gu}`],
    ['장소 유형', c.label],
    ['추천 연령', ageText(p)],
    ['실내·야외', envText(p)],
    ['이용 비용', costText(p)],
  ];
  if (p.nurse) rows.push(['수유실', '있음']);
  if (p.diaper) rows.push(['기저귀 교환대', '있음']);
  if (p.season) rows.push(['운영 시기', p.season + ' 한정']);
  const guLink = GU[p.gu] ? `<a href="../gu/${GU[p.gu]}.html">${esc(guLabel(p))}</a>` : esc(guLabel(p));
  const body = `<div class="crumb"><a href="../index.html">홈</a> › ${guLink} › ${esc(p.name)}</div>
<h1>${p.em} ${esc(p.name)}</h1>
<div class="tags"><span class="tag ${c.cls}">${c.label}</span><span class="tag gu">${esc(guLabel(p))}</span>${p.cost === 0 ? '<span class="tag free">무료</span>' : ''}${p.env && ENV_LABEL[p.env] ? `<span class="tag">${ENV_LABEL[p.env]}</span>` : ''}</div>
<div class="box"><p>${esc(p.tip)}</p></div>
<div class="actions">${p.nomap ? '' : `<a class="btn main" href="${mapUrl(p)}" target="_blank" rel="noopener">지도에서 찾기</a>`}${p.link ? `<a class="btn" href="${esc(p.link.u)}" target="_blank" rel="noopener">${esc(p.link.t)}</a>` : ''}</div>
<h2>한눈에 보기</h2><div class="box"><table>${rows.map(r => `<tr><th>${r[0]}</th><td>${esc(r[1])}</td></tr>`).join('')}</table></div>
${related.length ? `<h2>${esc(guLabel(p))}의 다른 장소</h2><ul class="plain">${related.map(x => `<li><a class="t" href="${x.id}.html">${x.em} ${esc(x.name)}</a><p>${esc(short(x.tip, 70))}</p></li>`).join('')}</ul>` : ''}
<p class="note">이 정보는 시설 공식 안내와 지도 앱, 부산시 자료 등을 바탕으로 정리했어요. 바뀐 내용은 <a href="../contact.html">문의·정정 요청</a>으로 알려 주세요.</p>`;
  write(`place/${p.id}.html`, layout({
    rel: '../', path: `place/${p.id}.html`,
    title: `${p.name} | ${guLabel(p)} 아이랑 가기 정보 - ${SITE}`,
    desc: short(`${p.name}(${guLabel(p)}) ${p.tip}`, 120),
    body,
    ld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE, item: BASE + '/' },
      { '@type': 'ListItem', position: 2, name: guLabel(p), item: GU[p.gu] ? `${BASE}/gu/${GU[p.gu]}.html` : BASE + '/' },
      { '@type': 'ListItem', position: 3, name: p.name } ] },
  }));
  urls.push({ loc: `place/${p.id}.html`, pri: '0.6' });
});

const listItems = arr => `<ul class="plain">${arr.map(x => `<li><a class="t" href="@R@place/${x.id}.html">${x.em} ${esc(x.name)}</a><p>${esc(short(x.tip, 80))}</p></li>`).join('')}</ul>`;

// ── 구·군별 목록 ──
Object.keys(byGu).forEach(gu => {
  if (!GU[gu]) return;
  const arr = byGu[gu];
  const label = gu === '전역' ? '부산 어디서나 쓰는 혜택·서비스' : `부산 ${gu}`;
  const body = `<div class="crumb"><a href="../index.html">홈</a> › ${esc(label)}</div>
<h1>${esc(label)} 아이랑 갈 곳 ${arr.length}곳</h1>
<p>${gu === '전역' ? '육아종합지원센터 대여, 무료 물놀이장 안내, 아이돌봄서비스처럼 지역 어디서나 이용할 수 있는 혜택이에요.' : `${esc(gu)}에서 아이와 함께 갈 수 있는 키즈카페, 공공시설, 체험·동물, 자연·공원을 모았어요.`}</p>
${catOrder.map(cat => { const a = arr.filter(x => x.cat === cat); return a.length ? `<h2>${CATS[cat].label}</h2>${listItems(a).replace(/@R@/g, '../')}` : ''; }).join('')}`;
  write(`gu/${GU[gu]}.html`, layout({ rel: '../', path: `gu/${GU[gu]}.html`,
    title: `${label} 아이랑 갈만한 곳 ${arr.length}곳 - ${SITE}`,
    desc: short(`${label}에서 아이와 갈 곳 ${arr.length}곳. ` + arr.slice(0, 5).map(x => x.name).join(', ') + ' 등의 위치, 연령, 비용 정보를 모았어요.', 120), body }));
  urls.push({ loc: `gu/${GU[gu]}.html`, pri: '0.8' });
});

// ── 전체 목록 ──
const guLinks = Object.keys(GU).filter(g => byGu[g]).map(g => `<a href="gu/${GU[g]}.html">${g === '전역' ? '어디서나' : g}</a>`).join(' · ');
write('list.html', layout({ rel: '', path: 'list.html',
  title: `부산 아이랑 갈만한 곳 전체 ${PLACES.length}곳 - ${SITE}`,
  desc: `부산에서 아이와 갈 수 있는 키즈카페, 공공시설, 체험·동물, 자연·공원 ${PLACES.length}곳을 한눈에 보는 목록이에요.`,
  body: `<h1>부산 아이랑 갈만한 곳 전체 ${PLACES.length}곳</h1><p>구·군별로 보기: ${guLinks}</p>
${catOrder.map(cat => { const a = PLACES.filter(x => x.cat === cat); return a.length ? `<h2>${CATS[cat].label} (${a.length})</h2>${listItems(a).replace(/@R@/g, '')}` : ''; }).join('')}` }));
urls.push({ loc: 'list.html', pri: '0.9' });

// ── 소개 / 개인정보처리방침 / 문의 ──
write('about.html', layout({ rel: '', path: 'about.html', title: `소개 - ${SITE}`,
  desc: '아이랑 어디가지?는 아이 나이와 조건만 고르면 갈 곳을 골라주는 육아 정보 서비스예요. 부산에서 시작해 전국으로 넓혀가요.',
  body: `<h1>소개</h1>
<p><b>${SITE}</b>는 아이 나이, 장소 유형, 실내·야외, 무료 여부 같은 조건을 고르면 아이와 갈 곳을 골라주는 서비스예요. 부산에서 시작해 전국으로 넓혀갈 계획이에요.</p>
<h2>이런 점을 중요하게 생각해요</h2>
<p>공공형 키즈카페, 들락날락 어린이 공간, 도서관처럼 무료이거나 부담이 적은 공공시설과 육아 혜택을 먼저 보여드려요.</p>
<h2>정보는 어디서 가져오나요?</h2>
<p>부산시 ‘들락날락’ 자료, 각 시설의 공식 안내, 지도 앱에 올라온 정보, 이용자 제보를 바탕으로 정리해요. 수유실·기저귀 교환대 표시는 부산시 ‘들락날락 영유아 시설현황’(2025년 9월 기준)을 따라요.</p>
<h2>꼭 알아두세요</h2>
<p>운영시간, 요금, 휴관일, 예약 여부는 자주 바뀌어요. 가기 전에 시설의 공식 안내나 지도 앱에서 한 번 더 확인해 주세요. 틀린 내용은 <a href="contact.html">문의·정정 요청</a>으로 알려 주시면 확인해서 고칠게요.</p>` }));
write('contact.html', layout({ rel: '', path: 'contact.html', title: `문의·정정 요청 - ${SITE}`,
  desc: '잘못된 정보 정정, 새 장소 제보, 서비스 문의를 받는 곳이에요.',
  body: `<h1>문의·정정 요청</h1>
<p>잘못된 정보, 문을 닫은 장소, 새로 알려주고 싶은 장소, 서비스 문의는 아래에서 남겨 주세요.</p>
<div class="actions"><a class="btn main" href="${ISSUES}" target="_blank" rel="noopener">GitHub 문의 남기기</a></div>
<p class="note">정정 요청에는 장소 이름과 바뀐 내용(운영시간, 휴관일 등)을 적어 주시면 빨리 확인할 수 있어요.</p>` }));
write('privacy.html', layout({ rel: '', path: 'privacy.html', title: `개인정보처리방침 - ${SITE}`,
  desc: '아이랑 어디가지?의 개인정보 처리와 쿠키·광고 이용 방침이에요.',
  body: `<h1>개인정보처리방침</h1><p>시행일: ${today}</p>
<h2>1. 수집하는 개인정보</h2><p>${SITE}는 회원가입이 없고 이름, 연락처, 주소 같은 개인정보를 직접 수집하지 않아요.</p>
<h2>2. 기기에 저장되는 정보</h2><p>‘찜한 곳’ 목록은 이용자의 브라우저(로컬 저장소)에만 저장되고 서버로 보내지지 않아요. 브라우저 설정에서 언제든 지울 수 있어요.</p>
<h2>3. 접속 기록</h2><p>이 사이트는 GitHub Pages로 제공돼요. 접속 기록(IP 주소, 브라우저 정보 등)은 호스팅 제공자의 정책에 따라 처리될 수 있어요.</p>
<h2>4. 광고와 쿠키</h2><p>이 사이트는 구글 애드센스 같은 제3자 광고를 게재할 수 있어요. 광고가 게재되면 구글을 포함한 제3자 광고 사업자가 이용자의 이전 방문 기록을 바탕으로 광고를 보여주기 위해 쿠키를 사용할 수 있어요. 이용자는 <a href="https://adssettings.google.com" target="_blank" rel="noopener">구글 광고 설정</a>에서 맞춤 광고를 끌 수 있어요.</p>
<h2>5. 외부 링크</h2><p>지도(네이버 지도)나 시설 누리집으로 연결되는 링크가 있어요. 외부 사이트의 개인정보 처리는 해당 사이트의 방침을 따라요.</p>
<h2>6. 문의</h2><p>개인정보 관련 문의는 <a href="contact.html">문의 페이지</a>를 이용해 주세요.</p>` }));
['about.html', 'privacy.html', 'contact.html'].forEach(f => urls.push({ loc: f, pri: '0.4' }));

write('404.html', layout({ rel: '/', path: '404.html', title: `페이지를 찾을 수 없어요 - ${SITE}`, desc: '찾으시는 페이지가 없어요.',
  body: `<h1>페이지를 찾을 수 없어요</h1><p>주소가 바뀌었거나 없어진 페이지예요.</p><div class="actions"><a class="btn main" href="${BASE}/">처음으로 가기</a></div>` })
  .replace(/href="\/(style\.css|index\.html|list\.html|about\.html|privacy\.html|contact\.html)"/g, `href="${BASE}/$1"`));

// ── sitemap / robots / 메인 ──
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${BASE}/${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.pri}</priority></url>`).join('\n') + '\n</urlset>\n');
if (process.env.CNAME) write('CNAME', process.env.CNAME + '\n');
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
write('index.html', html.replace(/__BASE__/g, BASE));
console.log(`OK: 장소 ${PLACES.length}곳, 페이지 ${urls.length}개, BASE=${BASE}`);
