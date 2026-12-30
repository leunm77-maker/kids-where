// 사용법: BASE=https://내도메인.com CNAME=내도메인.com node tools/build.js <원본 index.html> <출력 폴더>
// (CNAME 은 GitHub Pages 에 커스텀 도메인을 연결할 때만 넣어요)
// 원본 index.html 의 PLACES 데이터를 읽어 장소별 상세 페이지, 구별 목록, 전체 목록,
// 소개/개인정보/문의 페이지, sitemap.xml, robots.txt 를 만들어요.
const fs = require('fs'), path = require('path');
const SRC = process.argv[2], OUT = process.argv[3];
const BASE = (process.env.BASE || 'https://leunm77-maker.github.io/kids-where').replace(/\/$/, '');
const SITE = '아이랑 어디가지?';
const ISSUES = 'https://github.com/leunm77-maker/kids-where/issues';
// 전용 문의 메일을 만들면 여기에 주소를 넣으세요(예: 'hello@example.com'). 비어 있으면 GitHub 안내만 보여요.
const CONTACT_EMAIL = 'kidwhere@naver.com';
const ARTICLES = require('./articles.js');
const today = new Date().toISOString().slice(0, 10);

const html = fs.readFileSync(SRC, 'utf8');
const scripts = html.match(/<script>[\s\S]*?<\/script>/g);
const js = scripts[scripts.length - 1].replace(/^<script>|<\/script>$/g, '');
const i = js.indexOf('const REGIONS='), j = js.indexOf('DALLAK.forEach'), k = js.indexOf('// ── 상태');
const { REGIONS, CATS, ENV_LABEL, PLACES, RV_LABEL } =
  new Function(js.slice(i, k) + ';return {REGIONS,CATS,ENV_LABEL,PLACES,RV_LABEL};')();

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const AGE = { baby: '0~2세', toddler: '3~5세', kid: '초등 저학년', big: '초등 고학년' };
const GU = { 강서구:'gangseo', 금정구:'geumjeong', 기장군:'gijang', 남구:'nam', 동구:'dong', 동래구:'dongnae',
  부산진구:'busanjin', 김해시:'gimhae', 양산시:'yangsan', 창원시:'changwon', 경주시:'gyeongju', '울산 동구':'ulsan-donggu', '울산 울주군':'ulsan-ulju', '울산 중구':'ulsan-junggu', '울산 남구':'ulsan-namgu', '인천 영종구':'incheon-yeongjong', '인천 연수구':'incheon-yeonsu', '인천 강화군':'incheon-ganghwa', '인천 옹진군':'incheon-ongjin', '대구 북구':'daegu-bukgu', '대구 수성구':'daegu-suseong', '대구 동구':'daegu-donggu', '대구 달서구':'daegu-dalseo', '대구 서구':'daegu-seogu', '인천 제물포구':'incheon-jemulpo', '인천 미추홀구':'incheon-michuhol', '인천 남동구':'incheon-namdong', '인천 부평구':'incheon-bupyeong', '인천 계양구':'incheon-gyeyang', '인천 서해구':'incheon-seohae', '인천 검단구':'incheon-geomdan', 진주시:'jinju', 통영시:'tongyeong', 거제시:'geoje', 사천시:'sacheon', 밀양시:'miryang', 의령군:'uiryeong', 함안군:'haman', 고성군:'goseong', 남해군:'namhae', 산청군:'sancheong', 함양군:'hamyang', 북구:'buk', 사상구:'sasang', 사하구:'saha', 서구:'seo', 수영구:'suyeong',
  연제구:'yeonje', 영도구:'yeongdo', 중구:'jung', 해운대구:'haeundae', 전역:'benefit' };
