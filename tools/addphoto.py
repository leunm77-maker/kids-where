#!/usr/bin/env python3
"""사용법: python3 tools/addphoto.py <장소id> <원본사진> "<출처 문구>"
사진을 가로 900px 이하 webp로 줄여 img/<id>.webp 로 저장하고, 마스터 index.html의 PHOTOS에 등록해요."""
import sys,json,os,re
from PIL import Image, ImageOps
pid,src,by=sys.argv[1:4]
M='/mnt/user-data/outputs/index.html'
im=ImageOps.exif_transpose(Image.open(src)).convert('RGB')
im.thumbnail((900,900))
os.makedirs('img',exist_ok=True)
out=f'img/{pid}.webp'; im.save(out,'WEBP',quality=78,method=6)
s=open(M,encoding='utf-8').read()
a=s.index('const PHOTOS={'); b=s.index('};',a)
body=s[a+len('const PHOTOS={'):b]
body=re.sub(r'\n?\s*"%s":\{[^\n]*\},?'%re.escape(pid),'',body)
entry='\n  %s:{"src":%s,"by":%s},'%(json.dumps(pid),json.dumps(out),json.dumps(by,ensure_ascii=False))
s=s[:a]+'const PHOTOS={'+body.rstrip()+entry+'\n'+s[b:]
open(M,'w',encoding='utf-8').write(s)
print(out, os.path.getsize(out)//1024,'KB')
