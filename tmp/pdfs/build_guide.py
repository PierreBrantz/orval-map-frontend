from pathlib import Path
import re, html, json
from reportlab.pdfgen import canvas
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak, Table, TableStyle, Flowable, KeepTogether, Preformatted
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor, white
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/pdf/OrvalMaps-guide-passation.pdf'
SOURCE = ROOT / 'output/pdf/OrvalMaps-guide-passation.md'
for name, file in [('Body','arial.ttf'),('Bold','arialbd.ttf'),('Italic','ariali.ttf'),('Mono','consola.ttf')]:
    pdfmetrics.registerFont(TTFont(name, 'C:/Windows/Fonts/'+file))
pdfmetrics.registerFontFamily('Body', normal='Body', bold='Bold', italic='Italic', boldItalic='Bold')
NAVY=HexColor('#183246'); ORANGE=HexColor('#AC5A13'); TEXT=HexColor('#263641'); GREY=HexColor('#65727C'); LIGHT=HexColor('#F1F4F6'); CREAM=HexColor('#FCF4E8')
PW,PH=A4; W=PW-96
styles = {
 'body':ParagraphStyle('body',fontName='Body',fontSize=10.7,leading=15.0,textColor=TEXT,spaceAfter=8),
 'h':ParagraphStyle('h',fontName='Bold',fontSize=13,leading=16,textColor=NAVY,spaceBefore=8,spaceAfter=7,keepWithNext=True),
 'title':ParagraphStyle('title',fontName='Bold',fontSize=25,leading=29,textColor=NAVY,spaceAfter=17,keepWithNext=True),
 'kicker':ParagraphStyle('kicker',fontName='Bold',fontSize=8.2,leading=11,textColor=ORANGE,spaceAfter=8,keepWithNext=True),
 'small':ParagraphStyle('small',fontName='Body',fontSize=8,leading=10.7,textColor=GREY,spaceBefore=8,spaceAfter=5),
 'cell':ParagraphStyle('cell',fontName='Body',fontSize=9.0,leading=11.8,textColor=TEXT,spaceAfter=0),
 'head':ParagraphStyle('head',fontName='Bold',fontSize=9.0,leading=11.8,textColor=white),
 'callout':ParagraphStyle('callout',fontName='Body',fontSize=9.4,leading=13.2,textColor=NAVY),
 'list':ParagraphStyle('list',fontName='Body',fontSize=10.5,leading=14.5,textColor=TEXT,leftIndent=12,firstLineIndent=-12,spaceAfter=6),
 'code':ParagraphStyle('code',fontName='Mono',fontSize=8.0,leading=11.0,textColor=NAVY,spaceBefore=3,spaceAfter=3),
}

def normalize(t):
    return t.replace('\u2011','-').replace('\u2013','-').replace('\u2014','-').replace('\u00a0',' ')

def rich(t):
    t=html.escape(normalize(t))
    t=re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',t)
    t=re.sub(r'(https://[^\s<]+)',lambda m:'<link href="'+m[1]+'" color="#276487">'+m[1]+'</link>',t)
    return t

class Diagram(Flowable):
    def __init__(self, kind):
        Flowable.__init__(self); self.kind=kind; self.width=W
        self.height={'architecture':182,'login':110,'prices':175,'entities':186}[kind]
    def draw(self):
        c=self.canv
        def box(x,y,w,h,title,sub='',accent=False):
            c.setFillColor(CREAM if accent else LIGHT);c.setStrokeColor(ORANGE if accent else HexColor('#CCD7DE')); c.roundRect(x,y,w,h,7,fill=1,stroke=1)
            c.setFillColor(NAVY);c.setFont('Bold',9);c.drawCentredString(x+w/2,y+h-17,title)
            c.setFont('Body',8)
            for i,line in enumerate(sub.split('|')): c.drawCentredString(x+w/2,y+h-31-i*11,line)
        def arrow(x1,y1,x2,y2,dashed=False):
            import math
            c.setStrokeColor(ORANGE);c.setLineWidth(1)
            if dashed:c.setDash(3,3)
            c.line(x1,y1,x2,y2);c.setDash()
            a=math.atan2(y2-y1,x2-x1)
            c.line(x2,y2,x2-5*math.cos(a-.5),y2-5*math.sin(a-.5));c.line(x2,y2,x2-5*math.cos(a+.5),y2-5*math.sin(a+.5))
        def label(x,y,text):c.setFont('Body',8);c.setFillColor(GREY);c.drawCentredString(x,y,text)
        if self.kind=='architecture':
            box(0,108,145,58,'APPLICATION','React Native / Expo|UI, session, cache',True)
            box(177,108,145,58,'API SPRING BOOT','Droits et regles metier|Controllers / Services',True)
            box(354,108,145,58,'POSTGRESQL','Lieux, visites, comptes|Propositions et prix')
            arrow(145,137,177,137);arrow(322,137,354,137);label(160,151,'HTTP');label(338,151,'JPA')
            box(0,10,145,52,'APPAREIL','GPS, photos, stockage');arrow(72,108,72,62)
            box(177,10,145,52,'CLOUDINARY','Images');arrow(228,108,228,62)
            box(354,10,145,52,'SENDGRID','Mails');arrow(292,108,400,62)
        elif self.kind=='login':
            titles=[('Ecran','Identifiant|Mot de passe'),('Hook','POST login|fetch'),('Serveur','BCrypt|JWT signe'),('Context','Stockage|Etat session'),('API','Bearer JWT|Appels suivants')]
            for i,(t,s) in enumerate(titles):
                box(i*102,30,91,62,t,s,i in [0,2])
                if i<4:arrow(i*102+91,61,(i+1)*102,61)
            label(W/2,9,'Le token decode sert a l’interface ; le serveur verifie sa signature.')
        elif self.kind=='prices':
            box(0,96,146,58,'UTILISATEUR','Lieu + nouveau montant|Aucun changement publie',True)
            box(177,96,145,58,'SIGNALEMENT','PENDING|Ancien prix et date')
            box(354,96,145,58,'ADMINISTRATEUR','Prix a verifier|Valider / Refuser',True)
            arrow(146,125,177,125);arrow(322,125,354,125)
            box(177,8,145,57,'APPROVED','Place modifie|Date du signalement')
            box(354,8,145,57,'REJECTED','Place inchange|Prix et date conserves')
            arrow(396,96,274,65);arrow(450,96,450,65)
        else:
            box(0,109,132,58,'User','Identite / roles')
            box(181,109,137,58,'PlaceVisit','user_id + place_id|Couple unique')
            box(367,109,132,58,'Place','Lieu publie|Prix et date')
            arrow(132,138,181,138);arrow(367,138,318,138);label(155,151,'1 -> N');label(343,151,'1 -> N')
            box(0,13,132,58,'PlaceRequest','Auteur nullable|Statut / contenu')
            arrow(66,109,66,71);label(89,87,'1 -> N')
            box(181,13,137,58,'PriceReport','IDs scalaires|Snapshot / statut')
            arrow(249,71,400,109,True)
            label(410,40,'Pointille : reference logique')
            label(410,27,'sans relation JPA')