const regionName = id => { const r = REGIONS.find(r => r.id === id) || {}; return r.label || r.name || ''; };
const ageText = p => (!p.age || p.age.length >= 4) ? '전 연령' : p.age.map(a => AGE[a]).join(' · ');
const costText = p => (p.cost === 0 ? '무료' : p.cost === 1 ? '유료' : '요금 문의') + (p.costNote ? ' (' + p.costNote + ')' : '');
const envText = p => ENV_LABEL[p.env] || '해당 없음';
const guLabel = p => p.gu === '전역' ? regionName(p.region) + ' 어디서나' : p.gu;
const mapUrl = p =>{
  // 지역명이 이미 들어 있으면 또 붙이지 않고, 괄호 설명과 층·호수는 빼서 검색이 잘 되게 해요
  let q=String(p.q||p.name).replace(/\([^)]*\)/g,' ').replace(/[,\s]+(?:\d+동\s*)?\d+(?:층|호)(?![점선관]).*$/,'').replace(/\s+/g,' ').trim()||p.name;
  if(p.region==='busan'&&!q.startsWith('부산')&&/^[가-힣]+(구|군)\s/.test(q)) q='부산 '+q;
  const r=p.region==='busan'?'':regionName(p.region);
  if(r&&!/^(경남|경북|울산|인천|부산|서울|경기|대구|광주|대전|세종|강원|충북|충남|전북|전남|제주)/.test(q)&&!q.startsWith(r)) q=r+' '+q;
  return 'https://map.naver.com/p/search/'+encodeURIComponent(q);
};
// 설명 글: "■ 소제목"은 굵은 소제목, "· 항목"은 목록, 나머지는 문단으로 보여 줘요
const tipHTML = t => {
  const out = []; let ul = []; let inSec = false;
  const flush = () => { if (ul.length) { out.push('<ul>' + ul.join('') + '</ul>'); ul = []; } };
  const sents = l => l.split(/(?<=[요다]\.)\s+/).map(x => x.trim()).filter(Boolean);
  String(t).split('\n').forEach(l => {
    if (!l.trim()) return;
    if (l.startsWith('■ ')) { flush(); inSec = true; out.push('<h3 class="tp">' + esc(l.slice(2)) + '</h3>'); }
    else if (l.startsWith('· ')) ul.push('<li>' + esc(l.slice(2)) + '</li>');
    else if (inSec) sents(l).forEach(x => ul.push('<li>' + esc(x) + '</li>'));
    else { flush(); sents(l).forEach(x => out.push('<p class="lead">' + esc(x) + '</p>')); }
  });
  flush(); return out.join('');
};
// 한눈에 보기 카드: p.glance = [[이모지, 제목, 큰 글씨, 작은 글씨(선택), [꼬리표(선택)]], ...]
const glanceHTML = p => {
  const rows = (p.glance || []).map(r => ({ e: r[0], l: r[1], m: r[2], s: r[3] || '', t: r[4] || [] }));
  if (p.glance && (p.nurse || p.diaper)) {
    const t = [[p.nurse ? '수유실 있음' : '수유실 미확인', p.nurse], [p.diaper ? '기저귀 교환대 있음' : '기저귀 교환대 미확인', p.diaper]];
    const at = rows.findIndex(r => r.l === '알아두세요');
    rows.splice(at < 0 ? rows.length : at, 0, { e: '🍼', l: '아기 편의', m: '', s: '', t: t.map(x => [x[0], x[1] ? 'ok' : 'no']) });
  }
  if (!rows.length) return '';
  return '<div class="glance"><div class="gh">한눈에 보기</div>' + rows.map(r =>
    '<div class="gr"><span class="ge" aria-hidden="true">' + r.e + '</span><div><div class="gl">' + esc(r.l) + '</div>' +
    (r.m ? '<div class="gm">' + esc(r.m) + '</div>' : '') + (r.s ? '<div class="gs">' + esc(r.s) + '</div>' : '') +
    (r.t.length ? '<div class="gt">' + r.t.map(x => { const k = Array.isArray(x) ? x : [x, 'ok']; return '<span class="gc ' + k[1] + '">' + esc(k[0]) + '</span>'; }).join('') + '</div>' : '') +
    '</div></div>').join('') + '</div>';
};
// 사진: p.img(대표) + p.img.more(추가). 여러 장이면 나란히 보여 줘요
const photoList = p => p.img ? [p.img].concat(p.img.more || []) : [];
const photoBy = p => [...new Set(photoList(p).map(x => x.by))].join(' · ');
const photoHTML = p => {
  const L = photoList(p); if (!L.length) return '';
  const w = L.length === 1 ? '220px' : 'calc(50% - 4px)';
  return '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px;max-width:520px">' + L.map(x =>
    '<figure style="margin:0;width:' + w + ';max-width:260px"><img src="../' + esc(x.src) + '" alt="' + esc(p.name) + '" loading="lazy" style="width:100%;height:' + (L.length === 1 ? '130px' : '140px') + ';object-fit:cover;border-radius:14px;display:block"></figure>').join('') +
    '<div style="width:100%;font-size:.72rem;color:var(--muted)">사진: ' + esc(photoBy(p)) + '</div></div>';
};
const short = (s, n) => { s = String(s).replace(/■ [^\n]*\n/g, '').replace(/^· /gm, '').replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/[ ,.]+\S*$/, '') + '…'; };
const catOrder = Object.keys(CATS).sort((a, b) => CATS[a].order - CATS[b].order);

