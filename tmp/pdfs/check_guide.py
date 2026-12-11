from pathlib import Path
import json, re
import pymupdf as fitz
from PIL import Image, ImageDraw
from pypdf import PdfReader
root=Path(__file__).resolve().parents[2]
file=root/'output/pdf/OrvalMaps-guide-passation.pdf'
doc=fitz.open(file)
issues=[];thumbs=[]
for i,page in enumerate(doc):
    words=page.get_text('words')
    if i>0 and len([w for w in words if 40<w[1]<790])<45:issues.append([i+1,'sparse'])
    for block in page.get_text('dict')['blocks']:
        for line in block.get('lines',[]):
            for span in line['spans']:
                x0,y0,x1,y1=span['bbox']
                if x0<25 or x1>page.rect.width-25 or y0<15 or y1>page.rect.height-15:
                    issues.append([i+1,'out-of-page',span['text'][:80]])
                if '\ufffd' in span['text'] or '\u25a0' in span['text']:issues.append([i+1,'bad glyph'])
    pix=page.get_pixmap(matrix=fitz.Matrix(.55,.55),alpha=False)
    im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
    tile=Image.new('RGB',(350,490),'#d7dce0');tile.paste(im,((350-im.width)//2,8));ImageDraw.Draw(tile).text((12,475),str(i+1),fill='black');thumbs.append(tile)
for start in range(0,len(thumbs),8):
    sheet=Image.new('RGB',(1400,980),'white')
    for j,im in enumerate(thumbs[start:start+8]):sheet.paste(im,((j%4)*350,(j//4)*490))
    sheet.save(root/f'tmp/pdfs/final-contact-{start//8+1}.png')
for number in [1,3,8,24,39,40]:
    doc[number-1].get_pixmap(matrix=fitz.Matrix(1.4,1.4),alpha=False).save(root/f'tmp/pdfs/page-{number}.png')
reader=PdfReader(file)
text='\n'.join(p.extract_text() for p in reader.pages)
for required in ['OrvalMaps','Comprendre les choix','PriceReport','PENDING','PostgreSQL','JWT','nextGoal','Spring Boot','ANNEXE D']:
    if required not in text:issues.append(['missing',required])
for forbidden in ['AIzaSy','admin123','user123','cleSecreteAChanger','<valeur masquée>']:
    if forbidden in text:issues.append(['sensitive-or-placeholder',forbidden[:5]])
sections=json.loads((root/'tmp/pdfs/sections.json').read_text('utf8'))
numbers=list(sections.values())
for a,b in zip(numbers,numbers[1:]):
    if b-a>1:issues.append(['overflow-section',a,b])
result={'pages':len(doc),'words':len(text.split()),'bytes':file.stat().st_size,'outline_entries':len(doc.get_toc()),'links':sum(len(p.get_links()) for p in doc),'issues':issues,'sections':sections}
(root/'tmp/pdfs/qa.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(result,ensure_ascii=False,indent=2))
if issues:raise SystemExit(1)
