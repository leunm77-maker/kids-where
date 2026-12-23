// 사용법: node tools/audit.js /mnt/user-data/outputs/index.html
const fs=require('fs');
const s=fs.readFileSync(process.argv[2]||'/mnt/user-data/outputs/index.html','utf8');
const a=s.indexOf('const REGIONS='),b=s.indexOf('// ── 상태');
const {PLACES,RV_LABEL}=new Function(s.slice(a,b)+';return {PLACES,RV_LABEL};')();
const CAT=['cafe','public','nature','benefit','exp'],ENV=['in','out','both','none'],AGE=['baby','toddler','kid','big'];
const PHOTO_BY=['직접 촬영','지인 제공','이용자 제공','업체 제공','공식 홈페이지'];
const out=[],ids=new Set();
for(const p of PLACES){
  if(ids.has(p.id))out.push('id 중복 '+p.id);ids.add(p.id);
  if(!CAT.includes(p.cat))out.push('cat '+p.id);
  if(!ENV.includes(p.env))out.push('env '+p.id);
  if(!Array.isArray(p.age)||!p.age.length||p.age.some(x=>!AGE.includes(x)))out.push('age '+p.id);
  if(![0,1,2].includes(p.cost))out.push('cost '+p.id);
  if(!p.gu)out.push('gu '+p.id);
  if(!p.tip||p.tip.length<20)out.push('tip 짧음 '+p.id);
  if(p.chk&&!/^20\d\d-(0[1-9]|1[0-2])$/.test(p.chk))out.push('chk 형식 '+p.id);
  if(p.rv&&!RV_LABEL[p.rv])out.push('rv 값 오류 '+p.id);
  if(p.img&&!PHOTO_BY.includes(p.img.by))out.push('사진 출처 표기 오류 '+p.id+': '+p.img.by);
  if(p.img&&p.img.more)p.img.more.forEach(x=>{if(!PHOTO_BY.includes(x.by))out.push('사진 출처 표기 오류(추가) '+p.id+': '+x.by);});
  // 공식 안내 정보만인 장소에는 후기처럼 보이는 문구를 쓰지 않아요
  if(!p.rv&&/후기|다녀왔|다녀온|직접 가 ?봤|직접 방문/.test(p.tip))out.push('후기 문구(공식 정보 장소) '+p.id+' '+p.name);
  // 후기 표기가 있으면 소제목이 있어야 해요
  if(p.rv&&!p.tip.includes('■ '+RV_LABEL[p.rv]))out.push('후기 소제목 없음 '+p.id);
  // 지인·이용자의 신상은 쓰지 않아요
  if(/지인|이웃|언니|동생/.test(p.tip))out.push('신상 관련 표현 '+p.id);
  if(p.glance){const gt=JSON.stringify(p.glance);
    if(!Array.isArray(p.glance)||p.glance.some(r=>!Array.isArray(r)||r.length<3||r.slice(0,4).some(x=>typeof x!=='string')))out.push('glance 형식 '+p.id);
    if(!p.rv&&/후기|다녀왔|다녀온|직접 가 ?봤|직접 방문/.test(gt))out.push('후기 문구(glance) '+p.id);
    if(/지인|이웃|언니|동생/.test(gt))out.push('신상 관련 표현(glance) '+p.id);}
}
console.log('places',PLACES.length,'rv',PLACES.filter(p=>p.rv).length,'photos',PLACES.filter(p=>p.img).length,'문제',out.length);
out.forEach(x=>console.log(' ',x));