const GTAG = `<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NBQ33BQW"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());</script>`;
function write(rel, content) {
  if (rel.endsWith('.html') && !content.includes('googletagmanager')) content = content.replace(/<head>/i, m => m + GTAG);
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
/* 한눈에 보기 카드 */
.glance{background:var(--card);border:2px solid var(--line);border-radius:16px;padding:12px 16px 4px;margin:0 0 14px}
.glance .gh{font-size:.82rem;color:var(--muted);margin:0 0 4px}
.glance .gr{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)}
.glance .ge{font-size:1.15rem;line-height:1.5}
.glance .gl{font-size:.8rem;color:var(--muted)}.glance .gm{font-size:1.02rem;font-weight:600;line-height:1.45}.glance .gs{font-size:.84rem;color:var(--muted);line-height:1.5}
.glance .gt{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.glance .gc{font-size:.82rem;padding:2px 10px;border-radius:999px;background:#EEF1EF;color:#4a5a53}.glance .gc.ok{background:#D3F0E2;color:#1d5a3a}
.box{font-size:.95rem}.box p.lead{margin:0 0 6px;line-height:1.6}
.box h3.tp{font:600 .95rem var(--body);margin:18px 0 6px;padding:2px 0 2px 10px;border-left:4px solid var(--leaf);color:var(--ink)}.box h3.tp:first-child{margin-top:0}
.box ul{margin:0 0 4px;padding-left:1.1em}.box li{margin:0 0 6px;line-height:1.6}.box li::marker{color:var(--leaf)}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line);font-size:.95rem;vertical-align:top}
th{width:7.5em;color:var(--muted);font-weight:500}
.btn{border:2px solid var(--ink);background:#fff;color:var(--ink);font:500 .9rem var(--body);padding:8px 14px;border-radius:12px;text-decoration:none;display:inline-flex;align-items:center;min-height:40px}
.btn.main{background:var(--leaf);color:#fff}.actions{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}
ul.plain{list-style:none;padding:0;margin:0;display:grid;gap:10px}ul.plain li{background:var(--card);border:2px solid var(--line);border-radius:14px;padding:12px 14px}
ul.plain a.t{font:400 1.1rem var(--head);color:var(--ink);text-decoration:none}ul.plain p{margin:2px 0 0;color:var(--muted);font-size:.9rem}
.note{font-size:.85rem;color:var(--muted);margin-top:24px}footer{margin-top:36px;font-size:.85rem;color:var(--muted);border-top:1px solid var(--line);padding-top:16px}
footer a{color:var(--muted);margin-right:12px}p{margin:0 0 12px}`;
write('style.css', CSS);

function layout({ rel, path: p, title, desc, body, ld, canonical, noindex }) {
  const url = BASE + '/' + (canonical || p);
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">${noindex ? '<meta name="robots" content="noindex,follow">' : ''}<meta name="theme-color" content="#FFC93C">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE}"><meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${BASE}/img/og-share.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${BASE}/img/og-share.png">
<link rel="apple-touch-icon" href="${BASE}/img/apple-touch-icon.png"><link rel="icon" type="image/png" sizes="48x48" href="${BASE}/img/favicon-48.png"><link rel="manifest" href="${BASE}/manifest.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="아이랑 어디가지?"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🎒</text></svg>">
<link href="https://fonts.googleapis.com/css2?family=Jua&family=Noto+Sans+KR:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${rel}style.css">${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
</head><body><div class="wrap">
<div class="top"><a href="${rel}index.html">🎒 아이랑 <span>어디가지?</span></a></div>
${body}
<footer><a href="${rel}index.html">처음으로</a><a href="${rel}list.html">전체 장소</a><a href="${rel}guide/index.html">추천 가이드</a><a href="${rel}about.html">소개</a><a href="${rel}app.html">홈 화면에 추가</a><a href="${rel}privacy.html">개인정보처리방침</a><a href="${rel}contact.html">문의·정정 요청</a>
<p style="margin-top:12px">운영시간, 요금, 휴관일, 예약 여부는 자주 바뀌어요. 가기 전에 지도 앱이나 공식 누리집에서 꼭 확인하세요.</p></footer>
</div></body></html>`;
}

const urls = [{ loc: '', pri: '1.0' }];
const isForest = p => /유아숲체험원|숲속모험놀이장/.test(p.name);
const byGu = {};
PLACES.forEach(p => (byGu[p.gu] = byGu[p.gu] || []).push(p));

// ── 장소별 상세 페이지 ──
PLACES.forEach(p => {
  const c = CATS[p.cat];
  const related = (byGu[p.gu] || []).filter(x => x.id !== p.id).slice(0, 6);
  const rows = [
    ['지역', p.gu === '전역' ? `${regionName(p.region)} (어디서나)` : (p.gu.startsWith(regionName(p.region)) ? p.gu : `${regionName(p.region)} ${p.gu}`)],
    ['장소 유형', c.label],
    ['추천 연령', ageText(p)],
    ...(p.ageNote ? [['연령 안내', p.ageNote]] : []),
    ['실내·야외', envText(p)],
    ['이용 비용', costText(p)],
  ];
  if (p.nurse) rows.push(['수유실', '있음']);
  if (p.diaper) rows.push(['기저귀 교환대', '있음']);
  if (p.season) rows.push(['운영 시기', p.season + ' 한정']);
  const guLink = GU[p.gu] ? `<a href="../gu/${GU[p.gu]}.html">${esc(guLabel(p))}</a>` : esc(guLabel(p));
  const body = `<div class="crumb"><a href="../index.html">홈</a> › ${guLink} › ${esc(p.name)}</div>
<h1>${p.em} ${esc(p.name)}</h1>
${photoHTML(p)}
<div class="tags"><span class="tag ${c.cls}">${c.label}</span><span class="tag gu">${esc(guLabel(p))}</span>${p.cost === 0 ? '<span class="tag free">무료</span>' : ''}${p.env && ENV_LABEL[p.env] ? `<span class="tag">${ENV_LABEL[p.env]}</span>` : ''}</div>
<p class="src">정보 출처: ${p.rv ? `공식 안내 정보 · ${RV_LABEL[p.rv]}` : '공식 안내 정보'}${p.img ? ` · 사진: ${esc(photoBy(p))}` : ''}${p.chk ? ` · 확인: ${p.chk.slice(0,4)}년 ${+p.chk.slice(5,7)}월` : ''}${p.reviewBy ? ` · 후기 출처: ${esc(p.reviewBy.n)}(네이버 블로그${p.reviewBy.d ? ', ' + esc(p.reviewBy.d) : ''}) · ${p.reviewBy.linkOnly ? '작성자 허락을 받고 링크로만 연결했어요' : '작성자 허락을 받고 요약했어요'}` : ''}</p>
${glanceHTML(p)}<div class="box">${tipHTML(p.tip)}</div>
<div class="actions">${p.nomap ? '' : `<a class="btn main" href="${mapUrl(p)}" target="_blank" rel="noopener">지도에서 찾기</a>`}${p.link ? `<a class="btn" href="${esc(p.link.u)}" target="_blank" rel="noopener">${esc(p.link.t)}</a>` : ''}${p.review ? `<a class="btn" href="${esc(p.review)}" target="_blank" rel="noopener">직접 쓴 후기 보기</a>` : ''}${p.reviewBy ? `<a class="btn" href="${esc(p.reviewBy.u)}" target="_blank" rel="noopener">${esc(p.reviewBy.n)} 후기 보기</a>` : ''}</div>
<p><button class="btn" id="share" type="button" data-t="${esc(p.name)}">🔗 이 장소 공유하기</button></p>
<script>document.getElementById('share').onclick=async function(){var b=this,u=location.href.split('#')[0]+(location.search?'&':'?')+'utm_source=share&utm_medium=button',d={title:b.dataset.t+' - 아이랑 어디가지?',url:u};try{if(navigator.share){await navigator.share(d);return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(u);b.textContent='✅ 링크를 복사했어요'}catch(e){b.textContent='주소창의 링크를 복사해 주세요'}setTimeout(function(){b.textContent='🔗 이 장소 공유하기'},2500)};</script>
<h2>한눈에 보기</h2><div class="box"><table>${rows.map(r => `<tr><th>${r[0]}</th><td>${esc(r[1])}</td></tr>`).join('')}</table></div>
${ARTICLES.filter(a => a.places.includes(p.id)).map(a => `<h2>관련 글</h2><ul class="plain"><li><a class="t" href="../guide/${a.slug}.html">${esc(a.title)}</a><p>${esc(a.desc)}</p></li></ul>`).join('')}
${related.length ? `<h2>${esc(guLabel(p))}의 다른 장소</h2><ul class="plain">${related.map(x => `<li><a class="t" href="${x.id}.html">${x.em} ${esc(x.name)}</a><p>${esc(short(x.tip, 70))}</p></li>`).join('')}</ul>` : ''}
<p class="note">이 정보는 시설 공식 안내와 지도 앱, 지자체 자료 등을 바탕으로 정리했어요. 바뀐 내용은 <a href="../contact.html">문의·정정 요청</a>으로 알려 주세요.</p>`;
  write(`place/${p.id}.html`, layout({
    rel: '../', path: `place/${p.id}.html`,
    canonical: isForest(p) ? 'guide/forest-kids.html' : undefined, noindex: isForest(p),
    title: `${p.name} | ${guLabel(p)} 아이랑 가기 정보 - ${SITE}`,
    desc: short(`${p.name}(${guLabel(p)}) ${p.tip.replace(/^· /gm, '').replace(/\n/g, ' ')}`, 120),
    body,
    ld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE, item: BASE + '/' },
      { '@type': 'ListItem', position: 2, name: guLabel(p), item: GU[p.gu] ? `${BASE}/gu/${GU[p.gu]}.html` : BASE + '/' },
      { '@type': 'ListItem', position: 3, name: p.name } ] },
  }));
  if (!isForest(p)) urls.push({ loc: `place/${p.id}.html`, pri: '0.6' });
});