class Cover(Flowable):
    def __init__(self):
        Flowable.__init__(self)
        self.width=W
        self.height=685
    def draw(self):
        c=self.canv
        c.setFillColor(NAVY); c.roundRect(-13,15,W+26,661,16,fill=1,stroke=0)
        c.setFillColor(ORANGE); c.rect(20,617,55,5,fill=1,stroke=0)
        c.setFont('Bold',10);c.setFillColor(HexColor('#F4BB77'));c.drawString(20,586,'GUIDE DE PASSATION TECHNIQUE')
        c.setFillColor(white);c.setFont('Bold',45);c.drawString(20,515,'OrvalMaps')
        for y,t in [(465,'Comprendre le code.'),(430,'Suivre les données.'),(395,'Contribuer avec méthode.')]:
            c.setFont('Body',24);c.drawString(20,y,t)
        p=Paragraph('Une visite guidée du frontend React Native et du backend Spring Boot, conçue pour accompagner un développeur junior.',ParagraphStyle('cov',fontName='Body',fontSize=13,leading=19,textColor=HexColor('#DCE6EC')))
        p.wrapOn(c,W-70,130);p.drawOn(c,20,298)
        c.setStrokeColor(HexColor('#456072'));c.line(20,250,W-25,250)
        c.setFont('Bold',10);c.setFillColor(HexColor('#F4BB77'));c.drawString(20,218,'ARCHITECTURE  /  PARCOURS  /  PATTERNS  /  ATELIERS')
        c.setFont('Body',10);c.setFillColor(white)
        c.drawString(20,165,'Sources frontend + backend locales')
        c.drawString(20,144,'Édition du 25 septembre 2026')
        c.setFont('Body',9);c.setFillColor(HexColor('#C3D1D9'))
        c.drawString(20,79,'Inclut la modération des corrections de prix.')
        c.drawString(20,61,'Distingue le code actuel, ses limites et les évolutions proposées.')

class GuideDoc(BaseDocTemplate):
    def __init__(self,*args,**kw):
        BaseDocTemplate.__init__(self,*args,**kw)
        self.section_pages={}
        frame=Frame(48,47,W,PH-100,id='body',leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)
        self.addPageTemplates(PageTemplate(id='normal',frames=[frame],onPage=self.decorate))
    def decorate(self,c,doc):
        c.setTitle('OrvalMaps - Guide de passation technique');c.setAuthor('Passation technique OrvalMaps');c.setSubject('Frontend React Native, backend Spring Boot et ateliers pour developpeur junior')
        if doc.page==1:return
        c.saveState();c.setFont('Bold',8);c.setFillColor(GREY);c.drawString(48,PH-29,'ORVALMAPS  /  GUIDE DE PASSATION')
        c.setStrokeColor(HexColor('#DDE3E7'));c.line(48,PH-36,PW-48,PH-36)
        c.setFont('Body',7.7);c.drawString(48,28,'Code local - 25 septembre 2026');c.drawRightString(PW-48,28,str(doc.page))
        c.restoreState()
    def afterFlowable(self,f):
        if hasattr(f,'section_id'):
            self.canv.bookmarkPage(f.section_id)
            self.canv.addOutlineEntry(f.getPlainText(),f.section_id,0,False)
            self.section_pages[f.section_id]=self.page
            if f.section_id!='sommaire': self.notify('TOCEntry',(0,f.getPlainText(),self.page,f.section_id))