const listItems = arr => `<ul class="plain">${arr.map(x => `<li><a class="t" href="@R@place/${x.id}.html">${x.em} ${esc(x.name)}</a><p>${esc(short(x.tip, 80))}</p></li>`).join('')}</ul>`;

// ── 구·군별 목록 ──
Object.keys(byGu).forEach(gu => {
  if (!GU[gu]) return;
  const arr = byGu[gu];
  const label = gu === '전역' ? '부산 어디서나 쓰는 혜택·서비스' : (lb => gu.startsWith(lb) ? gu : `${lb} ${gu}`)((REGIONS.find(r => r.id === byGu[gu][0].region) || {}).label || '부산');
  const body = `<div class="crumb"><a href="../index.html">홈</a> › ${esc(label)}</div>
<h1>${esc(label)} 아이랑 갈 곳 ${arr.length}곳</h1>
<p>${gu === '전역' ? '육아종합지원센터 대여, 무료 물놀이장 안내, 아이돌봄서비스처럼 지역 어디서나 이용할 수 있는 혜택이에요.' : `${esc(gu)}에서 아이와 함께 갈 수 있는 키즈카페, 공공시설, 체험·전시·동물, 자연·공원을 모았어요.`}</p>
${catOrder.map(cat => { const a = arr.filter(x => x.cat === cat); return a.length ? `<h2>${CATS[cat].label}</h2>${listItems(a).replace(/@R@/g, '../')}` : ''; }).join('')}`;
  write(`gu/${GU[gu]}.html`, layout({ rel: '../', path: `gu/${GU[gu]}.html`,
    title: `${label} 아이랑 갈만한 곳 ${arr.length}곳 - ${SITE}`,
    desc: short(`${label}에서 아이와 갈 곳 ${arr.length}곳. ` + arr.slice(0, 5).map(x => x.name).join(', ') + ' 등의 위치, 연령, 비용 정보를 모았어요.', 120), body }));
  urls.push({ loc: `gu/${GU[gu]}.html`, pri: '0.8' });
});

// ── 전체 목록 ──
const guLinks = Object.keys(GU).filter(g => byGu[g]).map(g => `<a href="gu/${GU[g]}.html">${g === '전역' ? '어디서나' : g}</a>`).join(' · ');
write('list.html', layout({ rel: '', path: 'list.html',
  title: `아이랑 갈만한 곳 전체 ${PLACES.length}곳 - ${SITE}`,
  desc: `부산·경남·울산·경주·인천·대구에서 아이와 갈 수 있는 키즈카페, 공공시설, 체험·전시·동물, 자연·공원 ${PLACES.length}곳을 한눈에 보는 목록이에요.`,
  body: `<h1>아이랑 갈만한 곳 전체 ${PLACES.length}곳</h1><p>구·군별로 보기: ${guLinks}</p>
${catOrder.map(cat => { const a = PLACES.filter(x => x.cat === cat); return a.length ? `<h2>${CATS[cat].label} (${a.length})</h2>${listItems(a).replace(/@R@/g, '')}` : ''; }).join('')}` }));
urls.push({ loc: 'list.html', pri: '0.9' });


// ── 추천 가이드 (상황별 모음 글) ──
const isIn = p => p.env === 'in' || p.env === 'both';
const sortG = a => a.slice().sort((x, y) => (x.cost === 0 ? 0 : 1) - (y.cost === 0 ? 0 : 1) || CATS[x.cat].order - CATS[y.cat].order);
const GUIDES = [
  { slug: 'rainy-day', title: '비 오는 날 아이랑 갈 곳', h1: '비 오는 날 부산에서 아이랑 갈 곳',
    desc: '비 오는 날에도 아이와 놀 수 있는 부산의 실내 키즈카페, 공공시설, 체험 공간을 모았어요.',
    intro: ['비가 오면 공원이나 해변은 어려워요. 이런 날에는 실내에서 몸을 움직이며 놀 수 있는 곳이 필요해요. 부산에는 무료로 이용하는 공공형 키즈카페와 들락날락 어린이 공간, 도서관이 있고, 시간 단위로 놀 수 있는 유료 키즈카페도 많아요.',
      '무료 시설은 예약이 필요하거나 회차별 인원이 정해진 곳이 많아서, 비 오는 날에는 자리가 빨리 찰 수 있어요. 가기 전에 예약 여부를 꼭 확인하세요.'],
    tips: ['무료 공공시설은 월요일 휴관이 많아요. 월요일에는 키즈카페나 체험 공간을 먼저 살펴보세요.', '실내라도 아이 옷이 젖을 수 있으니 여벌 옷과 양말을 챙기세요.', '미끄럼 방지 양말이 필요한 곳이 많아요. 현장에서 사거나 미리 챙기세요.'],
    filter: p => p.cat !== 'benefit' && p.env === 'in' },
  { slug: 'summer-water', title: '여름 물놀이', h1: '여름에 부산에서 아이랑 물놀이하기 좋은 곳',
    desc: '부산의 무료 어린이 물놀이장, 바닥분수, 해수욕장 등 여름 물놀이 장소를 모았어요.',
    intro: ['부산은 바다와 가까워서 여름 물놀이 선택지가 많아요. 해수욕장은 정해진 기간에만 문을 열고, 무료 어린이 물놀이장과 바닥분수도 여름에만 운영해요.',
      '운영 기간과 시간은 해마다 달라지니, 가기 전에 올해 일정을 꼭 확인하세요. 안전요원이 있는 시간대에만 물에 들어가는 게 좋아요.'],
    tips: ['수영복과 여벌 옷, 수건을 챙기세요.', '한낮에는 그늘이 적으니 모자와 물을 준비하세요.', '물놀이장은 운영 기간이 짧고 휴게시간이 있는 곳이 많아요.'],
    filter: p => p.season === '여름' || /물놀이|분수|해수욕장/.test(p.name) },
  { slug: 'winter-indoor', title: '겨울 실내 놀이', h1: '추운 겨울에 부산에서 아이랑 실내에서 놀 곳',
    desc: '춥고 바람 부는 겨울에 아이와 따뜻하게 놀 수 있는 부산의 실내 놀이 장소를 모았어요.',
    intro: ['겨울에는 바깥에서 오래 놀기 어려워서 실내 놀이 장소를 찾는 분이 많아요. 도서관의 어린이 공간, 공공형 키즈카페, 박물관과 과학관, 아쿠아리움처럼 날씨와 상관없이 즐길 수 있는 곳을 모았어요.',
      '방학 기간에는 사람이 많아지니 되도록 평일 오전이나 개장 직후에 가면 좋아요.'],
    tips: ['실내가 따뜻해서 겉옷을 벗기 쉽게 입히세요.', '독감 유행 철에는 사람이 많은 곳을 피해 한산한 시간대를 고르세요.', '12~2월에만 하는 체험도 있어요. 장소 설명을 확인하세요.'],
    filter: p => p.cat !== 'benefit' && isIn(p) },
  { slug: 'free-places', title: '무료로 갈 수 있는 곳', h1: '부산에서 아이랑 무료로 갈 수 있는 곳',
    desc: '입장료 없이 아이와 갈 수 있는 부산의 공공시설, 공원, 도서관, 공공형 키즈카페를 모았어요.',
    intro: ['아이와 자주 나가려면 비용도 중요해요. 부산에는 입장료 없이 이용할 수 있는 공공형 키즈카페, 들락날락 어린이 공간, 도서관, 박물관, 공원이 많아요.',
      '무료 시설도 예약이 필요하거나 이용 대상이 정해진 곳이 있어요. 부산에 사는 영유아만 이용할 수 있는 곳도 있으니 설명을 확인하세요.'],
    tips: ['예약이 필요한 공공시설은 매월 정해진 날 예약이 열리는 경우가 많아요.', '주차는 유료인 곳이 있어요. 대중교통을 이용하면 부담이 적어요.', '무료라도 운영 요일과 휴관일이 제각각이에요.'],
    filter: p => p.cost === 0 && p.cat !== 'benefit' },
  { slug: 'baby', title: '0~2세 아기랑 갈 곳', h1: '부산에서 0~2세 아기랑 갈 곳',
    desc: '수유실과 기저귀 교환대가 있는 곳을 포함해, 0~2세 아기와 함께 갈 수 있는 부산의 장소를 모았어요.',
    intro: ['아기와 나갈 때는 수유실과 기저귀 교환대가 있는지가 가장 중요해요. 이 모음에서는 0~2세 아이가 이용할 수 있는 곳을 모았고, 수유실이나 기저귀 교환대가 있는 곳은 표시했어요.',
      '영아는 이용 조건이 따로 있는 곳이 많아요. 보호자 동반 여부와 입장 가능 월령은 방문 전에 꼭 확인하세요.'],
    tips: ['수유실과 기저귀 교환대 정보는 부산시 자료(2025년 9월 기준)를 따라요. 바뀌었을 수 있어요.', '낮잠 시간을 피해서 가면 아이가 덜 힘들어해요.', '유모차가 들어갈 수 있는지도 미리 확인하세요.'],
    filter: p => p.cat !== 'benefit' && p.age && p.age.includes('baby'), care: true },
  { slug: 'preschool', title: '3~5세 유아와 갈 곳', h1: '부산에서 3~5세 유아와 갈 곳',
    desc: '3~5세 유아가 몸을 쓰며 놀 수 있는 부산의 키즈카페, 체험 공간, 공원을 모았어요.',
    intro: ['3~5세는 몸을 크게 쓰고 역할놀이나 체험을 좋아하는 시기예요. 유아가 이용할 수 있는 공공형 키즈카페, 체험·전시·동물 공간, 숲체험원, 공원을 모았어요.',
      '체험 시설은 연령과 키 제한이 있는 곳이 있어요. 아이의 나이와 키를 확인한 뒤 가세요.'],
    tips: ['체험은 회차 예약이 필요한 곳이 많아요.', '활동량이 많아서 물과 간식, 여벌 옷을 챙기면 좋아요.', '동물 체험은 위생을 위해 손 씻을 곳이 있는지 확인하세요.'],
    filter: p => p.cat !== 'benefit' && p.age && p.age.includes('toddler') },
  { slug: 'elementary', title: '초등학생과 갈 곳', h1: '부산에서 초등학생과 갈 곳',
    desc: '초등 저학년과 고학년이 즐길 수 있는 부산의 체험 공간, 과학관, 트램폴린, 공원을 모았어요.',
    intro: ['초등학생은 체험과 학습, 몸 쓰는 놀이를 함께 즐길 수 있는 곳이 좋아요. 과학관과 박물관, 직업 체험, 트램폴린, 자연 체험처럼 아이가 직접 해보는 곳을 모았어요.',
      '키 제한이 있는 놀이기구나 체험이 있어서, 방문 전에 확인하는 게 좋아요.'],
    tips: ['방학과 주말에는 예약이 빨리 차요.', '체험 시간이 길면 점심과 간식을 어떻게 할지 미리 정하세요.', '자전거나 킥보드를 탈 수 있는 공원도 있어요.'],
    filter: p => p.cat !== 'benefit' && p.age && (p.age.includes('kid') || p.age.includes('big')) },
  { slug: 'forest-kids', title: '유아숲체험원 이용 방법', h1: '부산 유아숲체험원 이용 방법과 가는 곳',
    desc: '부산 유아숲체험원이 어떤 곳인지, 신청 방법과 가기 좋은 시간, 준비물, 구·군별 위치를 정리했어요.',
    intro: ['유아숲체험원은 「산림교육의 활성화에 관한 법률」에 따라 지정·운영하는 산림교육시설이에요. 아이들이 숲의 여러 기능을 체험하면서 정서를 기르고 고르게 자라도록 돕는 곳이고, 법에 따라 배치된 유아숲지도사가 숲 교육을 진행해요. 인공 놀이기구보다 나무, 흙, 돌 같은 자연물로 놀아요.',
      '프로그램은 무료이고, 한 회는 약 1시간 30분이에요. 보통 하루 오전과 오후 두 차례 운영하는 곳이 많아요. 부산의 유아숲체험원은 대체로 3월부터 11월까지 프로그램을 운영하고 겨울에는 쉬는 곳이 많아요. 겨울에도 공간은 열려 있는 곳이 있으니 전화로 확인하세요.',
      '주로 어린이집·유치원 같은 유아 단체와 유아를 동반한 가족이 이용해요. 신청은 대부분 전화로 하고, 홈페이지로 신청할 수 있는 곳도 일부 있어요. 평일 낮에는 단체 수업이 많아서 평일 늦은 오후나 주말에 가는 가족이 많아요. 운영 방식은 시설마다 달라서 가기 전에 전화로 확인하는 게 좋아요.'],
    tips: ['긴 소매 옷과 긴 바지, 여벌 옷, 운동화를 챙기세요.', '물과 해충 퇴치약을 준비하세요.', '반려동물 동반은 대개 제한돼요.', '먹은 음식물은 남기지 말고 가져오세요.'],
    filter: p => /유아숲체험원|숲속모험놀이장/.test(p.name) },
  { slug: 'outdoor', title: '주말 야외 나들이', h1: '주말에 부산에서 아이랑 나들이하기 좋은 야외 장소',
    desc: '공원, 숲, 해변, 생태공원처럼 아이와 주말 나들이하기 좋은 부산의 야외 장소를 모았어요.',
    intro: ['날씨가 좋은 주말에는 바깥에서 뛰어놀게 해주세요. 부산에는 바다와 숲, 강을 끼고 있는 공원이 많아서 산책, 자전거, 피크닉을 즐기기 좋아요.',
      '야외 장소는 주차장이 일찍 차는 곳이 있어서 오전에 가는 게 좋아요.'],
    tips: ['돗자리, 모자, 물을 챙기세요.', '해안과 산길은 유모차가 다니기 어려운 구간이 있어요.', '여름과 겨울에는 낮 시간대 기온을 확인하고 가세요.'],
    filter: p => p.cat === 'nature' && (p.env === 'out' || p.env === 'both') && !p.season },
];