def table(lines):
    rows=[[c.strip() for c in line.strip().strip('|').split('|')] for line in lines]
    n=len(rows[0]); widths = [W*.30,W*.20,W*.50] if n==3 else [W*.43,W*.57]
    if n==3 and ('Acteur' in rows[0][0] or 'Méthode' in rows[0][0]): widths=[W*.39,W*.36,W*.25]
    if n==3 and 'Écart' in rows[0][0]:widths=[W*.33,W*.30,W*.37]
    if n==3 and 'Pattern' in rows[0][0]:widths=[W*.28,W*.32,W*.40]
    if n==3 and 'Séance' in rows[0][0]:widths=[W*.23,W*.40,W*.37]
    data=[[Paragraph(rich(c),styles['head' if i==0 else 'cell']) for c in row] for i,row in enumerate(rows)]
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[white,LIGHT]),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5),('LINEBELOW',(0,-1),(-1,-1),.4,HexColor('#CDD7DE'))]))
    if rows[0][0]=='Terme':
        t.setStyle(TableStyle([('TOPPADDING',(0,0),(-1,-1),4),('BOTTOMPADDING',(0,0),(-1,-1),4)]))
    return [t,Spacer(1,9)]

def story():
    result=[Cover(),PageBreak()]
    lines=SOURCE.read_text(encoding='utf8').splitlines(); i=0; first=True
    while i<len(lines):
        s=lines[i].strip();i+=1
        if not s:continue
        if s.startswith(':::page '):
            if not first:result.append(PageBreak())
            first=False
            sid,kicker,title=s[8:].split('|',2)
            result.append(Paragraph(rich(kicker),styles['kicker']))
            p=Paragraph(rich(title),styles['title']);p.section_id=sid;result.append(p)
        elif s==':::toc':
            toc=TableOfContents(tableStyle=TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),0),('RIGHTPADDING',(0,0),(-1,-1),0),('TOPPADDING',(0,0),(-1,-1),0),('BOTTOMPADDING',(0,0),(-1,-1),0)]));toc.levelStyles=[ParagraphStyle('toc0',fontName='Body',fontSize=9.5,leading=14.5,leftIndent=0,firstLineIndent=0,spaceBefore=2,textColor=NAVY)]
            toc.dotsMinLevel=0;result.append(toc)
        elif s.startswith(':::diagram '):result += [Diagram(s.split()[1]),Spacer(1,9)]
        elif s.startswith('## '):result.append(Paragraph(rich(s[3:]),styles['h']))
        elif s.startswith('```'):
            code=[]
            while i<len(lines) and not lines[i].startswith('```'):code.append(normalize(lines[i]));i+=1
            i+=1
            # Wrap long examples visually while preserving their full content.
            wrapped=[]
            for line in code:
                if len(line)<=99:wrapped.append(line)
                else:
                    import textwrap
                    wrapped+=textwrap.wrap(line,width=99,subsequent_indent='  ',break_long_words=True,break_on_hyphens=False,replace_whitespace=False)
            p=Preformatted('\n'.join(wrapped),styles['code'])
            t=Table([[p]],colWidths=[W]);t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),LIGHT),('BOX',(0,0),(-1,-1),.5,HexColor('#D7E0E6')),('LEFTPADDING',(0,0),(-1,-1),10),('RIGHTPADDING',(0,0),(-1,-1),10),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8)]))
            result.extend([t,Spacer(1,9)])
        elif s.startswith('|'):
            block=[s]
            while i<len(lines) and lines[i].strip().startswith('|'):block.append(lines[i].strip());i+=1
            result+=table(block)
        elif s.startswith('> '):
            t=Table([[Paragraph(rich(s[2:]),styles['callout'])]],colWidths=[W]);t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),CREAM),('LINEBEFORE',(0,0),(0,-1),3,ORANGE),('LEFTPADDING',(0,0),(-1,-1),11),('RIGHTPADDING',(0,0),(-1,-1),10),('TOPPADDING',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),9)]));result.extend([t,Spacer(1,8)])
        elif s.startswith('- '):result.append(Paragraph('- '+rich(s[2:]),styles['list']))
        elif re.match(r'^\d+\. ',s):result.append(Paragraph(rich(s),styles['list']))
        else:
            block=[s]
            while i<len(lines) and lines[i].strip() and not re.match(r'^(:::|## |\||>|-|```|\d+\. )',lines[i]):block.append(lines[i].strip());i+=1
            result.append(Paragraph(rich(' '.join(block)),styles['small' if s.startswith('Sources :') else 'body']))
    return result

doc=GuideDoc(str(OUT),pagesize=A4,allowSplitting=True)
doc.multiBuild(story())
(ROOT/'tmp/pdfs/sections.json').write_text(json.dumps(doc.section_pages,ensure_ascii=False,indent=2),encoding='utf8')
print(OUT)