function forestTable(arr) {
  const rows = arr.slice().sort((a, b) => a.gu.localeCompare(b.gu, 'ko')).map(x => {
    const tel = (x.tip.match(/전화 ([\d-]+)/) || [])[1];
    const addr = (x.q && /\d/.test(x.q)) ? (x.q.startsWith(x.gu) ? x.q : x.gu + ' ' + x.q) : x.gu;
    return `<tr><td><b>${esc(x.name.replace(' 유아숲체험원', ''))}</b><br><span style="color:var(--muted);font-size:.85rem">${esc(x.gu)}</span></td><td>${esc(addr)}</td><td>${tel ? `<a href="tel:${tel}">${tel}</a>` : '-'}</td><td><a href="${mapUrl(x)}" target="_blank" rel="noopener">지도</a></td></tr>`;
  }).join('');
  return `<h2>부산 유아숲체험원 ${arr.length}곳 위치와 연락처</h2>
<p>운영일과 예약 방법은 곳마다 달라서, 가기 전에 전화로 문의하는 게 가장 정확해요. 아래 번호는 부산시 공식 안내 기준이에요.</p>
<div class="box" style="overflow-x:auto"><table style="min-width:520px"><tr><th style="width:auto">이름</th><th style="width:auto">위치</th><th style="width:auto">전화</th><th style="width:auto">지도</th></tr>${rows}</table></div>`;
}
const guideUrls = [];
GUIDES.forEach(g => {
  const arr = sortG(PLACES.filter(g.filter)).slice(0, 30);
  if (!arr.length) return;
  const li = x => `<li><a class="t" href="../place/${x.id}.html">${x.em} ${esc(x.name)}</a><p>${esc(guLabel(x))} · ${costText(x)} · ${esc(ageText(x))}${g.care && (x.nurse || x.diaper) ? ' · ' + [x.nurse ? '수유실' : '', x.diaper ? '기저귀 교환대' : ''].filter(Boolean).join('·') : ''}<br>${esc(short(x.tip, 90))}</p></li>`;
  const body = `<div class="crumb"><a href="../index.html">홈</a> › <a href="index.html">추천 가이드</a> › ${esc(g.title)}</div>
<h1>${esc(g.h1)}</h1>${g.intro.map(t => `<p>${esc(t)}</p>`).join('')}
<h2>미리 알아두면 좋은 점</h2><ul>${g.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
${g.slug === 'forest-kids' ? forestTable(arr) : `<h2>추천 장소 ${arr.length}곳</h2><ul class="plain">${arr.map(li).join('')}</ul>`}
<p class="note">장소 정보는 ${today} 기준으로 정리했어요. 운영시간과 요금은 바뀔 수 있으니 방문 전에 확인하세요. 더 많은 장소는 <a href="../list.html">전체 목록</a>에서 볼 수 있어요.</p>`;
  write(`guide/${g.slug}.html`, layout({ rel: '../', path: `guide/${g.slug}.html`, title: `${g.h1} ${arr.length}곳 - ${SITE}`, desc: g.desc, body }));
  urls.push({ loc: `guide/${g.slug}.html`, pri: '0.8' });
  guideUrls.push({ slug: g.slug, title: g.h1, desc: g.desc, n: arr.length });
});
ARTICLES.forEach(a => {
  const body = `<div class="crumb"><a href="../index.html">홈</a> › <a href="index.html">추천 가이드</a> › ${esc(a.title)}</div>
<h1>${esc(a.h1)}</h1><p class="note" style="margin-top:0">${esc(a.byline || '직접 다녀온 경험을 바탕으로 정리했어요')} · ${a.date.replace(/-/g, '.')}</p>
${a.sections.map(s => `<h2>${esc(s.h)}</h2>${s.html}`).join('')}
${a.reviews && a.reviews.length ? `<h2>블로그 후기</h2><ul>${a.reviews.map(r => `<li><a href="${esc(r[1])}" target="_blank" rel="noopener">${esc(r[0])}</a></li>`).join('')}</ul>` : ''}
<p class="note">${esc(a.note)} 더 많은 장소는 <a href="../list.html">전체 목록</a>에서 볼 수 있어요.</p>`;
  write(`guide/${a.slug}.html`, layout({ rel: '../', path: `guide/${a.slug}.html`, title: `${a.h1} - ${SITE}`, desc: a.desc, body,
    ld: { '@context': 'https://schema.org', '@type': 'Article', headline: a.h1, description: a.desc, datePublished: a.date, dateModified: a.date, inLanguage: 'ko', mainEntityOfPage: `${BASE}/guide/${a.slug}.html` } }));
  urls.push({ loc: `guide/${a.slug}.html`, pri: '0.8' });
  guideUrls.unshift({ slug: a.slug, title: a.h1, desc: a.desc, n: null });
});
write('guide/index.html', layout({ rel: '../', path: 'guide/index.html', title: `부산 아이랑 추천 가이드 - ${SITE}`,
  desc: '비 오는 날, 여름 물놀이, 겨울 실내, 무료 장소, 연령별로 부산에서 아이랑 갈 곳을 골라 모은 가이드예요.',
  body: `<h1>부산 아이랑 추천 가이드</h1><p>상황과 아이 나이에 맞춰 갈 곳을 골라 모았어요.</p>
<ul class="plain">${guideUrls.map(x => `<li><a class="t" href="${x.slug}.html">${esc(x.title)}</a><p>${esc(x.desc)}${x.n ? ` (${x.n}곳)` : ''}</p></li>`).join('')}</ul>` }));
urls.push({ loc: 'guide/index.html', pri: '0.9' });

// ── 소개 / 개인정보처리방침 / 문의 ──
write('about.html', layout({ rel: '', path: 'about.html', title: `소개 - ${SITE}`,
  desc: '아이랑 어디가지?는 아이 나이와 조건만 고르면 갈 곳을 골라주는 육아 정보 서비스예요. 부산에서 시작해 전국으로 넓혀가요.',
  body: `<h1>소개</h1>
<p><b>${SITE}</b>는 아이 나이, 장소 유형, 실내·야외, 무료 여부 같은 조건을 고르면 아이와 갈 곳을 골라주는 서비스예요. 부산에서 시작해 전국으로 넓혀갈 계획이에요.</p>
<h2>이런 점을 중요하게 생각해요</h2>
<p>공공형 키즈카페, 들락날락 어린이 공간, 도서관처럼 무료이거나 부담이 적은 공공시설과 육아 혜택을 먼저 보여드려요.</p>
<h2>정보는 어디서 가져오나요?</h2>
<p>부산시 ‘들락날락’ 자료, 각 시설의 공식 안내, 지도 앱에 올라온 정보, 이용자 제보를 바탕으로 정리해요. 부산의 수유실·기저귀 교환대 표시는 부산시 ‘들락날락 영유아 시설현황’(2025년 9월 기준)을 따르고, 그 밖의 지역은 각 시설의 공식 안내나 직접 확인한 내용만 표시해요.</p>
<h2>정보 출처는 이렇게 표시해요</h2>
<p>장소 정보는 <b>공식 안내 정보</b>(공식 홈페이지·기관 자료)를 기본으로 해요. 직접 다녀온 곳은 <b>직접 다녀온 후기</b>, 지인이나 다른 이용자가 전해 준 경험은 <b>이용자 방문 후기</b>로 구분해서 적어요. 직접 가 보지 않은 곳은 후기처럼 쓰지 않아요. 사진은 후기와 별개로, 장소 페이지에 출처(직접 촬영·지인 제공 등)를 표시해요.</p>
<h2>꼭 알아두세요</h2>
<p>운영시간, 요금, 휴관일, 예약 여부는 자주 바뀌어요. 가기 전에 시설의 공식 안내나 지도 앱에서 한 번 더 확인해 주세요. 틀린 내용은 <a href="contact.html">문의·정정 요청</a>으로 알려 주시면 확인해서 고칠게요.</p>` }));
write('app.html', layout({ rel: '', path: 'app.html', title: `홈 화면에 추가하는 방법 - ${SITE}`,
  desc: '아이랑 어디가지?를 폰 홈 화면에 앱처럼 추가하는 방법이에요. 아이폰(사파리)과 안드로이드(크롬) 순서대로 안내해요.',
  body: `<h1>홈 화면에 추가하는 방법</h1>
<p>앱을 따로 설치하지 않아도, 폰 홈 화면에 바로가기를 만들어 앱처럼 열 수 있어요. 주소창 없이 열려서 아이와 나가기 전에 빠르게 찾아보기 좋아요.</p>
<h2>아이폰 (사파리)</h2>
<p>1. 사파리에서 ${SITE} 사이트를 열어요. 크롬이나 네이버 앱에서는 이 메뉴가 보이지 않아요.<br>2. 화면 아래쪽 공유 버튼(네모에 화살표)을 눌러요.<br>3. 메뉴에서 “홈 화면에 추가”를 눌러요.<br>4. 오른쪽 위 “추가”를 눌러요.</p>
<h2>안드로이드 (크롬)</h2>
<p>1. 크롬에서 ${SITE} 사이트를 열어요.<br>2. 오른쪽 위 점 세 개(⋮) 메뉴를 눌러요.<br>3. “앱 설치” 또는 “홈 화면에 추가”를 눌러요.<br>4. “설치” 또는 “추가”를 눌러요.</p>
<p class="note">기종이나 브라우저 버전에 따라 메뉴 이름이 조금 다를 수 있어요. 추가하면 노란 책가방 아이콘이 홈 화면에 생겨요.</p>
<div class="actions"><a class="btn main" href="${BASE}/">처음으로 가기</a></div>` }));
write('contact.html', layout({ rel: '', path: 'contact.html', title: `문의·정정 요청 - ${SITE}`,
  desc: '잘못된 정보 정정, 새 장소 제보, 서비스 문의를 받는 곳이에요.',
  body: `<h1>문의·정정 요청</h1>
<p>잘못된 정보, 문을 닫은 장소, 새로 알려주고 싶은 장소, 서비스 문의는 아래에서 남겨 주세요.</p>
${CONTACT_EMAIL ? `<div class="actions"><a class="btn main" href="mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('[아이랑 어디가지?] 문의·정정 요청')}">메일로 문의하기</a></div>
<p class="note">메일 주소: ${CONTACT_EMAIL}<br>장소 이름과 바뀐 내용을 함께 적어 주세요. 보내 주신 메일 주소는 답장 외에는 쓰지 않아요.</p>
<p class="note">GitHub 계정이 있으시면 <a href="${ISSUES}" target="_blank" rel="noopener">GitHub 이슈</a>로도 남기실 수 있어요.</p>` : `<div class="actions"><a class="btn main" href="${ISSUES}" target="_blank" rel="noopener">GitHub 문의 남기기</a></div>
<p class="note">GitHub 계정이 필요해요. 메일 문의 창구를 준비하고 있어요.</p>`}
<p class="note">정정 요청에는 장소 이름과 바뀐 내용(운영시간, 휴관일 등)을 적어 주시면 빨리 확인할 수 있어요.</p>` }));
write('privacy.html', layout({ rel: '', path: 'privacy.html', title: `개인정보처리방침 - ${SITE}`,
  desc: '아이랑 어디가지?의 개인정보 처리와 쿠키·광고 이용 방침이에요.',
  body: `<h1>개인정보처리방침</h1><p>시행일: ${today}</p>
<h2>1. 수집하는 개인정보</h2><p>${SITE}는 회원가입이 없고 이름, 연락처, 주소 같은 개인정보를 직접 수집하지 않아요.</p>
<h2>2. 기기에 저장되는 정보</h2><p>‘찜한 곳’ 목록은 이용자의 브라우저(로컬 저장소)에만 저장되고 서버로 보내지지 않아요. 브라우저 설정에서 언제든 지울 수 있어요.</p>
<h2>3. 접속 기록과 방문 통계</h2><p>방문 통계를 위해 구글 애널리틱스(Google Tag)를 사용해요. 쿠키 등으로 방문 페이지, 이용 기기 같은 익명화된 통계 정보를 수집하고, 개인을 식별하는 정보는 수집하지 않아요. 브라우저에서 쿠키를 차단하거나 <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener">구글 애널리틱스 차단 부가기능</a>을 설치해 수집을 막을 수 있어요. </p><p>이 사이트는 GitHub Pages로 제공돼요. 접속 기록(IP 주소, 브라우저 정보 등)은 호스팅 제공자의 정책에 따라 처리될 수 있어요.</p>
<h2>4. 광고와 쿠키</h2><p>이 사이트는 구글 애드센스 같은 제3자 광고를 게재할 수 있어요. 광고가 게재되면 구글을 포함한 제3자 광고 사업자가 이용자의 이전 방문 기록을 바탕으로 광고를 보여주기 위해 쿠키를 사용할 수 있어요. 이용자는 <a href="https://adssettings.google.com" target="_blank" rel="noopener">구글 광고 설정</a>에서 맞춤 광고를 끌 수 있어요.</p>
<h2>5. 외부 링크</h2><p>지도(네이버 지도)나 시설 누리집으로 연결되는 링크가 있어요. 외부 사이트의 개인정보 처리는 해당 사이트의 방침을 따라요.</p>
<h2>6. 문의</h2><p>개인정보 관련 문의는 <a href="contact.html">문의 페이지</a>${CONTACT_EMAIL ? ' 또는 메일(' + CONTACT_EMAIL + ')' : ''}로 보내 주세요.</p>` }));
['about.html', 'app.html', 'privacy.html', 'contact.html'].forEach(f => urls.push({ loc: f, pri: '0.4' }));

write('404.html', layout({ rel: '/', path: '404.html', title: `페이지를 찾을 수 없어요 - ${SITE}`, desc: '찾으시는 페이지가 없어요.',
  body: `<h1>페이지를 찾을 수 없어요</h1><p>주소가 바뀌었거나 없어진 페이지예요.</p><div class="actions"><a class="btn main" href="${BASE}/">처음으로 가기</a></div>` })
  .replace(/href="\/(style\.css|index\.html|list\.html|about\.html|app\.html|privacy\.html|contact\.html)"/g, `href="${BASE}/$1"`));

// ── sitemap / robots / 메인 ──
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${BASE}/${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.pri}</priority></url>`).join('\n') + '\n</urlset>\n');
if (process.env.CNAME) write('CNAME', process.env.CNAME + '\n');
write('manifest.webmanifest', JSON.stringify({name:'아이랑 어디가지?',short_name:'아이랑어디가지',description:'아이랑 갈 곳 찾기 — 무료·공공 시설 위주',lang:'ko',start_url:'/',scope:'/',display:'standalone',background_color:'#F4FAF7',theme_color:'#FFC93C',icons:[{src:'/img/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/img/icon-512.png',sizes:'512x512',type:'image/png'},{src:'/img/icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]}, null, 2) + '\n');
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
write('index.html', html.replace(/__BASE__/g, BASE));
console.log(`OK: 장소 ${PLACES.length}곳, 페이지 ${urls.length}개, BASE=${BASE}`);
